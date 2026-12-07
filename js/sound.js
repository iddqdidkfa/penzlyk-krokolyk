// Прості звуки, згенеровані WebAudio, — жодних файлів.
let context;
let enabled = true;

function tone(from, to, duration, { type = 'sine', delay = 0, volume = 0.12 } = {}) {
  const start = context.currentTime + delay;
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(from, start);
  oscillator.frequency.exponentialRampToValueAtTime(to, start + duration);
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
  oscillator.connect(gain).connect(context.destination);
  oscillator.start(start);
  oscillator.stop(start + duration);
}

const SOUNDS = {
  add: () => tone(520, 780, 0.07, { type: 'triangle' }),
  step: () => tone(300, 420, 0.09, { type: 'triangle' }),
  turn: () => tone(600, 450, 0.1),
  jump: () => tone(250, 900, 0.22, { type: 'square', volume: 0.05 }),
  color: () => tone(900, 300, 0.12),
  bump: () => tone(180, 50, 0.35, { type: 'sawtooth' }),
  miss: () => [330, 250].forEach((f, i) => tone(f, f * 0.9, 0.22, { delay: i * 0.2, type: 'triangle' })),
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, f, 0.25, { delay: i * 0.12, type: 'triangle' })),
};

export function setSound(value) {
  enabled = value;
}

export function play(name) {
  if (!enabled) return;
  try {
    context ??= new (window.AudioContext || window.webkitAudioContext)();
    if (context.state === 'suspended') context.resume();
    SOUNDS[name]?.();
  } catch {
    // Звук — приємність, а не обов'язок.
  }
}
