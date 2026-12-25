// Cloud Gardens things (Level 4): bouncy mushrooms, blinking light bridges, thorn bushes and bee bots.
// Each one works like an enemy: update(dt, t, player), check(player) → 'hurt' / 'launch' / 'stomp' / null, reset().
import * as THREE from 'three';

const M = {
  cap: new THREE.MeshStandardMaterial({ color: 0xe8455a, roughness: 0.55 }),
  capBlue: new THREE.MeshStandardMaterial({ color: 0x4a7fe8, roughness: 0.55 }),
  spot: new THREE.MeshStandardMaterial({ color: 0xfff6e8, roughness: 0.7 }),
  stem: new THREE.MeshStandardMaterial({ color: 0xf2e6cc, roughness: 0.9 }),
  light: new THREE.MeshStandardMaterial({ color: 0x9ff4ff, emissive: 0x3fd8ff, emissiveIntensity: 1.6, transparent: true, opacity: 0.8, roughness: 0.2 }),
  thorn: new THREE.MeshStandardMaterial({ color: 0x2f4a22, roughness: 0.9, flatShading: true }),
  spike: new THREE.MeshStandardMaterial({ color: 0x6a3a2a, roughness: 0.6 }),
  berry: new THREE.MeshStandardMaterial({ color: 0xb02a4a, roughness: 0.4 }),
  beeBody: new THREE.MeshStandardMaterial({ color: 0xf5c02a, metalness: 0.5, roughness: 0.35 }),
  beeStripe: new THREE.MeshStandardMaterial({ color: 0x221c18, metalness: 0.4, roughness: 0.5 }),
  wing: new THREE.MeshStandardMaterial({ color: 0xdff6ff, transparent: true, opacity: 0.55, side: THREE.DoubleSide, roughness: 0.1 }),
  beeEye: new THREE.MeshStandardMaterial({ color: 0xff3030, emissive: 0xff2020, emissiveIntensity: 2 }),
};

const shadows = (g) => g.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });

// ---------------------------------------------------------------------------
// Bouncy mushroom: land on the cap and it launches Bolt high into the air.
// ---------------------------------------------------------------------------
export class Mushroom {
  constructor(root, world, x, top, z, r = 1.1, power = 17, blue = false) {
    this.power = power;
    this.pos = new THREE.Vector3(x, top, z);
    this.sound = null;
    this.solid = { min: new THREE.Vector3(x - r * 0.85, top - 0.4, z - r * 0.85), max: new THREE.Vector3(x + r * 0.85, top, z + r * 0.85), delta: new THREE.Vector3(), surface: 'grass' };
    world.solids.push(this.solid);
    this.mesh = new THREE.Group();
    this.mesh.position.copy(this.pos);
    const stemH = 1.6;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.32, r * 0.42, stemH, 12), M.stem);
    stem.position.y = -stemH / 2 - 0.2;
    this.cap = new THREE.Group();
    const capMesh = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), blue ? M.capBlue : M.cap);
    capMesh.scale.y = 0.55;
    capMesh.position.y = -0.4;
    const under = new THREE.Mesh(new THREE.CircleGeometry(r, 20), M.stem);
    under.rotation.x = Math.PI / 2;
    under.position.y = -0.4;
    this.cap.add(capMesh, under);
    // white spots
    for (let i = 0; i < 7; i++) {
      const a = i * 2.4, k = i === 0 ? 0 : 0.55 + (i % 2) * 0.2;
      const s = new THREE.Mesh(new THREE.SphereGeometry(r * 0.15, 8, 6), M.spot);
      const px = Math.cos(a) * k * r, pz = Math.sin(a) * k * r;
      s.position.set(px, -0.4 + Math.sqrt(Math.max(0, 1 - k * k)) * r * 0.55, pz);
      s.scale.y = 0.4;
      this.cap.add(s);
    }
    this.mesh.add(stem, this.cap);
    shadows(this.mesh);
    root.add(this.mesh);
    this.squish = 0;
  }
  reset() { this.squish = 0; }
  update(dt, t) {
    // springy wobble after a bounce
    if (this.squish > 0) this.squish = Math.max(0, this.squish - dt);
    const k = this.squish > 0 ? Math.sin((0.6 - this.squish) * 25) * this.squish * 0.6 : 0;
    this.cap.scale.set(1 + k * 0.5, 1 - k, 1 + k * 0.5);
    this.cap.position.y = Math.sin(t * 2 + this.pos.x) * 0.02;
  }
  check(player) {
    if (player.ground === this.solid && player.vel.y <= 0.01) {
      this.squish = 0.6;
      this.sound = 'boing';
      return 'launch';
    }
    return null;
  }
}

// ---------------------------------------------------------------------------
// Light bridge: a glowing tile that blinks on and off. It flickers just before it vanishes.
// period = seconds for one on/off loop, onFor = how long it stays solid, phase = start offset.
// ---------------------------------------------------------------------------
export class LightBridge {
  constructor(root, world, x, top, z, w, d, period = 3, onFor = 1.8, phase = 0) {
    this.world = world;
    this.period = period; this.onFor = onFor; this.phase = phase;
    this.pos = new THREE.Vector3(x, top, z);
    this.sound = null;
    this.solid = { min: new THREE.Vector3(x - w / 2, top - 0.25, z - d / 2), max: new THREE.Vector3(x + w / 2, top, z + d / 2), delta: new THREE.Vector3(), surface: 'stone' };
    this.mat = M.light.clone();
    this.mesh = new THREE.Mesh(new THREE.BoxGeometry(w, 0.25, d), this.mat);
    this.mesh.position.set(x, top - 0.125, z);
    root.add(this.mesh);
    // a faint outline that stays, so you can see where the tile will come back
    const edge = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(w, 0.25, d)), new THREE.LineBasicMaterial({ color: 0x9ff4ff, transparent: true, opacity: 0.35 }));
    edge.position.copy(this.mesh.position);
    root.add(edge);
    this.on = null;
  }
  reset() { this.on = null; }
  setOn(on) {
    if (on === this.on) return;
    this.on = on;
    const list = this.world.solids, i = list.indexOf(this.solid);
    if (on && i < 0) { list.push(this.solid); this.sound = 'blip'; }
    if (!on && i >= 0) list.splice(i, 1);
  }
  update(dt, t) {
    const c = (((t + this.phase) % this.period) + this.period) % this.period;
    this.setOn(c < this.onFor);
    const left = this.onFor - c;          // seconds until it switches off
    if (!this.on) this.mat.opacity = 0.06;
    else if (left < 0.6) this.mat.opacity = Math.floor(left * 14) % 2 ? 0.8 : 0.25;   // warning flicker
    else this.mat.opacity = 0.8;
    this.mat.emissiveIntensity = this.on ? 1.6 : 0.2;
    this.mesh.scale.y = this.on ? 1 : 0.3;
  }
  check() { return null; }
}

// ---------------------------------------------------------------------------
// Thorn bush: a prickly bush that hurts if you touch it. It never moves.
// ---------------------------------------------------------------------------
const thornGeo = new THREE.IcosahedronGeometry(1, 0);
const spikeGeo = new THREE.ConeGeometry(0.06, 0.35, 4);
export class ThornBush {
  constructor(root, x, y, z, r = 0.8) {
    this.pos = new THREE.Vector3(x, y, z);
    this.r = r;
    this.sound = null;
    this.mesh = new THREE.Group();
    this.mesh.position.copy(this.pos);
    for (let i = 0; i < 3; i++) {
      const b = new THREE.Mesh(thornGeo, M.thorn);
      b.scale.setScalar(r * (0.75 - i * 0.12));
      b.position.set(Math.cos(i * 2.1) * r * 0.3, r * 0.5 + i * 0.12, Math.sin(i * 2.1) * r * 0.3);
      this.mesh.add(b);
    }
    // spikes poking out all over
    for (let i = 0; i < 18; i++) {
      const phi = Math.acos(1 - 2 * ((i + 0.5) / 18) * 0.85), th = i * 2.4;
      const dir = new THREE.Vector3(Math.sin(phi) * Math.cos(th), Math.cos(phi), Math.sin(phi) * Math.sin(th));
      const s = new THREE.Mesh(spikeGeo, M.spike);
      s.position.copy(dir).multiplyScalar(r * 0.72).add(new THREE.Vector3(0, r * 0.5, 0));
      s.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      this.mesh.add(s);
    }
    for (let i = 0; i < 4; i++) {
      const berry = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 5), M.berry);
      berry.position.set(Math.cos(i * 1.6) * r * 0.62, r * 0.6 + (i % 2) * 0.2, Math.sin(i * 1.6) * r * 0.62);
      this.mesh.add(berry);
    }
    shadows(this.mesh);
    root.add(this.mesh);
  }
  reset() {}
  update() {}
  check(player) {
    const d = Math.hypot(player.pos.x - this.pos.x, player.pos.z - this.pos.z);
    const dy = player.pos.y - this.pos.y;
    if (d < this.r + 0.22 && dy > -0.9 && dy < this.r * 1.1) return 'hurt';
    return null;
  }
}

// ---------------------------------------------------------------------------
// Bee bot: buzzes around its flower. Get close and it chases you for a while (slower than you can run),
// then gives up and flies home. Jump on it or ground-pound near it to knock it out.
// ---------------------------------------------------------------------------
export class BeeBot {
  constructor(root, x, y, z, range = 6) {
    this.home = new THREE.Vector3(x, y, z);
    this.range = range;
    this.pos = this.home.clone();
    this.sound = null;
    this.mesh = new THREE.Group();
    this.body = new THREE.Group();
    this.mesh.add(this.body);
    const add = (geo, mat, px, py, pz) => { const m = new THREE.Mesh(geo, mat); m.position.set(px, py, pz); this.body.add(m); return m; };
    add(new THREE.SphereGeometry(0.3, 16, 12), M.beeBody, 0, 0, 0).scale.set(1, 0.9, 1.25);
    for (const z of [-0.12, 0.08]) add(new THREE.TorusGeometry(0.29, 0.045, 6, 18), M.beeStripe, 0, 0, z);
    add(new THREE.ConeGeometry(0.08, 0.25, 8), M.beeStripe, 0, 0, -0.45).rotation.x = -Math.PI / 2;   // stinger
    add(new THREE.SphereGeometry(0.2, 14, 10), M.beeStripe, 0, 0.05, 0.38);                             // head
    for (const s of [-1, 1]) {
      add(new THREE.SphereGeometry(0.06, 8, 6), M.beeEye, s * 0.09, 0.1, 0.55);
      const ant = add(new THREE.CylinderGeometry(0.015, 0.015, 0.25, 4), M.beeStripe, s * 0.08, 0.3, 0.45);
      ant.rotation.z = -s * 0.4;
    }
    this.wings = [];
    for (const s of [-1, 1]) {
      const w = new THREE.Mesh(new THREE.CircleGeometry(0.28, 12), M.wing);
      w.scale.set(1, 0.55, 1);
      w.position.set(s * 0.28, 0.25, -0.05);
      w.rotation.x = -Math.PI / 2;
      this.body.add(w);
      this.wings.push({ w, s });
    }
    shadows(this.mesh);
    root.add(this.mesh);
    this.reset();
  }
  reset() {
    this.state = 'idle';
    this.timer = 0;
    this.alive = true;
    this.down = 0;
    this.pos.copy(this.home);
    this.mesh.visible = true;
    this.mesh.position.copy(this.pos);
    this.body.rotation.set(0, 0, 0);
  }
  knockOut() {
    if (!this.alive) return false;
    this.alive = false;
    this.down = 6;            // it reboots after a while
    this.vy = 2;
    return true;
  }
  update(dt, t, player) {
    for (const { w, s } of this.wings) w.rotation.y = s * Math.sin(t * 60) * 0.5;
    if (!this.alive) {
      // tumbles down, then disappears and reboots at its flower
      this.down -= dt;
      this.vy -= 15 * dt;
      if (this.down > 5) { this.pos.y += this.vy * dt; this.body.rotation.z += dt * 8; }
      this.mesh.visible = this.down > 5;
      this.mesh.position.copy(this.pos);
      if (this.down <= 0) this.reset();
      return;
    }
    this.timer += dt;
    const target = new THREE.Vector3();
    const toPlayer = Math.hypot(player.pos.x - this.home.x, player.pos.z - this.home.z);
    const dy = player.pos.y - this.home.y;
    if (this.state === 'idle') {
      // lazy circles around its flower
      target.set(this.home.x + Math.cos(t * 1.3) * 0.8, this.home.y + Math.sin(t * 2.6) * 0.2, this.home.z + Math.sin(t * 1.3) * 0.8);
      if (toPlayer < this.range && dy > -2.5 && dy < 2) { this.state = 'chase'; this.timer = 0; this.sound = 'buzz'; }
    } else if (this.state === 'chase') {
      target.set(player.pos.x, player.pos.y + 0.55, player.pos.z);
      const far = Math.hypot(this.pos.x - this.home.x, this.pos.z - this.home.z);
      if (this.timer > 4 || far > this.range * 1.8) { this.state = 'home'; this.timer = 0; }
    } else {
      target.copy(this.home);
      if (this.pos.distanceTo(this.home) < 0.3) { this.state = 'rest'; this.timer = 0; }
    }
    if (this.state === 'rest') {   // has a little rest before it can chase again
      target.copy(this.home);
      if (this.timer > 1.5) this.state = 'idle';
    }
    const speed = this.state === 'chase' ? 3.4 : 2.5;
    const d = target.clone().sub(this.pos);
    const len = d.length();
    if (len > 0.001) this.pos.addScaledVector(d, Math.min(1, (speed * dt) / len));
    this.mesh.position.copy(this.pos);
    this.mesh.position.y += Math.sin(t * 9) * 0.05;
    if (Math.abs(d.x) + Math.abs(d.z) > 0.05) this.mesh.rotation.y = Math.atan2(d.x, d.z);
    this.body.rotation.x = this.state === 'chase' ? 0.25 : 0;
  }
  check(player) {
    if (!this.alive) return null;
    const dx = player.pos.x - this.pos.x, dz = player.pos.z - this.pos.z;
    const dist = Math.hypot(dx, dz);
    const dy = player.pos.y - this.pos.y;
    // landing on top of it knocks it out
    if (dist < 0.7 && dy > -0.1 && dy < 0.6 && player.vel.y <= 0) { this.knockOut(); return 'stomp'; }
    if (dist < 0.6 && dy > -1.1 && dy <= -0.1) return 'hurt';
    return null;
  }
}
