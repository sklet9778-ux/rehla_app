import type { GameState } from '../types';
import { SECTIONS } from '../data/sections';
import { levelForPoints, overallProgress, sectionProgress } from '../game/logic';
import { playSfx } from '../game/sound';
import { Logo, RegionScene } from './Scenery';

export function Hud({ state }: { state: GameState }) {
  const overall = overallProgress(SECTIONS, state.progress);
  return (
    <div className="hud">
      <span className="hud-chip" title="المستوى">🏅 مستوى {levelForPoints(state.points)}</span>
      <span className="hud-chip" title="النقاط">🪙 {state.points}</span>
      <span className="hud-chip" title="النجوم">⭐ {overall.stars}</span>
      <span className="hud-chip" title="نسبة الإنجاز الكلية">🧭 {overall.percent}%</span>
    </div>
  );
}

export default function Home(props: {
  state: GameState;
  onOpenSection: (sectionId: string) => void;
}) {
  const { state } = props;
  const overall = overallProgress(SECTIONS, state.progress);
  return (
    <div className="fade-up">
      <header className="home-header">
        <Logo size={76} />
        <div>
          <h1 className="app-title">رِحْلَة <span className="latin">RIHLA</span></h1>
          <p className="muted">
            {state.profile.name
              ? `أهلًا بك يا ${state.profile.name} ${state.profile.avatar} — واصل رحلتك!`
              : 'رحلة مغامرات في طلب العلم الشرعي واللغة العربية'}
          </p>
        </div>
      </header>
      <Hud state={state} />
      <div className="overall-card card">
        <div className="overall-row">
          <span>🗺️ تقدم الرحلة الكلي</span>
          <strong>{overall.completed} من {overall.total} مرحلة ({overall.percent}%)</strong>
        </div>
        <div className="progress-track big">
          <div className="progress-fill" style={{ width: `${overall.percent}%` }} />
        </div>
        <p className="muted small">كل الأقسام العشرة مفتوحة من البداية — اختر منطقتك وابدأ من أي مكان.</p>
      </div>

      <h2 className="map-title">🗺️ خريطة المغامرة</h2>
      <div className="adventure-map">
        <svg className="map-path" viewBox="0 0 100 1000" preserveAspectRatio="none" aria-hidden="true">
          <path
            d="M50 10 C90 90 10 160 50 240 C90 320 10 390 50 470 C90 550 10 620 50 700 C90 780 10 850 50 930 L50 990"
            fill="none" stroke="var(--gold)" strokeWidth="2.5"
            strokeDasharray="1 7" strokeLinecap="round" opacity="0.75"
          />
        </svg>
        {SECTIONS.map((section, i) => {
          const p = sectionProgress(section, state.progress);
          return (
            <button
              key={section.id}
              className={`station ${i % 2 === 0 ? 'side-a' : 'side-b'}`}
              onClick={() => { playSfx('tap'); props.onOpenSection(section.id); }}
            >
              <RegionScene index={i} color={section.color} />
              <span className="station-body">
                <span className="station-region" style={{ color: section.color }}>
                  {section.icon} {section.region}
                </span>
                <span className="station-title">{section.title}</span>
                <span className="progress-track">
                  <span className="progress-fill" style={{ width: `${p.percent}%`, background: section.color }} />
                </span>
                <span className="muted small">
                  {p.completed}/{p.total} مرحلة · ⭐ {p.stars}
                  {p.percent === 100 ? ' · اكتملت المنطقة 🏆' : ''}
                </span>
              </span>
              <span className="station-node" style={{ background: section.color }}>{i + 1}</span>
            </button>
          );
        })}
        <div className="map-end">🏁 نهاية الرحلة… وبداية رحلة أطول في طلب العلم</div>
      </div>
    </div>
  );
}
