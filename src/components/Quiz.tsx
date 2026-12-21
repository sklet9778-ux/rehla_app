import { useEffect, useMemo, useRef, useState } from 'react';
import type { Question } from '../types';
import { shuffle } from '../game/logic';
import { playSfx, vibrate } from '../game/sound';

export interface QuizAnswer {
  questionId: string;
  correct: boolean;
}
export interface QuizResult {
  answers: QuizAnswer[];
  correct: number;
  total: number;
  chainBonuses: number;
  timedBonuses: number;
  timeSec: number;
}

interface QuizProps {
  title: string;
  subtitle?: string;
  questions: Question[];
  timed: boolean;
  vibration: boolean;
  savedIds: string[];
  onToggleSave: (questionId: string) => void;
  onFinish: (result: QuizResult) => void;
  onExit: () => void;
}

const TYPE_LABELS: Record<Question['type'], string> = {
  mcq: 'اختيار من متعدد',
  truefalse: 'صح أم خطأ؟',
  fill: 'أكمل الكلمة الناقصة',
  ordering: 'رتّب بالضغط',
  matching: 'طابِق بين الطرفين',
  symbol: 'بطاقات الأرقام والرموز',
  chained: 'سؤال متسلسل — مكافأة إضافية',
};

export function QuizIntro(props: {
  title: string;
  subtitle?: string;
  questionCount: number;
  best?: number;
  stars?: number;
  onStart: (timed: boolean) => void;
  onBack: () => void;
}) {
  const [timed, setTimed] = useState(false);
  return (
    <div className="card intro-card fade-up">
      <button className="back-btn" onClick={props.onBack} aria-label="رجوع">→ رجوع</button>
      <h2>{props.title}</h2>
      {props.subtitle && <p className="muted">{props.subtitle}</p>}
      <div className="intro-stats">
        <span>❓ {props.questionCount} أسئلة</span>
        <span>🎯 النجاح من 70%</span>
        <span>⭐ نجمة عند 70 · نجمتان 85 · ثلاث 95</span>
        {props.best !== undefined && props.best > 0 && (
          <span>🏅 أفضل نتيجة: {props.best}% {'⭐'.repeat(props.stars ?? 0)}</span>
        )}
      </div>
      <label className="toggle-row">
        <span>⏱️ تحدي الوقت (30 ثانية لكل سؤال + نقاط مكافأة)</span>
        <button
          type="button"
          role="switch"
          aria-checked={timed}
          className={`switch ${timed ? 'on' : ''}`}
          onClick={() => { setTimed(!timed); playSfx('tap'); }}
        >
          <span className="knob" />
        </button>
      </label>
      <button className="btn primary big" onClick={() => { playSfx('select'); props.onStart(timed); }}>
        ابدأ الرحلة 🧭
      </button>
      <p className="muted small">إعادة اللعب بلا أي عقوبة — جرّب حتى تتقن.</p>
    </div>
  );
}

export default function Quiz(props: QuizProps) {
  const [idx, setIdx] = useState(0);
  const [answers, setAnswers] = useState<QuizAnswer[]>([]);
  const [chainBonuses, setChainBonuses] = useState(0);
  const [timedBonuses, setTimedBonuses] = useState(0);
  const [feedback, setFeedback] = useState<null | { correct: boolean; note?: string }>(null);
  const [secondsLeft, setSecondsLeft] = useState(30);
  const startedAt = useRef(Date.now());
  const question = props.questions[idx];
  const total = props.questions.length;

  // مؤقّت تحدي الوقت
  useEffect(() => {
    if (!props.timed || feedback) return;
    setSecondsLeft(30);
    const timer = setInterval(() => {
      setSecondsLeft((s) => {
        if (s <= 6 && s > 1) playSfx('tick');
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [idx, props.timed, feedback]);

  useEffect(() => {
    if (props.timed && secondsLeft <= 0 && !feedback) {
      answer(false, 'انتهى الوقت!');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [secondsLeft]);

  function answer(correct: boolean, note?: string, chainBonus = false) {
    if (feedback) return;
    if (correct) {
      playSfx('correct');
      vibrate(40, props.vibration);
      if (props.timed && secondsLeft >= 15) setTimedBonuses((b) => b + 1);
    } else {
      playSfx('wrong');
      vibrate([60, 40, 60], props.vibration);
    }
    if (chainBonus) {
      setChainBonuses((b) => b + 1);
      playSfx('star');
    }
    setAnswers((a) => [...a, { questionId: question.id, correct }]);
    setFeedback({ correct, note });
  }

  function next() {
    playSfx('tap');
    if (idx + 1 >= total) {
      const correct = answers.filter((a) => a.correct).length;
      playSfx('finish');
      props.onFinish({
        answers,
        correct,
        total,
        chainBonuses,
        timedBonuses,
        timeSec: Math.round((Date.now() - startedAt.current) / 1000),
      });
    } else {
      setIdx(idx + 1);
      setFeedback(null);
    }
  }

  if (!question) return null;
  const correctSoFar = answers.filter((a) => a.correct).length;
  const saved = props.savedIds.includes(question.id);

  return (
    <div className="quiz fade-up">
      <div className="quiz-head">
        <button className="icon-btn" onClick={props.onExit} aria-label="خروج">✕</button>
        <div className="quiz-title">
          <strong>{props.title}</strong>
          {props.subtitle && <span className="muted small">{props.subtitle}</span>}
        </div>
        <span className="chip">✅ {correctSoFar}</span>
        {props.timed && (
          <span className={`chip timer ${secondsLeft <= 5 && !feedback ? 'danger' : ''}`}>
            ⏱️ {Math.max(0, secondsLeft)}
          </span>
        )}
      </div>
      <div className="progress-track" aria-label={`السؤال ${idx + 1} من ${total}`}>
        <div className="progress-fill" style={{ width: `${(idx / total) * 100}%` }} />
      </div>
      <div className="quiz-meta">
        <span>السؤال {idx + 1} من {total}</span>
        <span className="type-badge">{TYPE_LABELS[question.type]}</span>
        <span>{'●'.repeat(question.difficulty)}{'○'.repeat(3 - question.difficulty)}</span>
      </div>

      <QuestionView
        key={`${question.id}-${idx}`}
        question={question}
        locked={!!feedback}
        onAnswer={answer}
      />

      {feedback && (
        <div className={`feedback ${feedback.correct ? 'good' : 'bad'} fade-up`} role="status">
          <div className="feedback-title">
            {feedback.correct ? '🎉 إجابة صحيحة! أحسنت' : '💡 ليست الإجابة الصحيحة'}
            {feedback.note && <span> — {feedback.note}</span>}
          </div>
          {!feedback.correct && question.type !== 'matching' && (
            <p className="correct-answer">الإجابة الصحيحة: <strong>{question.answer}</strong></p>
          )}
          <p>{question.explanation}</p>
          <p className="muted small">المصدر: {question.source}</p>
          <div className="feedback-actions">
            <button
              className={`btn ghost ${saved ? 'saved' : ''}`}
              onClick={() => { props.onToggleSave(question.id); playSfx('tap'); }}
            >
              {saved ? '🔖 محفوظ' : '🔖 احفظ السؤال'}
            </button>
            <button className="btn primary" onClick={next}>
              {idx + 1 >= total ? 'عرض النتيجة 🏁' : 'السؤال التالي ←'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function QuestionView(props: {
  question: Question;
  locked: boolean;
  onAnswer: (correct: boolean, note?: string, chainBonus?: boolean) => void;
}) {
  const { question: q } = props;
  const isQuranText = q.prompt.includes('﴿');
  return (
    <div className="card question-card">
      <p className={`prompt ${isQuranText ? 'quran-text' : ''}`}>{q.prompt}</p>
      {(q.type === 'mcq' || q.type === 'fill' || q.type === 'symbol' || q.type === 'truefalse') && (
        <OptionsView question={q} locked={props.locked} onAnswer={props.onAnswer} />
      )}
      {q.type === 'ordering' && (
        <OrderingView question={q} locked={props.locked} onAnswer={props.onAnswer} />
      )}
      {q.type === 'matching' && (
        <MatchingView question={q} locked={props.locked} onAnswer={props.onAnswer} />
      )}
      {q.type === 'chained' && (
        <ChainedView question={q} locked={props.locked} onAnswer={props.onAnswer} />
      )}
    </div>
  );
}

function OptionsView(props: {
  question: Question;
  locked: boolean;
  onAnswer: (correct: boolean) => void;
}) {
  const { question: q } = props;
  const options = useMemo(
    () => (q.type === 'truefalse' ? (q.options ?? []) : shuffle(q.options ?? [])),
    [q.id], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const [chosen, setChosen] = useState<string | null>(null);
  const big = q.type === 'truefalse' || q.type === 'symbol';
  return (
    <div className={`options ${big ? 'big-cards' : ''} ${q.type === 'fill' ? 'chips' : ''}`}>
      {options.map((option) => {
        let cls = 'option';
        if (chosen !== null) {
          if (option === q.answer) cls += ' correct';
          else if (option === chosen) cls += ' wrong';
          else cls += ' dim';
        }
        const icon = q.type === 'truefalse' ? (option === 'صح' ? '✓ ' : '✗ ') : '';
        return (
          <button
            key={option}
            className={cls}
            disabled={props.locked || chosen !== null}
            onClick={() => {
              setChosen(option);
              props.onAnswer(option === q.answer);
            }}
          >
            {icon}{option}
          </button>
        );
      })}
    </div>
  );
}

function OrderingView(props: {
  question: Question;
  locked: boolean;
  onAnswer: (correct: boolean) => void;
}) {
  const items = props.question.items ?? [];
  const shuffled = useMemo(() => {
    let s = shuffle(items);
    if (s.join(' ') === items.join(' ') && items.length > 1) s = [...s].reverse();
    return s;
  }, [props.question.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const [selected, setSelected] = useState<string[]>([]);
  const remaining = shuffled.filter(
    (item) => selected.filter((s) => s === item).length < shuffled.filter((s) => s === item).length,
  );
  return (
    <div>
      <div className="order-sequence" aria-live="polite">
        {selected.length === 0 && <span className="muted">اضغط الكلمات بالترتيب الصحيح…</span>}
        {selected.map((word, i) => (
          <span key={i} className="order-chip placed">{i + 1}. {word}</span>
        ))}
      </div>
      <div className="options chips">
        {remaining.map((word, i) => (
          <button
            key={`${word}-${i}`}
            className="option"
            disabled={props.locked}
            onClick={() => { playSfx('select'); setSelected([...selected, word]); }}
          >
            {word}
          </button>
        ))}
      </div>
      <div className="row-actions">
        <button className="btn ghost" disabled={props.locked || selected.length === 0}
          onClick={() => setSelected(selected.slice(0, -1))}>↩ تراجع</button>
        <button className="btn ghost" disabled={props.locked || selected.length === 0}
          onClick={() => setSelected([])}>مسح</button>
        <button
          className="btn primary"
          disabled={props.locked || selected.length !== items.length}
          onClick={() => props.onAnswer(selected.join(' ') === props.question.answer)}
        >
          تأكيد ✓
        </button>
      </div>
    </div>
  );
}

function MatchingView(props: {
  question: Question;
  locked: boolean;
  onAnswer: (correct: boolean) => void;
}) {
  const pairs = props.question.pairs ?? [];
  const rights = useMemo(() => shuffle(pairs.map((p) => p.right)), [props.question.id]); // eslint-disable-line
  const [selectedLeft, setSelectedLeft] = useState<string | null>(null);
  const [matched, setMatched] = useState<Record<string, string>>({});
  const usedRights = new Set(Object.values(matched));

  function tapRight(right: string) {
    if (!selectedLeft || props.locked) return;
    playSfx('select');
    const next = { ...matched };
    // إن كان هذا الطرف الأيمن مستخدمًا في مكان آخر، حرّره
    for (const key of Object.keys(next)) if (next[key] === right) delete next[key];
    next[selectedLeft] = right;
    setMatched(next);
    setSelectedLeft(null);
  }

  const complete = Object.keys(matched).length === pairs.length;
  return (
    <div>
      <p className="muted small">اضغط عنصرًا من اليمين ثم ما يناسبه من اليسار.</p>
      <div className="matching">
        <div className="match-col">
          {pairs.map((pair) => (
            <button
              key={pair.left}
              className={`option match-item ${selectedLeft === pair.left ? 'selected' : ''} ${matched[pair.left] ? 'paired' : ''}`}
              disabled={props.locked}
              onClick={() => { playSfx('tap'); setSelectedLeft(pair.left); }}
            >
              {pair.left}
              {matched[pair.left] && <span className="paired-with">← {matched[pair.left]}</span>}
            </button>
          ))}
        </div>
        <div className="match-col">
          {rights.map((right) => (
            <button
              key={right}
              className={`option match-item ${usedRights.has(right) ? 'paired' : ''}`}
              disabled={props.locked || !selectedLeft}
              onClick={() => tapRight(right)}
            >
              {right}
            </button>
          ))}
        </div>
      </div>
      <div className="row-actions">
        <button className="btn ghost" disabled={props.locked || Object.keys(matched).length === 0}
          onClick={() => { setMatched({}); setSelectedLeft(null); }}>مسح</button>
        <button
          className="btn primary"
          disabled={props.locked || !complete}
          onClick={() =>
            props.onAnswer(pairs.every((p) => matched[p.left] === p.right))
          }
        >
          تأكيد المطابقة ✓
        </button>
      </div>
    </div>
  );
}

function ChainedView(props: {
  question: Question;
  locked: boolean;
  onAnswer: (correct: boolean, note?: string, chainBonus?: boolean) => void;
}) {
  const { question: q } = props;
  const [part, setPart] = useState<1 | 2>(1);
  const [chosen1, setChosen1] = useState<string | null>(null);
  const [chosen2, setChosen2] = useState<string | null>(null);
  const options1 = useMemo(() => shuffle(q.options ?? []), [q.id]); // eslint-disable-line
  const options2 = useMemo(() => shuffle(q.chain?.options ?? []), [q.id]); // eslint-disable-line

  return (
    <div>
      <div className="options">
        {options1.map((option) => {
          let cls = 'option';
          if (chosen1 !== null) {
            if (option === q.answer) cls += ' correct';
            else if (option === chosen1) cls += ' wrong';
            else cls += ' dim';
          }
          return (
            <button
              key={option}
              className={cls}
              disabled={props.locked || chosen1 !== null}
              onClick={() => {
                setChosen1(option);
                if (option === q.answer && q.chain) {
                  playSfx('select');
                  setPart(2);
                } else {
                  props.onAnswer(false);
                }
              }}
            >
              {option}
            </button>
          );
        })}
      </div>
      {part === 2 && q.chain && (
        <div className="chain-part fade-up">
          <p className="chain-label">🔗 الجزء الثاني — أجب عنه لنقاط مكافأة!</p>
          <p className="prompt">{q.chain.prompt}</p>
          <div className="options big-cards">
            {options2.map((option) => {
              let cls = 'option';
              if (chosen2 !== null) {
                if (option === q.chain!.answer) cls += ' correct';
                else if (option === chosen2) cls += ' wrong';
                else cls += ' dim';
              }
              return (
                <button
                  key={option}
                  className={cls}
                  disabled={props.locked || chosen2 !== null}
                  onClick={() => {
                    setChosen2(option);
                    const bonus = option === q.chain!.answer;
                    props.onAnswer(true, bonus ? 'ونلت مكافأة السلسلة +5' : 'صحيحة، لكن بلا مكافأة السلسلة', bonus);
                  }}
                >
                  {option}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
