// Sound effects, made with code (no sound files needed): game sounds, footsteps, splashes,
// an echo (reverb) that changes per level, and background ambience (wind, birds, river, temple drips).
let ctx = null;
let master = null;
let bus = null;        // every sound goes here: straight to the speakers AND into the echo
let echoSend = null;   // how much goes into the echo
let echo = null;       // the echo itself (a convolver)
let noiseBuf = null;
let muted = false;
let pendingReverb = null;
let ambienceKind = null;
let amb = null;        // looping ambience sounds

export function init() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
    bus = ctx.createGain();
    bus.connect(master);
    echoSend = ctx.createGain();
    echoSend.gain.value = 0.1;
    echo = ctx.createConvolver();
    bus.connect(echoSend);
    echoSend.connect(echo);
    echo.connect(master);
    // one second of random hiss: the raw material for footsteps, wind, splashes, water
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    setReverb(...(pendingReverb ?? [0.1, 1.2]));
    if (ambienceKind) startAmbience(ambienceKind);
  }
  if (ctx.state === 'suspended') ctx.resume();
}

export function isMuted() { return muted; }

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
  g.connect(bus);
  o.start(t);
  o.stop(t + dur + 0.02);
}

// A burst of filtered hiss. filter: 'lowpass' (soft, dull), 'bandpass' (clicky), 'highpass' (hissy)
function noise(dur, filter, f1, f2 = f1, vol = 0.2, q = 1, delay = 0, dest = null) {
  if (!ctx) return;
  const t = ctx.currentTime + delay;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  src.playbackRate.value = 0.8 + Math.random() * 0.4;
  const f = ctx.createBiquadFilter();
  f.type = filter;
  f.Q.value = q;
  f.frequency.setValueAtTime(f1, t);
  f.frequency.exponentialRampToValueAtTime(f2, t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.01, dur * 0.2));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f); f.connect(g); g.connect(dest ?? bus);
  src.start(t, Math.random() * 0.5);
  src.stop(t + dur + 0.05);
}

// ---------- Echo: big for the stone temple, small outdoors ----------
// wet = how loud the echo is, seconds = how long it rings
export function setReverb(wet, seconds) {
  pendingReverb = [wet, seconds];
  if (!ctx) return;
  const len = Math.floor(ctx.sampleRate * seconds);
  const ir = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = ir.getChannelData(ch);
    for (let i = 0; i < len; i++) {
      const k = i / len;
      // early bounces off nearby walls, then a smooth fading tail
      const early = i < ctx.sampleRate * 0.08 && Math.random() < 0.004 ? 1.5 : 0;
      d[i] = ((Math.random() * 2 - 1) * Math.pow(1 - k, 3) + early * (Math.random() - 0.5)) * 0.6;
    }
  }
  echo.buffer = ir;
  echoSend.gain.setTargetAtTime(wet, ctx.currentTime, 0.1);
}

// ---------- Footsteps: a metal foot on different ground ----------
// surface: 'grass', 'jungle', 'stone', 'temple', 'raft'. speed 0…1
export function footstep(surface, speed = 1) {
  if (!ctx) return;
  const v = 0.5 + speed * 0.5;
  if (surface === 'grass' || surface === 'jungle') {
    noise(0.09, 'lowpass', 1800, 500, 0.16 * v);          // soft crunch of grass
    noise(0.05, 'highpass', 4000, 6000, 0.03 * v);         // leaves rustling
  } else if (surface === 'raft') {
    noise(0.07, 'bandpass', 700, 400, 0.2 * v, 4);         // hollow wooden knock
    tone(190, 120, 0.08, 'sine', 0.12 * v);
  } else {
    noise(0.045, 'bandpass', 2600, 1800, 0.2 * v, 1.8);    // hard tap on stone
    noise(0.12, 'highpass', 3000, 2000, 0.025 * v, 1, 0.01); // grit scraping
  }
  tone(2400 + Math.random() * 300, 2000, 0.03, 'sine', 0.025 * v);   // tiny clink of Bolt's metal foot
}

// Landing: a heavier thump that depends on the ground and how hard Bolt hit it (0…1)
export function landOn(surface, hard = 0.5) {
  if (!ctx) return;
  const v = 0.4 + hard * 0.6;
  tone(150, 55, 0.14, 'sine', 0.3 * v);
  if (surface === 'grass' || surface === 'jungle') noise(0.16, 'lowpass', 1500, 300, 0.25 * v);
  else if (surface === 'raft') { noise(0.12, 'bandpass', 600, 300, 0.3 * v, 3); tone(170, 90, 0.15, 'triangle', 0.1 * v); }
  else { noise(0.1, 'bandpass', 2000, 900, 0.25 * v, 1.2); noise(0.25, 'highpass', 2500, 1500, 0.04 * v, 1, 0.02); }
  tone(1800, 1200, 0.06, 'triangle', 0.03 * v);   // metal body rattle
}

export function splash() {
  if (!ctx) return;
  noise(0.6, 'lowpass', 5000, 300, 0.4);
  noise(0.25, 'highpass', 2500, 6000, 0.08, 1, 0.05);
  for (let i = 0; i < 5; i++) tone(500 + Math.random() * 700, 1400 + Math.random() * 800, 0.06, 'sine', 0.05, 0.15 + i * 0.07 + Math.random() * 0.05); // bubbles
}

// ---------- Background ambience ----------
// kind: 'meadow' (wind + birds), 'jungle' (wind + river + birds), 'temple' (deep hum + water drips), null = quiet
export function setAmbience(kind) {
  ambienceKind = kind;
  if (ctx) startAmbience(kind);
}
function startAmbience(kind) {
  if (amb) { const old = amb; old.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.4); setTimeout(() => old.nodes.forEach((n) => n.stop?.()), 2000); amb = null; }
  if (!kind) return;
  const gain = ctx.createGain();
  gain.gain.value = 0;
  gain.gain.setTargetAtTime(1, ctx.currentTime, 0.8);
  gain.connect(master);
  const nodes = [];
  const loop = (filter, freq, vol, q = 0.7, lfoRate = 0) => {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf; src.loop = true;
    const f = ctx.createBiquadFilter(); f.type = filter; f.frequency.value = freq; f.Q.value = q;
    const g = ctx.createGain(); g.gain.value = vol;
    src.connect(f); f.connect(g); g.connect(gain);
    src.start();
    nodes.push(src);
    if (lfoRate) {   // slowly rising and falling, like gusts of wind
      const lfo = ctx.createOscillator(); lfo.frequency.value = lfoRate;
      const depth = ctx.createGain(); depth.gain.value = vol * 0.8;
      lfo.connect(depth); depth.connect(g.gain); lfo.start(); nodes.push(lfo);
    }
  };
  if (kind === 'meadow' || kind === 'jungle') loop('lowpass', 420, 0.09, 0.7, 0.13);   // wind
  if (kind === 'jungle') { loop('bandpass', 1100, 0.05, 0.6); loop('lowpass', 300, 0.06, 0.5); }   // the river
  if (kind === 'lake') { loop('lowpass', 260, 0.07, 0.35, 0.09); loop('bandpass', 700, 0.03, 0.8, 0.05); }   // lapping water
  if (kind === 'keep') {   // mountain wind, and the deep bubbling roar of the lava far below
    loop('lowpass', 480, 0.08, 0.7, 0.11);
    loop('lowpass', 90, 0.16, 1.2, 0.07);
    loop('bandpass', 260, 0.035, 2.5, 0.3);
  }
  if (kind === 'temple' || kind === 'lake') {
    loop('lowpass', 140, 0.12, 1, 0.05);   // deep rumble of the old stone
    for (const f of [55, 82.5]) {          // a low, spooky hum
      const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f;
      const g = ctx.createGain(); g.gain.value = 0.018;
      o.connect(g); g.connect(gain); o.start(); nodes.push(o);
    }
  }
  amb = { kind, gain, nodes, timer: 1 };
}
// called every frame: random bird chirps outside, water drips in the temple
export function updateAmbience(dt) {
  if (!ctx || !amb) return;
  amb.timer -= dt;
  if (amb.timer > 0) return;
  if (amb.kind === 'temple' || amb.kind === 'lake') {
    amb.timer = 1.5 + Math.random() * 4;
    const f = 1200 + Math.random() * 900;
    tone(f, f * 0.55, 0.09, 'sine', 0.05);                          // plip!
    if (Math.random() < 0.3) tone(f * 1.3, f * 0.7, 0.07, 'sine', 0.03, 0.25);
  } else {
    amb.timer = 1.2 + Math.random() * 4;
    const f = 2500 + Math.random() * 1800, n = 2 + Math.floor(Math.random() * 4);
    for (let i = 0; i < n; i++) tone(f, f * (1.1 + Math.random() * 0.4), 0.06 + Math.random() * 0.05, 'sine', 0.025, i * 0.11);   // tweet tweet
  }
}

export function play(name) {
  switch (name) {
    case 'jump': tone(280, 560, 0.14, 'square', 0.07); break;
    case 'double': tone(520, 1100, 0.18, 'triangle', 0.12); break;
    case 'land': landOn('stone', 0.4); break;
    case 'gear': tone(988, 988, 0.07, 'sine', 0.15); tone(1480, 1480, 0.14, 'sine', 0.15, 0.07); break;
    case 'checkpoint': [523, 659, 784, 1047].forEach((f, i) => tone(f, f, 0.14, 'triangle', 0.12, i * 0.09)); break;
    case 'fall': tone(500, 90, 0.5, 'sawtooth', 0.06); break;
    case 'hurt': tone(320, 110, 0.28, 'sawtooth', 0.1); noise(0.2, 'highpass', 3000, 1500, 0.08); break;
    case 'stomp': tone(180, 90, 0.08, 'square', 0.12); tone(600, 1200, 0.12, 'square', 0.06, 0.05); break;
    case 'snap': tone(900, 180, 0.09, 'square', 0.07); break;
    case 'chip': [784, 988, 1175, 1568, 1976].forEach((f, i) => tone(f, f * 1.01, 0.35, 'sine', 0.09, i * 0.07)); break;
    case 'dash': noise(0.25, 'bandpass', 600, 3000, 0.25, 1.2); tone(900, 220, 0.16, 'sawtooth', 0.04); break;
    case 'slide': noise(0.5, 'bandpass', 2500, 900, 0.18, 2); tone(300, 120, 0.3, 'sawtooth', 0.02); break;
    case 'wallJump': tone(350, 800, 0.13, 'square', 0.07); tone(700, 1200, 0.1, 'triangle', 0.06, 0.05); break;
    case 'bigJump': tone(300, 1300, 0.3, 'triangle', 0.13); tone(600, 1600, 0.25, 'square', 0.04, 0.05); break;
    case 'poundStart': tone(500, 900, 0.14, 'triangle', 0.08); break;
    case 'pound': tone(160, 35, 0.35, 'sine', 0.35); tone(90, 40, 0.2, 'square', 0.12); noise(0.4, 'lowpass', 2500, 200, 0.35); break;
    case 'break': tone(220, 50, 0.4, 'sawtooth', 0.12); noise(0.6, 'lowpass', 3000, 250, 0.4); noise(0.35, 'bandpass', 1800, 600, 0.2, 1.5, 0.08); break;
    case 'upgrade': [392, 523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, f * 1.01, 0.3, 'square', 0.06, i * 0.06)); break;
    case 'dart': tone(1800, 600, 0.12, 'sawtooth', 0.04); break;
    case 'spike': tone(1400, 2200, 0.06, 'square', 0.05); tone(700, 300, 0.08, 'sawtooth', 0.04, 0.02); break;
    case 'thud': tone(110, 30, 0.45, 'sine', 0.4); noise(0.45, 'lowpass', 1500, 150, 0.35); break;
    case 'shake': tone(80, 70, 0.4, 'sawtooth', 0.04); break;
    case 'bonk': tone(400, 300, 0.08, 'square', 0.08); tone(250, 200, 0.1, 'triangle', 0.08, 0.04); break;
    case 'boing': tone(180, 620, 0.35, 'sine', 0.22); tone(360, 1240, 0.25, 'triangle', 0.06, 0.02); break;
    case 'blip': tone(880, 1320, 0.08, 'sine', 0.05); break;
    case 'buzz': [0, 1, 2].forEach((i) => tone(210 + i * 8, 190, 0.22, 'sawtooth', 0.04, i * 0.18)); break;
    case 'crumble': noise(0.5, 'lowpass', 1200, 300, 0.22); noise(0.3, 'bandpass', 2500, 1200, 0.06, 2, 0.1); break;
    case 'screech': tone(2400, 3400, 0.12, 'sawtooth', 0.035); tone(3000, 2000, 0.16, 'square', 0.025, 0.1); break;
    case 'clack': tone(140, 90, 0.05, 'square', 0.06); noise(0.06, 'bandpass', 1800, 1200, 0.08); tone(150, 95, 0.05, 'square', 0.05, 0.11); break;
    case 'splash': noise(0.5, 'lowpass', 2400, 400, 0.3); noise(0.3, 'bandpass', 3000, 1500, 0.1, 2, 0.05); tone(600, 200, 0.12, 'sine', 0.05); break;
    case 'rumble': tone(60, 45, 1.4, 'sawtooth', 0.05); noise(1.5, 'lowpass', 400, 150, 0.25); break;
    case 'whoosh': noise(0.35, 'bandpass', 500, 1800, 0.14, 1.5); break;
    case 'glide': noise(0.5, 'bandpass', 900, 1400, 0.1, 1.2); tone(300, 420, 0.3, 'triangle', 0.04); break;
    case 'charge': tone(200, 900, 0.85, 'triangle', 0.05); tone(100, 450, 0.85, 'square', 0.02); break;
    case 'grab': tone(600, 300, 0.06, 'square', 0.06); tone(300, 700, 0.14, 'triangle', 0.06, 0.06); break;
    case 'badge': [659, 784, 988, 1319].forEach((f, i) => tone(f, f, 0.2, 'triangle', 0.12, i * 0.08)); tone(1976, 1976, 0.4, 'sine', 0.06, 0.32); break;
    case 'snap2': noise(0.08, 'highpass', 3000, 5000, 0.25); tone(1200, 800, 0.05, 'square', 0.04); break;
    case 'wind': noise(1.6, 'bandpass', 300, 900, 0.22, 0.8); noise(1.4, 'highpass', 2000, 3500, 0.04, 1, 0.1); break;
    case 'talk': [0, 1, 2, 3].forEach((i) => tone(500 + Math.random() * 300, 400 + Math.random() * 300, 0.06, 'square', 0.04, i * 0.08)); break;
    case 'win': [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, f, 0.25, 'triangle', 0.13, i * 0.11)); break;
  }
}
