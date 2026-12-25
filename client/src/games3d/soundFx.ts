const MUTE_KEY = 'game_night_sound_muted_v1';

let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined' || isSoundMuted()) return null;
  const AC =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  if (!audioCtx) {
    audioCtx = new AC();
  }
  if (audioCtx.state === 'suspended') {
    void audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function isSoundMuted(): boolean {
  try {
    return localStorage.getItem(MUTE_KEY) === '1';
  } catch {
    return false;
  }
}

export function setSoundMuted(muted: boolean): void {
  try {
    if (muted) localStorage.setItem(MUTE_KEY, '1');
    else localStorage.removeItem(MUTE_KEY);
  } catch {
    // ignore
  }
}

function playTone(
  freq: number,
  duration: number,
  type: OscillatorType = 'triangle',
  volume = 0.08,
  delay = 0,
  endFreq?: number,
): void {
  const ctx = getCtx();
  if (!ctx) return;
  const t = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (endFreq !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), t + duration);
  }
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(volume, t + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(t);
  osc.stop(t + duration + 0.02);
}

export const sfx = {
  discDrop() {
    playTone(220, 0.11, 'sine', 0.12, 0, 95);
    playTone(340, 0.06, 'triangle', 0.06, 0.08, 160);
  },
  hop() {
    playTone(360, 0.07, 'triangle', 0.07, 0, 520);
  },
  dice() {
    for (let i = 0; i < 4; i++) {
      playTone(180 + Math.random() * 200, 0.045, 'square', 0.03, i * 0.055, 110);
    }
  },
  ladder() {
    [440, 554, 659, 880].forEach((f, i) => playTone(f, 0.14, 'triangle', 0.08, i * 0.07));
  },
  chute() {
    playTone(620, 0.42, 'sawtooth', 0.045, 0, 140);
  },
  cash() {
    playTone(880, 0.09, 'sine', 0.08, 0);
    playTone(1174, 0.18, 'sine', 0.08, 0.07);
  },
  build() {
    playTone(190, 0.09, 'triangle', 0.12, 0, 120);
    playTone(392, 0.12, 'triangle', 0.06, 0.06);
  },
  victory() {
    [523, 659, 784, 1046].forEach((f, i) => playTone(f, 0.28, 'triangle', 0.09, i * 0.1));
  },
};
