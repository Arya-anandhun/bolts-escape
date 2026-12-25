// Crystal Caves things (Level 5): the mine cart, wooden beams over the track, falling stalactites and crystal bats.
// Each one works like an enemy: update(dt, t, player), check(player) → 'hurt' / 'stomp' / null, reset().
import * as THREE from 'three';
import { mats } from './levels/common.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const M = {
  iron: new THREE.MeshStandardMaterial({ color: 0x3a3632, metalness: 0.7, roughness: 0.45 }),
  rust: new THREE.MeshStandardMaterial({ color: 0x7a4a2a, metalness: 0.4, roughness: 0.7 }),
  rock: new THREE.MeshStandardMaterial({ color: 0x5a5560, roughness: 0.95, flatShading: true }),
  shadow: new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0, depthWrite: false }),
  batBody: new THREE.MeshStandardMaterial({ color: 0x3a2a50, roughness: 0.6 }),
  batWing: new THREE.MeshStandardMaterial({ color: 0x55407a, roughness: 0.7, side: THREE.DoubleSide }),
  batCrystal: new THREE.MeshStandardMaterial({ color: 0x8ff0ff, emissive: 0x3fd0ff, emissiveIntensity: 1.6, roughness: 0.2 }),
  eye: new THREE.MeshStandardMaterial({ color: 0xff4040, emissive: 0xff2020, emissiveIntensity: 3 }),
  lampGlow: new THREE.MeshStandardMaterial({ color: 0xfff0b0, emissive: 0xffc860, emissiveIntensity: 3 }),
};
const shadows = (g) => g.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
const HALF = 0.38, HEIGHT = 1.05;   // Bolt's size

// ---------------------------------------------------------------------------
// Mine cart: hop in and it rolls along the rails to the end of the track.
// points = the top of the rails along the way. If Bolt falls off, a new cart rolls back to the start.
// ---------------------------------------------------------------------------
export const CART_FLOOR = 0.55;   // how high the cart floor is above the rails
export class MineCart {
  constructor(root, world, points, speed = 7.5) {
    this.world = world;
    this.points = points;
    this.speed = speed;
    this.lens = [];
    this.total = 0;
    for (let i = 1; i < points.length; i++) { const l = points[i].distanceTo(points[i - 1]); this.lens.push(l); this.total += l; }
    this.pos = points[0].clone();
    this.sound = null;
    const W = 1.5, D = 2.2;
    this.W = W; this.D = D;
    this.solid = { min: V(0, 0, 0), max: V(0, 0, 0), delta: V(0, 0, 0), surface: 'wood', cart: true };
    world.solids.push(this.solid);

    // the cart: a wooden tub with iron bands, on four wheels, with a little lantern
    this.mesh = new THREE.Group();
    this.tub = new THREE.Group();
    this.mesh.add(this.tub);
    const box = (w, h, d, mat, x, y, z, parent = this.tub) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); parent.add(m); return m; };
    box(W, 0.12, D, mats.woodDark, 0, CART_FLOOR - 0.06, 0);                    // floor
    for (const s of [-1, 1]) {
      box(0.1, 0.42, D, mats.wood, s * (W / 2 - 0.05), CART_FLOOR + 0.15, 0);    // sides
      box(W, 0.42, 0.1, mats.wood, 0, CART_FLOOR + 0.15, s * (D / 2 - 0.05));    // front and back
      box(W + 0.04, 0.08, 0.14, M.iron, 0, CART_FLOOR + 0.3, s * (D / 2 - 0.05));   // iron bands
      box(0.14, 0.08, D + 0.04, M.iron, s * (W / 2 - 0.05), CART_FLOOR + 0.3, 0);
    }
    box(W * 0.8, 0.3, D * 0.8, M.rust, 0, CART_FLOOR - 0.25, 0);                 // under-frame
    this.wheels = [];
    const wheelGeo = new THREE.CylinderGeometry(0.2, 0.2, 0.1, 14).rotateZ(Math.PI / 2);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const w = new THREE.Mesh(wheelGeo, M.iron);
      w.position.set(sx * 0.55, 0.2, sz * 0.7);
      this.mesh.add(w);
      this.wheels.push(w);
    }
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), M.lampGlow);
    lamp.position.set(W / 2 - 0.1, CART_FLOOR + 0.5, -D / 2 + 0.1);
    this.tub.add(lamp);
    const pole = box(0.03, 0.2, 0.03, M.iron, W / 2 - 0.1, CART_FLOOR + 0.4, -D / 2 + 0.1);
    pole.castShadow = false;
    shadows(this.mesh);
    root.add(this.mesh);
    this.reset();
  }
  // where the cart is after rolling s metres
  at(s, out) {
    let i = 0;
    while (i < this.lens.length - 1 && s > this.lens[i]) { s -= this.lens[i]; i++; }
    const k = Math.min(1, s / this.lens[i]);
    out.lerpVectors(this.points[i], this.points[i + 1], k);
    return i;
  }
  place(dt) {
    const old = this.pos.clone();
    const i = this.at(this.s, this.pos);
    const a = this.points[i], b = this.points[i + 1];
    this.mesh.position.copy(this.pos);
    this.mesh.rotation.y = Math.atan2(b.x - a.x, b.z - a.z) + Math.PI;
    this.mesh.rotation.x = 0;
    this.tub.rotation.x = Math.atan2(b.y - a.y, Math.hypot(b.x - a.x, b.z - a.z)) * -0.6;   // tips a little on slopes
    const top = this.pos.y + CART_FLOOR;
    this.solid.min.set(this.pos.x - this.W / 2, top - 0.5, this.pos.z - this.D / 2);
    this.solid.max.set(this.pos.x + this.W / 2, top, this.pos.z + this.D / 2);
    this.solid.delta.copy(this.pos).sub(old);
    for (const w of this.wheels) w.rotation.x -= (this.v * dt) / 0.2;
  }
  reset() {
    this.s = 0;
    this.v = 0;
    this.state = 'wait';
    this.timer = 0;
    this.away = 0;
    this.clack = 0;
    this.place(0);
    this.solid.delta.set(0, 0, 0);
  }
  update(dt, t, player) {
    const p = player.pos;
    const top = this.pos.y + CART_FLOOR;
    const onIt = player.ground === this.solid;
    const above = Math.abs(p.x - this.pos.x) < this.W / 2 + 0.4 && Math.abs(p.z - this.pos.z) < this.D / 2 + 0.4 && p.y > top - 0.4 && p.y < top + 6;
    if (this.state === 'wait') {
      this.timer = onIt ? this.timer + dt : 0;
      if (this.timer > 0.45) { this.state = 'go'; this.sound = 'clack'; }
    } else if (this.state === 'go') {
      this.v = Math.min(this.speed, this.v + this.speed * 0.9 * dt);
      this.s += this.v * dt;
      this.clack -= dt;
      if (this.clack <= 0) { this.clack = 0.32; this.sound = 'clack'; }
      if (this.s >= this.total) { this.s = this.total; this.state = 'done'; this.v = 0; this.sound = 'thud'; }
    }
    // Bolt fell off (or got off at the end): after a moment a new cart is back at the start
    if (this.state !== 'wait' && !onIt && !above) {
      this.away += dt;
      if (this.away > 1.4) { this.reset(); return; }
    } else this.away = 0;
    this.place(dt);
    // jumping in the cart: Bolt keeps moving with it through the air
    if (!player.onGround && above && this.state === 'go') p.add(this.solid.delta);
  }
  check() { return null; }
}

// ---------------------------------------------------------------------------
// A wooden beam across the track at knee height: jump over it while the cart rolls underneath.
// y = the bottom of the beam.
// ---------------------------------------------------------------------------
export class TrackBeam {
  constructor(root, x, y, z, w = 3.4, postDown = 6) {
    this.pos = V(x, y, z);
    this.w = w;
    this.h = 0.42;
    this.sound = null;
    const g = new THREE.Group();
    const beam = new THREE.Mesh(new THREE.BoxGeometry(w, this.h, 0.4), mats.wood);
    beam.position.y = this.h / 2;
    g.add(beam);
    // yellow-and-black warning stripes
    const stripe = new THREE.MeshStandardMaterial({ color: 0xffc83a, roughness: 0.6 });
    for (let i = 0; i < 5; i++) {
      const s = new THREE.Mesh(new THREE.BoxGeometry(0.25, this.h + 0.02, 0.42), stripe);
      s.position.set(-w / 2 + 0.4 + i * ((w - 0.8) / 4), this.h / 2, 0);
      s.rotation.z = 0.5;
      g.add(s);
    }
    for (const s of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.3, postDown + this.h, 0.3), mats.woodDark);
      post.position.set(s * (w / 2 + 0.15), (this.h - postDown) / 2, 0);
      g.add(post);
    }
    g.position.copy(this.pos);
    shadows(g);
    root.add(g);
  }
  reset() {}
  update() {}
  check(player) {
    const p = player.pos;
    if (Math.abs(p.z - this.pos.z) > 0.2 + HALF || Math.abs(p.x - this.pos.x) > this.w / 2) return null;
    if (p.y < this.pos.y + this.h && p.y + player.height > this.pos.y) return 'hurt';
    return null;
  }
}

// ---------------------------------------------------------------------------
// Stalactite: a pointy rock on the ceiling. Walk underneath and it shakes, then drops.
// A dark spot on the ground shows where it will land. It grows back after a while.
// every = drop on a timer instead (seconds between drops), phase = start offset.
// ---------------------------------------------------------------------------
const stalGeo = new THREE.ConeGeometry(1, 1, 7).rotateX(Math.PI).translate(0, -0.5, 0);   // tip at the bottom
export class Stalactite {
  constructor(root, x, ceilY, z, floorY, { r = 0.32, len = 1.6, trigger = 1.6, every = 0, phase = 0 } = {}) {
    this.x = x; this.z = z;
    this.ceilY = ceilY;
    this.floorY = floorY;
    this.r = r; this.len = len;
    this.trigger = trigger;
    this.every = every; this.phase = phase;
    this.pos = V(x, ceilY, z);
    this.sound = null;
    this.mesh = new THREE.Group();
    const cone = new THREE.Mesh(stalGeo, M.rock);
    cone.scale.set(r, len, r);
    this.mesh.add(cone);
    shadows(this.mesh);
    root.add(this.mesh);
    // the base it hangs from
    const base = new THREE.Mesh(new THREE.DodecahedronGeometry(r * 2.2, 0), M.rock);
    base.position.set(x, ceilY + r * 0.8, z);
    base.scale.y = 0.6;
    root.add(base);
    this.shadow = new THREE.Mesh(new THREE.CircleGeometry(r * 1.6, 16).rotateX(-Math.PI / 2), M.shadow.clone());
    this.shadow.position.set(x, floorY + 0.03, z);
    this.shadow.renderOrder = 2;
    root.add(this.shadow);
    this.reset();
  }
  reset() {
    this.state = 'hang';
    this.timer = 0;
    this.vy = 0;
    this.tipY = this.ceilY - this.len;
    this.mesh.visible = true;
    this.mesh.scale.setScalar(1);
    this.place(0);
  }
  place(shake) {
    this.mesh.position.set(this.x + shake * (Math.random() - 0.5) * 0.12, this.tipY + this.len, this.z + shake * (Math.random() - 0.5) * 0.12);
    this.pos.set(this.x, this.tipY, this.z);
  }
  update(dt, t, player) {
    this.timer += dt;
    const p = player.pos;
    if (this.state === 'hang') {
      const near = Math.hypot(p.x - this.x, p.z - this.z) < this.trigger && p.y < this.tipY && p.y > this.floorY - 1.5;
      const timed = this.every > 0 && (((t + this.phase) % this.every) + this.every) % this.every < dt * 1.5;
      if ((this.every === 0 && near) || timed) { this.state = 'shake'; this.timer = 0; this.sound = 'crumble'; }
      this.place(0);
    } else if (this.state === 'shake') {
      this.place(1);
      if (this.timer > 0.42) { this.state = 'fall'; this.timer = 0; this.vy = 0; }
    } else if (this.state === 'fall') {
      this.vy -= 32 * dt;
      this.tipY += this.vy * dt;
      this.place(0);
      if (this.tipY <= this.floorY) {
        this.state = 'gone'; this.timer = 0; this.mesh.visible = false; this.sound = 'thud';
      }
    } else if (this.state === 'gone') {
      if (this.timer > (this.every > 0 ? Math.min(2, this.every * 0.5) : 3)) {
        this.state = 'grow'; this.timer = 0; this.tipY = this.ceilY - this.len;
        this.mesh.visible = true;
      }
    } else if (this.state === 'grow') {
      const k = Math.min(1, this.timer / 0.8);
      this.mesh.scale.setScalar(0.05 + k * 0.95);
      this.place(0);
      if (k >= 1) { this.state = 'hang'; this.timer = 0; }
    }
    // the warning spot on the floor
    const warn = this.state === 'shake' ? 0.3 + Math.min(1, this.timer / 0.42) * 0.3 : this.state === 'fall' ? 0.65 : 0;
    this.shadow.material.opacity = warn;
  }
  check(player) {
    if (this.state !== 'fall') return null;
    const p = player.pos;
    if (Math.hypot(p.x - this.x, p.z - this.z) > this.r + HALF) return null;
    // the falling rock overlaps Bolt from his feet up to his head
    if (this.tipY < p.y + player.height && this.tipY + this.len > p.y) return 'hurt';
    return null;
  }
}

// ---------------------------------------------------------------------------
// Crystal bat: hangs upside down on the ceiling. Come near and it wakes up with a screech,
// then swoops at where you are GOING to be. Jump on it or ground-pound it to knock it out.
// ---------------------------------------------------------------------------
export class CrystalBat {
  constructor(root, x, y, z, range = 7) {
    this.home = V(x, y, z);
    this.range = range;
    this.pos = this.home.clone();
    this.sound = null;
    this.mesh = new THREE.Group();
    this.body = new THREE.Group();
    this.mesh.add(this.body);
    const add = (geo, mat, px, py, pz, parent = this.body) => { const m = new THREE.Mesh(geo, mat); m.position.set(px, py, pz); parent.add(m); return m; };
    add(new THREE.SphereGeometry(0.28, 14, 10), M.batBody, 0, 0, 0).scale.set(1, 0.9, 1.15);
    add(new THREE.SphereGeometry(0.19, 12, 10), M.batBody, 0, 0.12, 0.26);            // head
    for (const s of [-1, 1]) {
      add(new THREE.SphereGeometry(0.045, 8, 6), M.eye, s * 0.08, 0.17, 0.42);
      add(new THREE.ConeGeometry(0.07, 0.2, 4), M.batBody, s * 0.11, 0.32, 0.24).rotation.z = -s * 0.3;   // ears
    }
    // glowing crystal spikes along its back
    for (let i = 0; i < 3; i++) add(new THREE.OctahedronGeometry(0.09 - i * 0.015, 0), M.batCrystal, 0, 0.26 - i * 0.04, 0.05 - i * 0.15).scale.y = 2;
    const wingShape = new THREE.Shape();
    wingShape.moveTo(0, 0); wingShape.lineTo(0.75, 0.15); wingShape.lineTo(0.65, -0.12); wingShape.lineTo(0.45, -0.04);
    wingShape.lineTo(0.32, -0.2); wingShape.lineTo(0.18, -0.06); wingShape.lineTo(0, -0.18); wingShape.lineTo(0, 0);
    const wingGeo = new THREE.ShapeGeometry(wingShape).rotateX(-Math.PI / 2);
    this.wings = [];
    for (const s of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.position.set(s * 0.2, 0.05, 0);
      const w = new THREE.Mesh(wingGeo, M.batWing);
      w.scale.x = s;
      pivot.add(w);
      this.body.add(pivot);
      this.wings.push({ pivot, s });
    }
    this.glow = new THREE.PointLight(0x6fe0ff, 0, 3.5, 1.6);
    this.mesh.add(this.glow);
    shadows(this.mesh);
    root.add(this.mesh);
    this.target = V(0, 0, 0);
    this.dir = V(0, 0, 0);
    this.lastP = V(0, 0, 0);
    this.pv = V(0, 0, 0);
    this.reset();
  }
  reset() {
    this.state = 'perch';
    this.timer = 0;
    this.alive = true;
    this.down = 0;
    this.pos.copy(this.home);
    this.mesh.visible = true;
    this.body.rotation.set(Math.PI, 0, 0);   // hanging upside down
    this.mesh.position.copy(this.pos);
    this.lastP.set(NaN, 0, 0);
  }
  knockOut() {
    if (!this.alive) return false;
    this.alive = false;
    this.down = 6;
    this.vy = 2;
    return true;
  }
  update(dt, t, player) {
    const p = player.pos;
    // how fast Bolt is moving (so the bat can aim ahead of him, even when he rides the mine cart)
    if (Number.isNaN(this.lastP.x)) this.lastP.copy(p);
    if (dt > 0) this.pv.lerp(V((p.x - this.lastP.x) / dt, 0, (p.z - this.lastP.z) / dt), Math.min(1, dt * 6));
    this.lastP.copy(p);
    if (!this.alive) {
      this.down -= dt;
      this.vy -= 15 * dt;
      if (this.down > 5) { this.pos.y += this.vy * dt; this.body.rotation.z += dt * 9; }
      this.mesh.visible = this.down > 5;
      this.mesh.position.copy(this.pos);
      this.glow.intensity = 0;
      if (this.down <= 0) this.reset();
      return;
    }
    this.timer += dt;
    const flap = (speed, amt) => { for (const { pivot, s } of this.wings) pivot.rotation.z = s * Math.sin(t * speed) * amt; };
    const dx = p.x - this.home.x, dz = p.z - this.home.z;
    const near = Math.hypot(dx, dz) < this.range && p.y < this.home.y + 0.5 && p.y > this.home.y - 10;
    if (this.state === 'perch') {
      flap(2, 0.08);
      for (const { pivot, s } of this.wings) pivot.rotation.y = s * 1.2;    // wings wrapped around it
      this.body.rotation.x = Math.PI;
      this.mesh.position.set(this.home.x, this.home.y + Math.sin(t * 1.5) * 0.03, this.home.z);
      if (near) { this.state = 'wake'; this.timer = 0; this.sound = 'screech'; }
    } else if (this.state === 'wake') {
      // drops off the ceiling and flips over
      for (const { pivot } of this.wings) pivot.rotation.y = 0;
      flap(28, 0.7);
      this.body.rotation.x = Math.PI * (1 - Math.min(1, this.timer / 0.35));
      this.pos.y = this.home.y - Math.min(1, this.timer / 0.35) * 0.8;
      if (this.timer > 0.5) {
        this.state = 'dive'; this.timer = 0;
        // aim where Bolt will be when the bat gets there
        const dist = this.pos.distanceTo(p);
        const lead = Math.min(1.1, dist / 10);
        this.target.set(p.x + this.pv.x * lead, p.y + 0.5, p.z + this.pv.z * lead);
        this.dir.copy(this.target).sub(this.pos).normalize();
        this.sound = 'whoosh';
      }
    } else if (this.state === 'dive') {
      flap(18, 0.35);
      this.pos.addScaledVector(this.dir, 10 * dt);
      if (this.timer > 1.6 || this.pos.y < this.target.y - 1.2) { this.state = 'rise'; this.timer = 0; }
    } else if (this.state === 'rise') {
      flap(14, 0.6);
      const d = this.home.clone().sub(this.pos);
      const len = d.length();
      if (len < 0.15) { this.state = 'rest'; this.timer = 0; } else this.pos.addScaledVector(d, Math.min(1, (4 * dt) / len));
      this.body.rotation.x = 0;
    } else if (this.state === 'rest') {
      // back on the ceiling: has a little rest before it can dive again
      this.body.rotation.x = Math.PI;
      flap(2, 0.08);
      if (this.timer > 1.3) this.state = 'perch';
    }
    if (this.state !== 'perch') this.mesh.position.copy(this.pos);
    if (this.state === 'dive' || this.state === 'rise') this.mesh.rotation.y = Math.atan2(this.state === 'dive' ? this.dir.x : this.home.x - this.pos.x, this.state === 'dive' ? this.dir.z : this.home.z - this.pos.z);
    this.glow.intensity = this.state === 'perch' || this.state === 'rest' ? 0.6 : 2.5;
  }
  check(player) {
    if (!this.alive || this.state === 'perch' || this.state === 'rest') return null;
    const p = player.pos;
    const dist = Math.hypot(p.x - this.pos.x, p.z - this.pos.z);
    const dy = p.y - this.pos.y;
    if (dist < 0.7 && dy > -0.15 && dy < 0.6 && player.vel.y <= 0) { this.knockOut(); return 'stomp'; }
    if (dist < 0.62 && dy > -1.1 && dy <= -0.15) return 'hurt';
    return null;
  }
}
