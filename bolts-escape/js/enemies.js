// Enemies: Beetle Bots (jump on them!) and Snapping Plants (time your run past them).
import * as THREE from 'three';

const M = {
  shell: new THREE.MeshStandardMaterial({ color: 0x2e6f73, metalness: 0.6, roughness: 0.35 }),
  stoneShell: new THREE.MeshStandardMaterial({ color: 0x9a8f7c, roughness: 0.95, flatShading: true }),
  rune: new THREE.MeshStandardMaterial({ color: 0x7ff6ff, emissive: 0x29d6ff, emissiveIntensity: 1.6 }),
  gold: new THREE.MeshStandardMaterial({ color: 0xffc93c, metalness: 0.7, roughness: 0.3 }),
  dark: new THREE.MeshStandardMaterial({ color: 0x1c2333, roughness: 0.4, metalness: 0.3 }),
  eye: new THREE.MeshStandardMaterial({ color: 0xff6b5b, emissive: 0xff2a1a, emissiveIntensity: 2 }),
  stem: new THREE.MeshStandardMaterial({ color: 0x3f8f3a, roughness: 0.9 }),
  leaf: new THREE.MeshStandardMaterial({ color: 0x4fae3f, roughness: 0.9, flatShading: true }),
  jaw: new THREE.MeshStandardMaterial({ color: 0xd8334a, roughness: 0.6, side: THREE.DoubleSide }),
  mouth: new THREE.MeshStandardMaterial({ color: 0x5a0d1c, roughness: 0.8, side: THREE.DoubleSide }),
  white: new THREE.MeshStandardMaterial({ color: 0xfff6e8, roughness: 0.6 }),
};

const G = {
  shell: new THREE.SphereGeometry(0.45, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2),
  leg: new THREE.CylinderGeometry(0.035, 0.035, 0.32, 6),
  head: new THREE.SphereGeometry(0.2, 12, 10),
  eye: new THREE.SphereGeometry(0.06, 8, 6),
  dot: new THREE.SphereGeometry(0.08, 10, 8),
  jawTop: new THREE.SphereGeometry(0.38, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2),
  jawBottom: new THREE.SphereGeometry(0.38, 16, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2),
  mouth: new THREE.CircleGeometry(0.36, 16).rotateX(-Math.PI / 2),
  tooth: new THREE.ConeGeometry(0.05, 0.15, 6),
  stem: new THREE.CylinderGeometry(0.07, 0.11, 1, 8),
  leaf: new THREE.SphereGeometry(0.32, 8, 6),
  spot: new THREE.SphereGeometry(0.05, 6, 5),
};

function castShadows(obj) {
  obj.traverse((m) => { if (m.isMesh) m.castShadow = true; });
}

// ---------------------------------------------------------------------------
// Beetle Bot: walks back and forth between two points.
// Land on its back to knock it out. Touching it from the side hurts.
// Stone Beetle (stone = true): a heavy armored one. Jumping on it just bonks you off —
// only a ground pound can knock it out.
// ---------------------------------------------------------------------------
export class Beetle {
  constructor(root, a, b, speed = 1.8, stone = false) {
    this.stone = stone;
    this.a = a.clone();
    this.b = b.clone();
    this.speed = speed;
    this.len = Math.max(0.01, a.distanceTo(b));
    this.pos = a.clone();

    this.mesh = new THREE.Group();
    this.body = new THREE.Group();
    this.mesh.add(this.body);

    const shell = new THREE.Mesh(G.shell, stone ? M.stoneShell : M.shell);
    shell.scale.set(1, 0.85, 1.2);
    shell.position.y = 0.12;
    const dot = new THREE.Mesh(G.dot, stone ? M.rune : M.gold);
    dot.position.set(0, 0.5, -0.05);
    const head = new THREE.Mesh(G.head, M.dark);
    head.position.set(0, 0.22, 0.55);
    this.body.add(shell, dot, head);
    for (const s of [-1, 1]) {
      const eye = new THREE.Mesh(G.eye, M.eye);
      eye.position.set(s * 0.09, 0.28, 0.71);
      this.body.add(eye);
    }
    this.legs = [];
    for (const s of [-1, 1]) {
      for (const k of [-1, 0, 1]) {
        const leg = new THREE.Mesh(G.leg, M.dark);
        leg.position.set(s * 0.44, 0.1, k * 0.32);
        leg.rotation.z = s * 1.0;
        this.body.add(leg);
        this.legs.push(leg);
      }
    }
    if (stone) this.mesh.scale.setScalar(1.25);
    castShadows(this.mesh);
    root.add(this.mesh);
    this.reset();
  }

  reset() {
    this.u = 0;
    this.dir = 1;
    this.alive = true;
    this.dead = 0;
    this.mesh.visible = true;
    this.body.scale.set(1, 1, 1);
    this.pos.copy(this.a);
    this.mesh.position.copy(this.pos);
  }

  update(dt, t) {
    if (!this.alive) {
      if (this.dead > 0) {
        this.dead -= dt;
        const k = Math.max(0, this.dead / 0.5);
        this.body.scale.set(1 + (1 - k) * 0.4, Math.max(0.15, k), 1 + (1 - k) * 0.4);
        if (this.dead <= 0) this.mesh.visible = false;
      }
      return;
    }
    this.u += (this.speed / this.len) * dt * this.dir;
    if (this.u >= 1) { this.u = 1; this.dir = -1; }
    else if (this.u <= 0) { this.u = 0; this.dir = 1; }
    this.pos.lerpVectors(this.a, this.b, this.u);
    this.mesh.position.copy(this.pos);
    this.mesh.rotation.y = Math.atan2((this.b.x - this.a.x) * this.dir, (this.b.z - this.a.z) * this.dir);
    this.legs.forEach((leg, i) => { leg.rotation.x = Math.sin(t * 16 + i * 2) * 0.5; });
    this.body.position.y = Math.abs(Math.sin(t * 16)) * 0.03;
  }

  // Knocked out by a ground pound shockwave
  knockOut() {
    if (!this.alive) return false;
    this.alive = false;
    this.dead = 0.5;
    return true;
  }

  // Returns 'stomp' if Bolt landed on it, 'hurt' if Bolt bumped into it
  check(player) {
    if (!this.alive) return null;
    const dist = Math.hypot(player.pos.x - this.pos.x, player.pos.z - this.pos.z);
    const dy = player.pos.y - this.pos.y;
    const r = this.stone ? 1.1 : 0.9;
    if (dist < r && dy > 0.2 && dy < 1.2 && player.vel.y <= 0) {
      if (this.stone && player.pound !== 'fall') return 'bonk'; // too hard to squash by jumping
      this.alive = false;
      this.dead = 0.5;
      return 'stomp';
    }
    if (dist < (this.stone ? 0.95 : 0.75) && dy > -0.9 && dy <= 0.2) return 'hurt';
    return null;
  }
}

// ---------------------------------------------------------------------------
// Snapping Plant: sways, opens its jaws wide (warning!), then snaps.
// Only the snap hurts, so wait for it and then run past.
// ---------------------------------------------------------------------------
const CYCLE = 2.6;   // seconds for one idle → open → snap loop
const OPEN_AT = 1.5;
const SNAP_AT = 2.1;
const REACH = 1.8;

export class SnapPlant {
  constructor(root, x, y, z, phase = 0) {
    this.pos = new THREE.Vector3(x, y, z);
    this.phase = phase;
    this.lastCycle = 0;
    this.justSnapped = false;
    this.snapping = false;

    this.mesh = new THREE.Group();
    this.mesh.position.copy(this.pos);

    for (let i = 0; i < 5; i++) {
      const leaf = new THREE.Mesh(G.leaf, M.leaf);
      const a = (i / 5) * Math.PI * 2;
      leaf.position.set(Math.cos(a) * 0.35, 0.06, Math.sin(a) * 0.35);
      leaf.scale.set(1.2, 0.25, 0.55);
      leaf.rotation.y = -a;
      this.mesh.add(leaf);
    }

    // The neck tilts forward when it bites
    this.neck = new THREE.Group();
    this.mesh.add(this.neck);
    const stem = new THREE.Mesh(G.stem, M.stem);
    stem.position.y = 0.5;
    this.neck.add(stem);

    this.head = new THREE.Group();
    this.head.position.y = 1.08;
    this.neck.add(this.head);

    // Top jaw (hinged at the back)
    this.upper = new THREE.Group();
    this.upper.position.z = -0.3;
    const top = new THREE.Mesh(G.jawTop, M.jaw);
    top.position.z = 0.3;
    const roof = new THREE.Mesh(G.mouth, M.mouth);
    roof.position.set(0, 0.005, 0.3);
    this.upper.add(top, roof);
    for (const [sx, sy, sz] of [[0.15, 0.25, 0.25], [-0.18, 0.22, 0.35], [0.02, 0.32, 0.5], [-0.05, 0.2, 0.08]]) {
      const spot = new THREE.Mesh(G.spot, M.white);
      spot.position.set(sx, sy, sz);
      this.upper.add(spot);
    }
    // Bottom jaw
    this.lower = new THREE.Group();
    this.lower.position.z = -0.3;
    const bottom = new THREE.Mesh(G.jawBottom, M.jaw);
    bottom.position.z = 0.3;
    const floor = new THREE.Mesh(G.mouth, M.mouth);
    floor.position.set(0, -0.005, 0.3);
    this.lower.add(bottom, floor);
    // Teeth around the front edge
    for (let i = 0; i < 5; i++) {
      const a = -0.9 + i * 0.45;
      const tx = Math.sin(a) * 0.32, tz = 0.3 + Math.cos(a) * 0.32;
      const up = new THREE.Mesh(G.tooth, M.white);
      up.position.set(tx, -0.05, tz);
      up.rotation.x = Math.PI;
      this.upper.add(up);
      const down = new THREE.Mesh(G.tooth, M.white);
      down.position.set(tx + 0.08, 0.05, tz - 0.02);
      this.lower.add(down);
    }
    this.head.add(this.upper, this.lower);

    castShadows(this.mesh);
    root.add(this.mesh);
  }

  reset() { this.dizzy = 0; }

  // A ground pound shockwave makes the plant dizzy: it shuts its mouth and can't bite for a while
  knockOut() {
    this.dizzy = 3;
    this.snapping = false;
    return true;
  }

  update(dt, t, player) {
    if (this.dizzy > 0) {
      this.dizzy -= dt;
      this.snapping = false;
      this.upper.rotation.x = 0;
      this.lower.rotation.x = 0;
      this.neck.rotation.x = 0.9;                       // droops over
      this.neck.rotation.z = Math.sin(t * 6) * 0.35;    // wobbles dizzily
      return;
    }
    const c = (t + this.phase) % CYCLE;
    let open, lunge = 0, shake = 0;
    if (c < OPEN_AT) {
      open = 0.1 + Math.sin(t * 3 + this.phase) * 0.05;          // resting, gently breathing
    } else if (c < SNAP_AT) {
      const k = (c - OPEN_AT) / (SNAP_AT - OPEN_AT);
      open = 0.1 + k * 0.85;                                     // opening wide = warning!
      shake = Math.sin(t * 60) * 0.06 * k;
    } else if (c < SNAP_AT + 0.25) {
      const k = (c - SNAP_AT) / 0.25;
      open = 0.95 * (1 - Math.min(1, k * 2.5));                  // SNAP shut
      lunge = Math.sin(k * Math.PI);
    } else {
      open = 0;
    }
    this.snapping = c >= SNAP_AT && c < SNAP_AT + 0.25;
    if (c < this.lastCycle || (this.lastCycle < SNAP_AT && c >= SNAP_AT)) {
      if (c >= SNAP_AT) this.justSnapped = true;
    }
    this.lastCycle = c;

    this.upper.rotation.x = -open;
    this.lower.rotation.x = open * 0.45;
    this.neck.rotation.x = lunge * 0.55 + Math.sin(t * 1.5 + this.phase) * 0.05;
    this.neck.rotation.z = shake;

    // Turn to watch Bolt when he's nearby
    if (player) {
      const dx = player.pos.x - this.pos.x, dz = player.pos.z - this.pos.z;
      if (dx * dx + dz * dz < 64) {
        const want = Math.atan2(dx, dz);
        let d = want - this.mesh.rotation.y;
        d = Math.atan2(Math.sin(d), Math.cos(d));
        this.mesh.rotation.y += d * Math.min(1, dt * 5);
      }
    }
  }

  check(player) {
    if (!this.snapping || this.dizzy > 0) return null;
    const dist = Math.hypot(player.pos.x - this.pos.x, player.pos.z - this.pos.z);
    const dy = player.pos.y - this.pos.y;
    if (dist < REACH && dy > -0.6 && dy < 1.8) return 'hurt';
    return null;
  }
}
