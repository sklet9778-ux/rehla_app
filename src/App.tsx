import { useEffect, useMemo, useRef, useState } from 'react';
import type { GameState, Question } from './types';
import { SECTIONS, findSection, findStage } from './data/sections';
import { allQuestions, questionsForStage } from './data/questions';
import {
  ACHIEVEMENTS, QUESTIONS_PER_STAGE, adaptDifficulty, isStageUnlocked,
  newlyEarnedAchievements, pointsForRound, scorePercent, selectQuestions,
  shuffle, starsForScore,
} from './game/logic';
import { defaultState, loadState, saveState } from './game/store';
import { playSfx, setSoundEnabled } from './game/sound';
import Home from './components/Home';
import SectionPage from './components/SectionPage';
import Quiz, { QuizIntro, type QuizResult } from './components/Quiz';
import Results, { type ResultsSummary } from './components/Results';
import {
  AchievementsPage, ProfilePage, ReviewPage, SettingsPage, AVATARS,
} from './components/MorePages';
import { Logo } from './components/Scenery';

type View =
  | { name: 'home' }
  | { name: 'section'; sectionId: string }
  | { name: 'intro'; sectionId: string; stageId: string }
  | { name: 'quiz' }
  | { name: 'results' }
  | { name: 'achievements' }
  | { name: 'review' }
  | { name: 'profile' }
  | { name: 'settings' };

interface Session {
  kind: 'stage' | 'review';
  title: string;
  subtitle?: string;
  sectionId?: string;
  stageId?: string;
  questions: Question[];
  timed: boolean;
}

export default function App() {
  const [state, setState] = useState<GameState>(() => loadState());
  const [view, setView] = useState<View>({ name: 'home' });
  const [session, setSession] = useState<Session | null>(null);
  const [summary, setSummary] = useState<ResultsSummary | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<number | undefined>(undefined);

  useEffect(() => { saveState(state); }, [state]);
  useEffect(() => {
    document.documentElement.dataset.theme = state.settings.theme;
    document.documentElement.dataset.font = state.settings.fontSize;
    setSoundEnabled(state.settings.sound);
  }, [state.settings]);
  useEffect(() => { window.scrollTo({ top: 0 }); }, [view]);

  const questionCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const q of allQuestions(state.customQuestions)) {
      if (q.status === 'approved') counts[q.stageId] = (counts[q.stageId] ?? 0) + 1;
    }
    return counts;
  }, [state.customQuestions]);

  function showToast(message: string) {
    setToast(message);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 4200);
  }

  function toggleSave(questionId: string) {
    setState((s) => ({
      ...s,
      saved: s.saved.includes(questionId)
        ? s.saved.filter((id) => id !== questionId)
        : [...s.saved, questionId],
    }));
  }

  function startStage(sectionId: string, stageId: string, timed: boolean) {
    const section = findSection(sectionId);
    const stage = findStage(sectionId, stageId);
    if (!section || !stage) return;
    const pool = questionsForStage(stageId, state.customQuestions);
    const questions = selectQuestions(
      pool, QUESTIONS_PER_STAGE, state.difficulty[sectionId] ?? 1,
    );
    setSession({
      kind: 'stage',
      title: `${section.icon} ${stage.track ? `${stage.track} — ` : ''}${stage.title}`,
      subtitle: `${section.region} · ${section.title}`,
      sectionId, stageId, questions, timed,
    });
    setView({ name: 'quiz' });
  }

  function startReview(title: string, questions: Question[]) {
    setSession({ kind: 'review', title: `🔁 ${title}`, questions, timed: false });
    setView({ name: 'quiz' });
  }

  /** المرحلة التالية في التسلسل نفسه (داخل المسار للمتون) */
  function nextStageOf(sectionId: string, stageId: string) {
    const section = findSection(sectionId);
    if (!section) return undefined;
    const idx = section.stages.findIndex((s) => s.id === stageId);
    const current = section.stages[idx];
    return section.stages
      .slice(idx + 1)
      .find((s) => (s.track ?? '') === (current.track ?? ''));
  }

  function applyAnswers(
    base: GameState, session: Session, result: QuizResult,
  ): GameState {
    const mistakes = { ...base.mistakes };
    for (const a of result.answers) {
      if (a.correct) delete mistakes[a.questionId];
      else mistakes[a.questionId] = (mistakes[a.questionId] ?? 0) + 1;
    }
    const questionById = new Map(session.questions.map((q) => [q.id, q]));
    return {
      ...base,
      mistakes,
      log: [
        ...base.log,
        ...result.answers.map((a) => ({
          questionId: a.questionId,
          sectionId: questionById.get(a.questionId)?.sectionId ?? session.sectionId ?? '',
          stageId: questionById.get(a.questionId)?.stageId ?? session.stageId ?? '',
          correct: a.correct,
          at: Date.now(),
        })),
      ].slice(-500),
    };
  }

  function finishQuiz(result: QuizResult) {
    if (!session) return;
    const score = scorePercent(result.correct, result.total);
    const stars = starsForScore(score);
    const passed = score >= 70;

    if (session.kind === 'review') {
      const pointsEarned = result.correct * 5 + result.chainBonuses * 5;
      let next = applyAnswers(state, session, result);
      next = {
        ...next,
        points: next.points + pointsEarned,
        reviewAnswered: next.reviewAnswered + result.total,
      };
      const earned = newlyEarnedAchievements(next, SECTIONS);
      next = { ...next, achievements: [...next.achievements, ...earned] };
      setState(next);
      if (earned.length) playSfx('achievement');
      setSummary({
        title: session.title, score, correct: result.correct, total: result.total,
        timeSec: result.timeSec, stars, pointsEarned, passed,
        isReview: true,
        newAchievements: earned.map((id) => ACHIEVEMENTS.find((a) => a.id === id)?.title ?? id),
      });
      setView({ name: 'results' });
      return;
    }

    const { sectionId, stageId } = session as Required<Pick<Session, 'sectionId' | 'stageId'>> & Session;
    const section = findSection(sectionId)!;
    const prevProgress = state.progress[stageId];
    const firstPass = passed && !prevProgress?.completed;
    const pointsEarned = pointsForRound({
      correct: result.correct,
      chainBonuses: result.chainBonuses,
      timedBonuses: result.timedBonuses,
      passed, firstPass,
    });
    const nextStage = nextStageOf(sectionId, stageId);
    const wasNextUnlocked = nextStage
      ? isStageUnlocked(section, nextStage.id, state.progress)
      : false;

    let next = applyAnswers(state, session, result);
    next = {
      ...next,
      points: next.points + pointsEarned,
      progress: {
        ...next.progress,
        [stageId]: {
          completed: (prevProgress?.completed ?? false) || passed,
          best: Math.max(prevProgress?.best ?? 0, score),
          stars: Math.max(prevProgress?.stars ?? 0, stars),
          attempts: (prevProgress?.attempts ?? 0) + 1,
        },
      },
      difficulty: {
        ...next.difficulty,
        [sectionId]: adaptDifficulty(next.difficulty[sectionId] ?? 1, score),
      },
    };
    const earned = newlyEarnedAchievements(next, SECTIONS);
    next = { ...next, achievements: [...next.achievements, ...earned] };
    setState(next);
    if (earned.length) playSfx('achievement');
    else if (firstPass && nextStage) playSfx('unlock');

    setSummary({
      title: session.title, score, correct: result.correct, total: result.total,
      timeSec: result.timeSec, stars, pointsEarned, passed,
      isReview: false,
      newAchievements: earned.map((id) => ACHIEVEMENTS.find((a) => a.id === id)?.title ?? id),
      unlockedNextTitle:
        passed && nextStage && !wasNextUnlocked && (questionCounts[nextStage.id] ?? 0) > 0
          ? nextStage.title
          : undefined,
    });
    setView({ name: 'results' });
  }

  const nextStage = session?.kind === 'stage' && session.sectionId && session.stageId
    ? nextStageOf(session.sectionId, session.stageId)
    : undefined;
  const hasNext = !!(
    nextStage && summary?.passed && (questionCounts[nextStage.id] ?? 0) > 0
  );

  if (!state.onboarded) {
    return (
      <div className="app-shell">
        <Welcome
          state={state}
          onChange={setState}
          onStart={() => {
            playSfx('unlock');
            setState((s) => ({ ...s, onboarded: true }));
          }}
        />
        {toast && <div className="toast">{toast}</div>}
      </div>
    );
  }

  return (
    <div className="app-shell">
      <main className="app-main">
        {view.name === 'home' && (
          <Home state={state} onOpenSection={(sectionId) => setView({ name: 'section', sectionId })} />
        )}
        {view.name === 'section' && (() => {
          const section = findSection(view.sectionId);
          if (!section) return null;
          return (
            <SectionPage
              section={section}
              state={state}
              questionCounts={questionCounts}
              onBack={() => setView({ name: 'home' })}
              onOpenStage={(stageId) => setView({ name: 'intro', sectionId: section.id, stageId })}
              onLocked={showToast}
            />
          );
        })()}
        {view.name === 'intro' && (() => {
          const section = findSection(view.sectionId);
          const stage = findStage(view.sectionId, view.stageId);
          if (!section || !stage) return null;
          const prog = state.progress[stage.id];
          return (
            <QuizIntro
              title={`${section.icon} ${stage.track ? `${stage.track} — ` : ''}${stage.title}`}
              subtitle={stage.subtitle ?? `${section.region} · ${section.title}`}
              questionCount={Math.min(QUESTIONS_PER_STAGE, questionCounts[stage.id] ?? 0)}
              best={prog?.best}
              stars={prog?.stars}
              onStart={(timed) => startStage(section.id, stage.id, timed)}
              onBack={() => setView({ name: 'section', sectionId: section.id })}
            />
          );
        })()}
        {view.name === 'quiz' && session && (
          <Quiz
            title={session.title}
            subtitle={session.subtitle}
            questions={session.questions}
            timed={session.timed}
            vibration={state.settings.vibration}
            savedIds={state.saved}
            onToggleSave={toggleSave}
            onFinish={finishQuiz}
            onExit={() =>
              setView(
                session.kind === 'stage' && session.sectionId
                  ? { name: 'section', sectionId: session.sectionId }
                  : { name: 'review' },
              )
            }
          />
        )}
        {view.name === 'results' && summary && session && (
          <Results
            summary={summary}
            hasNext={hasNext}
            onRetry={() => {
              if (session.kind === 'stage' && session.sectionId && session.stageId) {
                startStage(session.sectionId, session.stageId, session.timed);
              } else {
                startReview(session.title.replace('🔁 ', ''), shuffle(session.questions));
              }
            }}
            onNext={() => {
              if (nextStage && session.sectionId) {
                setView({ name: 'intro', sectionId: session.sectionId, stageId: nextStage.id });
              }
            }}
            onBack={() =>
              setView(
                session.kind === 'stage' && session.sectionId
                  ? { name: 'section', sectionId: session.sectionId }
                  : { name: 'review' },
              )
            }
          />
        )}
        {view.name === 'achievements' && <AchievementsPage state={state} />}
        {view.name === 'review' && (
          <ReviewPage state={state} onStartReview={startReview} onToast={showToast} />
        )}
        {view.name === 'profile' && (
          <ProfilePage
            state={state}
            onChange={setState}
            onOpenSettings={() => setView({ name: 'settings' })}
          />
        )}
        {view.name === 'settings' && (
          <SettingsPage
            state={state}
            onChange={setState}
            onToast={showToast}
            onReset={() => {
              setState({ ...defaultState(), onboarded: true, settings: state.settings });
              setView({ name: 'home' });
              showToast('تم تصفير التقدم. بداية جديدة موفقة 🌱');
            }}
          />
        )}
      </main>

      {view.name !== 'quiz' && (
        <nav className="bottom-nav" aria-label="التنقل الرئيسي">
          {([
            ['home', '🗺️', 'الخريطة'],
            ['review', '🔁', 'المراجعة'],
            ['achievements', '🏆', 'الإنجازات'],
            ['profile', '👤', 'ملفي'],
            ['settings', '⚙️', 'الإعدادات'],
          ] as const).map(([name, icon, label]) => (
            <button
              key={name}
              className={view.name === name || (name === 'home' && (view.name === 'section' || view.name === 'intro')) ? 'active' : ''}
              onClick={() => { playSfx('tap'); setView({ name } as View); }}
            >
              <span>{icon}</span>
              <small>{label}</small>
            </button>
          ))}
        </nav>
      )}
      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}

function Welcome(props: {
  state: GameState;
  onChange: (state: GameState) => void;
  onStart: () => void;
}) {
  const { state } = props;
  return (
    <div className="welcome fade-up">
      <div className="welcome-logo"><Logo size={128} /></div>
      <h1 className="app-title big">رِحْلَة</h1>
      <p className="latin welcome-latin">R I H L A</p>
      <p className="welcome-text">
        مغامرة في طلب العلم: بوابة النور للقرآن، وحديقة السنة للحديث، ومكتبة العلوم
        للمتون، وسبع مناطق أخرى… كلها مفتوحة أمامك من أول خطوة.
      </p>
      <label className="welcome-label">
        ما اسمك يا رحّالة العلم؟
        <input
          className="text-input"
          value={state.profile.name}
          placeholder="اكتب اسمك (اختياري)"
          maxLength={30}
          onChange={(e) =>
            props.onChange({ ...state, profile: { ...state.profile, name: e.target.value } })
          }
        />
      </label>
      <p className="welcome-label">اختر رمزك</p>
      <div className="avatar-picker">
        {AVATARS.map((avatar) => (
          <button
            key={avatar}
            className={`avatar-option ${state.profile.avatar === avatar ? 'selected' : ''}`}
            onClick={() => {
              playSfx('select');
              props.onChange({ ...state, profile: { ...state.profile, avatar } });
            }}
            aria-label={`رمز ${avatar}`}
          >
            {avatar}
          </button>
        ))}
      </div>
      <button className="btn primary big welcome-start" onClick={props.onStart}>
        ابدأ الرحلة 🧭
      </button>
      <p className="muted small">بلا موسيقى · يعمل دون اتصال · تقدمك محفوظ على جهازك</p>
    </div>
  );
}
