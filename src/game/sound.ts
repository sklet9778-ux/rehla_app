/**
 * مؤثرات صوتية مولّدة بـ Web Audio فقط — لا موسيقى أبدًا.
 * لا يبدأ الصوت إلا بعد أول تفاعل من المستخدم (سياسة المتصفحات).
 */
let ctx: AudioContext | null = null;
let enabled = true;

export function setSoundEnabled(value: boolean): void {
  enabled = value;
}

function ensureContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    const AC = window.AudioContext
      || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

/** نغمة قصيرة واحدة بموجة جيبية وغلاف ناعم */
function tone(freq: number, startOffset: number, duration: number, volume = 0.12, type: OscillatorType = 'sine') {
  const ac = ensureContext();
  if (!ac) return;
  const t0 = ac.currentTime + startOffset;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  gain.gain.setValueAtTime(0, t0);
  gain.gain.linearRampToValueAtTime(volume, t0 + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
  osc.connect(gain).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + duration + 0.05);
}

export type SfxName =
  | 'tap' | 'select' | 'correct' | 'wrong' | 'unlock'
  | 'star' | 'achievement' | 'finish' | 'tick';

export function playSfx(name: SfxName): void {
  if (!enabled) return;
  switch (name) {
    case 'tap':
      tone(520, 0, 0.07, 0.06, 'triangle');
      break;
    case 'select':
      tone(660, 0, 0.09, 0.08, 'triangle');
      break;
    case 'correct':
      tone(659, 0, 0.14, 0.12);
      tone(880, 0.1, 0.2, 0.12);
      break;
    case 'wrong':
      tone(220, 0, 0.22, 0.1, 'triangle');
      tone(185, 0.12, 0.26, 0.09, 'triangle');
      break;
    case 'unlock':
      tone(523, 0, 0.14, 0.11);
      tone(659, 0.12, 0.14, 0.11);
      tone(784, 0.24, 0.26, 0.12);
      break;
    case 'star':
      tone(1047, 0, 0.16, 0.11);
      tone(1319, 0.1, 0.24, 0.11);
      break;
    case 'achievement':
      tone(523, 0, 0.16, 0.12);
      tone(659, 0.14, 0.16, 0.12);
      tone(784, 0.28, 0.16, 0.12);
      tone(1047, 0.42, 0.34, 0.13);
      break;
    case 'finish':
      tone(392, 0, 0.18, 0.11);
      tone(523, 0.16, 0.18, 0.11);
      tone(659, 0.32, 0.18, 0.11);
      tone(784, 0.48, 0.4, 0.12);
      break;
    case 'tick':
      tone(990, 0, 0.05, 0.05, 'square');
      break;
  }
}

export function vibrate(pattern: number | number[], enabledSetting: boolean): void {
  if (!enabledSetting) return;
  try {
    navigator.vibrate?.(pattern);
  } catch {
    /* غير مدعوم */
  }
}
