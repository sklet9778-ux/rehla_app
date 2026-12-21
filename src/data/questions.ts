import type { Question } from '../types';
import quranQuestions from './quran-questions.json';
import handwrittenA from './handwritten';
import handwrittenB from './handwritten-rest';
import batch1A from './batch1-a';
import batch1B from './batch1-b';
import batch1C from './batch1-c';
import batch1D from './batch1-d';
import batch2A from './batch2-a';
import batch2B from './batch2-b';
import batch2C from './batch2-c';
import batch2D from './batch2-d';
import batch2E from './batch2-e';
import batch2F from './batch2-f';
import expandA from './expand-a';
import expandB from './expand-b';
import expandC from './expand-c';
import expandD from './expand-d';
import expandE from './expand-e';
import expandF from './expand-f';
import expandG from './expand-g';
import expandH from './expand-h';
import booksFawzan from './books-fawzan';
import booksRaheeq from './books-raheeq';
import booksArkan from './books-arkan';
import booksAdab from './books-adab';
import booksUthaymin from './books-uthaymin';
import { shuffle } from '../game/logic';

/** خلط حتمي للخيارات بحسب معرف السؤال حتى لا تكون الإجابة دائمًا أولًا */
function seededShuffle(options: string[], seedText: string): string[] {
  let seed = 0;
  for (let i = 0; i < seedText.length; i++) seed = (seed * 31 + seedText.charCodeAt(i)) >>> 0;
  const rnd = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  return shuffle(options, rnd);
}

function buildHandwritten(): Question[] {
  // دمج مصفوفات المرحلة الواحدة من كل الدفعات (لا استبدالها)
  const pools: Record<string, (typeof handwrittenA)[string]> = {};
  for (const part of [
    handwrittenA, handwrittenB,
    batch1A, batch1B, batch1C, batch1D,
    batch2A, batch2B, batch2C, batch2D, batch2E, batch2F,
    expandA, expandB, expandC, expandD, expandE, expandF, expandG, expandH,
    booksFawzan, booksRaheeq, booksArkan, booksAdab, booksUthaymin,
  ]) {
    for (const [stageId, drafts] of Object.entries(part)) {
      pools[stageId] = [...(pools[stageId] ?? []), ...drafts];
    }
  }
  const out: Question[] = [];
  for (const [stageId, drafts] of Object.entries(pools)) {
    const sectionId = stageId.split('-')[0];
    drafts.forEach((draft, i) => {
      const id = `${stageId}-h${i + 1}`;
      out.push({
        ...draft,
        id,
        sectionId,
        stageId,
        status: 'approved',
        options: draft.options && draft.type !== 'truefalse'
          ? seededShuffle(draft.options, id)
          : draft.options,
        chain: draft.chain
          ? { ...draft.chain, options: seededShuffle(draft.chain.options, `${id}-chain`) }
          : undefined,
      });
    });
  }
  return out;
}

export const BUILTIN_QUESTIONS: Question[] = [
  ...(quranQuestions as Question[]),
  ...buildHandwritten(),
];

export function allQuestions(custom: Question[]): Question[] {
  const builtinIds = new Set(BUILTIN_QUESTIONS.map((q) => q.id));
  // الأسئلة المستوردة بمعرف مكرر مع المدمجة تُستبعد حتى لا تتكرر
  return [...BUILTIN_QUESTIONS, ...custom.filter((q) => !builtinIds.has(q.id))];
}

export function questionsForStage(
  stageId: string,
  custom: Question[],
): Question[] {
  return allQuestions(custom).filter(
    (q) => q.stageId === stageId && q.status === 'approved',
  );
}

export function questionMap(custom: Question[]): Map<string, Question> {
  return new Map(allQuestions(custom).map((q) => [q.id, q]));
}

export function countBySection(custom: Question[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const q of allQuestions(custom)) {
    if (q.status !== 'approved') continue;
    counts[q.sectionId] = (counts[q.sectionId] ?? 0) + 1;
  }
  return counts;
}
