// New dangers for the longer levels (one for each level):
//   Level 1  RollingLog   logs roll down the path toward you: jump over them
//   Level 2  FlameJet     a vent in the floor puffs smoke, then blasts a tall column of fire
//   Level 3  SpinBar      a long bar spins round a post at knee height: jump over it as it sweeps by
//   Level 4  SeedSpitter  a grumpy flower that spits seeds at you (jump on its head to stop it)
//   Level 5  Geyser       a crack in the rock bubbles, then blasts boiling steam high into the air
// Each one works like an enemy: update(dt, t, player), check(player) → 'hurt' / 'stomp' / null, reset().
import * as THREE from 'three';
import { mats } from './levels/common.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const HW = 0.38;   // Bolt's half width
const shadows = (g) => { g.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } }); return g; };
const cycle = (t, period, phase) => ((((t + phase) % period) + period) % period);

// ---------------------------------------------------------------------------
// Rolling log: rolls along z from z0 to z1 (toward Bolt), then a new one starts at z0 again.
// ---------------------------------------------------------------------------
export class RollingLog {
  constructor(root, x, y, z0, z1, { w = 5, r = 0.42, speed = 5, period = 4, phase = 0 } = {}) {
    this.x = x; this.y = y; this.z0 = z0; this.z1 = z1;
    this.w = w; this.r = r; this.speed = speed; this.period = period; this.phase = phase;
    this.pos = V(x, y + r, z0);
    this.sound = null;
    this.mesh = new THREE.Group();
    const log = new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, 14), mats.trunk);
    log.rotation.z = Math.PI / 2;
    this.mesh.add(log);
    // pale cut rings on the ends, and a few stubby branches
    const ringMat = new THREE.MeshStandardMaterial({ color: 0xd8b880, roughness: 0.9 });
    for (const s of [-1, 1]) {
      const ring = new THREE.Mesh(new THREE.CircleGeometry(r * 0.95, 14), ringMat);
      ring.position.x = s * (w / 2 + 0.01);
      ring.rotation.y = s * Math.PI / 2;
      this.mesh.add(ring);
    }
    for (let i = 0; i < 3; i++) {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 0.35, 5), mats.trunk);
      b.position.set(-w / 3 + i * (w / 3), r * 0.9, 0);
      b.rotation.x = i * 2.1;
      b.position.applyAxisAngle(V(1, 0, 0), i * 2.1);
      this.mesh.add(b);
    }
    shadows(this.mesh);
    root.add(this.mesh);
    this.roll = 0;
    this.travel = Math.abs(z1 - z0) / speed;
  }
  reset() {}
  update(dt, t) {
    const c = cycle(t, this.period, this.phase);
    const k = c / this.travel;              // 0 … 1 while it rolls
    const dir = Math.sign(this.z1 - this.z0);
    if (k <= 1) {
      this.mesh.visible = true;
      const z = this.z0 + (this.z1 - this.z0) * k;
      // it drops in from above at the start, and falls off the end
      const drop = Math.max(0, 1 - c / 0.3) * 2.5 + Math.max(0, (k - 0.95) / 0.05) * -2;
      this.pos.set(this.x, this.y + this.r + drop, z);
      this.mesh.position.copy(this.pos);
      this.mesh.rotation.x += (dir * this.speed * dt) / this.r;
      if (c < dt * 1.5) this.sound = 'thud';
    } else {
      this.mesh.visible = false;
      this.pos.set(this.x, this.y - 50, this.z0);
    }
  }
  check(player) {
    if (!this.mesh.visible) return null;
    const p = player.pos;
    if (Math.abs(p.x - this.x) > this.w / 2 + HW - 0.05) return null;
    if (Math.abs(p.z - this.pos.z) > this.r + HW - 0.1) return null;
    if (p.y > this.pos.y + this.r - 0.1 || p.y + player.height < this.pos.y - this.r) return null;
    return 'hurt';
  }
}

// ---------------------------------------------------------------------------
// Flame jet: a vent in the floor. It puffs smoke (warning!), then blasts fire up to `h` high.
// ---------------------------------------------------------------------------
const flameMat = new THREE.MeshStandardMaterial({ color: 0xffa030, emissive: 0xff5a10, emissiveIntensity: 2.6, transparent: true, opacity: 0.85, depthWrite: false });
const flameCore = new THREE.MeshStandardMaterial({ color: 0xfff0a0, emissive: 0xffd060, emissiveIntensity: 3, transparent: true, opacity: 0.9, depthWrite: false });
const smokeMat = new THREE.MeshStandardMaterial({ color: 0x5a5048, transparent: true, opacity: 0.5, depthWrite: false, roughness: 1 });
export class FlameJet {
  constructor(root, x, y, z, { r = 0.6, h = 3, period = 3, onFor = 1.1, phase = 0, light = true } = {}) {
    this.x = x; this.y = y; this.z = z; this.r = r; this.h = h;
    this.period = period; this.onFor = onFor; this.phase = phase;
    this.pos = V(x, y, z);
    this.sound = null;
    // an iron grate in the floor
    const grate = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.06, 16), new THREE.MeshStandardMaterial({ color: 0x2a2622, metalness: 0.6, roughness: 0.5 }));
    grate.position.set(x, y + 0.03, z);
    grate.receiveShadow = true;
    root.add(grate);
    const glow = new THREE.Mesh(new THREE.CircleGeometry(r * 0.75, 16).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff6a20, transparent: true, opacity: 0.3 }));
    glow.position.set(x, y + 0.07, z);
    root.add(glow);
    this.glow = glow;
    for (let i = -1; i <= 1; i++) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(r * 1.8, 0.05, 0.06), mats.darkStone);
      bar.position.set(x, y + 0.08, z + i * r * 0.45);
      root.add(bar);
    }
    this.fire = new THREE.Group();
    const outer = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.5, r * 0.85, 1, 12, 1, true).translate(0, 0.5, 0), flameMat);
    const inner = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.2, r * 0.45, 0.8, 10, 1, true).translate(0, 0.4, 0), flameCore);
    this.fire.add(outer, inner);
    this.fire.position.set(x, y, z);
    root.add(this.fire);
    this.smoke = new THREE.Mesh(new THREE.SphereGeometry(r * 0.7, 10, 8), smokeMat);
    root.add(this.smoke);
    this.light = light ? new THREE.PointLight(0xff7a20, 0, 7, 1.6) : null;
    if (this.light) { this.light.position.set(x, y + 1.2, z); root.add(this.light); }
    this.k = 0;
    this.update(0, 0);
  }
  reset() {}
  update(dt, t) {
    const c = cycle(t, this.period, this.phase);
    const warnAt = this.period - 0.7;                  // smoke puffs for 0.7 s before it fires
    let k = 0;
    if (c < this.onFor) k = Math.min(1, c / 0.12) * (c > this.onFor - 0.2 ? (this.onFor - c) / 0.2 : 1);
    if (k > 0 && this.k === 0) this.sound = 'whoosh';
    this.k = k;
    this.fire.visible = k > 0.02;
    const flick = 1 + Math.sin(t * 40) * 0.06;
    this.fire.scale.set(flick, Math.max(0.01, k * this.h * flick), flick);
    const warn = c > warnAt ? (c - warnAt) / 0.7 : 0;
    this.smoke.visible = warn > 0;
    this.smoke.position.set(this.x, this.y + 0.2 + warn * 0.8, this.z);
    this.smoke.scale.setScalar(0.4 + warn * 0.8);
    this.glow.material.opacity = 0.25 + warn * 0.5 + k * 0.4;
    if (this.light) this.light.intensity = k * 14 + warn * 3;
  }
  check(player) {
    if (this.k < 0.4) return null;
    const p = player.pos;
    if (Math.hypot(p.x - this.x, p.z - this.z) > this.r + HW - 0.1) return null;
    if (p.y > this.y + this.h * this.k) return null;
    return 'hurt';
  }
}

// ---------------------------------------------------------------------------
// Spin bar: a long stone-and-iron bar spinning round a post, just above the floor.
// Jump over it as it sweeps past. (The post in the middle is solid.)
// ---------------------------------------------------------------------------
export class SpinBar {
  constructor(root, world, x, y, z, { len = 2.8, speed = 1.6, phase = 0, h = 0.35 } = {}) {
    this.x = x; this.y = y; this.z = z; this.len = len; this.speed = speed; this.phase = phase; this.h = h;
    this.pos = V(x, y, z);
    this.sound = null;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.38, 1.1, 12), mats.templeStone);
    post.position.set(x, y + 0.55, z);
    root.add(shadows(post));
    world.solids.push({ min: V(x - 0.3, y, z - 0.3), max: V(x + 0.3, y + 1.1, z + 0.3), delta: V(0, 0, 0), surface: 'stone' });
    this.arm = new THREE.Group();
    this.arm.position.set(x, y + h, z);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(len * 2, 0.26, 0.26), new THREE.MeshStandardMaterial({ color: 0x5a5048, metalness: 0.5, roughness: 0.5 }));
    this.arm.add(bar);
    // spiky studs so it looks dangerous
    const stud = new THREE.ConeGeometry(0.08, 0.22, 5);
    const metal = new THREE.MeshStandardMaterial({ color: 0xc9ccd1, metalness: 0.8, roughness: 0.3 });
    for (let i = -3; i <= 3; i++) {
      if (i === 0) continue;
      for (const s of [-1, 1]) {
        const m = new THREE.Mesh(stud, metal);
        m.position.set((i / 3) * len * 0.92, 0, s * 0.18);
        m.rotation.x = s * Math.PI / 2;
        this.arm.add(m);
      }
    }
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.3, 12), mats.gold);
    cap.position.y = 0.05;
    this.arm.add(cap);
    root.add(shadows(this.arm));
    this.angle = 0;
    this.lastHalf = 0;
  }
  reset() {}
  update(dt, t) {
    this.angle = (t + this.phase) * this.speed;
    this.arm.rotation.y = this.angle;
    const half = Math.floor(this.angle / Math.PI);
    if (half !== this.lastHalf) { this.lastHalf = half; this.sound = 'whoosh'; }
  }
  check(player) {
    const p = player.pos;
    if (p.y > this.y + this.h + 0.2 || p.y + player.height < this.y + this.h - 0.15) return null;
    // distance from Bolt to the bar (a line through the post)
    const dx = p.x - this.x, dz = p.z - this.z;
    const ax = Math.cos(this.angle), az = -Math.sin(this.angle);
    const along = dx * ax + dz * az;
    if (Math.abs(along) > this.len + HW) return null;
    const across = Math.abs(-dx * az + dz * ax);
    if (across > 0.13 + HW - 0.05) return null;
    this.pos.set(this.x, p.y, this.z);
    return 'hurt';
  }
}

// ---------------------------------------------------------------------------
// Seed spitter: a big grumpy flower. When Bolt is in range it turns to face him,
// puffs up its cheeks (warning!) and spits a hard seed. Jump on its head to knock it out.
// ---------------------------------------------------------------------------
export class SeedSpitter {
  constructor(root, x, y, z, { range = 9, every = 2.2, phase = 0, speed = 8 } = {}) {
    this.home = V(x, y, z);
    this.pos = V(x, y + 1.3, z);
    this.range = range; this.every = every; this.phase = phase; this.speed = speed;
    this.sound = null;
    this.mesh = new THREE.Group();
    this.mesh.position.set(x, y, z);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.14, 1.1, 8), new THREE.MeshStandardMaterial({ color: 0x3f8a2a, roughness: 0.8 }));
    stem.position.y = 0.55;
    this.mesh.add(stem);
    for (const s of [-1, 1]) {
      const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 6), new THREE.MeshStandardMaterial({ color: 0x4fa83a, roughness: 0.8 }));
      leaf.scale.set(1, 0.15, 0.45);
      leaf.position.set(s * 0.3, 0.3, 0);
      leaf.rotation.z = s * 0.4;
      this.mesh.add(leaf);
    }
    this.head = new THREE.Group();
    this.head.position.y = 1.3;
    this.mesh.add(this.head);
    const petalMat = new THREE.MeshStandardMaterial({ color: 0xff5a3a, roughness: 0.6, side: THREE.DoubleSide });
    for (let i = 0; i < 8; i++) {
      const p = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 6), petalMat);
      const a = (i / 8) * Math.PI * 2;
      p.scale.set(1, 0.3, 0.55);
      p.position.set(Math.cos(a) * 0.38, Math.sin(a) * 0.38, -0.05);
      p.rotation.z = a;
      p.rotation.x = Math.PI / 2;
      this.head.add(p);
    }
    this.face = new THREE.Mesh(new THREE.SphereGeometry(0.28, 14, 10), new THREE.MeshStandardMaterial({ color: 0xffd040, roughness: 0.5 }));
    this.face.scale.z = 0.7;
    this.head.add(this.face);
    const dark = new THREE.MeshStandardMaterial({ color: 0x2a1a10 });
    for (const s of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), dark);
      eye.position.set(s * 0.1, 0.08, 0.19);
      this.head.add(eye);
      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.025, 0.02), dark);
      brow.position.set(s * 0.1, 0.15, 0.2);
      brow.rotation.z = s * 0.4;            // angry eyebrows
      this.head.add(brow);
    }
    this.mouth = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.03, 8, 14), dark);
    this.mouth.position.set(0, -0.08, 0.2);
    this.head.add(this.mouth);
    shadows(this.mesh);
    root.add(this.mesh);
    // the seed it spits
    this.seed = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), new THREE.MeshStandardMaterial({ color: 0x6a4a2a, roughness: 0.6 }));
    this.seed.castShadow = true;
    root.add(this.seed);
    this.seedPos = V(0, 0, 0);
    this.seedVel = V(0, 0, 0);
    this.reset();
  }
  reset() {
    this.alive = true;
    this.down = 0;
    this.timer = 0;
    this.seedLife = 0;
    this.seed.visible = false;
    this.mesh.visible = true;
    this.mesh.scale.setScalar(1);
  }
  knockOut() {
    if (!this.alive) return false;
    this.alive = false;
    this.down = 6;
    return true;
  }
  update(dt, t, player) {
    // the seed flies in a straight line
    if (this.seedLife > 0) {
      this.seedLife -= dt;
      this.seedPos.addScaledVector(this.seedVel, dt);
      this.seed.position.copy(this.seedPos);
      this.seed.rotation.x += dt * 12;
      if (this.seedLife <= 0) this.seed.visible = false;
    }
    if (!this.alive) {
      this.down -= dt;
      this.mesh.scale.y = Math.max(0.25, this.mesh.scale.y - dt * 4);    // squashed flat, then grows back
      if (this.down < 1) this.mesh.scale.y = 0.25 + (1 - this.down) * 0.75;
      if (this.down <= 0) { this.alive = true; this.mesh.scale.setScalar(1); }
      return;
    }
    const p = player.pos;
    const dx = p.x - this.home.x, dz = p.z - this.home.z;
    const dist = Math.hypot(dx, dz);
    const awake = dist < this.range && Math.abs(p.y - this.home.y) < 4;
    // turn to face Bolt (or sway sleepily)
    const want = awake ? Math.atan2(dx, dz) : Math.sin(t * 0.6 + this.phase) * 0.6;
    let d = want - this.mesh.rotation.y;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    this.mesh.rotation.y += d * Math.min(1, dt * 5);
    this.head.rotation.x = Math.sin(t * 2 + this.phase) * 0.1;
    if (!awake) { this.timer = 0; this.face.scale.set(1, 1, 0.7); return; }
    this.timer += dt;
    const c = cycle(this.timer, this.every, this.phase * 0.3);
    const warn = c > this.every - 0.6 ? (c - (this.every - 0.6)) / 0.6 : 0;
    this.face.scale.set(1 + warn * 0.35, 1 + warn * 0.25, 0.7 + warn * 0.3);   // puffing its cheeks
    this.mouth.scale.setScalar(1 - warn * 0.6);
    if (this.lastC !== undefined && c < this.lastC) {
      // SPIT!
      this.seedPos.set(this.home.x, this.home.y + 1.3, this.home.z);
      const tx = p.x, ty = p.y + 0.5, tz = p.z;
      this.seedVel.set(tx - this.seedPos.x, ty - this.seedPos.y, tz - this.seedPos.z).normalize().multiplyScalar(this.speed);
      this.seedLife = (this.range + 4) / this.speed;
      this.seed.visible = true;
      this.sound = 'snap';
    }
    this.lastC = c;
  }
  check(player) {
    const p = player.pos;
    if (this.seedLife > 0) {
      const dx = p.x - this.seedPos.x, dz = p.z - this.seedPos.z;
      const dy = this.seedPos.y - p.y;
      if (Math.hypot(dx, dz) < 0.16 + HW && dy > -0.15 && dy < player.height + 0.15) {
        this.seedLife = 0;
        this.seed.visible = false;
        this.pos.copy(this.seedPos);
        return 'hurt';
      }
    }
    if (!this.alive) return null;
    this.pos.set(this.home.x, this.home.y + 1.3, this.home.z);
    const dist = Math.hypot(p.x - this.home.x, p.z - this.home.z);
    const dy = p.y - (this.home.y + 1.3);
    if (dist < 0.65 && dy > -0.3 && dy < 0.7 && player.vel.y <= 0) { this.knockOut(); return 'stomp'; }
    if (dist < 0.5 && p.y < this.home.y + 1.3) return 'hurt';
    return null;
  }
}

// ---------------------------------------------------------------------------
// Geyser: a glowing crack in the cave floor. It bubbles and hisses (warning!),
// then blasts boiling steam high into the air. Wait for it to stop.
// ---------------------------------------------------------------------------
const steamMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x6a7a8a, emissiveIntensity: 0.6, transparent: true, opacity: 0.55, depthWrite: false, roughness: 1 });
export class Geyser {
  constructor(root, x, y, z, { r = 0.7, h = 5, period = 3.4, onFor = 1.3, phase = 0 } = {}) {
    this.x = x; this.y = y; this.z = z; this.r = r; this.h = h;
    this.period = period; this.onFor = onFor; this.phase = phase;
    this.pos = V(x, y, z);
    this.sound = null;
    const crack = new THREE.Mesh(new THREE.CircleGeometry(r, 12).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x1a2a3a, emissive: 0x2a8aff, emissiveIntensity: 0.6 }));
    crack.position.set(x, y + 0.03, z);
    root.add(crack);
    this.crack = crack;
    // a rim of rocks around it
    const rimGeo = new THREE.DodecahedronGeometry(0.2, 0);
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const rock = new THREE.Mesh(rimGeo, mats.stone);
      rock.position.set(x + Math.cos(a) * r, y + 0.08, z + Math.sin(a) * r);
      rock.scale.set(1, 0.6, 1);
      root.add(rock);
    }
    this.column = new THREE.Group();
    this.puffs = [];
    for (let i = 0; i < 7; i++) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), steamMat);
      this.column.add(m);
      this.puffs.push(m);
    }
    this.column.position.set(x, y, z);
    root.add(this.column);
    this.bubbles = [];
    for (let i = 0; i < 4; i++) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 5), steamMat);
      root.add(b);
      this.bubbles.push(b);
    }
    this.k = 0;
    this.update(0, 0);
  }
  reset() {}
  update(dt, t) {
    const c = cycle(t, this.period, this.phase);
    const warnAt = this.period - 0.8;
    let k = 0;
    if (c < this.onFor) k = Math.min(1, c / 0.15) * (c > this.onFor - 0.3 ? (this.onFor - c) / 0.3 : 1);
    if (k > 0 && this.k === 0) this.sound = 'wind';
    this.k = k;
    this.column.visible = k > 0.02;
    this.puffs.forEach((m, i) => {
      const f = ((t * 3 + i / this.puffs.length) % 1);
      m.position.set(Math.sin(t * 5 + i) * 0.15, f * this.h * k, Math.cos(t * 4 + i) * 0.15);
      m.scale.setScalar(this.r * (0.6 + f * 0.9));
    });
    const warn = c > warnAt ? (c - warnAt) / 0.8 : 0;
    this.bubbles.forEach((b, i) => {
      b.visible = warn > 0;
      const f = ((t * 2.5 + i * 0.25) % 1);
      b.position.set(this.x + Math.cos(i * 1.7) * this.r * 0.4, this.y + f * 0.6, this.z + Math.sin(i * 1.7) * this.r * 0.4);
    });
    this.crack.material.emissiveIntensity = 0.6 + warn * 1.6 + k * 2;
  }
  check(player) {
    if (this.k < 0.4) return null;
    const p = player.pos;
    if (Math.hypot(p.x - this.x, p.z - this.z) > this.r + HW - 0.1) return null;
    if (p.y > this.y + this.h * this.k) return null;
    return 'hurt';
  }
}
