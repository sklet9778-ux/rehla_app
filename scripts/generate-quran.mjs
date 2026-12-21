#!/usr/bin/env node
/**
 * توليد أسئلة قسم القرآن من api.alquran.cloud (إصدار quran-uthmani).
 * لا يُكتب أي نص قرآني يدويًا: كل النصوص تأتي من الـAPI وقت التوليد،
 * وتُحفظ النتيجة في src/data/quran-questions.json + quran-stages.json.
 * الاستخدام: npm run generate:quran
 */
import { writeFileSync, readFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const CACHE = join(root, 'scripts', '.cache-quran-uthmani.json');
const SOURCE = 'القرآن الكريم بالرسم العثماني (api.alquran.cloud — quran-uthmani)';

async function fetchQuran() {
  try {
    const res = await fetch('https://api.alquran.cloud/v1/quran/quran-uthmani');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json();
    writeFileSync(CACHE, JSON.stringify(json));
    return json;
  } catch (err) {
    if (existsSync(CACHE)) {
      console.warn('تعذّر الجلب، استخدام النسخة المخزنة مؤقتًا:', err.message);
      return JSON.parse(readFileSync(CACHE, 'utf8'));
    }
    throw err;
  }
}

// RNG حتمي حتى تكون الأسئلة ثابتة بين مرات التوليد
function mulberry32(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const shuffle = (arr, rnd) => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const pick = (arr, rnd) => arr[Math.floor(rnd() * arr.length)];

function cleanText(text, surahNumber, numberInSurah) {
  let t = text.replace(/^\uFEFF/, '').replace(/[\u06DE\u06E9]/g, '').trim();
  // إزالة البسملة المدمجة في أول آية من كل سورة (عدا الفاتحة) حتى لا تكون تلميحًا
  if (numberInSurah === 1 && surahNumber !== 1) {
    const ws = t.split(' ');
    const bare = ws.slice(0, 4).map((w) => w.replace(/ٱ/g, 'ا').replace(/[\u064B-\u0652\u0670\u0640]/g, ''));
    if (bare.join(' ') === 'بسم الله الرحمن الرحيم') t = ws.slice(4).join(' ');
  }
  return t.replace(/\s+/g, ' ').trim();
}

const words = (t) => t.split(' ').filter(Boolean);
const stripMarks = (w) => w.replace(/[\u064B-\u0652\u0670\u0640]/g, '');

async function main() {
  const json = await fetchQuran();
  const surahs = json.data.surahs;
  const allAyahs = [];
  const surahMeta = new Map();
  for (const s of surahs) {
    // اسم السورة دون تشكيل (الـAPI يورده مجرورًا بعد «سورةُ») ليصلح خيارًا مستقلًا
    const name = s.name.replace(/^سُورَةُ\s+/, '').replace(/ٱٓ/g, 'آ').replace(/آ/g, 'آ')
      .replace(/[\u064B-\u0655\u0670\u0640\u06D6-\u06ED]/g, '').replace(/ٓ/g, '')
      .replace(/ٱ/g, 'ا').replace(/آ/g, 'آ').trim();
    surahMeta.set(s.number, {
      number: s.number, name, revelation: s.revelationType,
      numberOfAyahs: s.ayahs.length, // الـAPI لا يورد numberOfAyahs؛ كان undefined فانهار سؤال أطول سورة وعدد الآيات
    });
    for (const a of s.ayahs) {
      allAyahs.push({
        surah: s.number, surahName: name, revelation: s.revelationType,
        numberInSurah: a.numberInSurah, global: a.number,
        hizb: Math.ceil(a.hizbQuarter / 4), juz: a.juz,
        text: cleanText(a.text, s.number, a.numberInSurah),
      });
    }
  }
  console.log(`سور: ${surahs.length}، آيات: ${allAyahs.length}`);

  const byGlobal = new Map(allAyahs.map((a) => [a.global, a]));
  // فهارس التفرّد: آية/بداية متكررة حرفيًا تجعل أكثر من إجابة صحيحة، فتُستبعد
  const textCount = new Map();
  const startCount = new Map();
  const prefixCount = new Map();
  for (const a of allAyahs) {
    textCount.set(a.text, (textCount.get(a.text) || 0) + 1);
    const w = words(a.text);
    const st = w.slice(0, 4).join(' ');
    startCount.set(st, (startCount.get(st) || 0) + 1);
    for (let k = 3; k < w.length; k++) {
      const pre = w.slice(0, k).join(' ');
      prefixCount.set(pre, (prefixCount.get(pre) || 0) + 1);
    }
  }
  const uniqueText = (a) => textCount.get(a.text) === 1;
  // سور مختلف في مكيتها/مدنيتها (الإتقان عن الحصار وغيره) — لا تُسأل
  const DISPUTED_REVELATION = new Set([1, 13, 16, 22, 29, 47, 55, 61, 64, 76, 80, 83, 89, 92, 97, 98, 99, 110, 112, 113, 114]);
  const questions = [];
  const stagesMeta = [];

  const ref = (a) => `سورة ${a.surahName}، الآية ${a.numberInSurah}`;
  const expl = (a, hizb, extra = '') =>
    `${extra ? extra + ' ' : ''}المرجع: ${ref(a)} — الحزب ${hizb}.`;

  function surahDistractors(correctNumber, rnd, count = 3) {
    const out = [];
    const offsets = shuffle([1, -1, 2, -2, 3, -3, 5, -5, 7, -7, 10, -10], rnd);
    for (const off of offsets) {
      const n = correctNumber + off;
      if (n >= 1 && n <= 114 && !out.includes(surahMeta.get(n).name)) {
        out.push(surahMeta.get(n).name);
        if (out.length === count) break;
      }
    }
    return out;
  }
  function numberOptions(correct, rnd, spread = [1, -1, 2, -2, 3, -3, 5, -5]) {
    const set = new Set([correct]);
    for (const off of shuffle(spread, rnd)) {
      if (correct + off > 0) set.add(correct + off);
      if (set.size === 4) break;
    }
    return shuffle([...set].map(String), rnd);
  }

  // ---- مولّدات الأنواع: كل واحد يرجع سؤالًا أو null ----
  function genComplete(pool, rnd, used) {
    const cands = pool.filter((a) => { const w = words(a.text).length; return w >= 7 && w <= 20 && !used.has(a.global); });
    if (!cands.length) return null;
    const a = pick(cands, rnd);
    const w = words(a.text);
    const cut = Math.max(3, Math.floor(w.length * 0.55));
    const head = w.slice(0, cut).join(' ');
    if (prefixCount.get(head) !== 1) return null; // بداية متكررة = تتمة غير محسومة
    used.add(a.global);
    const tail = w.slice(cut).join(' ');
    const tails = new Set([tail]);
    for (const other of shuffle(pool, rnd)) {
      const ow = words(other.text);
      if (ow.length >= 7 && other.global !== a.global) {
        const oc = Math.max(3, Math.floor(ow.length * 0.55));
        tails.add(ow.slice(oc).join(' '));
      }
      if (tails.size === 4) break;
    }
    if (tails.size < 4) return null;
    return {
      type: 'mcq', difficulty: 2,
      prompt: `أكمل الآية: ﴿${head} …﴾`,
      options: shuffle([...tails], rnd), answer: tail,
      explanation: expl(a, a.hizb, `الآية كاملة: ﴿${a.text}﴾.`),
    };
  }
  function genWhichSurah(pool, rnd, used) {
    const cands = pool.filter((a) => words(a.text).length <= 16 && uniqueText(a) && !used.has(a.global));
    if (!cands.length) return null;
    const a = pick(cands, rnd); used.add(a.global);
    return {
      type: 'mcq', difficulty: 1,
      prompt: `في أي سورة وردت هذه الآية؟ ﴿${a.text}﴾`,
      options: shuffle([a.surahName, ...surahDistractors(a.surah, rnd)], rnd),
      answer: a.surahName,
      explanation: expl(a, a.hizb),
    };
  }
  function genAyahNumber(pool, rnd, used) {
    const cands = pool.filter((a) => words(a.text).length <= 16 && a.numberInSurah > 2 && uniqueText(a) && !used.has(a.global));
    if (!cands.length) return null;
    const a = pick(cands, rnd); used.add(a.global);
    return {
      type: 'symbol', difficulty: 3,
      prompt: `ما رقم هذه الآية في سورة ${a.surahName}؟ ﴿${a.text}﴾`,
      options: numberOptions(a.numberInSurah, rnd), answer: String(a.numberInSurah),
      explanation: expl(a, a.hizb),
    };
  }
  function genNextPrev(pool, rnd, used, dir) {
    const cands = pool.filter((a) => {
      const target = byGlobal.get(a.global + dir);
      return target && target.surah === a.surah && uniqueText(a) && words(a.text).length <= 14
        && words(target.text).length <= 14 && !used.has(a.global);
    });
    if (!cands.length) return null;
    const a = pick(cands, rnd); used.add(a.global);
    const target = byGlobal.get(a.global + dir);
    const opts = new Set([target.text]);
    for (const other of shuffle(pool, rnd)) {
      if (words(other.text).length <= 14 && other.global !== target.global && other.global !== a.global) {
        opts.add(other.text);
      }
      if (opts.size === 4) break;
    }
    if (opts.size < 4) return null;
    return {
      type: 'mcq', difficulty: 3,
      prompt: dir > 0
        ? `ما الآية التي تأتي بعد هذه الآية مباشرة؟ ﴿${a.text}﴾`
        : `ما الآية التي تأتي قبل هذه الآية مباشرة؟ ﴿${a.text}﴾`,
      options: shuffle([...opts], rnd), answer: target.text,
      explanation: expl(target, target.hizb, `وهي ${dir > 0 ? 'بعد' : 'قبل'} الآية ${a.numberInSurah} من السورة نفسها.`),
    };
  }
  function genFill(pool, rnd, used) {
    const cands = pool.filter((a) => { const w = words(a.text).length; return w >= 6 && w <= 18 && uniqueText(a) && !used.has(a.global); });
    if (!cands.length) return null;
    const a = pick(cands, rnd); used.add(a.global);
    const w = words(a.text);
    const idx = 2 + Math.floor(rnd() * (w.length - 4));
    const answer = w[idx];
    const shown = [...w]; shown[idx] = 'ــــــ';
    const opts = new Set([answer]);
    for (const other of shuffle(pool, rnd)) {
      const ow = words(other.text).filter((x) => stripMarks(x).length >= 3);
      if (ow.length) {
        const cand = pick(ow, rnd);
        if (stripMarks(cand) !== stripMarks(answer)) opts.add(cand);
      }
      if (opts.size === 4) break;
    }
    if (opts.size < 4) return null;
    return {
      type: 'fill', difficulty: 2,
      prompt: `أكمل الكلمة الناقصة: ﴿${shown.join(' ')}﴾`,
      options: shuffle([...opts], rnd), answer,
      explanation: expl(a, a.hizb, `الكلمة الناقصة: «${answer}».`),
    };
  }
  function genOrdering(pool, rnd, used) {
    const cands = pool.filter((a) => words(a.text).length >= 5 && !used.has(a.global));
    for (const a of shuffle(cands, rnd)) {
      const w = words(a.text);
      const start = Math.floor(rnd() * Math.max(1, w.length - 4));
      const slice = w.slice(start, start + 5);
      const sliceText = slice.join(' ');
      const sliceOccurrences = allAyahs.filter((x) => x.text.includes(sliceText)).length;
      if (slice.length === 5 && new Set(slice.map(stripMarks)).size === 5 && sliceOccurrences === 1) {
        used.add(a.global);
        return {
          type: 'ordering', difficulty: 3,
          prompt: 'رتّب كلمات الآية بالضغط عليها بالترتيب الصحيح:',
          items: slice, answer: slice.join(' '),
          explanation: expl(a, a.hizb, `الآية: ﴿${a.text}﴾.`),
        };
      }
    }
    return null;
  }
  function genMakkiMadani(pool, rnd) {
    const surahNumbers = [...new Set(pool.map((a) => a.surah))].filter((n) => !DISPUTED_REVELATION.has(n));
    if (!surahNumbers.length) return null;
    const n = pick(surahNumbers, rnd);
    const meta = surahMeta.get(n);
    const answer = meta.revelation === 'Meccan' ? 'مكية' : 'مدنية';
    return {
      type: 'mcq', difficulty: 1,
      prompt: `سورة ${meta.name} مكية أم مدنية؟`,
      options: shuffle(['مكية', 'مدنية'], rnd), answer,
      explanation: `سورة ${meta.name} ${answer}، وعدد آياتها ${meta.numberOfAyahs}.`,
    };
  }
  function genTrueFalse(pool, rnd, used) {
    const cands = pool.filter((a) => words(a.text).length <= 14 && uniqueText(a) && !used.has(a.global));
    if (!cands.length) return null;
    const a = pick(cands, rnd); used.add(a.global);
    const truthful = rnd() < 0.5;
    const claimed = truthful ? a.surahName : surahDistractors(a.surah, rnd, 1)[0];
    return {
      type: 'truefalse', difficulty: 1,
      prompt: `صح أم خطأ: الآية ﴿${a.text}﴾ من سورة ${claimed}.`,
      options: ['صح', 'خطأ'], answer: truthful ? 'صح' : 'خطأ',
      explanation: expl(a, a.hizb, truthful ? 'العبارة صحيحة.' : `العبارة خاطئة؛ الآية من سورة ${a.surahName}.`),
    };
  }
  function genSymbol(pool, rnd, hizb) {
    if (rnd() < 0.5) {
      const surahNumbers = [...new Set(pool.map((a) => a.surah))];
      const meta = surahMeta.get(pick(surahNumbers, rnd));
      return {
        type: 'symbol', difficulty: 2,
        prompt: `كم عدد آيات سورة ${meta.name}؟`,
        options: numberOptions(meta.numberOfAyahs, rnd, [1, -1, 2, -2, 5, -5, 10, -10]),
        answer: String(meta.numberOfAyahs),
        explanation: `عدد آيات سورة ${meta.name} ${meta.numberOfAyahs} آية بعدّ المصحف (العدّ الكوفي)، وهي ${meta.revelation === 'Meccan' ? 'مكية' : 'مدنية'}${DISPUTED_REVELATION.has(meta.number) ? ' على المشهور، وفيها خلاف' : ''}.`,
      };
    }
    const a = pick(pool.filter((x) => words(x.text).length <= 12 && uniqueText(x)), rnd);
    if (!a) return null;
    return {
      type: 'symbol', difficulty: 2,
      prompt: `في أي حزب تقع هذه الآية؟ ﴿${a.text}﴾`,
      options: numberOptions(hizb, rnd), answer: String(hizb),
      explanation: expl(a, hizb),
    };
  }
  function genMatching(pool, rnd) {
    const bySurah = new Map();
    for (const a of pool) if (!bySurah.has(a.surah)) bySurah.set(a.surah, a);
    const starts = (a) => words(a.text).slice(0, 4).join(' ') + ' …';
    if (bySurah.size >= 4) {
      const chosen = shuffle([...bySurah.values()].filter((a) => startCount.get(words(a.text).slice(0,4).join(' ')) === 1), rnd).slice(0, 4);
      if (chosen.length < 4) return null;
      const pairs = chosen.map((a) => ({ left: starts(a), right: a.surahName }));
      if (new Set(pairs.map((p) => p.left)).size < 4) return null;
      return {
        type: 'matching', difficulty: 2,
        prompt: 'طابِق بداية كل آية مع السورة التي وردت فيها:',
        pairs, answer: pairs.map((p) => `${p.left} ← ${p.right}`).join(' | '),
        explanation: 'كل بداية آية من سورة مختلفة داخل هذا الحزب؛ راجع مواضعها في المصحف.',
      };
    }
    const firstSurah = pool[0].surah;
    const chosen = shuffle(pool.filter((a) => a.surah === firstSurah && words(a.text).length >= 4
      && startCount.get(words(a.text).slice(0,4).join(' ')) === 1), rnd).slice(0, 4);
    if (chosen.length < 4) return null;
    const pairs = chosen.map((a) => ({ left: starts(a), right: `الآية ${a.numberInSurah}` }));
    if (new Set(pairs.map((p) => p.left)).size < 4 || new Set(pairs.map((p) => p.right)).size < 4) return null;
    return {
      type: 'matching', difficulty: 3,
      prompt: `طابِق بداية كل آية مع رقمها في سورة ${chosen[0].surahName}:`,
      pairs, answer: pairs.map((p) => `${p.left} ← ${p.right}`).join(' | '),
      explanation: `الآيات كلها من سورة ${chosen[0].surahName} داخل هذا الحزب.`,
    };
  }
  function genChained(pool, rnd, used) {
    const cands = pool.filter((a) => words(a.text).length <= 14 && a.numberInSurah > 2 && uniqueText(a) && !used.has(a.global));
    if (!cands.length) return null;
    const a = pick(cands, rnd); used.add(a.global);
    return {
      type: 'chained', difficulty: 3,
      prompt: `سؤال متسلسل — أولًا: في أي سورة وردت هذه الآية؟ ﴿${a.text}﴾`,
      options: shuffle([a.surahName, ...surahDistractors(a.surah, rnd)], rnd),
      answer: a.surahName,
      chain: {
        prompt: 'أحسنت! والآن: ما رقم هذه الآية في سورتها؟',
        options: numberOptions(a.numberInSurah, rnd),
        answer: String(a.numberInSurah),
      },
      explanation: expl(a, a.hizb),
    };
  }


  function genOddOneOut(pool, rnd, used) {
    // ثلاث آيات من سور هذا الحزب وواحدة دخيلة من خارج الحزب
    const inPool = shuffle(pool.filter((a) => words(a.text).length <= 12 && uniqueText(a) && !used.has(a.global)), rnd);
    if (inPool.length < 3) return null;
    const three = inPool.slice(0, 3);
    const poolGlobals = new Set(pool.map((a) => a.global));
    const outsiders = allAyahs.filter((a) => !poolGlobals.has(a.global) && words(a.text).length <= 12 && uniqueText(a)
      && !three.some((t) => t.surah === a.surah));
    if (!outsiders.length) return null;
    const odd = pick(outsiders, rnd);
    three.forEach((a) => used.add(a.global));
    return {
      type: 'mcq', difficulty: 3,
      prompt: 'ما الآية الدخيلة؟ ثلاث من هذه الآيات من هذا الحزب، وواحدة ليست منه:',
      options: shuffle([...three.map((a) => a.text), odd.text], rnd),
      answer: odd.text,
      explanation: expl(odd, odd.hizb, 'هذه الآية الدخيلة؛ فهي ليست من آيات هذا الحزب.'),
    };
  }
  function genSurahOrder(pool, rnd) {
    const surahNumbers = [...new Set(pool.map((a) => a.surah))];
    const meta = surahMeta.get(pick(surahNumbers, rnd));
    return {
      type: 'symbol', difficulty: 2,
      prompt: `ما ترتيب سورة ${meta.name} في المصحف؟`,
      options: numberOptions(meta.number, rnd, [1, -1, 2, -2, 5, -5, 10, -10]),
      answer: String(meta.number),
      explanation: `سورة ${meta.name} هي السورة رقم ${meta.number} في ترتيب المصحف، وعدد آياتها ${meta.numberOfAyahs}.`,
    };
  }
  function genJuz(pool, rnd, used) {
    const cands = pool.filter((a) => words(a.text).length <= 12 && uniqueText(a) && !used.has(a.global));
    if (!cands.length) return null;
    const a = pick(cands, rnd); used.add(a.global);
    return {
      type: 'symbol', difficulty: 3,
      prompt: `في أي جزء من أجزاء القرآن تقع هذه الآية؟ ﴿${a.text}﴾`,
      options: numberOptions(a.juz, rnd), answer: String(a.juz),
      explanation: expl(a, a.hizb, `وهي في الجزء ${a.juz}.`),
    };
  }
  function genCompleteStart(pool, rnd, used) {
    const cands = pool.filter((a) => { const w = words(a.text).length; return w >= 7 && w <= 20 && !used.has(a.global); });
    if (!cands.length) return null;
    const a = pick(cands, rnd);
    const w = words(a.text);
    const cut = Math.max(3, Math.floor(w.length * 0.45));
    const head = w.slice(0, cut).join(' ');
    const tail = w.slice(cut).join(' ');
    // التتمة المعروضة يجب أن تحدد البداية وحدها
    const tailOccurrences = allAyahs.filter((x) => x.text.endsWith(tail)).length;
    if (tailOccurrences !== 1) return null;
    used.add(a.global);
    const heads = new Set([head]);
    for (const other of shuffle(pool, rnd)) {
      const ow = words(other.text);
      if (ow.length >= 7 && other.global !== a.global) {
        heads.add(ow.slice(0, Math.max(3, Math.floor(ow.length * 0.45))).join(' '));
      }
      if (heads.size === 4) break;
    }
    if (heads.size < 4) return null;
    return {
      type: 'fill', difficulty: 3,
      prompt: `أكمل بداية الآية: ﴿… ${tail}﴾`,
      options: shuffle([...heads], rnd), answer: head,
      explanation: expl(a, a.hizb, `الآية كاملة: ﴿${a.text}﴾.`),
    };
  }

  const TARGET = 24;
  function buildStage(stageId, pool, hizb, extraGenerators = []) {
    const rnd = mulberry32(stageId * 7919 + 13);
    const used = new Set();
    const plan = [
      () => genComplete(pool, rnd, used),
      () => genWhichSurah(pool, rnd, used),
      () => genFill(pool, rnd, used),
      () => genNextPrev(pool, rnd, used, 1),
      () => genTrueFalse(pool, rnd, used),
      () => genAyahNumber(pool, rnd, used),
      () => genOrdering(pool, rnd, used),
      () => genMakkiMadani(pool, rnd),
      () => genComplete(pool, rnd, used),
      () => genWhichSurah(pool, rnd, used),
      () => genNextPrev(pool, rnd, used, -1),
      () => genSymbol(pool, rnd, hizb),
      () => genMatching(pool, rnd),
      () => genChained(pool, rnd, used),
      () => genFill(pool, rnd, used),
      () => genTrueFalse(pool, rnd, used),
      () => genOddOneOut(pool, rnd, used),
      () => genCompleteStart(pool, rnd, used),
      () => genSurahOrder(pool, rnd),
      () => genJuz(pool, rnd, used),
      () => genComplete(pool, rnd, used),
      () => genWhichSurah(pool, rnd, used),
      () => genMatching(pool, rnd),
      () => genChained(pool, rnd, used),
      ...extraGenerators.map((g) => () => g(rnd)),
    ];
    const out = [];
    for (const gen of plan) {
      if (out.length >= TARGET) break;
      try {
        const q = gen();
        if (q) out.push(q);
      } catch { /* تخطَّ هذا النوع */ }
    }
    // تعبئة احتياطية حتى الهدف
    let guard = 0;
    while (out.length < TARGET && guard++ < 60) {
      const q = [genWhichSurah, genComplete, genFill, genTrueFalse][guard % 4](pool, rnd, used)
        || genMakkiMadani(pool, rnd);
      if (q) out.push(q);
    }
    const seenKeys = new Set();
    const deduped = out.filter((q) => {
      const key = `${q.prompt}|${q.answer}`;
      if (seenKeys.has(key)) return false;
      seenKeys.add(key);
      return true;
    });
    return deduped.map((q, i) => ({
      id: `quran-${stageId}-${i + 1}`,
      sectionId: 'quran',
      stageId: `quran-${stageId}`,
      status: 'approved',
      source: SOURCE,
      ...q,
    }));
  }

  // المرحلة 1: الفاتحة + معلومات عامة (من بيانات الـAPI الوصفية)
  const fatiha = allAyahs.filter((a) => a.surah === 1);
  const longest = [...surahMeta.values()].sort((a, b) => b.numberOfAyahs - a.numberOfAyahs)[0];
  const general = [
    (rnd) => ({
      type: 'symbol', difficulty: 1, prompt: 'كم عدد سور القرآن الكريم؟',
      options: numberOptions(114, rnd, [1, -1, 2, -2, 6, -6]), answer: '114',
      explanation: 'عدد سور القرآن الكريم 114 سورة، أولها الفاتحة وآخرها الناس.',
    }),
    (rnd) => ({
      type: 'symbol', difficulty: 1, prompt: 'كم عدد أجزاء القرآن الكريم؟',
      options: numberOptions(30, rnd, [1, -1, 2, -2, 10, -10]), answer: '30',
      explanation: 'القرآن الكريم ثلاثون جزءًا، وكل جزء حزبان، فالأحزاب ستون.',
    }),
    (rnd) => ({
      type: 'symbol', difficulty: 1, prompt: 'كم عدد أحزاب القرآن الكريم؟',
      options: numberOptions(60, rnd, [2, -2, 10, -10, 30, -30]), answer: '60',
      explanation: 'أحزاب القرآن ستون حزبًا، وفي هذه الرحلة مرحلة لكل حزب.',
    }),
    (rnd) => ({
      type: 'mcq', difficulty: 1, prompt: 'ما أطول سورة في القرآن الكريم؟',
      options: shuffle([longest.name, ...surahDistractors(longest.number, rnd)], rnd),
      answer: longest.name,
      explanation: `أطول سور القرآن سورة ${longest.name}، وعدد آياتها ${longest.numberOfAyahs} آية.`,
    }),
    (rnd) => ({
      type: 'symbol', difficulty: 2, prompt: `كم عدد آيات سورة ${longest.name}؟`,
      options: numberOptions(longest.numberOfAyahs, rnd, [1, -1, 2, -2, 14, -14]),
      answer: String(longest.numberOfAyahs),
      explanation: `عدد آيات سورة ${longest.name} ${longest.numberOfAyahs} آية.`,
    }),
    () => ({
      type: 'mcq', difficulty: 1, prompt: 'تُلقَّب سورة الفاتحة بـ…',
      options: shuffle(['أم الكتاب', 'قلب القرآن', 'سنام القرآن', 'عروس القرآن'], mulberry32(5)),
      answer: 'أم الكتاب',
      explanation: 'سورة الفاتحة هي أم الكتاب والسبع المثاني، وعدد آياتها سبع آيات.',
    }),
    () => ({
      type: 'truefalse', difficulty: 1,
      prompt: 'صح أم خطأ: سورة الفاتحة سورة مدنية.',
      options: ['صح', 'خطأ'], answer: 'خطأ',
      explanation: 'العبارة خاطئة؛ سورة الفاتحة مكية على قول الجمهور، وهي أول سور المصحف وعدد آياتها 7.',
    }),
    (rnd) => ({
      type: 'mcq', difficulty: 1, prompt: 'ما أقصر سورة في القرآن الكريم؟',
      options: shuffle(['الكوثر', 'الإخلاص', 'العصر', 'النصر'], rnd), answer: 'الكوثر',
      explanation: 'سورة الكوثر أقصر سور القرآن، وعدد آياتها ثلاث آيات.',
    }),
    (rnd) => ({
      type: 'symbol', difficulty: 1, prompt: 'كم عدد آيات سورة الكوثر؟',
      options: numberOptions(3, rnd, [1, -1, 2, -2, 3, -3]), answer: '3',
      explanation: 'سورة الكوثر ثلاث آيات، وهي أقصر سور القرآن الكريم.',
    }),
    (rnd) => ({
      type: 'mcq', difficulty: 2, prompt: 'ما السورة التي لا تبدأ بالبسملة؟',
      options: shuffle(['التوبة', 'الأنفال', 'يونس', 'هود'], rnd), answer: 'التوبة',
      explanation: 'سورة التوبة هي السورة الوحيدة التي لا تُفتتح بالبسملة.',
    }),
    (rnd) => ({
      type: 'mcq', difficulty: 2, prompt: 'ما أطول آية في القرآن الكريم؟',
      options: shuffle(['آية الدَّين في سورة البقرة', 'آية الكرسي', 'خواتيم سورة البقرة', 'أول آية في سورة المائدة'], rnd),
      answer: 'آية الدَّين في سورة البقرة',
      explanation: 'أطول آيات القرآن آية الدَّين، وهي الآية 282 من سورة البقرة.',
    }),
    (rnd) => ({
      type: 'mcq', difficulty: 1, prompt: 'ما أول سورة في ترتيب المصحف؟',
      options: shuffle(['الفاتحة', 'البقرة', 'العلق', 'المدثر'], rnd), answer: 'الفاتحة',
      explanation: 'أول سور المصحف سورة الفاتحة، وتليها سورة البقرة.',
    }),
    (rnd) => ({
      type: 'mcq', difficulty: 1, prompt: 'ما آخر سورة في ترتيب المصحف؟',
      options: shuffle(['الناس', 'الفلق', 'الإخلاص', 'النصر'], rnd), answer: 'الناس',
      explanation: 'آخر سور المصحف سورة الناس، وقبلها سورة الفلق.',
    }),
    (rnd) => ({
      type: 'symbol', difficulty: 1, prompt: 'كم عدد آيات سورة الفاتحة؟',
      options: numberOptions(7, rnd, [1, -1, 2, -2, 3, -3]), answer: '7',
      explanation: 'عدد آيات سورة الفاتحة سبع آيات، ولذلك تُسمى السبع المثاني.',
    }),
  ];
  // نبدأ بالأسئلة العامة ثم أسئلة الفاتحة
  const stage1Rnd = mulberry32(101);
  const stage1General = general.map((g) => g(stage1Rnd));
  const stage1FromFatiha = buildStage(1, fatiha, 1).slice(0, TARGET - stage1General.length);
  const stage1Keys = new Set();
  const stage1Merged = [...stage1General, ...stage1FromFatiha].filter((q) => {
    const key = `${q.prompt}|${q.answer}`;
    if (stage1Keys.has(key)) return false;
    stage1Keys.add(key);
    return true;
  });
  const stage1 = stage1Merged.map((q, i) => ({
    id: `quran-1-${i + 1}`, sectionId: 'quran', stageId: 'quran-1',
    status: 'approved', source: SOURCE, ...q,
    id: `quran-1-${i + 1}`,
  }));
  questions.push(...stage1);
  stagesMeta.push({ id: 'quran-1', title: 'الفاتحة ومعلومات عامة', subtitle: 'بوابة البداية — أم الكتاب' });

  for (let hizb = 1; hizb <= 60; hizb++) {
    const stageId = hizb + 1;
    const pool = allAyahs.filter((a) => a.hizb === hizb);
    const first = pool[0]; const last = pool[pool.length - 1];
    stagesMeta.push({
      id: `quran-${stageId}`,
      title: `الحزب ${hizb}`,
      subtitle: `من ${ref(first)} إلى ${ref(last)}`,
    });
    questions.push(...buildStage(stageId, pool, hizb));
  }

  mkdirSync(join(root, 'src', 'data'), { recursive: true });
  writeFileSync(join(root, 'src', 'data', 'quran-questions.json'), JSON.stringify(questions));
  writeFileSync(join(root, 'src', 'data', 'quran-stages.json'), JSON.stringify(stagesMeta, null, 1));

  const perStage = {};
  const perType = {};
  for (const q of questions) {
    perStage[q.stageId] = (perStage[q.stageId] || 0) + 1;
    perType[q.type] = (perType[q.type] || 0) + 1;
  }
  const counts = Object.values(perStage);
  console.log(`المراحل: ${stagesMeta.length}، الأسئلة: ${questions.length}`);
  console.log(`لكل مرحلة: الأقل ${Math.min(...counts)}، الأكثر ${Math.max(...counts)}`);
  console.log('حسب النوع:', perType);
}

main().catch((err) => { console.error(err); process.exit(1); });
