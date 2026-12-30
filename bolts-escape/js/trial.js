// Time Trial: race through a level you've already finished, against the clock and a see-through
// "ghost" Bolt that replays your best run. Beat the medal times for bronze, silver and gold.
import * as THREE from 'three';

const KEY = 'boltsEscapeTrial';
const STEP = 0.1;   // the ghost remembers where Bolt was every 0.1 seconds

// Medal times are a share of each level's par time (race only, so no collecting = much quicker)
export const MEDALS = [
  { id: 'gold', icon: '🥇', name: 'Gold', share: 0.5 },
  { id: 'silver', icon: '🥈', name: 'Silver', share: 0.7 },
  { id: 'bronze', icon: '🥉', name: 'Bronze', share: 1.0 },
];
export function medalTimes(par) { return MEDALS.map((m) => ({ ...m, time: Math.round(par * m.share) })); }
export function medalFor(time, par) { return medalTimes(par).find((m) => time <= m.time) ?? null; }

function load() {
  try { return JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { return {}; }
}
let data = load();
export function best(level) { return data[level] ?? null; }   // { time, ghost: [x,y,z,facing, ...] }
export function saveBest(level, time, ghost) {
  data[level] = { time, ghost };
  try { localStorage.setItem(KEY, JSON.stringify(data)); }
  catch { data[level] = { time, ghost: [] }; localStorage.setItem(KEY, JSON.stringify(data)); }   // too big: keep the time only
}
export function clearAll() { data = {}; localStorage.removeItem(KEY); }

// Records this run (a sample every STEP seconds)
export class Recorder {
  constructor() { this.samples = []; this.acc = STEP; }
  add(dt, pos, facing) {
    this.acc += dt;
    if (this.acc < STEP) return;
    this.acc -= STEP;
    const r = (v) => Math.round(v * 100) / 100;
    this.samples.push(r(pos.x), r(pos.y), r(pos.z), r(facing));
  }
}

// The see-through ghost Bolt
const ghostMat = new THREE.MeshBasicMaterial({ color: 0x7fe8ff, transparent: true, opacity: 0.32, depthWrite: false });
export class Ghost {
  constructor(bolt, scene) {
    this.group = new THREE.Group();
    const copy = bolt.body.clone(true);
    copy.traverse((o) => {
      if (o.isMesh) { o.material = ghostMat; o.castShadow = false; o.receiveShadow = false; }
      if (o.isLight) o.visible = false;
    });
    this.group.add(copy);
    this.group.visible = false;
    scene.add(this.group);
    this.samples = null;
  }
  start(samples) {
    this.samples = samples && samples.length >= 8 ? samples : null;
    this.group.visible = !!this.samples;
    if (this.samples) this.update(0);
  }
  stop() { this.samples = null; this.group.visible = false; }
  // Puts the ghost where it was at this many seconds into the best run
  update(time) {
    const s = this.samples;
    if (!s) return;
    const n = s.length / 4;
    const f = Math.min(time / STEP, n - 1);
    const i = Math.floor(f), j = Math.min(i + 1, n - 1), k = f - i;
    const a = i * 4, b = j * 4;
    this.group.position.set(s[a] + (s[b] - s[a]) * k, s[a + 1] + (s[b + 1] - s[a + 1]) * k, s[a + 2] + (s[b + 2] - s[a + 2]) * k);
    let d = s[b + 3] - s[a + 3];
    if (d > Math.PI) d -= Math.PI * 2;
    if (d < -Math.PI) d += Math.PI * 2;
    this.group.rotation.y = s[a + 3] + d * k;
    // a gentle bob so it looks alive, and it fades once it has finished
    this.group.position.y += Math.abs(Math.sin(time * 9)) * 0.06;
    ghostMat.opacity = f >= n - 1 ? 0.15 : 0.32;
  }
}
