import { useMemo, useRef, useState } from 'react';
import type { GameState, Question } from '../types';
import { SECTIONS } from '../data/sections';
import { allQuestions, questionMap } from '../data/questions';
import {
  ACHIEVEMENTS, levelForPoints, overallProgress, pointsToNextLevel, shuffle,
} from '../game/logic';
import { makeBackup, validateBackup, validateQuestionBank } from '../game/store';
import { playSfx } from '../game/sound';
import { Hud } from './Home';

export const AVATARS = ['🌙', '⭐', '🕌', '📿', '🌿', '🕯️', '🧭', '📖', '🌸', '✒️'];

function download(filename: string, text: string) {
  const blob = new Blob([text], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

async function readJsonFile(file: File): Promise<unknown> {
  const text = await file.text();
  return JSON.parse(text);
}

// ================= الإنجازات =================
export function AchievementsPage({ state }: { state: GameState }) {
  const earned = state.achievements.length;
  return (
    <div className="fade-up">
      <h2 className="page-title">🏆 الإنجازات</h2>
      <p className="muted">حققت {earned} من {ACHIEVEMENTS.length} إنجازات. واصل الرحلة!</p>
      <div className="achievements-grid">
        {ACHIEVEMENTS.map((a) => {
          const got = state.achievements.includes(a.id);
          return (
            <div key={a.id} className={`achievement card ${got ? 'earned' : 'locked'}`}>
              <span className="achievement-icon">{got ? a.icon : '🔒'}</span>
              <strong>{a.title}</strong>
              <span className="muted small">{a.description}</span>
              {got && <span className="badge">تم ✓</span>}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ================= المراجعة =================
export function ReviewPage(props: {
  state: GameState;
  onStartReview: (title: string, questions: Question[]) => void;
  onToast: (message: string) => void;
}) {
  const { state } = props;
  const byId = useMemo(() => questionMap(state.customQuestions), [state.customQuestions]);
  const [sectionId, setSectionId] = useState('quran');

  const mistakeQuestions = Object.entries(state.mistakes)
    .filter(([, count]) => count > 0)
    .sort((a, b) => b[1] - a[1])
    .map(([id]) => byId.get(id))
    .filter((q): q is Question => !!q && q.status === 'approved');
  const savedQuestions = state.saved
    .map((id) => byId.get(id))
    .filter((q): q is Question => !!q && q.status === 'approved');
  const completedStageIds = new Set(
    Object.entries(state.progress).filter(([, p]) => p.completed).map(([id]) => id),
  );
  const completedQuestions = allQuestions(state.customQuestions).filter(
    (q) => q.status === 'approved' && completedStageIds.has(q.stageId),
  );
  const section = SECTIONS.find((s) => s.id === sectionId);
  const sectionQuestions = completedQuestions.filter((q) => q.sectionId === sectionId);

  function start(title: string, pool: Question[]) {
    if (pool.length === 0) {
      props.onToast('لا توجد أسئلة هنا بعد — أكمل مرحلة أولًا أو احفظ بعض الأسئلة.');
      return;
    }
    playSfx('select');
    props.onStartReview(title, shuffle(pool).slice(0, 10));
  }

  return (
    <div className="fade-up">
      <h2 className="page-title">🔁 المراجعة</h2>
      <p className="muted">راجعت {state.reviewAnswered} سؤالًا حتى الآن. التكرار مفتاح الإتقان.</p>

      <div className="card review-card">
        <h3>❌ أخطائي ({mistakeQuestions.length})</h3>
        <p className="muted small">الأسئلة التي أخطأت فيها، مرتبة من الأكثر خطأ. تختفي من هنا حين تجيب عنها صحيحة في المراجعة.</p>
        <button className="btn primary" disabled={!mistakeQuestions.length}
          onClick={() => start('مراجعة الأخطاء', mistakeQuestions)}>
          ابدأ مراجعة الأخطاء
        </button>
      </div>

      <div className="card review-card">
        <h3>🔖 الأسئلة المحفوظة ({savedQuestions.length})</h3>
        <p className="muted small">أسئلة حفظتها أثناء اللعب لترجع إليها.</p>
        <button className="btn primary" disabled={!savedQuestions.length}
          onClick={() => start('الأسئلة المحفوظة', savedQuestions)}>
          ابدأ مراجعة المحفوظة
        </button>
      </div>

      <div className="card review-card">
        <h3>🎲 عشوائي من المراحل المكتملة ({completedQuestions.length} سؤالًا)</h3>
        <p className="muted small">عشرة أسئلة عشوائية من كل المراحل التي اجتزتها.</p>
        <button className="btn primary" disabled={!completedQuestions.length}
          onClick={() => start('مراجعة عشوائية', completedQuestions)}>
          ابدأ المراجعة العشوائية
        </button>
      </div>

      <div className="card review-card">
        <h3>📚 اختبار شامل لقسم</h3>
        <p className="muted small">أسئلة من المراحل المكتملة في القسم الذي تختاره.</p>
        <select
          className="select"
          value={sectionId}
          onChange={(e) => setSectionId(e.target.value)}
          aria-label="اختر القسم"
        >
          {SECTIONS.map((s) => (
            <option key={s.id} value={s.id}>{s.icon} {s.title} — {s.region}</option>
          ))}
        </select>
        <button className="btn primary" disabled={!sectionQuestions.length}
          onClick={() => start(`شامل ${section?.title ?? ''}`, sectionQuestions)}>
          ابدأ الشامل ({sectionQuestions.length} سؤالًا متاحًا)
        </button>
        {!sectionQuestions.length && (
          <p className="muted small">اجتز مرحلة في هذا القسم أولًا لتفتح اختباره الشامل.</p>
        )}
      </div>
    </div>
  );
}

// ================= الملف الشخصي =================
export function ProfilePage(props: {
  state: GameState;
  onChange: (state: GameState) => void;
  onOpenSettings: () => void;
}) {
  const { state } = props;
  const overall = overallProgress(SECTIONS, state.progress);
  const level = levelForPoints(state.points);
  const next = pointsToNextLevel(state.points);
  return (
    <div className="fade-up">
      <h2 className="page-title">👤 ملفي في الرحلة</h2>
      <div className="card">
        <div className="profile-head">
          <span className="profile-avatar">{state.profile.avatar}</span>
          <div>
            <strong>{state.profile.name || 'رحّالة العلم'}</strong>
            <p className="muted small">المستوى {level} · {state.points} نقطة</p>
          </div>
        </div>
        <div className="progress-track big">
          <div className="progress-fill" style={{ width: `${Math.round((next.current / next.needed) * 100)}%` }} />
        </div>
        <p className="muted small">{next.current} من {next.needed} نقطة نحو المستوى {level + 1}</p>
        <Hud state={state} />
        <div className="results-grid">
          <div><span>🧭 مراحل مكتملة</span><strong>{overall.completed}/{overall.total}</strong></div>
          <div><span>⭐ النجوم</span><strong>{overall.stars}</strong></div>
          <div><span>🏆 الإنجازات</span><strong>{state.achievements.length}/{ACHIEVEMENTS.length}</strong></div>
          <div><span>🔁 أسئلة مراجعة</span><strong>{state.reviewAnswered}</strong></div>
        </div>
      </div>

      <div className="card">
        <h3>اسمك</h3>
        <input
          className="text-input"
          value={state.profile.name}
          placeholder="اكتب اسمك هنا"
          maxLength={30}
          onChange={(e) =>
            props.onChange({ ...state, profile: { ...state.profile, name: e.target.value } })
          }
        />
        <h3>اختر رمزك</h3>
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
        <button className="btn" onClick={props.onOpenSettings}>⚙️ الإعدادات والنسخ الاحتياطي</button>
      </div>
    </div>
  );
}

// ================= الإعدادات =================
export function SettingsPage(props: {
  state: GameState;
  onChange: (state: GameState) => void;
  onToast: (message: string) => void;
  onReset: () => void;
}) {
  const { state } = props;
  const backupInput = useRef<HTMLInputElement>(null);
  const bankInput = useRef<HTMLInputElement>(null);
  const pending = state.customQuestions.filter((q) => q.status === 'pending');
  const rejected = state.customQuestions.filter((q) => q.status === 'rejected');

  function setSettings(patch: Partial<GameState['settings']>) {
    playSfx('tap');
    props.onChange({ ...state, settings: { ...state.settings, ...patch } });
  }

  async function importBackup(file: File) {
    try {
      const result = validateBackup(await readJsonFile(file));
      if (!result.ok) {
        props.onToast(`⚠️ لم يُستورد الملف: ${result.error}`);
        return;
      }
      props.onChange(result.state);
      playSfx('achievement');
      props.onToast('✅ تم استيراد النسخة الاحتياطية بنجاح.');
    } catch {
      props.onToast('⚠️ الملف ليس JSON صالحًا.');
    }
  }

  async function importBank(file: File) {
    try {
      const result = validateQuestionBank(await readJsonFile(file));
      if (!result.ok) {
        props.onToast(`⚠️ لم يُستورد بنك الأسئلة: ${result.error}`);
        return;
      }
      const merged = new Map(state.customQuestions.map((q) => [q.id, q]));
      for (const q of result.questions) merged.set(q.id, q);
      props.onChange({ ...state, customQuestions: [...merged.values()] });
      const pendingCount = result.questions.filter((q) => q.status === 'pending').length;
      playSfx('achievement');
      props.onToast(
        `✅ استُورد ${result.questions.length} سؤالًا` +
        (pendingCount ? `، منها ${pendingCount} بانتظار المراجعة أدناه.` : '.'),
      );
    } catch {
      props.onToast('⚠️ الملف ليس JSON صالحًا.');
    }
  }

  function setQuestionStatus(id: string, status: Question['status']) {
    playSfx(status === 'approved' ? 'correct' : 'tap');
    props.onChange({
      ...state,
      customQuestions: state.customQuestions.map((q) =>
        q.id === id ? { ...q, status } : q,
      ),
    });
  }

  return (
    <div className="fade-up">
      <h2 className="page-title">⚙️ الإعدادات</h2>

      <div className="card">
        <h3>التجربة</h3>
        <ToggleRow label="🔊 المؤثرات الصوتية (بلا موسيقى أبدًا)"
          value={state.settings.sound} onChange={(v) => setSettings({ sound: v })} />
        <ToggleRow label="📳 الاهتزاز عند الإجابة"
          value={state.settings.vibration} onChange={(v) => setSettings({ vibration: v })} />
        <div className="setting-row">
          <span>🎨 المظهر</span>
          <div className="segmented">
            <button className={state.settings.theme === 'light' ? 'active' : ''}
              onClick={() => setSettings({ theme: 'light' })}>☀️ فاتح</button>
            <button className={state.settings.theme === 'dark' ? 'active' : ''}
              onClick={() => setSettings({ theme: 'dark' })}>🌙 داكن</button>
          </div>
        </div>
        <div className="setting-row">
          <span>🔤 حجم الخط</span>
          <div className="segmented">
            {([['small', 'صغير'], ['medium', 'متوسط'], ['large', 'كبير']] as const).map(([value, label]) => (
              <button key={value} className={state.settings.fontSize === value ? 'active' : ''}
                onClick={() => setSettings({ fontSize: value })}>{label}</button>
            ))}
          </div>
        </div>
      </div>

      <div className="card">
        <h3>💾 النسخة الاحتياطية</h3>
        <p className="muted small">احفظ تقدمك ونقاطك وإعداداتك في ملف JSON، واستورده على أي جهاز.</p>
        <div className="row-actions">
          <button className="btn primary"
            onClick={() => { download('rihla-backup.json', makeBackup(state)); props.onToast('تم تنزيل النسخة الاحتياطية.'); }}>
            ⬇️ تصدير النسخة الاحتياطية
          </button>
          <button className="btn" onClick={() => backupInput.current?.click()}>
            ⬆️ استيراد نسخة احتياطية
          </button>
          <input ref={backupInput} type="file" accept="application/json,.json" hidden
            onChange={(e) => { const f = e.target.files?.[0]; if (f) void importBackup(f); e.target.value = ''; }} />
        </div>
      </div>

      <div className="card">
        <h3>🗂️ بنك الأسئلة</h3>
        <p className="muted small">
          صدّر كل الأسئلة أو استورد أسئلة جديدة بصيغة JSON. الأسئلة المستوردة بحالة
          «قيد المراجعة» لا تظهر في اللعب حتى تعتمدها من هنا — حماية لدقة المحتوى.
        </p>
        <div className="row-actions">
          <button className="btn primary"
            onClick={() => {
              download('rihla-question-bank.json',
                JSON.stringify({ app: 'rihla', questions: allQuestions(state.customQuestions) }, null, 2));
              props.onToast('تم تنزيل بنك الأسئلة.');
            }}>
            ⬇️ تصدير بنك الأسئلة
          </button>
          <button className="btn" onClick={() => bankInput.current?.click()}>
            ⬆️ استيراد بنك أسئلة
          </button>
          <input ref={bankInput} type="file" accept="application/json,.json" hidden
            onChange={(e) => { const f = e.target.files?.[0]; if (f) void importBank(f); e.target.value = ''; }} />
        </div>
        <p className="muted small">
          أسئلة مستوردة: {state.customQuestions.length} ·
          بانتظار المراجعة: {pending.length} · مرفوضة: {rejected.length}
        </p>
        {pending.length > 0 && (
          <div className="pending-list">
            <h4>🕵️ بانتظار المراجعة</h4>
            {pending.map((q) => (
              <div key={q.id} className="pending-item">
                <p><strong>{q.prompt}</strong></p>
                <p className="muted small">
                  القسم: {q.sectionId} · المرحلة: {q.stageId} · الإجابة: {q.answer} · المصدر: {q.source}
                </p>
                <div className="row-actions">
                  <button className="btn primary" onClick={() => setQuestionStatus(q.id, 'approved')}>اعتماد ✓</button>
                  <button className="btn ghost" onClick={() => setQuestionStatus(q.id, 'rejected')}>رفض ✗</button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="card danger-zone">
        <h3>⚠️ منطقة الخطر</h3>
        <p className="muted small">تصفير كل التقدم والنقاط والإنجازات. لا يمكن التراجع — صدّر نسخة احتياطية أولًا إن أردت.</p>
        <button
          className="btn danger"
          onClick={() => {
            if (window.confirm('هل أنت متأكد من تصفير كل تقدمك في الرحلة؟')) props.onReset();
          }}
        >
          تصفير التقدم
        </button>
      </div>

      <p className="muted small center">
        رِحْلَة | RIHLA — يعمل دون اتصال بعد أول زيارة، وبياناتك محفوظة على جهازك فقط.
      </p>
    </div>
  );
}

function ToggleRow(props: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="toggle-row">
      <span>{props.label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={props.value}
        className={`switch ${props.value ? 'on' : ''}`}
        onClick={() => props.onChange(!props.value)}
      >
        <span className="knob" />
      </button>
    </div>
  );
}
