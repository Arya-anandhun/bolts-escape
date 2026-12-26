// Sunken Lake things (Level 6):
//   JumpFish     a robot piranha that leaps out of the water in an arc (jump on it, or jump over it)
//   LilyPad      a big lily pad: stand on it too long and it sinks under you
//   Tide         the water in a stone basin rises and falls: get to high ground before it covers the stones!
//   Whirlpool    swirling water that drags Bolt toward its middle while he's in the air
//   Current      fast-flowing water that pushes Bolt sideways
//   Boat         an old rowboat that carries Bolt across the lake (works like the mine cart)
//   HeartGearHalf  half of the Heart Gear, floating on a pedestal: walk into it to take it
// Each one works like an enemy: update(dt, t, player), check(player) → 'hurt' / 'stomp' / null, reset().
import * as THREE from 'three';
import { mats } from './levels/common.js';
import { MineCart, CART_FLOOR } from './caves.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const HW = 0.38;   // Bolt's half width
const cycle = (t, period, phase) => ((((t + phase) % period) + period) % period);
const smooth = (k) => k * k * (3 - 2 * k);
const shadows = (g) => { g.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } }); return g; };
const M = {
  fish: new THREE.MeshStandardMaterial({ color: 0x5a6a7a, metalness: 0.75, roughness: 0.35 }),
  fishBelly: new THREE.MeshStandardMaterial({ color: 0xc0c8d0, metalness: 0.6, roughness: 0.4 }),
  fin: new THREE.MeshStandardMaterial({ color: 0xd04a3a, metalness: 0.4, roughness: 0.5, side: THREE.DoubleSide }),
  eye: new THREE.MeshStandardMaterial({ color: 0xffe040, emissive: 0xffa000, emissiveIntensity: 2.5 }),
  tooth: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 }),
  foam: new THREE.MeshBasicMaterial({ color: 0xe8fbff, transparent: true, opacity: 0.7, depthWrite: false }),
  pad: new THREE.MeshStandardMaterial({ color: 0x3f9a4a, roughness: 0.6 }),
  padDark: new THREE.MeshStandardMaterial({ color: 0x2c7a3a, roughness: 0.7 }),
  petal: new THREE.MeshStandardMaterial({ color: 0xffb8e0, emissive: 0xff6ac0, emissiveIntensity: 0.5, roughness: 0.5 }),
  boat: new THREE.MeshStandardMaterial({ color: 0x8a5a32, roughness: 0.85 }),
  boatDark: new THREE.MeshStandardMaterial({ color: 0x5a3a1e, roughness: 0.9 }),
  heart: new THREE.MeshStandardMaterial({ color: 0xffb040, emissive: 0xff6a10, emissiveIntensity: 1.8, metalness: 0.8, roughness: 0.25 }),
  heartCore: new THREE.MeshStandardMaterial({ color: 0xff3a5a, emissive: 0xff2040, emissiveIntensity: 3 }),
};

// ---------------------------------------------------------------------------
// Robot piranha. It leaps from `from` to `to` (both on the water) in a high arc.
//   Every `period` seconds, or (with trigger > 0) once when Bolt comes within `trigger` metres of it.
// Bubbles warn you just before it jumps. Land on it from above to knock it out.
// ---------------------------------------------------------------------------
export class JumpFish {
  constructor(root, from, to, { height = 2.2, dur = 1.1, period = 3, phase = 0, trigger = 0, warn = 0.5 } = {}) {
    this.from = from.clone(); this.to = to.clone();
    this.height = height; this.dur = dur; this.period = period; this.phase = phase;
    this.trigger = trigger; this.warn = warn;
    this.pos = from.clone();
    this.sound = null;
    this.mesh = new THREE.Group();
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.35, 16, 12), M.fish);
    body.scale.set(0.75, 0.85, 1.25);
    this.mesh.add(body);
    const belly = new THREE.Mesh(new THREE.SphereGeometry(0.3, 14, 10), M.fishBelly);
    belly.scale.set(0.7, 0.6, 1.1);
    belly.position.set(0, -0.1, 0.05);
    this.mesh.add(belly);
    for (const s of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), M.eye);
      eye.position.set(s * 0.2, 0.1, 0.3);
      this.mesh.add(eye);
      const side = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.3, 4), M.fin);
      side.rotation.z = s * Math.PI / 2;
      side.position.set(s * 0.3, -0.05, 0);
      this.mesh.add(side);
    }
    for (let i = 0; i < 5; i++) {   // a row of sharp metal teeth
      const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.1, 4), M.tooth);
      tooth.position.set(-0.12 + i * 0.06, -0.05, 0.42);
      tooth.rotation.x = Math.PI;
      this.mesh.add(tooth);
    }
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.4, 4), M.fin);
    tail.rotation.x = -Math.PI / 2;
    tail.scale.set(0.25, 1, 1);
    tail.position.z = -0.55;
    this.mesh.add(tail);
    this.tail = tail;
    const dorsal = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.35, 4), M.fin);
    dorsal.scale.set(0.2, 1, 1);
    dorsal.position.set(0, 0.35, -0.05);
    this.mesh.add(dorsal);
    shadows(this.mesh);
    root.add(this.mesh);
    // warning bubbles where it will jump out, and foam rings where it splashes
    this.bubbles = [];
    for (let i = 0; i < 6; i++) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 5), M.foam);
      root.add(b);
      this.bubbles.push(b);
    }
    this.rings = [from, to].map((p) => {
      const r = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.45, 20).rotateX(-Math.PI / 2), M.foam.clone());
      r.position.set(p.x, p.y + 0.02, p.z);
      root.add(r);
      return r;
    });
    this.reset();
  }
  reset() {
    this.state = this.trigger ? 'ready' : 'cycle';
    this.timer = 0;
    this.out = false;
    this.knocked = 0;
    this.mesh.visible = false;
  }
  // k = 0 … 1 along the jump
  place(k) {
    const p = this.pos.lerpVectors(this.from, this.to, k);
    p.y += 4 * this.height * k * (1 - k) - 0.15;
    this.mesh.position.copy(p);
    const dx = this.to.x - this.from.x, dz = this.to.z - this.from.z;
    this.mesh.rotation.set(0, Math.atan2(dx, dz), 0);
    this.mesh.rotateX(-Math.atan2(4 * this.height * (1 - 2 * k), Math.hypot(dx, dz)));
  }
  update(dt, t, player) {
    let k = -1, warn = 0;
    if (this.state === 'cycle') {
      const c = cycle(t, this.period, this.phase);
      if (c < this.dur) k = c / this.dur;
      else if (c > this.period - this.warn) warn = (c - (this.period - this.warn)) / this.warn;
    } else {
      // trigger mode: waits until Bolt comes close, jumps once, then waits for Bolt to go away and come back
      const near = player.pos.distanceTo(this.from) < this.trigger;
      if (this.state === 'ready' && near) { this.state = 'warn'; this.timer = 0; }
      else if (this.state === 'warn') { this.timer += dt; warn = this.timer / this.warn; if (this.timer >= this.warn) { this.state = 'leap'; this.timer = 0; } }
      else if (this.state === 'leap') { this.timer += dt; k = this.timer / this.dur; if (k >= 1) { this.state = 'done'; k = -1; } }
      else if (this.state === 'done' && player.pos.distanceTo(this.from) > this.trigger + 6) this.state = 'ready';
    }
    if (this.knocked > 0) { this.knocked -= dt; k = -1; }
    const was = this.out;
    this.out = k >= 0 && k <= 1;
    this.mesh.visible = this.out;
    if (this.out) {
      this.place(k);
      this.tail.rotation.y = Math.sin(t * 30) * 0.5;
      if (!was) this.sound = 'splash';
    }
    // foam rings: one where it leaves the water, one where it dives back in
    this.rings[0].material.opacity = this.out && k < 0.25 ? 0.8 * (1 - k * 4) : 0;
    this.rings[1].material.opacity = this.out && k > 0.75 ? 0.8 * ((k - 0.75) * 4) : 0;
    this.rings[0].scale.setScalar(1 + k * 3);
    this.bubbles.forEach((b, i) => {
      b.visible = warn > 0;
      const f = (t * 3 + i / 6) % 1;
      b.position.set(this.from.x + Math.cos(i * 2.1) * 0.35, this.from.y + f * 0.35, this.from.z + Math.sin(i * 2.1) * 0.35);
    });
  }
  check(player) {
    if (!this.out) return null;
    const p = player.pos, f = this.mesh.position;
    const dx = p.x - f.x, dz = p.z - f.z, dy = p.y - f.y;
    if (Math.hypot(dx, dz) > 0.75 || dy < -1.25 || dy > 0.45) return null;
    if (player.vel.y < 0 && dy > 0.05) { this.knocked = this.dur; this.out = false; this.mesh.visible = false; this.sound = 'splash'; return 'stomp'; }
    return 'hurt';
  }
  knockOut() {
    if (!this.out) return false;
    this.knocked = this.dur; this.out = false; this.mesh.visible = false; this.sound = 'splash';
    return true;
  }
}

// ---------------------------------------------------------------------------
// Lily pad: floats on the water. Stand on it and it slowly sinks; after `hold` seconds it goes under.
// It pops back up a few seconds later.
// ---------------------------------------------------------------------------
export class LilyPad {
  constructor(root, world, x, top, z, { size = 2.2, hold = 1.1, flower = false } = {}) {
    this.top = top; this.size = size; this.hold = hold;
    this.pos = V(x, top, z);
    this.sound = null;
    this.solid = { min: V(x - size / 2, top - 0.3, z - size / 2), max: V(x + size / 2, top, z + size / 2), delta: V(), surface: 'grass' };
    world.solids.push(this.solid);
    this.mesh = new THREE.Group();
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(size * 0.62, size * 0.62, 0.12, 28, 1, false, 0.3, Math.PI * 2 - 0.6), M.pad);
    pad.position.y = -0.06;
    this.mesh.add(pad);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(size * 0.6, 0.05, 6, 28, Math.PI * 2 - 0.6), M.padDark);
    rim.rotation.set(Math.PI / 2, 0, 0.3 - Math.PI / 2);
    this.mesh.add(rim);
    for (let i = 0; i < 6; i++) {   // veins
      const v = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.02, size * 0.55), M.padDark);
      const a = 0.6 + i * 0.95;
      v.position.set(Math.sin(a) * size * 0.28, 0.005, Math.cos(a) * size * 0.28);
      v.rotation.y = a;
      this.mesh.add(v);
    }
    if (flower) {
      for (let i = 0; i < 7; i++) {
        const pt = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), M.petal);
        const a = (i / 7) * Math.PI * 2;
        pt.scale.set(0.6, 0.5, 1.3);
        pt.position.set(-size * 0.3 + Math.cos(a) * 0.16, 0.12, size * 0.25 + Math.sin(a) * 0.16);
        pt.rotation.y = -a + Math.PI / 2;
        this.mesh.add(pt);
      }
    }
    this.mesh.position.copy(this.pos);
    this.mesh.rotation.y = (x * 7 + z * 3) % 6;
    shadows(this.mesh);
    root.add(this.mesh);
    this.reset();
  }
  reset() { this.on = 0; this.sunk = 0; this.dip = 0; this.setTop(this.top); }
  setTop(y) {
    const old = this.solid.max.y;
    this.solid.min.y = y - 0.3; this.solid.max.y = y;
    this.solid.delta.set(0, this.sunk > 0 ? 0 : y - old, 0);
  }
  update(dt, t, player) {
    const onIt = player.ground === this.solid;
    if (this.sunk > 0) {          // underwater: wait, then float back up
      this.sunk -= dt;
      if (this.sunk <= 0) { this.on = 0; this.dip = 0; this.solid.min.x -= 1000; this.solid.max.x -= 1000; this.mesh.visible = true; }
    } else {
      this.on = onIt ? this.on + dt : Math.max(0, this.on - dt * 0.6);
      if (this.on >= this.hold) {  // glub glub… gone
        this.sunk = 3; this.sound = 'splash';
        this.mesh.visible = false;
        this.solid.min.x += 1000; this.solid.max.x += 1000;
        return;
      }
    }
    const k = this.on / this.hold;
    const y = this.top - k * 0.45 + Math.sin(t * 1.6 + this.pos.x) * 0.03 * (1 - k);
    this.setTop(y);
    this.mesh.position.y = y;
    this.mesh.rotation.z = k > 0.5 ? Math.sin(t * 25) * 0.04 * k : 0;   // wobbles just before it goes under
  }
  check() { return null; }
}

// ---------------------------------------------------------------------------
// Tide: the water in a stone basin (x0…x1, z0…z1) rises and falls.
// Low tide: the low stones are dry. High tide: they're underwater, and so is anyone standing on them.
// ---------------------------------------------------------------------------
export class Tide {
  constructor(root, world, x0, x1, z0, z1, { low = -0.5, high = 0.95, period = 12, phase = 0, baseKill = -1, baseWater = -0.6 } = {}) {
    Object.assign(this, { world, x0, x1, z0, z1, low, high, period, phase, baseKill, baseWater });
    this.pos = V((x0 + x1) / 2, low, (z0 + z1) / 2);
    this.sound = null;
    this.toast = null;
    this.warned = false;
    const mat = new THREE.MeshStandardMaterial({ color: 0x2a8a9a, emissive: 0x0a3a4a, emissiveIntensity: 0.6, roughness: 0.12, metalness: 0.2, transparent: true, opacity: 0.82 });
    this.water = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z0 - z1), mat);
    this.water.rotation.x = -Math.PI / 2;
    this.water.position.set(this.pos.x, low, this.pos.z);
    root.add(this.water);
    this.level = low;
  }
  // the water height at time t: low … rising … high … falling
  levelAt(t) {
    const c = cycle(t, this.period, this.phase), P = this.period;
    const lowFor = P * 0.38, rise = P * 0.17, highFor = P * 0.28;
    if (c < lowFor) return this.low;
    if (c < lowFor + rise) return this.low + (this.high - this.low) * smooth((c - lowFor) / rise);
    if (c < lowFor + rise + highFor) return this.high;
    return this.high - (this.high - this.low) * smooth((c - lowFor - rise - highFor) / (P - lowFor - rise - highFor));
  }
  reset() {}
  update(dt, t, player) {
    const was = this.level;
    this.level = this.levelAt(t);
    this.water.position.y = this.level;
    const p = player.pos;
    const inside = p.x > this.x0 && p.x < this.x1 && p.z < this.z0 && p.z > this.z1;
    if (inside) {
      this.owns = true;   // this basin is the one setting the water level now
      this.world.killY = Math.min(this.level - 0.45, this.baseKill + 10);
      this.world.water = this.level;
      if (was === this.low && this.level > this.low) {
        this.sound = 'rumble';
        if (!this.warned) { this.warned = true; this.toast = '🌊 The water is rising! Get to the high stones!'; }
      }
    } else if (this.owns) {   // back on normal ground: the normal lake again (only if this basin changed it)
      this.owns = false;
      this.world.killY = this.baseKill;
      this.world.water = this.baseWater;
    }
  }
  check() { return null; }
}

// ---------------------------------------------------------------------------
// Whirlpool: a big swirl in the water. While Bolt is in the air above it, it drags him in toward
// the middle (and a little round and round). Falling in the middle = splash.
// ---------------------------------------------------------------------------
let whirlCount = 0;   // each whirlpool sits a hair higher than the last, so two overlapping pools never flicker
export class Whirlpool {
  constructor(root, x, y, z, { r = 8, pull = 3.2, swirl = 1.6 } = {}) {
    Object.assign(this, { x, y, z, r, pull, swirl });
    const lift = (whirlCount++ % 4) * 0.015;
    this.pos = V(x, y, z);
    this.sound = null;
    this.group = new THREE.Group();
    this.group.position.set(x, y + 0.02 + lift, z);
    const hole = new THREE.Mesh(new THREE.CircleGeometry(r * 0.22, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x041820 }));
    hole.position.y = 0.006;   // just above the outer ring's height
    hole.renderOrder = 1;
    Object.assign(hole.material, { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
    this.group.add(hole);
    this.rings = [];
    for (let i = 0; i < 6; i++) {
      const rad = r * (0.25 + i * 0.13);
      const ring = new THREE.Mesh(new THREE.RingGeometry(rad, rad + 0.12 + i * 0.03, 40, 1, 0, Math.PI * 1.3).rotateX(-Math.PI / 2), M.foam.clone());
      ring.material.opacity = 0.55 - i * 0.06;
      ring.position.y = -0.25 + i * 0.05;   // dips down toward the middle
      ring.renderOrder = 2 + i;               // always drawn in the same order (no popping)
      Object.assign(ring.material, { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 });   // always wins against the water it lies on
      this.group.add(ring);
      this.rings.push(ring);
    }
    root.add(this.group);
  }
  reset() {}
  update(dt, t, player) {
    this.rings.forEach((ring, i) => { ring.rotation.y = t * (2.2 - i * 0.25) + i; });
    this.group.children[0].scale.setScalar(1 + Math.sin(t * 3) * 0.05);
    const p = player.pos;
    const dx = this.x - p.x, dz = this.z - p.z, d = Math.hypot(dx, dz);
    if (d < this.r && d > 0.01 && !player.onGround && p.y < this.y + 6) {
      const k = 1 - d / this.r * 0.5;
      player.wind.x += (dx / d) * this.pull * k + (-dz / d) * this.swirl;
      player.wind.z += (dz / d) * this.pull * k + (dx / d) * this.swirl;
    }
    if (Math.random() < dt * 0.4 && d < this.r + 5) this.sound = 'whoosh';
  }
  check() { return null; }
}

// ---------------------------------------------------------------------------
// Current: fast water flowing across a strip of the lake. It pushes Bolt along (dir = {x, z})
// while he's over it, on a stone or in the air. White streaks show which way it flows.
// ---------------------------------------------------------------------------
export class Current {
  constructor(root, x0, x1, z0, z1, y, dir, strength = 3) {
    Object.assign(this, { x0, x1, z0, z1, y, dir, strength });
    this.pos = V((x0 + x1) / 2, y, (z0 + z1) / 2);
    this.sound = null;
    this.streaks = [];
    const geo = new THREE.PlaneGeometry(0.08, 1.4).rotateX(-Math.PI / 2);
    if (dir.x !== 0) geo.rotateY(Math.PI / 2);
    for (let i = 0; i < 40; i++) {
      const s = new THREE.Mesh(geo, M.foam.clone());
      s.userData = { u: Math.random(), v: Math.random(), sp: 0.7 + Math.random() * 0.6 };
      s.position.y = y + 0.03;
      root.add(s);
      this.streaks.push(s);
    }
  }
  reset() {}
  update(dt, t, player) {
    const W = this.x1 - this.x0, D = this.z0 - this.z1;
    for (const s of this.streaks) {
      const u = s.userData;
      if (this.dir.x !== 0) u.u = (u.u + dt * this.strength * u.sp / W) % 1; else u.v = (u.v + dt * this.strength * u.sp / D) % 1;
      const along = this.dir.x < 0 || this.dir.z > 0 ? 1 - (this.dir.x !== 0 ? u.u : u.v) : (this.dir.x !== 0 ? u.u : u.v);
      s.position.x = this.x0 + (this.dir.x !== 0 ? along : u.u) * W;
      s.position.z = this.z0 - (this.dir.x !== 0 ? u.v : along) * D;
      s.material.opacity = 0.6 * Math.sin(along * Math.PI);
    }
    const p = player.pos;
    if (p.x > this.x0 && p.x < this.x1 && p.z < this.z0 && p.z > this.z1 && p.y < this.y + 3) {
      // in the air the water can't grab you as hard
      const k = player.onGround ? 1 : 0.55;
      player.wind.x += this.dir.x * this.strength * k;
      player.wind.z += this.dir.z * this.strength * k;
    }
  }
  check() { return null; }
}

// ---------------------------------------------------------------------------
// Boat: an old wooden rowboat. Hop in and it glides along `points` (on the water). Works just like the mine cart.
// ---------------------------------------------------------------------------
export class Boat extends MineCart {
  constructor(root, world, points, speed = 6) {
    super(root, world, points, speed);
    // swap the cart's look for a boat
    this.mesh.remove(...this.wheels);
    this.wheels = [];
    this.tub.clear();
    this.W = 1.7; this.D = 2.8;
    const box = (w, h, d, mat, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); this.tub.add(m); return m; };
    box(this.W, 0.1, this.D, M.boatDark, 0, CART_FLOOR - 0.05, 0);                    // deck
    for (const s of [-1, 1]) {
      box(0.1, 0.5, this.D, M.boat, s * (this.W / 2 - 0.05), CART_FLOOR - 0.05, 0);   // sides
      box(this.W, 0.5, 0.1, M.boat, 0, CART_FLOOR - 0.05, s * (this.D / 2 - 0.05));   // ends
    }
    const hull = new THREE.Mesh(new THREE.CylinderGeometry(this.W / 2, this.W / 2 * 0.6, this.D, 10, 1, false, Math.PI / 2, Math.PI), M.boat);
    hull.rotation.set(Math.PI / 2, 0, Math.PI);
    hull.scale.set(1, 1, 0.7);
    hull.position.y = CART_FLOOR - 0.1;
    this.tub.add(hull);
    const prow = new THREE.Mesh(new THREE.ConeGeometry(this.W / 2, 0.9, 4), M.boat);
    prow.rotation.set(-Math.PI / 2, Math.PI / 4, 0);
    prow.scale.set(1, 1, 0.45);
    prow.position.set(0, CART_FLOOR - 0.2, -this.D / 2 - 0.4);
    this.tub.add(prow);
    box(this.W - 0.2, 0.08, 0.3, M.boat, 0, CART_FLOOR + 0.12, 0.6);                 // a seat
    // a little lantern on a pole at the front
    const pole = box(0.04, 0.9, 0.04, M.boatDark, 0.6, CART_FLOOR + 0.4, -this.D / 2 + 0.15);
    pole.castShadow = false;
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), mats.glow);
    lamp.position.set(0.6, CART_FLOOR + 0.9, -this.D / 2 + 0.15);
    this.tub.add(lamp);
    const light = new THREE.PointLight(0x9ff4ff, 4, 7, 1.6);
    light.position.copy(lamp.position);
    this.tub.add(light);
    // a ripple wake behind it
    this.wake = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.15, 24, 1, Math.PI * 0.15, Math.PI * 0.7).rotateX(-Math.PI / 2), M.foam.clone());
    this.wake.position.set(0, 0.06, 1.3);
    this.mesh.add(this.wake);
    shadows(this.tub);
    this.place(0);
    this.solid.surface = 'wood';
  }
  update(dt, t, player) {
    super.update(dt, t, player);
    // boats don't clack: a splash when it sets off, quiet gliding after that
    if (this.sound === 'clack') this.sound = this.v < 0.5 ? 'splash' : null;
    if (this.sound === 'thud') this.sound = 'bonk';
    this.tub.position.y = Math.sin(t * 2.2) * 0.04;
    this.tub.rotation.z = Math.sin(t * 1.7) * 0.03;
    this.wake.material.opacity = Math.min(0.7, this.v * 0.12);
  }
}

// ---------------------------------------------------------------------------
// Half of the Heart Gear: floats and glows above a stone pedestal. Walk into it to take it.
// ---------------------------------------------------------------------------
export class HeartGearHalf {
  constructor(root, world, x, y, z) {
    this.pos = V(x, y, z);
    this.sound = null;
    this.toast = null;
    // the pedestal
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.6, 1, 8), mats.templeStone);
    ped.position.set(x, y + 0.5, z);
    shadows(ped);
    root.add(ped);
    world.solids.push({ min: V(x - 0.5, y, z - 0.5), max: V(x + 0.5, y + 1, z + 0.5), delta: V(), surface: 'stone' });
    // half a big gear: a half disc with teeth and a glowing heart-shaped core
    this.gear = new THREE.Group();
    const half = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.14, 24, 1, false, 0, Math.PI), M.heart);
    half.rotation.x = Math.PI / 2;
    this.gear.add(half);
    for (let i = 0; i < 5; i++) {
      const a = (i / 4) * Math.PI;
      const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.18, 0.14), M.heart);
      tooth.position.set(Math.sin(a) * 0.56, Math.cos(a) * 0.56, 0);
      tooth.rotation.z = -a;
      this.gear.add(tooth);
    }
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 10, 0, Math.PI), M.heartCore);
    core.rotation.y = -Math.PI / 2;
    core.scale.set(1, 1, 0.5);
    this.gear.add(core);
    // the jagged broken edge
    for (let i = 0; i < 5; i++) {
      const j = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.14, 4), M.heart);
      j.position.set(-0.02, -0.4 + i * 0.2, 0);
      j.rotation.z = Math.PI / 2;
      this.gear.add(j);
    }
    this.gear.position.set(x, y + 1.7, z);
    root.add(this.gear);
    this.light = new THREE.PointLight(0xff8a40, 8, 8, 1.5);
    this.light.position.set(x, y + 1.9, z);
    root.add(this.light);
    this.reset();
  }
  reset() { this.got = false; this.k = 0; this.gear.visible = true; this.gear.scale.setScalar(1); this.light.intensity = 8; }
  update(dt, t, player) {
    if (!this.got) {
      this.gear.rotation.y = t * 1.2;
      this.gear.position.y = this.pos.y + 1.7 + Math.sin(t * 2) * 0.1;
      this.light.intensity = 7 + Math.sin(t * 4) * 1.5;
      const d = Math.hypot(player.pos.x - this.pos.x, player.pos.z - this.pos.z);
      if (d < 1.4 && player.pos.y > this.pos.y - 0.5) {
        this.got = true;
        this.sound = 'upgrade';
        this.toast = '❤️ You found half of the Heart Gear!';
      }
    } else if (this.k < 1) {
      // it flies down into Bolt's chest
      this.k = Math.min(1, this.k + dt * 1.6);
      this.gear.position.lerp(V(player.pos.x, player.pos.y + 0.6, player.pos.z), this.k);
      this.gear.scale.setScalar(1 - this.k * 0.8);
      this.gear.rotation.y += dt * 12;
      this.light.intensity = 8 * (1 - this.k);
      if (this.k >= 1) this.gear.visible = false;
    }
  }
  check() { return null; }
}
