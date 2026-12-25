// Guardian's Mountain Keep things (Level 7, the last level):
//   lavaMaterial    glowing, slowly flowing lava (for the lava sea and pools)
//   LavaCrack       a glowing crack in the floor: it heats up (brighter, embers), then bursts into a wall of fire
//   RisingLava      in a shaft, the lava starts rising as soon as you go in: climb fast!
//   StoneMinion     a little rock golem. It walks back and forth, and runs at you when you come close. Jump on it!
//   StoneGuardian   the boss: a giant of stone with a too-strong heart. 3 phases.
//   makeLina / makeGrandpa   the two people Bolt meets in this level
// Each danger works like an enemy: update(dt, t, player), check(player) → 'hurt' / 'stomp' / null, reset().
import * as THREE from 'three';
import { mats } from './levels/common.js';
import { texturize } from './textures.js';
import { makePerson } from './people.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const HW = 0.38;   // Bolt's half width
const cycle = (t, period, phase) => ((((t + phase) % period) + period) % period);
const smooth = (k) => { k = Math.min(1, Math.max(0, k)); return k * k * (3 - 2 * k); };
const shadows = (g) => { g.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } }); return g; };

// ---------------------------------------------------------------------------
// Lava: a dark crust with bright glowing rivers in it (drawn once, then it slowly flows)
// ---------------------------------------------------------------------------
let lavaTex = null;
function makeLavaTexture() {
  // Cooling lava: dark crust plates (cells) with bright glowing cracks between them.
  // For each pixel: how much closer is the nearest plate centre than the second nearest? Small = a crack.
  const N = 256;
  const c = document.createElement('canvas');
  c.width = c.height = N;
  const g = c.getContext('2d');
  let s = 77;
  const rand = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const seeds = Array.from({ length: 34 }, () => [rand() * N, rand() * N, 0.6 + rand() * 0.4]);
  const img = g.createImageData(N, N);
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      let f1 = 1e9, f2 = 1e9, shade = 1;
      for (const [sx, sy, sh] of seeds) {
        let dx = Math.abs(x - sx), dy = Math.abs(y - sy);
        dx = Math.min(dx, N - dx); dy = Math.min(dy, N - dy);      // wraps round, so it tiles
        const d = Math.hypot(dx, dy);
        if (d < f1) { f2 = f1; f1 = d; shade = sh; } else if (d < f2) f2 = d;
      }
      const gap = f2 - f1;
      const crack = Math.max(0, 1 - gap / 5);                      // glowing crack
      const warm = Math.max(0, 1 - gap / 16) * 0.35;               // crust glows a little near cracks
      const grain = 0.75 + 0.25 * Math.sin(x * 0.9 + y * 0.37) * Math.sin(y * 1.3 - x * 0.21);
      const k = Math.min(1, crack * crack + warm);
      const i = (y * N + x) * 4;
      img.data[i] = Math.min(255, 34 * shade * grain + k * 255);
      img.data[i + 1] = Math.min(255, 14 * shade * grain + k * k * 170 + crack * 40);
      img.data[i + 2] = Math.min(255, 10 * shade * grain + k * k * k * 60);
      img.data[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
export function lavaMaterial(repeat = 20) {
  lavaTex ??= makeLavaTexture();
  const tex = lavaTex.clone();
  tex.needsUpdate = true;
  tex.repeat.set(repeat, repeat);
  const mat = new THREE.MeshStandardMaterial({ color: 0x401000, map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 1.3, roughness: 0.7 });
  return { mat, tex };
}

const M = {
  flame: new THREE.MeshBasicMaterial({ color: 0xff7a20, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }),
  flameCore: new THREE.MeshBasicMaterial({ color: 0xffe080, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }),
  crack: new THREE.MeshStandardMaterial({ color: 0x200800, emissive: 0xff4a10, emissiveIntensity: 1 }),
  rock: new THREE.MeshStandardMaterial({ color: 0x5a524e, roughness: 0.95, flatShading: true }),
  rockDark: new THREE.MeshStandardMaterial({ color: 0x3a3436, roughness: 0.95, flatShading: true }),
  eye: new THREE.MeshStandardMaterial({ color: 0xff6a3a, emissive: 0xff3010, emissiveIntensity: 3 }),
  warn: new THREE.MeshBasicMaterial({ color: 0xff2a1a, transparent: true, opacity: 0.6, depthWrite: false, side: THREE.DoubleSide }),
  ring: new THREE.MeshBasicMaterial({ color: 0xffb060, transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide }),
  weak: new THREE.MeshStandardMaterial({ color: 0x8af8ff, emissive: 0x2ad8ff, emissiveIntensity: 2.5, roughness: 0.15 }),
  ember: new THREE.MeshBasicMaterial({ color: 0xffa040 }),
};
texturize(M.rock, 'stone', 2, 1.5);
texturize(M.rockDark, 'stone', 2, 1.5);

// ---------------------------------------------------------------------------
// Lava crack: a crack across the floor (w wide along x, d deep along z).
// It glows brighter and spits embers for `warn` seconds, then a wall of fire shoots up for `onFor` seconds.
// ---------------------------------------------------------------------------
export class LavaCrack {
  constructor(root, x, y, z, { w = 4, d = 0.8, h = 2.6, period = 3.2, onFor = 1.1, warn = 0.8, phase = 0, light = false } = {}) {
    Object.assign(this, { x, y, z, w, d, h, period, onFor, warn, phase });
    this.pos = V(x, y, z);
    this.sound = null;
    this.crackMat = M.crack.clone();
    // the zig-zag crack itself
    const n = Math.max(3, Math.round(w / 0.7));
    for (let i = 0; i < n; i++) {
      const seg = new THREE.Mesh(new THREE.BoxGeometry(w / n + 0.12, 0.04, d * (0.45 + ((i * 7) % 5) * 0.08)), this.crackMat);
      seg.position.set(x - w / 2 + (i + 0.5) * (w / n), y + 0.02, z + (((i * 13) % 3) - 1) * d * 0.12);
      seg.rotation.y = (((i * 5) % 3) - 1) * 0.25;
      root.add(seg);
    }
    // the fire: a row of flame tongues along the crack
    this.fire = new THREE.Group();
    const k = Math.max(3, Math.round(w / 0.55));
    this.tongues = [];
    for (let i = 0; i < k; i++) {
      const f = new THREE.Group();
      const outer = new THREE.Mesh(new THREE.ConeGeometry(0.32, 1, 7, 1, true).translate(0, 0.5, 0), M.flame);
      const inner = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.75, 6, 1, true).translate(0, 0.375, 0), M.flameCore);
      f.add(outer, inner);
      f.position.set(x - w / 2 + (i + 0.5) * (w / k), y, z);
      this.fire.add(f);
      this.tongues.push(f);
    }
    root.add(this.fire);
    // embers that pop out while it heats up
    this.embers = [];
    for (let i = 0; i < 6; i++) {
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.05, 5, 4), M.ember);
      root.add(e);
      this.embers.push({ m: e, ox: (i / 5 - 0.5) * w, s: 0.6 + (i % 3) * 0.3 });
    }
    this.light = light ? new THREE.PointLight(0xff6a20, 0, 7, 1.6) : null;   // (only some have a real light: lights are slow)
    if (this.light) { this.light.position.set(x, y + 1, z); root.add(this.light); }
    this.k = 0;
    this.update(0, 0);
  }
  reset() {}
  update(dt, t) {
    const c = cycle(t, this.period, this.phase);
    let k = 0;
    if (c < this.onFor) k = Math.min(1, c / 0.12) * (c > this.onFor - 0.2 ? (this.onFor - c) / 0.2 : 1);
    if (k > 0 && this.k === 0) this.sound = 'whoosh';
    this.k = k;
    const heat = c > this.period - this.warn ? (c - (this.period - this.warn)) / this.warn : 0;
    this.crackMat.emissiveIntensity = 0.8 + heat * 2.5 + k * 3;
    this.fire.visible = k > 0.02;
    this.tongues.forEach((f, i) => {
      const fl = 1 + Math.sin(t * 37 + i * 2.1) * 0.15;
      f.scale.set(fl, Math.max(0.01, k * this.h * (0.8 + 0.25 * Math.sin(t * 23 + i))), fl);
    });
    for (const e of this.embers) {
      const u = (t * e.s + e.ox * 0.3) % 1;
      e.m.visible = heat > 0 || k > 0;
      e.m.position.set(this.x + e.ox, this.y + u * (0.6 + heat * 0.8 + k * 2), this.z + Math.sin(u * 9 + e.ox) * 0.15);
    }
    if (this.light) this.light.intensity = k * 16 + heat * 4;
  }
  check(player) {
    if (this.k < 0.4) return null;
    const p = player.pos;
    if (Math.abs(p.x - this.x) > this.w / 2 + HW - 0.15) return null;
    if (Math.abs(p.z - this.z) > this.d / 2 + HW) return null;
    if (p.y > this.y + this.h * this.k * 0.9) return null;
    return 'hurt';
  }
}

// ---------------------------------------------------------------------------
// Rising lava: in the shaft x0…x1, z0…z1 (z0 is the near side), the lava starts at `base` and rises
// as soon as Bolt goes in, up to `top`. If Bolt leaves the shaft (or falls back to the checkpoint)
// it sinks back down again.
// ---------------------------------------------------------------------------
export class RisingLava {
  // (quiet: just a pool of lava that doesn't rise — no warning, no light)
  constructor(root, world, x0, x1, z0, z1, { base = -1, top = 15, speed = 0.45, delay = 1.5, baseKill = -2, quiet = false } = {}) {
    Object.assign(this, { world, x0, x1, z0, z1, base, top, speed, delay, baseKill, quiet });
    this.pos = V((x0 + x1) / 2, base, (z0 + z1) / 2);
    this.sound = null;
    this.toast = null;
    const { mat, tex } = lavaMaterial(1);
    tex.repeat.set((x1 - x0) / 6, (z0 - z1) / 6);
    this.tex = tex;
    this.mesh = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 0.4, z0 - z1), mat);
    root.add(this.mesh);
    this.light = quiet ? null : new THREE.PointLight(0xff5a10, 30, 14, 1.4);
    if (this.light) root.add(this.light);
    this.reset();
  }
  reset() { this.level = this.base; this.timer = 0; this.on = false; this.owns = false; this.place(0); }
  place(t) {
    this.mesh.position.set(this.pos.x, this.level - 0.2, this.pos.z);
    this.light?.position.set(this.pos.x, this.level + 1.5, this.pos.z);
    this.tex.offset.set(t * 0.01, t * 0.02);
  }
  update(dt, t, player) {
    const p = player.pos;
    const inside = p.x > this.x0 - 1 && p.x < this.x1 + 1 && p.z < this.z0 && p.z > this.z1 && p.y > this.base - 2;
    if (inside) {
      if (!this.on) {
        this.on = true;
        this.timer = 0;
        if (!this.quiet) { this.sound = 'rumble'; this.toast = '🌋 The lava is rising! Climb, quick!'; }
      }
      this.timer += dt;
      if (this.timer > this.delay) this.level = Math.min(this.top, this.level + this.speed * dt);
      this.owns = true;
      this.world.killY = this.level - 0.15;
    } else if (this.owns) {
      this.owns = false;
      this.world.killY = this.baseKill;
      // still above the shaft (Bolt climbed out of the top)? Then the lava stays. Back at the start? It sinks again.
      if (p.z > this.z0) { this.on = false; this.level = this.base; }
    }
    this.place(t);
  }
  check() { return null; }
}

// ---------------------------------------------------------------------------
// Stone minion: a little rock golem walking between a and b. When Bolt comes close
// (on the same level) it runs at him, as far as its path goes. Jump on its head to crumble it.
// ---------------------------------------------------------------------------
export class StoneMinion {
  constructor(root, a, b, { speed = 1.4, chase = 2.8, sight = 6 } = {}) {
    Object.assign(this, { speed, chase, sight });
    this.a = a.clone(); this.b = b.clone();
    this.len = Math.max(0.01, a.distanceTo(b));
    this.pos = a.clone();
    this.mesh = new THREE.Group();
    this.body = new THREE.Group();
    this.mesh.add(this.body);
    const add = (geo, mat, x, y, z, parent = this.body) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; };
    add(new THREE.DodecahedronGeometry(0.42, 0), M.rock, 0, 0.62, 0).scale.set(1.1, 0.95, 0.9);        // body
    add(new THREE.DodecahedronGeometry(0.26, 0), M.rockDark, 0, 1.12, 0.05);                            // head
    for (const s of [-1, 1]) {
      add(new THREE.BoxGeometry(0.1, 0.06, 0.04), M.eye, s * 0.1, 1.15, 0.27);                           // angry glowing eyes
      const brow = add(new THREE.BoxGeometry(0.14, 0.05, 0.06), M.rockDark, s * 0.1, 1.23, 0.25);
      brow.rotation.z = s * -0.35;
    }
    add(new THREE.BoxGeometry(0.5, 0.05, 0.04), M.crack, 0, 0.7, 0.36);                                  // a glowing crack in its belly
    this.arms = [];
    this.legs = [];
    for (const s of [-1, 1]) {
      const arm = new THREE.Group(); arm.position.set(s * 0.5, 0.85, 0); this.body.add(arm);
      add(new THREE.DodecahedronGeometry(0.15, 0), M.rockDark, 0, -0.22, 0, arm);
      add(new THREE.DodecahedronGeometry(0.17, 0), M.rock, 0, -0.45, 0.05, arm);                         // fist
      this.arms.push(arm);
      const leg = new THREE.Group(); leg.position.set(s * 0.2, 0.3, 0); this.body.add(leg);
      add(new THREE.BoxGeometry(0.2, 0.3, 0.24), M.rockDark, 0, -0.15, 0.02, leg);
      this.legs.push(leg);
    }
    shadows(this.mesh);
    root.add(this.mesh);
    this.reset();
  }
  reset() {
    this.u = 0; this.dir = 1; this.alive = true; this.dead = 0; this.angry = false;
    this.mesh.visible = true;
    this.body.scale.set(1, 1, 1);
    this.body.rotation.set(0, 0, 0);
    this.pos.copy(this.a);
    this.mesh.position.copy(this.pos);
  }
  update(dt, t, player) {
    if (!this.alive) {
      if (this.dead > 0) {   // crumbles into a pile and sinks away
        this.dead -= dt;
        const k = Math.max(0, this.dead / 0.6);
        this.body.scale.set(1 + (1 - k) * 0.5, Math.max(0.1, k), 1 + (1 - k) * 0.5);
        if (this.dead <= 0) this.mesh.visible = false;
      }
      return;
    }
    // can it see Bolt? (close, and about the same height)
    const p = player.pos;
    const near = Math.hypot(p.x - this.pos.x, p.z - this.pos.z) < this.sight && Math.abs(p.y - this.pos.y) < 1.2;
    let speed = this.speed;
    if (near) {
      // where along its path is Bolt closest to? Run that way.
      const ab = V(this.b.x - this.a.x, 0, this.b.z - this.a.z);
      const want = Math.min(1, Math.max(0, ((p.x - this.a.x) * ab.x + (p.z - this.a.z) * ab.z) / (this.len * this.len)));
      this.dir = want > this.u ? 1 : -1;
      speed = Math.abs(want - this.u) * this.len < 0.1 ? 0 : this.chase;
      if (!this.angry) { this.angry = true; this.sound = 'clack'; }
    } else this.angry = false;
    this.u += (speed / this.len) * dt * this.dir;
    if (this.u >= 1) { this.u = 1; this.dir = -1; } else if (this.u <= 0) { this.u = 0; this.dir = 1; }
    this.pos.lerpVectors(this.a, this.b, this.u);
    this.mesh.position.copy(this.pos);
    const face = near ? Math.atan2(p.x - this.pos.x, p.z - this.pos.z) : Math.atan2((this.b.x - this.a.x) * this.dir, (this.b.z - this.a.z) * this.dir);
    this.mesh.rotation.y = face;
    const step = speed > 0 ? t * (speed > 2 ? 14 : 8) : 0;
    this.legs.forEach((l, i) => { l.rotation.x = Math.sin(step + i * Math.PI) * 0.6; });
    this.arms.forEach((a, i) => { a.rotation.x = near ? -1.2 + Math.sin(t * 12 + i) * 0.3 : Math.sin(step + i * Math.PI + Math.PI) * 0.5; });
    this.body.position.y = Math.abs(Math.sin(step)) * 0.06;
    this.body.rotation.x = near ? 0.2 : 0;
  }
  knockOut() {
    if (!this.alive) return false;
    this.alive = false;
    this.dead = 0.6;
    this.sound = 'crumble';
    return true;
  }
  check(player) {
    if (!this.alive) return null;
    const dist = Math.hypot(player.pos.x - this.pos.x, player.pos.z - this.pos.z);
    const dy = player.pos.y - this.pos.y;
    if (dist < 0.85 && dy > 0.6 && dy < 1.6 && player.vel.y <= 0) {
      this.alive = false;
      this.dead = 0.6;
      this.sound = 'crumble';
      return 'stomp';
    }
    if (dist < 0.75 && dy > -0.9 && dy <= 0.6) return 'hurt';
    return null;
  }
}

// ---------------------------------------------------------------------------
// Turning gear: a giant bronze gear lying flat, slowly turning. Stand on it and it carries you round!
// (speed in turns per second: + is anticlockwise seen from above)
// ---------------------------------------------------------------------------
const bronze = new THREE.MeshStandardMaterial({ color: 0xb07a3a, metalness: 0.85, roughness: 0.38 });
const bronzeDark = new THREE.MeshStandardMaterial({ color: 0x6a4a24, metalness: 0.8, roughness: 0.45 });
export function gearMesh(r, thick, teeth = 16) {
  const g = new THREE.Group();
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.9, r * 0.9, thick, 40), bronze);
  g.add(disc);
  const toothGeo = new THREE.BoxGeometry(r * 0.22, thick * 0.92, r * 0.2);
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * Math.PI * 2;
    const tooth = new THREE.Mesh(toothGeo, bronze);
    tooth.position.set(Math.cos(a) * r * 0.95, 0, Math.sin(a) * r * 0.95);
    tooth.rotation.y = -a;
    g.add(tooth);
  }
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.22, r * 0.22, thick * 1.3, 18), bronzeDark);
  g.add(hub);
  for (let i = 0; i < 6; i++) {   // holes look: dark spokes ring
    const a = (i / 6) * Math.PI * 2;
    const hole = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.13, r * 0.13, thick * 1.02, 12), bronzeDark);
    hole.position.set(Math.cos(a) * r * 0.55, 0, Math.sin(a) * r * 0.55);
    g.add(hole);
  }
  return g;
}
export class TurningGear {
  constructor(root, world, x, top, z, r = 2.4, speed = 0.12) {
    Object.assign(this, { world, x, top, z, r, speed });
    this.pos = V(x, top, z);
    this.sound = null;
    this.mesh = gearMesh(r, 0.5, 18);
    this.mesh.position.set(x, top - 0.25, z);
    shadows(this.mesh);
    root.add(this.mesh);
    const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.45, 30, 10), bronzeDark);
    axle.position.set(x, top - 15.5, z);
    root.add(axle);
    const s = r * 0.7;   // the part you can stand on (a square that fits inside the gear)
    this.solid = { min: V(x - s, top - 0.5, z - s), max: V(x + s, top, z + s), delta: V(), surface: 'metal', noGrow: true };
    world.solids.push(this.solid);
  }
  reset() { this.mesh.rotation.y = 0; }
  update(dt, t, player) {
    const w = this.speed * Math.PI * 2;
    this.mesh.rotation.y = t * w;
    if (player.ground === this.solid && dt > 0) {
      // carry Bolt round with the gear
      const dx = player.pos.x - this.x, dz = player.pos.z - this.z;
      const a = -w * dt, c = Math.cos(a), s = Math.sin(a);
      player.pos.x = this.x + dx * c - dz * s;
      player.pos.z = this.z + dx * s + dz * c;
      player.facing -= a;
    }
  }
  check() { return null; }
}

// ---------------------------------------------------------------------------
// The Stone Guardian (the boss). It stands in the lava past the far side of the arena.
//   Arena: centre (cx, floorY, cz), half sizes hx, hz. Its floor is made of `tiles` (solids);
//   `breakTiles` are the ones that fall away in phase 3.
//   Phase 1: SMASH. A fist hovers over Bolt (red circle!) and slams down. A ring of rock rolls out: jump it.
//            Then the fist is stuck for a moment with a glowing crystal on top: jump up and GROUND POUND it!
//   Phase 2: + it throws rocks (red circles show where they will land).
//   Phase 3: + the arena breaks apart, and everything is faster.
//   Two hits per phase. After 6 hits it is beaten.
// ---------------------------------------------------------------------------
const FIST = { w: 2.6, h: 1.6 };
export class StoneGuardian {
  constructor(root, world, cx, floorY, cz, { hx = 10, hz = 10, tiles = [], breakTiles = [] } = {}) {
    Object.assign(this, { root, world, cx, floorY, cz, hx, hz, tiles, breakTiles });
    this.pos = V(cx, floorY, cz - hz);
    this.sound = null;
    this.toast = null;
    this.gz = cz - hz - 7;     // where it stands
    const g = this.g = new THREE.Group();
    g.position.set(cx, floorY - 7, this.gz);
    const body = this.bodyMat = M.rock.clone();
    const dark = M.rockDark;
    this.eyeMat = M.eye.clone();
    this.coreMat = new THREE.MeshStandardMaterial({ color: 0xff5a20, emissive: 0xff3a10, emissiveIntensity: 3 });
    const box = (w, h, d, x, y, z, m = body, parent = g) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); parent.add(o); return o; };
    // a huge rocky body standing in the lava, with glowing cracks
    this.torso = new THREE.Group();
    g.add(this.torso);
    box(9, 9, 5.5, 0, 6.5, 0, body, this.torso);
    box(10.5, 2.5, 6, 0, 10.5, 0, dark, this.torso);                     // big shoulders
    box(7, 4, 5, 0, 1.5, 0.2, dark, this.torso);                          // hips
    for (const [x, y, w, h, r] of [[-2.6, 7, 0.25, 4, 0.3], [2.2, 5, 0.25, 3, -0.4], [-0.5, 3.4, 3, 0.25, 0.1], [3.2, 8.4, 2, 0.25, -0.2]]) {
      const c = box(w, h, 0.2, x, y, 2.78, this.coreMat, this.torso);     // lava cracks on its chest
      c.rotation.z = r;
    }
    // the chest socket where the Heart Gear goes, glowing much too bright
    const socket = box(2.4, 2.4, 0.4, 0, 8, 2.75, dark, this.torso);
    socket.rotation.z = Math.PI / 4;
    this.core = new THREE.Mesh(new THREE.SphereGeometry(0.9, 18, 14), this.coreMat);
    this.core.position.set(0, 8, 2.9);
    this.torso.add(this.core);
    this.coreLight = new THREE.PointLight(0xff4a10, 40, 30, 1.4);
    this.coreLight.position.set(0, 8, 4.5);
    this.torso.add(this.coreLight);
    // the head: a heavy block with a brow, glowing eyes and a mossy old crown of stones
    this.head = new THREE.Group();
    this.head.position.set(0, 13.6, 0.3);
    this.torso.add(this.head);
    box(5, 4.2, 4.4, 0, 0, 0, body, this.head);
    box(5.4, 0.9, 4.8, 0, 1.8, 0.1, dark, this.head);                      // brow
    box(1.3, 0.55, 0.3, -1.3, 0.5, 2.25, this.eyeMat, this.head);
    box(1.3, 0.55, 0.3, 1.3, 0.5, 2.25, this.eyeMat, this.head);
    box(3, 0.4, 0.3, 0, -1.2, 2.25, dark, this.head);                      // a grim mouth
    for (let i = 0; i < 5; i++) box(0.9, 0.9 + (i % 2) * 0.6, 0.9, -2 + i, 2.6 + (i % 2) * 0.3, 0, dark, this.head);
    // legs going down into the lava
    box(3.4, 8, 3.6, -2.6, -3, 0, dark);
    box(3.4, 8, 3.6, 2.6, -3, 0, dark);
    this.eyeLight = new THREE.PointLight(0xff3010, 10, 20, 1.5);
    this.eyeLight.position.set(0, 14, 3);
    this.torso.add(this.eyeLight);
    // arms: an upper arm and a forearm, and a big fist with the weak spot crystal on top
    this.arms = [-1, 1].map((s) => {
      const shoulder = V(cx + s * 6.2, floorY + 10.4, this.gz + 0.8);
      const upper = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.4, 1), body);
      const fore = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 1), dark);
      const fist = new THREE.Group();
      const f = new THREE.Mesh(new THREE.BoxGeometry(FIST.w, FIST.h, FIST.w), body);
      f.position.y = FIST.h / 2;
      fist.add(f);
      for (const k of [-1, 0, 1]) {   // knuckles
        const n = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.6, 0.6), dark);
        n.position.set(k * 0.85, FIST.h * 0.35, FIST.w / 2);
        fist.add(n);
      }
      const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), M.weak.clone());
      crystal.scale.set(0.8, 1.3, 0.8);
      crystal.position.y = FIST.h + 0.35;
      fist.add(crystal);
      const crystalLight = new THREE.PointLight(0x5ae0ff, 0, 6, 1.6);
      crystalLight.position.y = FIST.h + 0.8;
      fist.add(crystalLight);
      const rest = V(cx + s * 7.5, floorY + 3.5, cz - hz - 2.8);
      root.add(upper, fore, fist);
      const solid = { min: V(), max: V(), w: FIST.w, d: FIST.w, h: FIST.h, delta: V(), surface: 'stone', noGrow: true };
      return { s, shoulder, upper, fore, fist, crystal, crystalLight, rest, at: rest.clone(), solid, inWorld: false };
    });
    // red warning circles (where a fist or rock will land) and the shockwave ring
    this.warns = Array.from({ length: 5 }, () => {
      const w = new THREE.Group();
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 32).rotateX(-Math.PI / 2), M.warn);
      const fill = new THREE.Mesh(new THREE.CircleGeometry(1, 32).rotateX(-Math.PI / 2), M.warn);
      w.add(ring, fill);
      w.visible = false;
      w.renderOrder = 3;
      root.add(w);
      return { g: w, fill };
    });
    this.wave = new THREE.Mesh(new THREE.TorusGeometry(1, 0.22, 6, 48).rotateX(Math.PI / 2), M.ring);
    this.wave.visible = false;
    root.add(this.wave);
    // thrown rocks
    this.rocks = Array.from({ length: 4 }, () => {
      const m = new THREE.Mesh(new THREE.DodecahedronGeometry(0.75, 0), M.rock);
      m.visible = false;
      m.castShadow = true;
      root.add(m);
      return { m, on: false };
    });
    // little rock chunks when something smashes
    this.chunks = Array.from({ length: 24 }, () => {
      const m = new THREE.Mesh(new THREE.DodecahedronGeometry(0.18, 0), M.rock);
      m.visible = false;
      root.add(m);
      return { m, v: V(), life: 0 };
    });
    shadows(g);
    root.add(g);
    this.tileHome = new Map(tiles.map((s) => [s, s.group.position.y]));
    this.poundReach = 5;      // a ground pound this close to the stuck fist counts
    this.poundHeight = 2.5;
    this.reset();
  }

  reset() {
    this.phase = 0;            // 0 = asleep (waiting for Bolt), 1, 2, 3, then 4 = beaten
    this.hits = 0;
    this.state = 'idle';
    this.timer = 0;
    this.side = 0;             // which fist is next (0 or 1)
    this.queue = [];
    this.defeated = false;
    this.beatenTime = 0;
    this.woke = false;
    this.broke = false;
    this.flash = 0;
    this.saidPound = false;
    this.standTimer = 0;
    this.hurtFrom = null;
    for (const a of this.arms) { a.at.copy(a.rest); this.setSolid(a, false); a.crystal.visible = true; }
    for (const w of this.warns) w.g.visible = false;
    for (const r of this.rocks) { r.on = false; r.m.visible = false; }
    this.wave.visible = false;
    this.waveR = -1;
    for (const s of this.tiles) {
      s.group.visible = true;
      s.group.position.y = this.tileHome.get(s);
      s.max.y = s.group.position.y; s.min.y = s.max.y - s.h;
      s.group.rotation.set(0, 0, 0);
      if (!this.world.solids.includes(s)) this.world.solids.push(s);
    }
    this.torso.rotation.set(0, 0, 0);
    this.g.position.y = this.floorY - 7;
    this.eyeMat.emissiveIntensity = 0.4;
    this.coreMat.emissiveIntensity = 3;
  }

  // the Guardian is so big you always hear it (main.js plays sounds that are near this spot)
  get soundPos() { return this.lastPlayer ?? this.pos; }

  // is Bolt in the arena? (the boss only fights while he is)
  inArena(p) {
    return Math.abs(p.x - this.cx) < this.hx + 0.5 && p.z < this.cz + this.hz + 0.3 && p.z > this.cz - this.hz - 0.5 && p.y > this.floorY - 3;
  }
  // a spot on a floor tile that still exists, as close as possible to (x, z)
  floorSpot(x, z) {
    let best = null, bd = Infinity;
    for (const s of this.tiles) {
      if (!this.world.solids.includes(s) || s.falling) continue;
      const px = Math.min(s.max.x - 1.4, Math.max(s.min.x + 1.4, x)), pz = Math.min(s.max.z - 1.4, Math.max(s.min.z + 1.4, z));
      const d = (px - x) ** 2 + (pz - z) ** 2;
      if (d < bd) { bd = d; best = V(px, this.floorY, pz); }
    }
    return best ?? V(x, this.floorY, z);
  }
  setSolid(a, on) {
    if (on && !a.inWorld) { this.world.solids.push(a.solid); a.inWorld = true; }
    if (!on && a.inWorld) { this.world.solids.splice(this.world.solids.indexOf(a.solid), 1); a.inWorld = false; }
  }
  // place the arm meshes between the shoulder and the fist
  poseArm(a) {
    a.fist.position.copy(a.at);
    const sh = a.shoulder, f = V(a.at.x, a.at.y + FIST.h * 0.6, a.at.z);
    const elbow = sh.clone().lerp(f, 0.5).add(V(a.s * 1.6, 1.5, 0));
    const place = (m, p, q) => {
      m.position.copy(p).lerp(q, 0.5);
      m.lookAt(q);
      m.scale.z = p.distanceTo(q) + 0.8;
    };
    place(a.upper, sh, elbow);
    place(a.fore, elbow, f);
    const top = a.at.y + FIST.h;
    a.solid.min.set(a.at.x - FIST.w / 2, a.at.y, a.at.z - FIST.w / 2);
    a.solid.max.set(a.at.x + FIST.w / 2, top, a.at.z + FIST.w / 2);
  }
  warn(i, x, z, r, k) {
    const w = this.warns[i];
    w.g.visible = true;
    w.g.position.set(x, this.floorY + 0.04 + i * 0.002, z);
    w.g.scale.setScalar(r);
    w.fill.scale.setScalar(Math.max(0.05, k));
    w.fill.material.opacity = 0.35;
  }
  smash(x, y, z, n = 10) {
    let made = 0;
    for (const c of this.chunks) {
      if (c.life > 0) continue;
      c.life = 0.9;
      c.m.visible = true;
      c.m.position.set(x + (Math.random() - 0.5), y + 0.3, z + (Math.random() - 0.5));
      c.v.set((Math.random() - 0.5) * 7, 3 + Math.random() * 4, (Math.random() - 0.5) * 7);
      if (++made >= n) break;
    }
  }

  // ---- the plan: a list of moves the Guardian does one after another ----
  plan() {
    const p = this.phase;
    const q = [];
    if (p >= 2) q.push({ do: 'rocks', n: this.easy ? 1 : (p === 3 ? 3 : 2) });
    q.push({ do: 'slam' });
    if (p === 1) q.push({ do: 'slam' });
    this.queue = q;
  }

  update(dt, t, player) {
    const p = player.pos;
    this.hurtFrom = null;
    // breathing, glowing
    this.flash = Math.max(0, this.flash - dt * 2);
    if (!this.defeated) {
      this.torso.rotation.z = Math.sin(t * 0.7) * 0.015;
      this.head.rotation.y = this.phase > 0 ? Math.max(-0.5, Math.min(0.5, Math.atan2(p.x - this.cx, p.z - this.gz) * 0.6)) : Math.sin(t * 0.3) * 0.1;
      this.eyeMat.emissiveIntensity = (this.phase > 0 ? 3 : 0.5) + Math.sin(t * 6) * 0.3 + this.flash * 6;
      this.coreMat.emissiveIntensity = 3 + Math.sin(t * 3) * 0.8;
      this.coreLight.intensity = 35 + Math.sin(t * 3) * 10;
      this.eyeLight.intensity = this.phase > 0 ? 12 : 2;
    } else {
      // beaten: it slowly kneels down and its eyes go dark
      this.beatenTime += dt;
      const k = smooth(this.beatenTime / 2.5);
      this.g.position.y = this.floorY - 7 - k * 2.5;
      this.torso.rotation.x = k * 0.35;
      this.eyeMat.emissiveIntensity = Math.max(0.05, 3 * (1 - k)) + (this.beatenTime < 2.5 ? Math.random() * (1 - k) : 0);
      this.eyeLight.intensity = 12 * (1 - k);
      this.coreMat.emissiveIntensity = 1.2 + Math.sin(t * 1.5) * 0.4;
      this.coreLight.intensity = 12;
    }
    for (const a of this.arms) {
      a.crystal.rotation.y += dt * 2;
      this.poseArm(a);
    }
    // flying chunks
    for (const c of this.chunks) {
      if (c.life <= 0) continue;
      c.life -= dt;
      c.v.y -= 20 * dt;
      c.m.position.addScaledVector(c.v, dt);
      c.m.rotation.x += dt * 8;
      if (c.life <= 0) c.m.visible = false;
    }
    // the shockwave ring rolling outward
    if (this.waveR >= 0) {
      this.waveR += dt * (this.phase === 3 ? 7.5 : 6.5) * (this.easy ? 0.75 : 1);
      this.wave.visible = true;
      this.wave.position.set(this.waveX, this.floorY + 0.25, this.waveZ);
      this.wave.scale.set(this.waveR, 1, this.waveR);
      this.wave.material.opacity = 0.85 * (1 - this.waveR / 16);
      if (this.waveR > 16) { this.waveR = -1; this.wave.visible = false; }
    }
    this.updateTiles(dt, t);

    if (this.defeated) {
      for (const a of this.arms) { a.at.lerp(V(a.rest.x, this.floorY - 2, a.rest.z), Math.min(1, dt * 1.5)); this.setSolid(a, false); }
      for (const w of this.warns) w.g.visible = false;
      return;
    }

    const here = this.inArena(p);
    if (this.phase === 0) {
      // asleep until Bolt walks in
      if (here && p.z < this.cz + this.hz - 2) {
        this.phase = 1;
        this.woke = true;
        this.state = 'roar';
        this.timer = 0;
        this.sound = 'rumble';
        this.flash = 1;
        this.toast = this.easy ? '⚠️ The Stone Guardian wakes up! When its fist gets stuck, jump on the glowing crystal!' : '⚠️ The Stone Guardian wakes up!';
      }
      return;
    }
    if (!here && this.state !== 'stuck') {
      // Bolt fell or went back: the Guardian waits with its fists up
      this.state = 'wait';
      for (const a of this.arms) { a.at.lerp(a.rest, Math.min(1, dt * 3)); this.setSolid(a, false); }
      for (const w of this.warns) w.g.visible = false;
      for (const r of this.rocks) { r.on = false; r.m.visible = false; }
      this.queue = [];
      return;
    }
    if (this.state === 'wait') { this.state = 'pause'; this.timer = 0.8; }

    this.timer -= dt;
    const a = this.arms[this.side];
    const other = this.arms[1 - this.side];
    other.at.lerp(V(other.rest.x, other.rest.y + Math.sin(t * 1.3) * 0.3, other.rest.z), Math.min(1, dt * 3));
    const fast = (this.phase === 3 ? 0.9 : this.phase === 2 ? 1 : 1.1) * (this.easy ? 1.5 : 1);

    switch (this.state) {
      case 'roar':        // waking up: a big roar, then it starts
        this.timer += dt * 2;
        if (this.timer > 2.2) { this.state = 'pause'; this.timer = 0.3; }
        break;
      case 'pause':
        if (this.timer <= 0) this.next();
        break;
      case 'aim': {       // the fist rises and follows Bolt (red circle), then stops following just before the slam
        const k = 1 - this.timer / this.aimFor;
        if (this.timer > this.aimFor * 0.3) this.target = this.floorSpot(p.x, p.z);
        a.at.lerp(V(this.target.x, this.floorY + 6.5, this.target.z), Math.min(1, dt * 5));
        this.warn(0, this.target.x, this.target.z, FIST.w * 0.75, k);
        if (this.timer <= 0) { this.state = 'drop'; this.timer = 0.22; }
        break;
      }
      case 'drop': {
        const k = 1 - this.timer / 0.22;
        a.at.set(this.target.x, this.floorY + 6.5 - 6.5 * k * k, this.target.z);
        if (this.timer <= 0) this.impact(a, p);
        break;
      }
      case 'stuck': {     // the fist is stuck in the floor: the weak spot glows. GROUND POUND IT!
        a.at.set(this.target.x, this.floorY, this.target.z);
        a.crystalLight.intensity = 8 + Math.sin(t * 10) * 3;
        a.crystal.material.emissiveIntensity = 2.5 + Math.sin(t * 10);
        // only solid once Bolt isn't inside it
        const over = Math.abs(p.x - a.at.x) < FIST.w / 2 + HW && Math.abs(p.z - a.at.z) < FIST.w / 2 + HW && p.y < a.at.y + FIST.h - 0.05;
        if (!over) this.setSolid(a, true);
        this.pos.set(a.at.x, a.at.y + FIST.h, a.at.z);
        // standing on it but not pounding? Lina shouts a tip
        if (player.ground === a.solid) {
          this.standTimer += dt;
          if (!player.moves?.pound || this.easy) this.hit(a);   // (no ground pound yet, or Easy mode: standing on it is enough)
          else if (this.standTimer > 0.7 && !this.saidPound) { this.saidPound = true; this.toast = this.easy ? 'Lina: "Bolt! Jump, then press Space again to GROUND POUND!"' : 'Lina: "Bolt! Jump and press X to GROUND POUND!"'; }
        }
        if (this.timer <= 0 && this.state === 'stuck') { this.state = 'lift'; this.timer = 0.6; this.setSolid(a, false); a.crystalLight.intensity = 0; }
        break;
      }
      case 'lift': {
        a.at.lerp(a.rest, Math.min(1, dt * 4));
        if (this.timer <= 0) { this.side = 1 - this.side; this.state = 'pause'; this.timer = 0.7 * fast; }
        break;
      }
      case 'rocks': {     // throwing rocks: each one flies in a high arc to a red circle
        let busy = false;
        for (const r of this.rocks) {
          if (!r.on) continue;
          busy = true;
          r.time += dt;
          if (r.time < 0) { r.m.visible = false; this.warn(r.i, r.to.x, r.to.z, 1.3, 0); continue; }
          const k = Math.min(1, r.time / r.dur);
          r.m.visible = true;
          r.m.position.lerpVectors(r.from, r.to, k);
          r.m.position.y += Math.sin(k * Math.PI) * 9;
          r.m.rotation.x += dt * 6;
          this.warn(r.i, r.to.x, r.to.z, 1.3, k);
          if (k >= 1) {
            r.on = false;
            r.m.visible = false;
            this.warns[r.i].g.visible = false;
            this.smash(r.to.x, this.floorY, r.to.z, 6);
            this.sound = 'break';
            const d = Math.hypot(p.x - r.to.x, p.z - r.to.z);
            if (d < (this.easy ? 0.9 : 1.3) + HW && p.y < this.floorY + 1.6 && p.y > this.floorY - 1) this.hurtFrom = r.to.clone();
          }
        }
        a.at.lerp(V(a.rest.x, a.rest.y + 2.5, a.rest.z + 1), Math.min(1, dt * 3));   // arm raised to throw
        if (!busy) { this.state = 'pause'; this.timer = 0.4; }
        break;
      }
      case 'phase': {     // between phases: it roars and shakes
        a.at.lerp(a.rest, Math.min(1, dt * 3));
        this.torso.rotation.z = Math.sin(t * 30) * 0.02 * Math.min(1, this.timer);
        if (this.timer <= 0) { this.state = 'pause'; this.timer = 0.5; }
        break;
      }
    }
  }

  next() {
    if (!this.queue.length) this.plan();
    const m = this.queue.shift();
    const a = this.arms[this.side];
    const p = this.lastPlayer;
    if (m.do === 'slam') {
      this.state = 'aim';
      this.aimFor = (this.phase === 3 ? 1.3 : this.phase === 2 ? 1.5 : 1.7) + (this.easy ? 0.9 : 0);
      this.timer = this.aimFor;
      this.target = this.floorSpot(a.at.x, a.at.z);
      this.saidPound = false;
      this.standTimer = 0;
    } else if (m.do === 'rocks') {
      this.state = 'rocks';
      this.sound = 'whoosh';
      const pp = this.playerPos ?? V(this.cx, this.floorY, this.cz);
      this.rocks.slice(0, m.n).forEach((r, i) => {
        r.on = true;
        r.i = i + 1;
        r.time = -i * 0.45;
        r.dur = 1.25;
        r.from = V(a.rest.x, a.rest.y + 4, a.rest.z + 1);
        const off = i === 0 ? V(0, 0, 0) : V((Math.random() - 0.5) * 7, 0, (Math.random() - 0.5) * 7);
        r.to = this.floorSpot(pp.x + off.x, pp.z + off.z);
      });
    }
    void p;
  }

  impact(a, p) {
    this.state = 'stuck';
    this.timer = (this.phase === 3 ? 2.7 : this.phase === 2 ? 3.0 : 3.4) + (this.easy ? 3 : 0);
    a.at.set(this.target.x, this.floorY, this.target.z);
    this.sound = 'thud';
    this.warns[0].g.visible = false;
    this.smash(this.target.x, this.floorY, this.target.z, 12);
    this.waveR = 1.6;
    this.waveX = this.target.x; this.waveZ = this.target.z;
    a.crystal.visible = true;
    // squashed under the fist?
    if (Math.abs(p.x - this.target.x) < FIST.w / 2 + HW && Math.abs(p.z - this.target.z) < FIST.w / 2 + HW && p.y < this.floorY + 2.5) {
      this.hurtFrom = this.target.clone();
    }
  }

  hit(a) {
    if (this.state !== 'stuck') return false;
    this.hits++;
    this.flash = 1;
    this.sound = 'break';
    a.crystal.visible = false;
    a.crystalLight.intensity = 0;
    this.smash(a.at.x, a.at.y + FIST.h, a.at.z, 14);
    this.setSolid(a, false);
    this.state = 'lift';
    this.timer = 0.5;
    this.queue = [];
    const per = this.easy ? 1 : 2;               // Easy mode: one hit per phase (3 in all) instead of two
    if (this.hits >= per * 3) {
      this.defeated = true;
      this.phase = 4;
      this.toast = '💥 The Stone Guardian is beaten!';
      this.sound = 'rumble';
    } else if (this.hits % per === 0) {
      this.phase = this.hits / per + 1;
      this.state = 'phase';
      this.timer = 2.2;
      this.toast = this.phase === 2
        ? '⚠️ It\'s angry! Now it throws rocks. Watch the red circles!'
        : this.easy ? '⚠️ Last one! Hit the crystal one more time!' : '⚠️ The floor is breaking! Stay on the solid stones!';
      if (this.phase === 3 && !this.easy) this.breakFloor();   // (Easy mode: the floor stays safe)
    } else {
      this.toast = `💥 Hit! ${per * 3 - this.hits} more to go!`;
    }
    return true;
  }

  // phase 3: some floor tiles shake, then fall into the lava
  breakFloor() {
    this.broke = true;
    this.breakTime = 0;
    for (const s of this.breakTiles) s.falling = true;
  }
  updateTiles(dt, t) {
    if (!this.broke) return;
    this.breakTime += dt;
    for (const s of this.breakTiles) {
      if (!s.falling) continue;
      const home = this.tileHome.get(s);
      if (this.breakTime < 1.6) {          // shaking
        s.group.position.y = home + Math.sin(t * 50) * 0.04;
        s.group.rotation.z = Math.sin(t * 37) * 0.02;
      } else {                             // falling
        if (this.world.solids.includes(s)) { this.world.solids.splice(this.world.solids.indexOf(s), 1); this.sound = 'crumble'; }
        const k = this.breakTime - 1.6;
        s.group.position.y = home - k * k * 6;
        s.group.rotation.x = k * 0.4;
        if (k > 2.5) s.group.visible = false;
      }
    }
  }

  // where the camera should look during the fight (null = not fighting)
  camFocus() {
    if (this.defeated || this.phase === 0 || !this.lastPlayer || !this.inArena(this.lastPlayer)) return null;
    // a fist is stuck in the floor: look at it, so Bolt can see where to pound
    if (this.state === 'stuck') { const a = this.arms[this.side]; return { x: a.at.x * 0.5 + this.cx * 0.5, z: a.at.z * 0.5 + this.gz * 0.5 }; }
    return { x: this.cx, z: this.gz };
  }

  // shockwave from a ground pound: did Bolt pound the weak spot?
  knockOut() {
    if (this.state !== 'stuck') return false;
    const a = this.arms[this.side];
    const p = this.lastPlayer;
    if (!p) return false;
    const dx = Math.abs(p.x - a.at.x), dz = Math.abs(p.z - a.at.z);
    // on top of the fist (with a little extra room)...
    if (dx < FIST.w / 2 + 0.8 && dz < FIST.w / 2 + 0.8 && p.y > a.at.y + FIST.h - 0.4) return this.hit(a);
    // ...or on the floor right next to it: the shockwave cracks the crystal too
    if (dx < FIST.w / 2 + 2 && dz < FIST.w / 2 + 2 && Math.abs(p.y - this.floorY) < 0.6) return this.hit(a);
    return false;
  }

  check(player) {
    this.lastPlayer = player.pos;
    this.playerPos = player.pos.clone();
    if (this.defeated || this.phase === 0) return null;
    const p = player.pos;
    if (this.hurtFrom) {
      this.pos.copy(this.hurtFrom);
      this.hurtFrom = null;
      return 'hurt';
    }
    // jump over the rolling ring!
    if (this.waveR > 0 && p.y < this.floorY + 0.35 && p.y > this.floorY - 0.5) {
      const d = Math.hypot(p.x - this.waveX, p.z - this.waveZ);
      if (Math.abs(d - this.waveR) < 0.45 && !this.easy) { this.pos.set(this.waveX, this.floorY, this.waveZ); return 'hurt'; }
    }
    return null;
  }
}

// ---------------------------------------------------------------------------
// Lina: a girl with a big red ribbon, dungarees, boots and her red toolbox. She holds her half of the Heart Gear.
// ---------------------------------------------------------------------------
export function makeLina() {
  const m = (c, r = 0.7, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, ...o });
  const hairM = m(0x5a3420, 0.75), red = m(0xd8333a, 0.5), denim = m(0x3a6ab0, 0.85), shirt = m(0xf8e8c8, 0.85), boot = m(0x4a2e1e, 0.7);
  const gearMat = new THREE.MeshStandardMaterial({ color: 0xffb040, emissive: 0xff6a10, emissiveIntensity: 1.6, metalness: 0.8, roughness: 0.25 });
  let half = null;
  const p = makePerson({
    height: 1.45, skin: 0xf2c6a0, eyeColor: 0x4a7a3a, pantsMat: denim, shirtMat: shirt, sleeveMat: shirt, shoeMat: boot,
    browMat: hairM, lipMat: m(0xc8706a, 0.5), stride: 1.1, headScale: 1.08,
    outfit(spine, add, k, h) {
      // dungarees: a denim bib with straps and a pocket over the shirt
      const bib = add(new THREE.CylinderGeometry(0.172 * k, 0.152 * k, h * 0.62, 14, 1, true, -1.1, 2.2), denim, 0, h * 0.31, 0, spine);
      bib.scale.z = 0.82;
      add(new THREE.BoxGeometry(0.1 * k, 0.07 * k, 0.02 * k), denim, 0, h * 0.42, 0.13 * k, spine);
      for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.035 * k, h * 0.45, 0.02 * k), denim, s * 0.08 * k, h * 0.72, 0.115 * k, spine);
      for (const s of [-1, 1]) add(new THREE.SphereGeometry(0.018 * k, 8, 6), m(0xd8b040, 0.3, { metalness: 0.8 }), s * 0.08 * k, h * 0.6, 0.13 * k, spine);   // brass buttons
    },
    hair(head, add, R) {
      const cap = add(new THREE.SphereGeometry(R * 1.07, 26, 18, 0, Math.PI * 2, 0, Math.PI * 0.52), hairM, 0, R * 0.04, -R * 0.03, head);
      cap.scale.set(0.97, 1.05, 1.02);
      cap.rotation.x = -0.42;   // tip the hair back so the hairline sits above the forehead, not over the eyes
      add(new THREE.SphereGeometry(R * 0.55, 16, 12), hairM, 0, R * 0.62, -R * 0.82, head);          // bun
      for (const s of [-1, 1]) {
        const bang = add(new THREE.SphereGeometry(R * 0.38, 12, 10), hairM, s * R * 0.4, R * 0.74, R * 0.6, head);   // fringe
        bang.scale.set(1.1, 0.45, 0.6);
        const side = add(new THREE.SphereGeometry(R * 0.32, 12, 10), hairM, s * R * 0.86, -R * 0.15, -R * 0.1, head);  // hair over the ears
        side.scale.set(0.5, 1.3, 0.9);
        const bow = add(new THREE.ConeGeometry(R * 0.36, R * 0.62, 4), red, s * R * 0.42, R * 0.95, -R * 0.92, head);    // the big red ribbon
        bow.rotation.z = s * Math.PI / 2;
        add(new THREE.SphereGeometry(R * 0.2, 10, 8), m(0xf09a9a, 0.8), s * R * 0.55, -R * 0.3, R * 0.72, head).scale.set(1, 0.6, 0.3);   // rosy cheeks
      }
      add(new THREE.SphereGeometry(R * 0.16, 8, 6), red, 0, R * 0.95, -R * 0.92, head);
      for (let i = 0; i < 6; i++) add(new THREE.SphereGeometry(R * 0.018, 5, 4), m(0xb07850, 0.9), (i % 3 - 1) * R * 0.12 + (i < 3 ? -R * 0.5 : R * 0.5), -R * 0.18 - (i % 2) * R * 0.05, R * 0.86, head);   // freckles
    },
    extras({ arms, add, k }) {
      const left = arms[0].hand, right = arms[1].hand;
      // the red toolbox in her left hand
      add(new THREE.BoxGeometry(0.26 * k, 0.15 * k, 0.12 * k), red, 0, -0.14 * k, 0.02 * k, left);
      add(new THREE.BoxGeometry(0.12 * k, 0.04 * k, 0.03 * k), m(0x333333), 0, -0.05 * k, 0.02 * k, left);
      // her half of the Heart Gear in her right hand
      half = add(new THREE.CylinderGeometry(0.14 * k, 0.14 * k, 0.045 * k, 16, 1, false, 0, Math.PI), gearMat, 0, -0.1 * k, 0.07 * k, right);
      half.rotation.x = Math.PI / 2;
    },
  });
  p.gear = half;
  return p;
}

// ---------------------------------------------------------------------------
// Grandpa: an old inventor with a white beard, round glasses, a leather apron and a walking stick.
// ---------------------------------------------------------------------------
export function makeGrandpa() {
  const m = (c, r = 0.7, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, ...o });
  const white = m(0xf2f0ea, 0.95), coat = m(0x5a6a4a, 0.85), apron = m(0x7a4a2a, 0.75), trousers = m(0x4a4038, 0.85), boot = m(0x2a1e16, 0.7);
  const brass = m(0xc89a40, 0.35, { metalness: 0.8 });
  let stick = null;
  const p = makePerson({
    height: 1.72, skin: 0xe8b896, eyeColor: 0x4a6a8a, pantsMat: trousers, shirtMat: coat, sleeveMat: coat, shoeMat: boot,
    browMat: white, browThick: 0.11, lipMat: m(0xa86a60, 0.6), stoop: 0.16, wide: 1.15, stride: 0.9, stepScale: 0.75, kneeBend: 0.08,
    holdStick: true, sleepyLids: 0.12, noseSize: 0.19,
    outfit(spine, add, k, h) {
      add(new THREE.BoxGeometry(0.3 * k, h * 0.78, 0.04 * k), apron, 0, h * 0.42, 0.14 * k, spine);              // leather apron
      for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.03 * k, h * 0.3, 0.02 * k), apron, s * 0.1 * k, h * 0.88, 0.13 * k, spine);
      add(new THREE.BoxGeometry(0.08 * k, 0.08 * k, 0.02 * k), brass, 0.07 * k, h * 0.5, 0.165 * k, spine);   // pocket watch
      add(new THREE.CylinderGeometry(0.004 * k, 0.004 * k, 0.12 * k, 4), brass, 0.02 * k, h * 0.58, 0.165 * k, spine).rotation.z = 1;
      for (let i = 0; i < 3; i++) add(new THREE.BoxGeometry(0.012 * k, 0.07 * k, 0.012 * k), m(0x888888, 0.4, { metalness: 0.8 }), -0.08 * k + i * 0.02 * k, h * 0.62, 0.165 * k, spine);   // tools in the apron pocket
    },
    hair(head, add, R) {
      // bald on top, white tufts at the sides, a big soft beard and moustache, bushy brows, round glasses
      for (const s of [-1, 1]) {
        const tuft = add(new THREE.SphereGeometry(R * 0.42, 12, 10), white, s * R * 0.78, R * 0.2, -R * 0.2, head);
        tuft.scale.set(0.6, 1, 1.1);
        add(new THREE.TorusGeometry(R * 0.24, R * 0.025, 8, 20), brass, s * R * 0.36, R * 0.12, R * 0.98, head);   // glasses
        const arm = add(new THREE.CylinderGeometry(R * 0.015, R * 0.015, R * 0.8, 4), brass, s * R * 0.62, R * 0.14, R * 0.55, head);
        arm.rotation.x = Math.PI / 2;
        add(new THREE.SphereGeometry(R * 0.2, 10, 8), m(0xf0a090, 0.8), s * R * 0.55, -R * 0.25, R * 0.7, head).scale.set(1, 0.6, 0.3);   // rosy cheeks
      }
      add(new THREE.CylinderGeometry(R * 0.02, R * 0.02, R * 0.25, 4), brass, 0, R * 0.12, R * 1.0, head).rotation.z = Math.PI / 2;
      const glassM = new THREE.MeshStandardMaterial({ color: 0xddeeff, transparent: true, opacity: 0.18, roughness: 0.05, metalness: 0.2 });
      for (const s of [-1, 1]) add(new THREE.CircleGeometry(R * 0.23, 18), glassM, s * R * 0.36, R * 0.12, R * 0.99, head);
      const beard = add(new THREE.SphereGeometry(R * 0.78, 18, 14), white, 0, -R * 0.62, R * 0.38, head);
      beard.scale.set(1, 1.15, 0.75);
      const beardTip = add(new THREE.ConeGeometry(R * 0.4, R * 0.6, 12), white, 0, -R * 1.25, R * 0.42, head);
      beardTip.rotation.x = Math.PI;
      for (const s of [-1, 1]) {
        const mo = add(new THREE.SphereGeometry(R * 0.25, 12, 8), white, s * R * 0.2, -R * 0.3, R * 0.9, head);   // moustache
        mo.scale.set(1.3, 0.55, 0.6);
        mo.rotation.z = s * -0.3;
      }
      for (let i = 0; i < 4; i++) { const w = add(new THREE.BoxGeometry(R * 0.5, R * 0.012, R * 0.01), m(0xc89478, 0.8), 0, R * 0.52 + i * R * 0.07, R * 0.86 - i * R * 0.05, head); w.rotation.x = -0.4 - i * 0.12; }   // forehead wrinkles
    },
    extras({ arms, add, k }) {
      stick = add(new THREE.CylinderGeometry(0.02 * k, 0.022 * k, 0.95 * k, 8), mats.woodDark, 0, -0.42 * k, 0.05 * k, arms[1].hand);
      add(new THREE.SphereGeometry(0.04 * k, 10, 8), brass, 0, 0.04 * k, 0.05 * k, arms[1].hand);   // the brass knob on top
    },
  });
  p.stick = stick;
  return p;
}
