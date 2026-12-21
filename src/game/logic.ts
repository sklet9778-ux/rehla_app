import type { GameState, Question, Section, StageProgress } from '../types';

export const PASS_MARK = 70;
export const QUESTIONS_PER_STAGE = 10;

/** النجوم: نجمة عند 70، نجمتان عند 85، ثلاث عند 95 */
export function starsForScore(scorePercent: number): number {
  if (scorePercent >= 95) return 3;
  if (scorePercent >= 85) return 2;
  if (scorePercent >= 70) return 1;
  return 0;
}

export function scorePercent(correct: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((correct / total) * 100);
}

/**
 * نقاط الجولة: 10 لكل إجابة صحيحة + مكافآت السلسلة والوقت،
 * ومكافأة إتمام 30 نقطة أول مرة يجتاز فيها المرحلة فقط (إعادة اللعب بلا عقوبة).
 */
export function pointsForRound(opts: {
  correct: number;
  chainBonuses: number;
  timedBonuses: number;
  passed: boolean;
  firstPass: boolean;
}): number {
  let pts = opts.correct * 10 + opts.chainBonuses * 5 + opts.timedBonuses * 2;
  if (opts.passed && opts.firstPass) pts += 30;
  return pts;
}

/** مستوى اللاعب من النقاط */
export function levelForPoints(points: number): number {
  return Math.floor(Math.sqrt(Math.max(0, points) / 100)) + 1;
}
export function pointsToNextLevel(points: number): { current: number; needed: number } {
  const level = levelForPoints(points);
  const base = (level - 1) * (level - 1) * 100;
  const next = level * level * 100;
  return { current: points - base, needed: next - base };
}

/**
 * الصعوبة التكيفية: ترتفع تدريجيًا مع النتائج العالية المستمرة
 * وتنخفض مع النتائج المنخفضة، وتبقى بين 1 و3.
 */
export function adaptDifficulty(current: number, score: number): number {
  let delta = 0;
  if (score >= 90) delta = 0.3;
  else if (score >= 80) delta = 0.2;
  else if (score >= 70) delta = 0.1;
  else if (score >= 50) delta = -0.15;
  else delta = -0.3;
  const next = Math.min(3, Math.max(1, current + delta));
  return Math.round(next * 100) / 100;
}

/** هل المرحلة مفتوحة؟ الأولى في قسمها/مسارها مفتوحة دائمًا، والتالية بعد اجتياز السابقة */
export function isStageUnlocked(
  section: Section,
  stageId: string,
  progress: Record<string, StageProgress>,
): boolean {
  const idx = section.stages.findIndex((s) => s.id === stageId);
  if (idx < 0) return false;
  const stage = section.stages[idx];
  // أول مرحلة في كل مسار (أو في القسم إن لم تكن هناك مسارات) مفتوحة
  const prevInTrack = [...section.stages.slice(0, idx)]
    .reverse()
    .find((s) => (s.track ?? '') === (stage.track ?? ''));
  if (!prevInTrack) return true;
  const prev = progress[prevInTrack.id];
  return !!prev && prev.completed && prev.best >= PASS_MARK;
}

export function sectionProgress(
  section: Section,
  progress: Record<string, StageProgress>,
): { completed: number; total: number; stars: number; percent: number } {
  const total = section.stages.length;
  let completed = 0;
  let stars = 0;
  for (const s of section.stages) {
    const p = progress[s.id];
    if (p?.completed) completed++;
    stars += p?.stars ?? 0;
  }
  return { completed, total, stars, percent: total ? Math.round((completed / total) * 100) : 0 };
}

export function overallProgress(
  sections: Section[],
  progress: Record<string, StageProgress>,
): { completed: number; total: number; stars: number; percent: number } {
  let completed = 0;
  let total = 0;
  let stars = 0;
  for (const section of sections) {
    const p = sectionProgress(section, progress);
    completed += p.completed;
    total += p.total;
    stars += p.stars;
  }
  return { completed, total, stars, percent: total ? Math.round((completed / total) * 100) : 0 };
}

export function shuffle<T>(arr: T[], rnd: () => number = Math.random): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * اختيار أسئلة الجولة: المعتمدة فقط، مع تفضيل الصعوبة القريبة من مستوى القسم التكيفي،
 * وتنويع الأنواع قدر الإمكان، وخلط ترتيب الخيارات عند العرض (في مكوّن الاختبار).
 */
export function selectQuestions(
  pool: Question[],
  count: number,
  difficultyLevel: number,
  rnd: () => number = Math.random,
): Question[] {
  const approved = pool.filter((q) => q.status === 'approved');
  const target = Math.round(Math.min(3, Math.max(1, difficultyLevel)));
  const weighted = approved.map((q) => ({
    q,
    weight: 3 - Math.abs(q.difficulty - target) + rnd() * 1.5,
  }));
  weighted.sort((a, b) => b.weight - a.weight);
  const chosen: Question[] = [];
  const usedTypes = new Map<string, number>();
  // مرور أول: تنويع الأنواع
  for (const { q } of weighted) {
    if (chosen.length >= count) break;
    if ((usedTypes.get(q.type) ?? 0) >= 3) continue;
    chosen.push(q);
    usedTypes.set(q.type, (usedTypes.get(q.type) ?? 0) + 1);
  }
  for (const { q } of weighted) {
    if (chosen.length >= count) break;
    if (!chosen.includes(q)) chosen.push(q);
  }
  // ترتيب الجولة بحيث لا تتجاور صيغتان متماثلتان قدر الإمكان
  const remaining = shuffle(chosen, rnd);
  const ordered: Question[] = [];
  while (remaining.length) {
    const prevType = ordered[ordered.length - 1]?.type;
    // اختر النوع الأكثر بقاءً غير السابق حتى لا تنحشر صيغة واحدة في النهاية
    const counts = new Map<string, number>();
    for (const q of remaining) counts.set(q.type, (counts.get(q.type) ?? 0) + 1);
    let bestIdx = 0;
    let bestCount = -1;
    remaining.forEach((q, i) => {
      if (q.type !== prevType && (counts.get(q.type) ?? 0) > bestCount) {
        bestCount = counts.get(q.type) ?? 0;
        bestIdx = i;
      }
    });
    ordered.push(remaining.splice(bestIdx, 1)[0]);
  }
  return ordered;
}

// ---------- الإنجازات ----------
export interface Achievement {
  id: string;
  title: string;
  description: string;
  icon: string;
  check: (state: GameState, sections: Section[]) => boolean;
}

function completedStages(state: GameState): number {
  return Object.values(state.progress).filter((p) => p.completed).length;
}
function totalStars(state: GameState): number {
  return Object.values(state.progress).reduce((sum, p) => sum + p.stars, 0);
}
function sectionsTouched(state: GameState, sections: Section[]): number {
  return sections.filter((sec) =>
    sec.stages.some((s) => state.progress[s.id]?.completed),
  ).length;
}

export const ACHIEVEMENTS: Achievement[] = [
  { id: 'first-step', title: 'أول خطوة', description: 'اجتز أول مرحلة في رحلتك', icon: '🌱',
    check: (s) => completedStages(s) >= 1 },
  { id: 'perfect', title: 'علامة كاملة', description: 'احصل على 100% في أي مرحلة', icon: '💎',
    check: (s) => Object.values(s.progress).some((p) => p.best >= 100) },
  { id: 'star-collector', title: 'جامع النجوم', description: 'اجمع 10 نجوم', icon: '⭐',
    check: (s) => totalStars(s) >= 10 },
  { id: 'star-master', title: 'سيد النجوم', description: 'اجمع 50 نجمة', icon: '🌟',
    check: (s) => totalStars(s) >= 50 },
  { id: 'points-500', title: 'كنز النقاط', description: 'اجمع 500 نقطة', icon: '🪙',
    check: (s) => s.points >= 500 },
  { id: 'persistent', title: 'المثابر', description: 'اجتز 5 مراحل', icon: '🧭',
    check: (s) => completedStages(s) >= 5 },
  { id: 'explorer', title: 'المستكشف', description: 'اجتز مرحلة في 5 أقسام مختلفة', icon: '🗺️',
    check: (s, sections) => sectionsTouched(s, sections) >= 5 },
  { id: 'quran-path', title: 'على طريق النور', description: 'اجتز 5 مراحل من قسم القرآن', icon: '📖',
    check: (s, sections) => {
      const quran = sections.find((x) => x.id === 'quran');
      return !!quran && quran.stages.filter((st) => s.progress[st.id]?.completed).length >= 5;
    } },
  { id: 'reviewer', title: 'المراجِع', description: 'أجب عن 10 أسئلة في صفحة المراجعة', icon: '🔁',
    check: (s) => s.reviewAnswered >= 10 },
  { id: 'legend', title: 'أسطورة الرحلة', description: 'اجتز 25 مرحلة', icon: '🏆',
    check: (s) => completedStages(s) >= 25 },
];

/** يرجع معرفات الإنجازات الجديدة المستحقة الآن */
export function newlyEarnedAchievements(state: GameState, sections: Section[]): string[] {
  return ACHIEVEMENTS.filter(
    (a) => !state.achievements.includes(a.id) && a.check(state, sections),
  ).map((a) => a.id);
}
