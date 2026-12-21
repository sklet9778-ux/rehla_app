import type { GameState, Section } from '../types';
import { isStageUnlocked, sectionProgress } from '../game/logic';
import { playSfx } from '../game/sound';
import { RegionScene } from './Scenery';
import { SECTIONS } from '../data/sections';

export default function SectionPage(props: {
  section: Section;
  state: GameState;
  questionCounts: Record<string, number>;
  onBack: () => void;
  onOpenStage: (stageId: string) => void;
  onLocked: (message: string) => void;
}) {
  const { section, state } = props;
  const index = SECTIONS.findIndex((s) => s.id === section.id);
  const p = sectionProgress(section, state.progress);
  const difficulty = state.difficulty[section.id] ?? 1;
  let lastTrack: string | undefined;

  return (
    <div className="fade-up">
      <button className="back-btn" onClick={props.onBack}>→ خريطة المغامرة</button>
      <div className="section-banner card">
        <RegionScene index={index} color={section.color} />
        <h2 style={{ color: section.color }}>{section.icon} {section.region}</h2>
        <p className="station-title">{section.title}</p>
        <p className="muted">{section.description}</p>
        <div className="progress-track big">
          <div className="progress-fill" style={{ width: `${p.percent}%`, background: section.color }} />
        </div>
        <p className="muted small">
          أنجزت {p.completed} من {p.total} مرحلة ({p.percent}%) · ⭐ {p.stars} ·
          مستوى الصعوبة التكيفي: {difficulty.toFixed(1)} من 3
        </p>
      </div>

      <div className="stage-trail">
        {section.stages.map((stage, i) => {
          const unlocked = isStageUnlocked(section, stage.id, state.progress);
          const count = props.questionCounts[stage.id] ?? 0;
          const ready = count > 0;
          const prog = state.progress[stage.id];
          const showTrack = stage.track && stage.track !== lastTrack;
          lastTrack = stage.track;
          return (
            <div key={stage.id}>
              {showTrack && <h3 className="track-title">📚 متن: {stage.track}</h3>}
              <button
                className={`stage-node ${i % 2 === 0 ? 'side-a' : 'side-b'} ${unlocked ? '' : 'locked'} ${prog?.completed ? 'done' : ''}`}
                onClick={() => {
                  if (!unlocked) {
                    playSfx('wrong');
                    props.onLocked('🔒 هذه المرحلة مقفلة — اجتز المرحلة السابقة بنسبة 70% فأكثر لفتحها.');
                  } else if (!ready) {
                    playSfx('tap');
                    props.onLocked('🚧 هذه المرحلة قيد الإعداد — أسئلتها تُكتب وتُراجع بعناية قبل نشرها.');
                  } else {
                    playSfx('tap');
                    props.onOpenStage(stage.id);
                  }
                }}
              >
                <span className="stage-circle" style={unlocked ? { background: section.color } : undefined}>
                  {!unlocked ? '🔒' : prog?.completed ? '✓' : i + 1}
                </span>
                <span className="stage-body">
                  <span className="stage-name">{stage.title}</span>
                  {stage.subtitle && <span className="muted small">{stage.subtitle}</span>}
                  <span className="muted small">
                    {!ready
                      ? '🚧 قيد الإعداد'
                      : prog
                        ? `أفضل نتيجة ${prog.best}% · المحاولات ${prog.attempts}`
                        : `${count} سؤالًا في بنك المرحلة`}
                  </span>
                </span>
                <span className="stage-stars" aria-label={`${prog?.stars ?? 0} نجوم`}>
                  {[1, 2, 3].map((n) => (
                    <span key={n} className={n <= (prog?.stars ?? 0) ? 'star on' : 'star'}>★</span>
                  ))}
                </span>
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
