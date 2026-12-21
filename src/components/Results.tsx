import { useEffect } from 'react';
import { playSfx } from '../game/sound';

export interface ResultsSummary {
  title: string;
  score: number;
  correct: number;
  total: number;
  timeSec: number;
  stars: number;
  pointsEarned: number;
  passed: boolean;
  isReview: boolean;
  newAchievements: string[];
  unlockedNextTitle?: string;
}

export default function Results(props: {
  summary: ResultsSummary;
  hasNext: boolean;
  onRetry: () => void;
  onNext: () => void;
  onBack: () => void;
}) {
  const s = props.summary;
  useEffect(() => {
    if (s.stars > 0) {
      const timers = [0, 1, 2].slice(0, s.stars).map((i) =>
        setTimeout(() => playSfx('star'), 350 + i * 300),
      );
      return () => timers.forEach(clearTimeout);
    }
  }, [s.stars]);

  const minutes = Math.floor(s.timeSec / 60);
  const seconds = s.timeSec % 60;
  return (
    <div className="card results fade-up">
      <h2>{s.isReview ? '🔁 انتهت المراجعة' : s.passed ? '🎉 أحسنت! اجتزت المرحلة' : '🌱 محاولة طيبة — واصل!'}</h2>
      <p className="muted">{s.title}</p>

      {!s.isReview && (
        <div className="results-stars" aria-label={`${s.stars} من 3 نجوم`}>
          {[1, 2, 3].map((n) => (
            <span key={n} className={`big-star ${n <= s.stars ? 'on pop' : ''}`}
              style={{ animationDelay: `${0.3 + n * 0.3}s` }}>★</span>
          ))}
        </div>
      )}

      <div className="score-circle" style={{ ['--score' as string]: s.score }}>
        <strong>{s.score}%</strong>
      </div>

      <div className="results-grid">
        <div><span>✅ صحيحة</span><strong>{s.correct}</strong></div>
        <div><span>❌ خاطئة</span><strong>{s.total - s.correct}</strong></div>
        <div><span>⏱️ الوقت</span><strong>{minutes}:{String(seconds).padStart(2, '0')}</strong></div>
        <div><span>🪙 نقاط مكتسبة</span><strong>+{s.pointsEarned}</strong></div>
      </div>

      {!s.passed && !s.isReview && (
        <p className="muted">تحتاج 70% لاجتياز المرحلة وفتح التي بعدها. أعد المحاولة بلا عقوبة — راجع أخطاءك من صفحة المراجعة.</p>
      )}
      {s.unlockedNextTitle && (
        <p className="unlock-banner">🔓 فُتحت مرحلة جديدة: {s.unlockedNextTitle}</p>
      )}
      {s.newAchievements.length > 0 && (
        <p className="unlock-banner gold">🏆 إنجاز جديد: {s.newAchievements.join(' · ')}</p>
      )}

      <div className="results-actions">
        <button className="btn ghost" onClick={props.onRetry}>↻ إعادة المحاولة</button>
        {props.hasNext && (
          <button className="btn primary" onClick={props.onNext}>المرحلة التالية ←</button>
        )}
        <button className="btn" onClick={props.onBack}>رجوع</button>
      </div>
    </div>
  );
}
