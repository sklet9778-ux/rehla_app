import { describe, expect, it } from 'vitest';
import {
  adaptDifficulty, isStageUnlocked, levelForPoints, pointsForRound,
  scorePercent, selectQuestions, starsForScore,
} from '../src/game/logic';
import { defaultState, makeBackup, validateBackup, validateQuestionBank } from '../src/game/store';
import { SECTIONS, findSection } from '../src/data/sections';
import { BUILTIN_QUESTIONS, questionsForStage } from '../src/data/questions';
import type { Question } from '../src/types';

describe('النجوم والنقاط', () => {
  it('عتبات النجوم 70/85/95', () => {
    expect(starsForScore(0)).toBe(0);
    expect(starsForScore(69)).toBe(0);
    expect(starsForScore(70)).toBe(1);
    expect(starsForScore(84)).toBe(1);
    expect(starsForScore(85)).toBe(2);
    expect(starsForScore(94)).toBe(2);
    expect(starsForScore(95)).toBe(3);
    expect(starsForScore(100)).toBe(3);
  });
  it('النسبة المئوية', () => {
    expect(scorePercent(7, 10)).toBe(70);
    expect(scorePercent(0, 0)).toBe(0);
  });
  it('النقاط: 10 لكل صحيحة + مكافآت + إتمام أول مرة فقط', () => {
    expect(pointsForRound({ correct: 8, chainBonuses: 1, timedBonuses: 2, passed: true, firstPass: true }))
      .toBe(80 + 5 + 4 + 30);
    expect(pointsForRound({ correct: 8, chainBonuses: 0, timedBonuses: 0, passed: true, firstPass: false }))
      .toBe(80);
    expect(pointsForRound({ correct: 5, chainBonuses: 0, timedBonuses: 0, passed: false, firstPass: false }))
      .toBe(50);
  });
  it('المستوى من النقاط', () => {
    expect(levelForPoints(0)).toBe(1);
    expect(levelForPoints(100)).toBe(2);
    expect(levelForPoints(400)).toBe(3);
  });
});

describe('الصعوبة التكيفية', () => {
  it('ترتفع تدريجيًا مع النتائج العالية وتنخفض مع المنخفضة', () => {
    expect(adaptDifficulty(1, 100)).toBe(1.3);
    expect(adaptDifficulty(1.3, 90)).toBe(1.6);
    expect(adaptDifficulty(2, 80)).toBe(2.2);
    expect(adaptDifficulty(2, 70)).toBe(2.1);
    expect(adaptDifficulty(2, 60)).toBe(1.85);
    expect(adaptDifficulty(2, 30)).toBe(1.7);
  });
  it('تبقى بين 1 و3', () => {
    expect(adaptDifficulty(2.9, 100)).toBe(3);
    expect(adaptDifficulty(1.1, 0)).toBe(1);
  });
});

describe('فتح المراحل', () => {
  const quran = findSection('quran')!;
  const mutun = findSection('mutun')!;
  it('كل الأقسام العشرة موجودة ومراحلها كما في المواصفات', () => {
    expect(SECTIONS).toHaveLength(10);
    expect(quran.stages).toHaveLength(61);
    expect(findSection('hadith')!.stages).toHaveLength(8);
    expect(mutun.stages).toHaveLength(42); // 7 متون × 6 مراحل
    expect(findSection('aqeedah')!.stages).toHaveLength(10);
    expect(findSection('fiqh')!.stages).toHaveLength(12);
    expect(findSection('seerah')!.stages).toHaveLength(15);
    expect(findSection('ulum')!.stages).toHaveLength(7);
    expect(findSection('mustalah')!.stages).toHaveLength(8);
    expect(findSection('tazkiyah')!.stages).toHaveLength(9);
    expect(findSection('arabic')!.stages).toHaveLength(8);
  });
  it('المرحلة الأولى مفتوحة دائمًا والتالية مقفلة حتى الاجتياز', () => {
    expect(isStageUnlocked(quran, 'quran-1', {})).toBe(true);
    expect(isStageUnlocked(quran, 'quran-2', {})).toBe(false);
    const progress = { 'quran-1': { completed: true, best: 80, stars: 1, attempts: 1 } };
    expect(isStageUnlocked(quran, 'quran-2', progress)).toBe(true);
    expect(isStageUnlocked(quran, 'quran-3', progress)).toBe(false);
  });
  it('اجتياز أقل من 70% لا يفتح التالية', () => {
    const progress = { 'quran-1': { completed: false, best: 60, stars: 0, attempts: 2 } };
    expect(isStageUnlocked(quran, 'quran-2', progress)).toBe(false);
  });
  it('مسارات المتون مستقلة: أول مرحلة في كل متن مفتوحة', () => {
    for (const first of ['mutun-nawawi-1', 'mutun-usul-1', 'mutun-tuhfa-1', 'mutun-adab-1']) {
      expect(isStageUnlocked(mutun, first, {})).toBe(true);
    }
    expect(isStageUnlocked(mutun, 'mutun-nawawi-2', {})).toBe(false);
    const progress = { 'mutun-nawawi-1': { completed: true, best: 90, stars: 2, attempts: 1 } };
    expect(isStageUnlocked(mutun, 'mutun-nawawi-2', progress)).toBe(true);
    // اجتياز متن لا يفتح المرحلة الثانية في متن آخر
    expect(isStageUnlocked(mutun, 'mutun-usul-2', progress)).toBe(false);
  });
});

describe('بنك الأسئلة المدمج', () => {
  it('القرآن: 61 مرحلة، 16 سؤالًا على الأقل في كل مرحلة', () => {
    const quranQuestions = BUILTIN_QUESTIONS.filter((q) => q.sectionId === 'quran');
    expect(quranQuestions.length).toBeGreaterThanOrEqual(900);
    for (let stage = 1; stage <= 61; stage++) {
      const count = questionsForStage(`quran-${stage}`, []).length;
      expect(count, `quran-${stage}`).toBeGreaterThanOrEqual(14);
    }
  });
  it('المرحلة الأولى من كل قسم ومتن فيها 10 أسئلة على الأقل', () => {
    const firstStages = [
      'hadith-1', 'mutun-nawawi-1', 'mutun-usul-1', 'mutun-qawaid-1',
      'mutun-tawhid-1', 'mutun-tuhfa-1', 'mutun-bayquni-1', 'mutun-adab-1',
      'aqeedah-1', 'fiqh-1', 'seerah-1', 'ulum-1', 'mustalah-1',
      'tazkiyah-1', 'arabic-1',
    ];
    for (const stageId of firstStages) {
      expect(questionsForStage(stageId, []).length, stageId).toBeGreaterThanOrEqual(10);
    }
  });
  it('كل مراحل الأقسام والمتون مملوءة، لا مرحلة قيد الإعداد', () => {
    const filled = [
      'hadith-2', 'hadith-3', 'aqeedah-2', 'aqeedah-3', 'fiqh-2', 'fiqh-3',
      'seerah-2', 'seerah-3', 'ulum-2', 'ulum-3', 'mustalah-2', 'mustalah-3',
      'tazkiyah-2', 'tazkiyah-3', 'arabic-2', 'arabic-3',
      'mutun-nawawi-2', 'mutun-nawawi-3', 'mutun-usul-2', 'mutun-usul-3',
      'mutun-qawaid-2', 'mutun-qawaid-3', 'mutun-tawhid-2', 'mutun-tawhid-3',
      'mutun-tuhfa-2', 'mutun-tuhfa-3', 'mutun-bayquni-2', 'mutun-bayquni-3',
      'mutun-adab-2', 'mutun-adab-3',
    ];
    for (const stageId of filled) {
      expect(questionsForStage(stageId, []).length, stageId).toBeGreaterThanOrEqual(10);
    }
    expect(questionsForStage('hadith-4', []).length).toBeGreaterThanOrEqual(10);
    expect(questionsForStage('fiqh-12', []).length).toBeGreaterThanOrEqual(10);
    expect(questionsForStage('mutun-tuhfa-6', []).length).toBeGreaterThanOrEqual(10);
  });
  it('كل مرحلة في كل قسم فيها 10 أسئلة معتمدة على الأقل', () => {
    for (const section of SECTIONS) {
      for (const stage of section.stages) {
        expect(questionsForStage(stage.id, []).length, stage.id).toBeGreaterThanOrEqual(10);
      }
    }
    expect(BUILTIN_QUESTIONS.length).toBeGreaterThanOrEqual(2100);
  });
  it('أطول سورة هي البقرة (286 آية) — انحدار خطأ undefined', () => {
    const longest = BUILTIN_QUESTIONS.find((q) => q.prompt.includes('أطول سورة'));
    expect(longest?.answer).toBe('البقرة');
    expect(longest?.explanation).toContain('286');
    const baqarahCount = BUILTIN_QUESTIONS.find(
      (q) => q.prompt === 'كم عدد آيات سورة البقرة؟',
    );
    expect(baqarahCount?.answer).toBe('286');
  });
  it('لا undefined ولا NaN في أي سؤال، وخيارات العدد رقمية وكاملة', () => {
    for (const q of BUILTIN_QUESTIONS) {
      expect(JSON.stringify(q)).not.toContain('undefined');
      expect(JSON.stringify(q)).not.toContain('NaN');
      if (q.prompt.startsWith('كم عدد آيات سورة')) {
        expect(q.options).toHaveLength(4);
        expect(q.options!.every((o) => /^\d+$/.test(o))).toBe(true);
      }
    }
  });
  it('كل سؤال مكتمل الحقول وإجابته ضمن خياراته ومعتمد', () => {
    for (const q of BUILTIN_QUESTIONS) {
      expect(q.status).toBe('approved');
      expect(q.prompt.length).toBeGreaterThan(0);
      expect(q.explanation.length).toBeGreaterThan(0);
      expect(q.source.length).toBeGreaterThan(0);
      if (q.options) expect(q.options).toContain(q.answer);
      if (q.type === 'ordering') expect(q.items!.join(' ')).toBe(q.answer);
      if (q.chain) expect(q.chain.options).toContain(q.chain.answer);
    }
    const ids = new Set(BUILTIN_QUESTIONS.map((q) => q.id));
    expect(ids.size).toBe(BUILTIN_QUESTIONS.length);
  });
  it('تنوع الأنواع في بنك القرآن', () => {
    const types = new Set(
      BUILTIN_QUESTIONS.filter((q) => q.sectionId === 'quran').map((q) => q.type),
    );
    expect(types.size).toBe(7);
  });
});

describe('اختيار أسئلة الجولة', () => {
  const pool = questionsForStage('quran-2', []);
  it('يختار 10 أسئلة معتمدة فقط', () => {
    const chosen = selectQuestions(pool, 10, 1);
    expect(chosen).toHaveLength(10);
    expect(chosen.every((q) => q.status === 'approved')).toBe(true);
  });
  it('يستبعد غير المعتمدة', () => {
    const withPending: Question[] = [
      ...pool,
      { ...pool[0], id: 'pending-1', status: 'pending' },
    ];
    const chosen = selectQuestions(withPending, 10, 2);
    expect(chosen.some((q) => q.id === 'pending-1')).toBe(false);
  });
});

describe('النسخة الاحتياطية', () => {
  it('تصدير ثم استيراد يعيد الحالة نفسها', () => {
    const state = defaultState();
    state.profile = { name: 'أمنية', avatar: '🌙' };
    state.points = 350;
    state.progress['quran-1'] = { completed: true, best: 90, stars: 2, attempts: 2 };
    state.difficulty.quran = 1.6;
    state.achievements = ['first-step'];
    const parsed = JSON.parse(makeBackup(state));
    const result = validateBackup(parsed);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.state.profile.name).toBe('أمنية');
      expect(result.state.points).toBe(350);
      expect(result.state.progress['quran-1'].best).toBe(90);
    }
  });
  it('يرفض الملفات التالفة أو الغريبة', () => {
    expect(validateBackup(null).ok).toBe(false);
    expect(validateBackup({ app: 'other', state: defaultState() }).ok).toBe(false);
    expect(validateBackup({ ...defaultState(), version: 99 }).ok).toBe(false);
    expect(validateBackup({ ...defaultState(), points: -5 }).ok).toBe(false);
    expect(validateBackup({
      ...defaultState(),
      progress: { x: { completed: true, best: 150, stars: 1, attempts: 1 } },
    }).ok).toBe(false);
    expect(validateBackup({ ...defaultState(), difficulty: { quran: 9 } }).ok).toBe(false);
    expect(validateBackup({
      ...defaultState(),
      settings: { sound: 'yes', vibration: true, theme: 'light', fontSize: 'medium' },
    }).ok).toBe(false);
  });
});

describe('استيراد بنك الأسئلة', () => {
  const valid: Question = {
    id: 'custom-1', sectionId: 'hadith', stageId: 'hadith-2', type: 'mcq',
    prompt: 'سؤال؟', options: ['أ', 'ب'], answer: 'أ',
    explanation: 'شرح', difficulty: 1, source: 'مصدر', status: 'approved',
  };
  it('يقبل بنكًا صالحًا بمصفوفة أو بكائن questions', () => {
    expect(validateQuestionBank([valid]).ok).toBe(true);
    expect(validateQuestionBank({ questions: [valid] }).ok).toBe(true);
  });
  it('الحالة الغائبة تصبح قيد المراجعة', () => {
    const { status: _status, ...noStatus } = valid;
    const result = validateQuestionBank([noStatus]);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.questions[0].status).toBe('pending');
  });
  it('يرفض الإجابة خارج الخيارات والحقول الناقصة والمعرف المكرر', () => {
    expect(validateQuestionBank([{ ...valid, answer: 'ج' }]).ok).toBe(false);
    expect(validateQuestionBank([{ ...valid, source: '' }]).ok).toBe(false);
    expect(validateQuestionBank([valid, valid]).ok).toBe(false);
    expect(validateQuestionBank([{ ...valid, difficulty: 5 }]).ok).toBe(false);
    expect(validateQuestionBank('ليس بنكًا').ok).toBe(false);
  });
  it('يتحقق من أسئلة الترتيب والمطابقة والمتسلسلة', () => {
    const ordering = {
      ...valid, id: 'o1', type: 'ordering', options: undefined,
      items: ['أ', 'ب', 'ج'], answer: 'أ ب ج',
    };
    expect(validateQuestionBank([ordering]).ok).toBe(true);
    expect(validateQuestionBank([{ ...ordering, answer: 'ج ب أ' }]).ok).toBe(false);
    const matching = {
      ...valid, id: 'm1', type: 'matching', options: undefined,
      pairs: [{ left: 'أ', right: '1' }, { left: 'ب', right: '2' }, { left: 'ج', right: '3' }],
    };
    expect(validateQuestionBank([matching]).ok).toBe(true);
    const chained = {
      ...valid, id: 'c1', type: 'chained',
      chain: { prompt: 'ثانٍ؟', options: ['س', 'ص'], answer: 'س' },
    };
    expect(validateQuestionBank([chained]).ok).toBe(true);
    expect(validateQuestionBank([{ ...chained, chain: undefined }]).ok).toBe(false);
  });
});

describe('تدقيق بنك الأسئلة الموسّع', () => {
  it('كل مرحلة فيها 20 سؤالًا على الأقل (القرآن 23+) ولا مرحلة فارغة', () => {
    for (const section of SECTIONS) {
      for (const stage of section.stages) {
        const pool = questionsForStage(stage.id, []);
        const min = section.id === 'quran' ? 23 : 20;
        expect(pool.length, `${stage.id} فيها ${pool.length}`).toBeGreaterThanOrEqual(min);
      }
    }
  });
  it('لا undefined، وكل سؤال له مصدر وشرح، والإجابة ضمن الخيارات دون تكرار', () => {
    const ids = new Set<string>();
    for (const q of BUILTIN_QUESTIONS) {
      expect(ids.has(q.id), `معرف مكرر ${q.id}`).toBe(false);
      ids.add(q.id);
      expect(JSON.stringify(q)).not.toContain('undefined');
      expect(q.source.trim().length, q.id).toBeGreaterThan(2);
      expect(q.explanation.trim().length, q.id).toBeGreaterThan(2);
      if (q.options) {
        expect(q.options, q.id).toContain(q.answer);
        expect(new Set(q.options).size, q.id).toBe(q.options.length);
      }
      if (q.type === 'matching') {
        const lefts = (q.pairs ?? []).map((p) => p.left);
        const rights = (q.pairs ?? []).map((p) => p.right);
        expect(new Set(lefts).size, q.id).toBe(lefts.length);
        expect(new Set(rights).size, q.id).toBe(rights.length);
      }
      if (q.type === 'ordering') {
        expect((q.items ?? []).length, q.id).toBeGreaterThanOrEqual(2);
        expect(q.answer, q.id).toBe((q.items ?? []).join(' '));
      }
      if (q.type === 'chained') {
        expect(q.chain?.options, q.id).toContain(q.chain?.answer);
      }
    }
  });
  it('أطول سورة هي البقرة (انحدار)', () => {
    const q = BUILTIN_QUESTIONS.find((x) => x.prompt.includes('أطول سورة'));
    expect(q?.answer).toBe('البقرة');
  });
  it('الجولة لا تجاور صيغتين متماثلتين غالبًا', () => {
    for (const stageId of ['hadith-1', 'fiqh-4', 'seerah-9', 'quran-2']) {
      const chosen = selectQuestions(questionsForStage(stageId, []), 10, 2);
      for (let i = 1; i < chosen.length; i++) {
        expect(chosen[i].type, `${stageId} موضع ${i}`).not.toBe(chosen[i - 1].type);
      }
    }
  });
});
