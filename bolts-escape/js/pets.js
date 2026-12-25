// Pets from the shop: a Robot Bird, a Robot Puppy and a Tiny Drone.
// They follow Bolt around, and when a gear is close they zoom over and grab it for him.
import * as THREE from 'three';

const M = {
  shell: new THREE.MeshPhysicalMaterial({ color: 0xeeebe4, metalness: 0.3, roughness: 0.35, clearcoat: 0.8 }),
  teal: new THREE.MeshPhysicalMaterial({ color: 0x1fa8a0, metalness: 0.3, roughness: 0.35, clearcoat: 0.8 }),
  orange: new THREE.MeshPhysicalMaterial({ color: 0xff7a1f, metalness: 0.3, roughness: 0.35, clearcoat: 0.8 }),
  steel: new THREE.MeshStandardMaterial({ color: 0x2c313b, metalness: 0.9, roughness: 0.3 }),
  rubber: new THREE.MeshStandardMaterial({ color: 0x18191c, roughness: 0.95 }),
  eye: new THREE.MeshStandardMaterial({ color: 0xbffbff, emissive: 0x36e0ff, emissiveIntensity: 3 }),
  led: new THREE.MeshStandardMaterial({ color: 0xff9a9a, emissive: 0xff2a2a, emissiveIntensity: 3 }),
  lamp: new THREE.MeshStandardMaterial({ color: 0xfff6c0, emissive: 0xffe08a, emissiveIntensity: 3 }),
};

function mesh(geo, mat, parent, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  parent.add(m);
  return m;
}

// ---------- Robot Bird: flaps along beside Bolt's shoulder ----------
function makeBird() {
  const g = new THREE.Group();
  const body = mesh(new THREE.SphereGeometry(0.17, 20, 14), M.teal, g);
  body.scale.set(1, 0.95, 1.25);
  mesh(new THREE.SphereGeometry(0.12, 16, 12), M.shell, g, 0, 0.13, 0.12);          // head
  const beak = mesh(new THREE.ConeGeometry(0.04, 0.12, 10), M.orange, g, 0, 0.12, 0.27);
  beak.rotation.x = Math.PI / 2;
  for (const s of [-1, 1]) mesh(new THREE.SphereGeometry(0.025, 8, 6), M.eye, g, s * 0.06, 0.17, 0.21);
  const tail = mesh(new THREE.BoxGeometry(0.14, 0.02, 0.16), M.orange, g, 0, 0.03, -0.24);
  tail.rotation.x = 0.4;
  const wings = [-1, 1].map((s) => {
    const pivot = new THREE.Group();
    pivot.position.set(s * 0.14, 0.05, 0);
    g.add(pivot);
    const w = mesh(new THREE.BoxGeometry(0.3, 0.02, 0.16), M.shell, pivot, s * 0.15, 0, 0);
    w.rotation.y = s * 0.15;
    return { pivot, s };
  });
  return {
    g, fly: true, height: 1.55, side: 0.9, back: 0.3,
    animate(dt, t, speed) {
      const flap = Math.sin(t * (speed > 1 ? 22 : 14)) * 0.8;
      for (const w of wings) w.pivot.rotation.z = w.s * flap;
      body.rotation.x = Math.sin(t * 3) * 0.05;
    },
  };
}

// ---------- Robot Puppy: runs behind Bolt, tail wagging ----------
function makePuppy() {
  const g = new THREE.Group();
  const root = new THREE.Group();
  g.add(root);
  const body = mesh(new THREE.CapsuleGeometry(0.13, 0.26, 6, 14), M.shell, root, 0, 0.3, 0);
  body.rotation.x = Math.PI / 2;
  mesh(new THREE.TorusGeometry(0.13, 0.025, 8, 20), M.orange, root, 0, 0.3, 0.08);    // collar
  const head = new THREE.Group();
  head.position.set(0, 0.45, 0.22);
  root.add(head);
  mesh(new THREE.SphereGeometry(0.13, 18, 12), M.shell, head);
  mesh(new THREE.BoxGeometry(0.12, 0.09, 0.12), M.shell, head, 0, -0.03, 0.11);       // snout
  mesh(new THREE.SphereGeometry(0.03, 8, 6), M.rubber, head, 0, -0.01, 0.18);         // nose
  for (const s of [-1, 1]) {
    mesh(new THREE.SphereGeometry(0.025, 8, 6), M.eye, head, s * 0.055, 0.04, 0.11);
    const ear = mesh(new THREE.BoxGeometry(0.06, 0.13, 0.03), M.steel, head, s * 0.1, 0.06, -0.02);
    ear.rotation.z = s * 0.5;
  }
  const tail = new THREE.Group();
  tail.position.set(0, 0.38, -0.24);
  root.add(tail);
  const tailPiece = mesh(new THREE.CylinderGeometry(0.02, 0.03, 0.18, 8), M.orange, tail, 0, 0.08, 0);
  void tailPiece;
  tail.rotation.x = -0.6;
  const legs = [];
  for (const [x, z] of [[-0.08, 0.13], [0.08, 0.13], [-0.08, -0.13], [0.08, -0.13]]) {
    const hip = new THREE.Group();
    hip.position.set(x, 0.22, z);
    root.add(hip);
    mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.2, 8), M.steel, hip, 0, -0.1, 0);
    mesh(new THREE.SphereGeometry(0.04, 8, 6), M.rubber, hip, 0, -0.2, 0.01);
    legs.push(hip);
  }
  let phase = 0;
  return {
    g, fly: false, height: 0, side: 0.6, back: 1.1,
    animate(dt, t, speed, air) {
      phase += dt * (4 + speed * 3);
      tail.rotation.z = Math.sin(t * 16) * 0.6;                       // wag wag
      legs.forEach((l, i) => { l.rotation.x = speed > 0.4 && !air ? Math.sin(phase + (i % 2 ? Math.PI : 0) + (i > 1 ? Math.PI / 2 : 0)) * 0.7 : air ? (i < 2 ? -0.8 : 0.8) : 0; });
      head.rotation.x = speed > 0.4 ? 0 : Math.sin(t * 1.5) * 0.08;
      root.position.y = speed > 0.4 && !air ? Math.abs(Math.sin(phase)) * 0.04 : 0;
    },
  };
}

// ---------- Tiny Drone: hovers over Bolt's head with a little spotlight ----------
function makeDrone() {
  const g = new THREE.Group();
  const body = mesh(new THREE.CylinderGeometry(0.14, 0.17, 0.08, 20), M.steel, g);
  void body;
  mesh(new THREE.SphereGeometry(0.1, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), M.shell, g, 0, 0.04, 0);
  mesh(new THREE.SphereGeometry(0.035, 10, 8), M.eye, g, 0, 0.0, 0.16);
  const led = mesh(new THREE.SphereGeometry(0.02, 8, 6), M.led, g, 0, 0.13, -0.06);
  const rotors = [];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const x = Math.sin(a) * 0.24, z = Math.cos(a) * 0.24;
    const arm = mesh(new THREE.BoxGeometry(0.02, 0.02, 0.18), M.steel, g, x / 2, 0.0, z / 2);
    arm.rotation.y = a;
    const hub = new THREE.Group();
    hub.position.set(x, 0.04, z);
    g.add(hub);
    mesh(new THREE.BoxGeometry(0.2, 0.006, 0.03), M.rubber, hub);
    rotors.push(hub);
  }
  mesh(new THREE.CircleGeometry(0.05, 14).rotateX(Math.PI / 2), M.lamp, g, 0, -0.045, 0);
  const light = new THREE.SpotLight(0xfff0c8, 14, 9, 0.6, 0.6, 1.3);
  light.position.set(0, -0.05, 0);
  light.target.position.set(0, -3, 0.6);
  g.add(light, light.target);
  return {
    g, fly: true, height: 2.15, side: 0.35, back: 0.45,
    animate(dt, t, speed) {
      for (const r of rotors) r.rotation.y += dt * 55;
      led.visible = Math.sin(t * 5) > 0;
      g.rotation.z = Math.sin(t * 1.7) * 0.06;
    },
  };
}

const MAKERS = { bird: makeBird, puppy: makePuppy, drone: makeDrone };

export class Pet {
  constructor(scene) {
    this.scene = scene;
    this.kind = 'none';
    this.model = null;
    this.pos = new THREE.Vector3();
    this.vel = new THREE.Vector3();
    this.target = new THREE.Vector3();
    this.fetch = null;       // the gear it's flying over to grab
    this.hop = 0;            // puppy: jumping up after Bolt
    this.lastGroundY = 0;
  }

  set(kind, player) {
    if (kind === this.kind) return;
    if (this.model) { this.scene.remove(this.model.g); this.model = null; }
    this.kind = kind;
    if (!MAKERS[kind]) return;
    this.model = MAKERS[kind]();
    this.scene.add(this.model.g);
    if (player) this.snap(player);
  }

  // put the pet right next to Bolt (new level, respawn, too far away)
  snap(player) {
    if (!this.model) return;
    this.spot(player, this.target);
    this.pos.copy(this.target);
    this.vel.set(0, 0, 0);
    this.lastGroundY = player.pos.y;
    this.fetch = null;
    this.model.g.position.copy(this.pos);
  }

  // where the pet likes to be: a bit behind and to the side of Bolt
  spot(player, out) {
    const m = this.model, f = player.facing;
    const fx = Math.sin(f), fz = Math.cos(f);
    const baseY = m.fly ? player.pos.y : (player.onGround ? player.pos.y : this.lastGroundY);
    return out.set(
      player.pos.x - fx * m.back + fz * m.side,
      baseY + m.height,
      player.pos.z - fz * m.back - fx * m.side,
    );
  }

  // gears = the level's gears; returns a gear the pet just grabbed (or null)
  update(dt, t, player, gears, active = true) {
    if (!this.model) return null;
    const m = this.model;
    if (player.onGround) this.lastGroundY = player.pos.y;
    let got = null;

    // look for a gear close to Bolt to fetch
    if (active && gears) {
      if (this.fetch && (this.fetch.taken || this.fetch.mesh.position.distanceTo(player.pos) > 7)) this.fetch = null;
      if (!this.fetch) {
        let best = 4.5;
        for (const g of gears) {
          if (g.taken) continue;
          const d = g.mesh.position.distanceTo(player.pos);
          if (d < best && Math.abs(g.mesh.position.y - player.pos.y) < 3) { best = d; this.fetch = g; }
        }
      }
    } else this.fetch = null;

    if (this.fetch) {
      this.target.copy(this.fetch.mesh.position);
      if (!m.fly) this.target.y -= 0.35;
    } else this.spot(player, this.target);

    // too far behind (Bolt fell, teleported, rode something fast): pop back next to him
    if (this.pos.distanceTo(player.pos) > 14) this.snap(player);

    // smooth follow
    const k = this.fetch ? 7 : 4.5;
    const prev = this.pos.clone();
    this.pos.x += (this.target.x - this.pos.x) * Math.min(1, dt * k);
    this.pos.z += (this.target.z - this.pos.z) * Math.min(1, dt * k);
    if (m.fly) {
      this.pos.y += (this.target.y + Math.sin(t * 2.2) * 0.08 - this.pos.y) * Math.min(1, dt * k);
    } else {
      // the puppy jumps when it has to go up, and drops down when it has to go down
      const dy = this.target.y - this.pos.y;
      if (dy > 0.3 && this.hop <= 0) { this.vel.y = Math.min(9, 4 + dy * 2.2); this.hop = 1; }
      this.vel.y -= 26 * dt;
      this.pos.y += this.vel.y * dt;
      if (this.pos.y <= this.target.y && this.vel.y <= 0) { this.pos.y = this.target.y; this.vel.y = 0; this.hop = 0; }
    }
    const moved = Math.hypot(this.pos.x - prev.x, this.pos.z - prev.z) / Math.max(dt, 1e-3);
    if (moved > 0.3) m.g.rotation.y += angleDiff(m.g.rotation.y, Math.atan2(this.pos.x - prev.x, this.pos.z - prev.z)) * Math.min(1, dt * 10);
    else m.g.rotation.y += angleDiff(m.g.rotation.y, player.facing) * Math.min(1, dt * 3);
    m.g.position.copy(this.pos);
    m.animate(dt, t, moved, !m.fly && this.hop > 0);

    if (this.fetch && this.pos.distanceTo(this.fetch.mesh.position) < (m.fly ? 0.45 : 0.6)) { got = this.fetch; this.fetch = null; }
    return got;
  }

  set visible(v) { if (this.model) this.model.g.visible = v; }
}

function angleDiff(a, b) {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}
