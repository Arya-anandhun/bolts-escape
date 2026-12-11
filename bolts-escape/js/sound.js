// Little retro sound effects, made with code (no sound files needed).
let ctx = null;
let master = null;
let muted = false;

export function init() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume();
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}

function tone(f1, f2, dur, type = 'square', vol = 0.2, delay = 0) {
  if (!ctx) return;
  const t = ctx.currentTime + delay;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f1, t);
  o.frequency.exponentialRampToValueAtTime(f2, t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g);
  g.connect(master);
  o.start(t);
  o.stop(t + dur + 0.02);
}

export function play(name) {
  switch (name) {
    case 'jump': tone(280, 560, 0.14, 'square', 0.07); break;
    case 'double': tone(520, 1100, 0.18, 'triangle', 0.12); break;
    case 'land': tone(140, 60, 0.1, 'sine', 0.2); break;
    case 'gear': tone(988, 988, 0.07, 'sine', 0.15); tone(1480, 1480, 0.14, 'sine', 0.15, 0.07); break;
    case 'checkpoint': [523, 659, 784, 1047].forEach((f, i) => tone(f, f, 0.14, 'triangle', 0.12, i * 0.09)); break;
    case 'fall': tone(500, 90, 0.5, 'sawtooth', 0.06); break;
    case 'hurt': tone(320, 110, 0.28, 'sawtooth', 0.1); break;
    case 'stomp': tone(180, 90, 0.08, 'square', 0.12); tone(600, 1200, 0.12, 'square', 0.06, 0.05); break;
    case 'snap': tone(900, 180, 0.09, 'square', 0.07); break;
    case 'chip': [784, 988, 1175, 1568, 1976].forEach((f, i) => tone(f, f * 1.01, 0.35, 'sine', 0.09, i * 0.07)); break;
    case 'win': [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, f, 0.25, 'triangle', 0.13, i * 0.11)); break;
  }
}
