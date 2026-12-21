import type { GameState, Question, QuestionType, ReviewStatus } from '../types';

export const STORAGE_KEY = 'rihla-state-v1';

export function defaultState(): GameState {
  return {
    version: 1,
    profile: { name: '', avatar: '🌙' },
    points: 0,
    progress: {},
    difficulty: {},
    achievements: [],
    log: [],
    mistakes: {},
    saved: [],
    reviewAnswered: 0,
    settings: { sound: true, vibration: true, theme: 'light', fontSize: 'medium' },
    customQuestions: [],
    onboarded: false,
  };
}

export function loadState(): GameState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultState();
    const parsed = JSON.parse(raw);
    const result = validateBackup(parsed);
    return result.ok ? result.state : defaultState();
  } catch {
    return defaultState();
  }
}

export function saveState(state: GameState): void {
  try {
    // سجل الإجابات يُقصّ حتى لا يمتلئ التخزين
    const trimmed = { ...state, log: state.log.slice(-500) };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed));
  } catch {
    /* التخزين ممتلئ أو غير متاح — نتجاهل بهدوء */
  }
}

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isStr = (v: unknown): v is string => typeof v === 'string';

export type ValidationResult =
  | { ok: true; state: GameState }
  | { ok: false; error: string };

/** التحقق من ملف النسخة الاحتياطية قبل استيراده — لا يُقبل أي ملف ناقص أو مشوّه */
export function validateBackup(data: unknown): ValidationResult {
  // يقبل الشكل {app:'rihla', version:1, state:{...}} أو الحالة مباشرة
  let raw: unknown = data;
  if (isObj(data) && 'state' in data) {
    if (data.app !== undefined && data.app !== 'rihla') {
      return { ok: false, error: 'هذا الملف ليس نسخة احتياطية من تطبيق رِحْلَة.' };
    }
    raw = data.state;
  }
  if (!isObj(raw)) return { ok: false, error: 'الملف لا يحتوي بيانات صالحة.' };
  if (raw.version !== 1) return { ok: false, error: 'إصدار النسخة الاحتياطية غير مدعوم.' };
  if (!isObj(raw.profile) || !isStr(raw.profile.name) || !isStr(raw.profile.avatar)) {
    return { ok: false, error: 'بيانات الملف الشخصي ناقصة أو تالفة.' };
  }
  if (!isNum(raw.points) || raw.points < 0) return { ok: false, error: 'قيمة النقاط غير صالحة.' };
  if (!isObj(raw.progress)) return { ok: false, error: 'بيانات التقدم تالفة.' };
  for (const [stageId, p] of Object.entries(raw.progress)) {
    if (!isObj(p) || typeof p.completed !== 'boolean' || !isNum(p.best)
      || !isNum(p.stars) || !isNum(p.attempts)
      || p.best < 0 || p.best > 100 || p.stars < 0 || p.stars > 3) {
      return { ok: false, error: `بيانات تقدم المرحلة «${stageId}» تالفة.` };
    }
  }
  if (!isObj(raw.difficulty)) return { ok: false, error: 'بيانات الصعوبة تالفة.' };
  for (const v of Object.values(raw.difficulty)) {
    if (!isNum(v) || v < 1 || v > 3) return { ok: false, error: 'قيمة صعوبة خارج النطاق 1–3.' };
  }
  if (!Array.isArray(raw.achievements) || !raw.achievements.every(isStr)) {
    return { ok: false, error: 'بيانات الإنجازات تالفة.' };
  }
  if (!Array.isArray(raw.log)) return { ok: false, error: 'سجل الإجابات تالف.' };
  if (!isObj(raw.mistakes) || !Object.values(raw.mistakes).every(isNum)) {
    return { ok: false, error: 'بيانات الأخطاء تالفة.' };
  }
  if (!Array.isArray(raw.saved) || !raw.saved.every(isStr)) {
    return { ok: false, error: 'الأسئلة المحفوظة تالفة.' };
  }
  if (!isObj(raw.settings)) return { ok: false, error: 'الإعدادات تالفة.' };
  const st = raw.settings;
  if (typeof st.sound !== 'boolean' || typeof st.vibration !== 'boolean'
    || (st.theme !== 'light' && st.theme !== 'dark')
    || !['small', 'medium', 'large'].includes(st.fontSize as string)) {
    return { ok: false, error: 'قيم الإعدادات غير صالحة.' };
  }
  let customQuestions: Question[] = [];
  if (raw.customQuestions !== undefined) {
    const bank = validateQuestionBank(raw.customQuestions);
    if (!bank.ok) return { ok: false, error: `الأسئلة المستوردة تالفة: ${bank.error}` };
    customQuestions = bank.questions;
  }
  const base = defaultState();
  return {
    ok: true,
    state: {
      ...base,
      ...(raw as unknown as GameState),
      version: 1,
      reviewAnswered: isNum(raw.reviewAnswered) ? raw.reviewAnswered : 0,
      onboarded: typeof raw.onboarded === 'boolean' ? raw.onboarded : true,
      customQuestions,
    },
  };
}

export function makeBackup(state: GameState): string {
  return JSON.stringify(
    { app: 'rihla', version: 1, exportedAt: new Date().toISOString(), state },
    null,
    2,
  );
}

const QUESTION_TYPES: QuestionType[] = [
  'mcq', 'truefalse', 'fill', 'ordering', 'matching', 'symbol', 'chained',
];
const STATUSES: ReviewStatus[] = ['approved', 'pending', 'rejected'];

export type BankResult =
  | { ok: true; questions: Question[] }
  | { ok: false; error: string };

/**
 * التحقق من بنك أسئلة مستورد: يقبل مصفوفة أو {questions:[...]}.
 * كل سؤال يجب أن يملك الحقول الأساسية وإجابته ضمن خياراته.
 * الحالة غير المعروفة أو الغائبة تصبح «قيد المراجعة» ولا تظهر في اللعب.
 */
export function validateQuestionBank(data: unknown): BankResult {
  let list: unknown = data;
  if (isObj(data) && Array.isArray(data.questions)) list = data.questions;
  if (!Array.isArray(list)) return { ok: false, error: 'الملف لا يحتوي مصفوفة أسئلة.' };
  if (list.length > 5000) return { ok: false, error: 'عدد الأسئلة كبير جدًا (الحد 5000).' };
  const questions: Question[] = [];
  const seen = new Set<string>();
  for (let i = 0; i < list.length; i++) {
    const q = list[i];
    const at = `السؤال رقم ${i + 1}`;
    if (!isObj(q)) return { ok: false, error: `${at}: ليس كائنًا صالحًا.` };
    for (const field of ['id', 'sectionId', 'stageId', 'prompt', 'answer', 'explanation', 'source']) {
      if (!isStr(q[field]) || !(q[field] as string).trim()) {
        return { ok: false, error: `${at}: الحقل «${field}» مفقود أو فارغ.` };
      }
    }
    if (seen.has(q.id as string)) return { ok: false, error: `${at}: معرف مكرر «${q.id}».` };
    seen.add(q.id as string);
    if (!QUESTION_TYPES.includes(q.type as QuestionType)) {
      return { ok: false, error: `${at}: نوع غير معروف «${String(q.type)}».` };
    }
    if (![1, 2, 3].includes(q.difficulty as number)) {
      return { ok: false, error: `${at}: الصعوبة يجب أن تكون 1 أو 2 أو 3.` };
    }
    const type = q.type as QuestionType;
    if (type === 'ordering') {
      if (!Array.isArray(q.items) || q.items.length < 3 || !q.items.every(isStr)) {
        return { ok: false, error: `${at}: أسئلة الترتيب تحتاج items فيها 3 كلمات فأكثر.` };
      }
      if ((q.items as string[]).join(' ') !== q.answer) {
        return { ok: false, error: `${at}: إجابة الترتيب يجب أن تساوي items مفصولة بمسافات.` };
      }
    } else if (type === 'matching') {
      if (!Array.isArray(q.pairs) || q.pairs.length < 3
        || !q.pairs.every((p) => isObj(p) && isStr(p.left) && isStr(p.right))) {
        return { ok: false, error: `${at}: أسئلة المطابقة تحتاج pairs فيها 3 أزواج فأكثر.` };
      }
    } else {
      if (!Array.isArray(q.options) || q.options.length < 2 || !q.options.every(isStr)) {
        return { ok: false, error: `${at}: يحتاج options فيها خياران فأكثر.` };
      }
      if (!(q.options as string[]).includes(q.answer as string)) {
        return { ok: false, error: `${at}: الإجابة ليست ضمن الخيارات.` };
      }
      if (type === 'chained') {
        const c = q.chain;
        if (!isObj(c) || !isStr(c.prompt) || !Array.isArray(c.options)
          || !c.options.every(isStr) || !isStr(c.answer)
          || !(c.options as string[]).includes(c.answer as string)) {
          return { ok: false, error: `${at}: الجزء الثاني (chain) ناقص أو إجابته خارج خياراته.` };
        }
      }
    }
    questions.push({
      ...(q as unknown as Question),
      status: STATUSES.includes(q.status as ReviewStatus)
        ? (q.status as ReviewStatus)
        : 'pending',
    });
  }
  return { ok: true, questions };
}
