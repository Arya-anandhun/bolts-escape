// Temple traps: dart-spitting stone heads, spike floors and falling blocks.
// Each one works like an enemy: update(dt, t, player), check(player) → 'hurt' or null, reset().
import * as THREE from 'three';
import { texturize } from './textures.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const HW = 0.38; // Bolt's half width (same as in player.js)

const M = {
  stone: new THREE.MeshStandardMaterial({ color: 0x8f8573, roughness: 0.95, flatShading: true }),
  darkStone: new THREE.MeshStandardMaterial({ color: 0x4a4237, roughness: 1, flatShading: true }),
  plate: new THREE.MeshStandardMaterial({ color: 0x3a332b, roughness: 0.9 }),
  metal: new THREE.MeshStandardMaterial({ color: 0xc9ccd1, metalness: 0.8, roughness: 0.3 }),
  dart: new THREE.MeshStandardMaterial({ color: 0x6b4a2a, roughness: 0.7 }),
  feather: new THREE.MeshStandardMaterial({ color: 0xd8334a, roughness: 0.8 }),
  shadow: new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0, depthWrite: false }),
};

texturize(M.stone, 'stone', 1.5, 1.5);
texturize(M.darkStone, 'stone', 1.5, 1);
texturize(M.plate, 'tile', 1, 1);
M.stone.flatShading = false;

// ---------------------------------------------------------------------------
// Dart Head: a stone face on the wall. Its eyes glow red, then it spits a dart
// straight across the hall. Low darts: jump over. High darts: wait for them to pass.
// ---------------------------------------------------------------------------
export class DartHead {
  // x, z = where the head sits on the wall; dartY = height of the dart; dir = +1 shoots toward +x, -1 toward -x
  constructor(root, x, dartY, z, dir, length, period = 2, phase = 0) {
    this.x = x;
    this.z = z;
    this.dartY = dartY;
    this.dir = dir;
    this.length = length;
    this.period = period;
    this.phase = phase;
    this.speed = 9;
    this.pos = new THREE.Vector3(x, dartY, z);   // where a hit knocks Bolt away from
    this.sound = null; // main.js plays this sound (if Bolt is near) and clears it

    // The carved face
    const head = new THREE.Group();
    const face = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.1, 1.0), M.stone);
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.18, 1.1), M.darkStone);
    brow.position.y = 0.3;
    const mouth = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.62, 10).rotateZ(Math.PI / 2), M.plate);
    mouth.position.y = -0.0;
    this.eyeMat = new THREE.MeshStandardMaterial({ color: 0x401010, emissive: 0xff2a1a, emissiveIntensity: 0 });
    head.add(face, brow, mouth);
    for (const s of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.12, 0.2), this.eyeMat);
      eye.position.set(0, 0.17, s * 0.24);
      head.add(eye);
    }
    head.position.set(x + dir * 0.05, dartY, z);
    head.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
    root.add(head);

    // The dart (a little stick with a red feather)
    this.dart = new THREE.Group();
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.55, 6).rotateZ(Math.PI / 2), M.dart);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.16, 6).rotateZ(-Math.PI / 2 * dir), M.metal);
    tip.position.x = 0.33 * dir;
    const feather = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.02), M.feather);
    feather.position.x = -0.25 * dir;
    this.dart.add(stick, tip, feather);
    this.dart.visible = false;
    root.add(this.dart);
  }

  reset() { this.dart.visible = false; }

  update(dt, t) {
    const c = (t + this.phase) % this.period;
    const travel = c * this.speed;
    const flying = travel < this.length;
    if (flying && !this.dart.visible) this.sound = 'dart';
    this.dart.visible = flying;
    this.dartX = this.x + this.dir * (0.4 + travel);
    if (flying) this.dart.position.set(this.dartX, this.dartY, this.z);
    // Eyes glow brighter just before it fires (the warning!)
    const warn = c > this.period - 0.6 ? (c - (this.period - 0.6)) / 0.6 : 0;
    this.eyeMat.emissiveIntensity = flying ? 2.5 * (1 - travel / this.length) : warn * 3;
  }

  check(player) {
    if (!this.dart.visible) return null;
    const p = player.pos;
    if (Math.abs(p.x - this.dartX) > HW + 0.3) return null;
    if (Math.abs(p.z - this.z) > HW + 0.06) return null;
    if (this.dartY < p.y - 0.06 || this.dartY > p.y + player.height + 0.06) return null;
    this.pos.set(this.dartX - this.dir * 2, this.dartY, this.z); // knocked the way the dart flies
    this.dart.visible = false;
    return 'hurt';
  }
}

// ---------------------------------------------------------------------------
// Spike Floor: a dark plate. Spikes poke up a little (warning!), then shoot up, then go down.
// ---------------------------------------------------------------------------
export class Spikes {
  constructor(root, x, y, z, w, d, period = 2.6, phase = 0) {
    this.x = x; this.y = y; this.z = z; this.w = w; this.d = d;
    this.period = period;
    this.phase = phase;
    this.pos = new THREE.Vector3(x, y, z);
    this.up = 0;
    this.sound = null;

    const plate = new THREE.Mesh(new THREE.BoxGeometry(w, 0.04, d), M.plate);
    plate.position.set(x, y + 0.02, z);
    plate.receiveShadow = true;
    root.add(plate);

    // all the spikes of one trap are joined into one shape (faster to draw)
    this.spikes = new THREE.Group();
    const cones = [];
    const nx = Math.max(1, Math.round(w / 0.5)), nz = Math.max(1, Math.round(d / 0.5));
    for (let i = 0; i < nx; i++) {
      for (let j = 0; j < nz; j++) {
        cones.push(new THREE.ConeGeometry(0.11, 0.6, 6).translate(x - w / 2 + (i + 0.5) * (w / nx), 0.3, z - d / 2 + (j + 0.5) * (d / nz)));
      }
    }
    const bed = new THREE.Mesh(mergeGeometries(cones), M.metal);
    bed.castShadow = true;
    this.spikes.add(bed);
    this.spikes.position.y = y - 0.62;
    root.add(this.spikes);
  }

  reset() {}

  update(dt, t) {
    const P = this.period;
    const c = (t + this.phase) % P;
    const downUntil = P * 0.45, warnUntil = downUntil + 0.45, upUntil = warnUntil + P * 0.33;
    let h;
    if (c < downUntil) h = 0;                                                 // safe
    else if (c < warnUntil) h = 0.22 + Math.sin(t * 40) * 0.03;               // poking: warning!
    else if (c < warnUntil + 0.08) h = 0.22 + ((c - warnUntil) / 0.08) * 0.78; // SHOOT up
    else if (c < upUntil) h = 1;                                              // up: dangerous
    else h = Math.max(0, 1 - (c - upUntil) / 0.25);                          // slide back down
    if (h === 1 && this.up < 1) this.sound = 'spike';
    this.up = h;
    this.spikes.position.y = this.y - 0.62 + h * 0.62;
  }

  check(player) {
    if (this.up < 0.6) return null;
    const p = player.pos;
    if (Math.abs(p.x - this.x) > this.w / 2 + HW - 0.1) return null;
    if (Math.abs(p.z - this.z) > this.d / 2 + HW - 0.1) return null;
    if (p.y > this.y + 0.55) return null;
    this.pos.set(p.x, this.y, p.z + (p.z > this.z ? -1 : 1)); // knocked back off the spikes
    return 'hurt';
  }
}

// ---------------------------------------------------------------------------
// Falling Block: hangs from the dark ceiling. Step under it and it shakes,
// dust falls… then it CRASHES down. Keep running! It rises back up after a while.
// While it's down you can stand on it.
// ---------------------------------------------------------------------------
export class FallingBlock {
  constructor(root, world, x, floorY, z, w, d, hang = 5) {
    this.world = world;
    this.x = x; this.z = z; this.w = w; this.d = d;
    this.floorY = floorY;
    this.hangY = floorY + hang;
    this.h = 1.6;
    this.pos = new THREE.Vector3(x, floorY, z);
    this.sound = null;

    this.mesh = new THREE.Group();
    const block = new THREE.Mesh(new THREE.BoxGeometry(w, this.h, d), M.stone);
    block.position.y = this.h / 2;
    const band = new THREE.Mesh(new THREE.BoxGeometry(w + 0.06, 0.25, d + 0.06), M.darkStone);
    band.position.y = this.h * 0.7;
    // a carved angry face on the front and back so it's easy to spot
    for (const s of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.14, 0.06), M.plate);
      eye.position.set(-0.35, 0.55, s * (d / 2 + 0.01));
      const eye2 = eye.clone();
      eye2.position.x = 0.35;
      this.mesh.add(eye, eye2);
    }
    // chains up into the dark
    for (const s of [-1, 1]) {
      const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 8, 5), M.darkStone);
      chain.position.set(s * (w / 2 - 0.3), this.h + 4, 0);
      this.mesh.add(chain);
    }
    this.mesh.add(block, band);
    this.mesh.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
    root.add(this.mesh);

    // A dark patch on the floor that grows while it shakes (shows where it will land)
    this.shadow = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), M.shadow.clone());
    this.shadow.position.set(x, floorY + 0.03, z);
    this.shadow.renderOrder = 2;
    root.add(this.shadow);

    this.solid = {
      min: new THREE.Vector3(x - w / 2, floorY, z - d / 2),
      max: new THREE.Vector3(x + w / 2, floorY + this.h, z + d / 2),
      delta: new THREE.Vector3(),
    };
    this.reset();
  }

  reset() {
    this.state = 'wait';
    this.timer = 0;
    this.vy = 0;
    this.bottom = this.hangY;
    this.setSolid(false);
    this.mesh.position.set(this.x, this.bottom, this.z);
    this.shadow.material.opacity = 0.15;
  }

  setSolid(on) {
    const list = this.world.solids;
    const i = list.indexOf(this.solid);
    if (on && i < 0) list.push(this.solid);
    if (!on && i >= 0) list.splice(i, 1);
  }

  under(p, pad = 0) {
    return Math.abs(p.x - this.x) < this.w / 2 + HW + pad && Math.abs(p.z - this.z) < this.d / 2 + HW + pad;
  }

  update(dt, t, player) {
    let jx = 0, jz = 0;
    switch (this.state) {
      case 'wait':
        if (player && this.under(player.pos) && player.pos.y < this.floorY + 2) {
          this.state = 'shake';
          this.timer = 0.5;
          this.sound = 'shake';
        }
        break;
      case 'shake':
        this.timer -= dt;
        jx = Math.sin(t * 70) * 0.06;
        jz = Math.cos(t * 63) * 0.06;
        this.shadow.material.opacity = 0.15 + (1 - this.timer / 0.5) * 0.4;
        if (this.timer <= 0) { this.state = 'fall'; this.vy = 0; }
        break;
      case 'fall':
        this.vy += 45 * dt;
        this.bottom -= this.vy * dt;
        if (this.bottom <= this.floorY) {
          this.bottom = this.floorY;
          this.state = 'down';
          this.timer = 1.8;
          this.sound = 'thud';
          // never trap Bolt inside the block: nudge him out to the nearest edge
          if (player && this.under(player.pos, -0.05) && player.pos.y < this.floorY + this.h) {
            const side = player.pos.z >= this.z ? 1 : -1;
            player.pos.z = this.z + side * (this.d / 2 + HW + 0.05);
          }
          this.setSolid(true);
        }
        break;
      case 'down':
        this.timer -= dt;
        if (this.timer <= 0) {
          // don't lift off while Bolt stands on top
          if (player && player.ground === this.solid) { this.timer = 0.2; break; }
          this.state = 'rise';
          this.setSolid(false);
        }
        break;
      case 'rise':
        this.bottom += 2.5 * dt;
        this.shadow.material.opacity = 0.15;
        if (this.bottom >= this.hangY) { this.bottom = this.hangY; this.state = 'wait'; }
        break;
    }
    this.mesh.position.set(this.x + jx, this.bottom, this.z + jz);
  }

  check(player) {
    if (this.state !== 'fall') return null;
    const p = player.pos;
    if (!this.under(p, -0.1)) return null;
    // hits once the bottom of the block comes down to Bolt's head
    if (this.bottom > p.y + player.height + 0.1 || this.bottom < p.y - 0.5) return null;
    // knocked out from under it, the way he was already going
    this.pos.set(p.x, this.floorY, p.z + (p.z >= this.z ? -1 : 1));
    return 'hurt';
  }
}

// ===========================================================================
// Tower traps (Level 3)
// ===========================================================================

// Crumbling slab: a cracked stone platform. Step on it and it shakes, then falls a moment later.
// It comes back after a few seconds.
export class CrumbleSlab {
  constructor(root, world, x, top, z, w = 2, d = 2, delay = 0.55) {
    this.world = world;
    this.delay = delay;
    this.pos = new THREE.Vector3(x, top, z);
    this.sound = null;
    this.solid = { min: new THREE.Vector3(x - w / 2, top - 0.5, z - d / 2), max: new THREE.Vector3(x + w / 2, top, z + d / 2), delta: new THREE.Vector3(), surface: 'stone' };
    world.solids.push(this.solid);
    this.mesh = new THREE.Group();
    const slab = new THREE.Mesh(new THREE.BoxGeometry(w, 0.5, d), M.stone);
    slab.position.y = -0.25;
    this.mesh.add(slab);
    // dark cracks on top so you can tell it will crumble
    const crackMat = new THREE.MeshBasicMaterial({ color: 0x2a2219 });
    for (let i = 0; i < 4; i++) {
      const c = new THREE.Mesh(new THREE.BoxGeometry(w * (0.3 + ((i * 37) % 5) / 10), 0.02, 0.05), crackMat);
      c.position.set(((i * 13) % 7) / 7 * w * 0.4 - w * 0.2, 0.005, ((i * 29) % 9) / 9 * d * 0.7 - d * 0.35);
      c.rotation.y = i * 1.3;
      this.mesh.add(c);
    }
    // crumbly bits hanging underneath
    for (let i = 0; i < 3; i++) {
      const r = new THREE.Mesh(new THREE.ConeGeometry(0.25 + i * 0.05, 0.5, 5), M.stone);
      r.rotation.x = Math.PI;
      r.position.set((i - 1) * w * 0.3, -0.7, (i % 2 - 0.5) * d * 0.3);
      this.mesh.add(r);
    }
    this.mesh.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
    this.mesh.position.copy(this.pos);
    root.add(this.mesh);
    this.reset();
  }

  reset() {
    this.state = 'idle';
    this.timer = 0;
    this.vy = 0;
    this.mesh.position.copy(this.pos);
    this.mesh.rotation.set(0, 0, 0);
    this.mesh.visible = true;
    if (!this.world.solids.includes(this.solid)) this.world.solids.push(this.solid);
  }

  update(dt, t, player) {
    this.timer += dt;
    if (this.state === 'idle') {
      if (player.ground === this.solid) { this.state = 'shake'; this.timer = 0; this.sound = 'crumble'; }
    } else if (this.state === 'shake') {
      const k = this.timer / this.delay;
      this.mesh.position.set(this.pos.x + (Math.random() - 0.5) * 0.08 * k, this.pos.y + (Math.random() - 0.5) * 0.04, this.pos.z + (Math.random() - 0.5) * 0.08 * k);
      if (this.timer > this.delay) {
        this.state = 'fall'; this.timer = 0; this.vy = 0;
        const i = this.world.solids.indexOf(this.solid);
        if (i >= 0) this.world.solids.splice(i, 1);
        this.fell = true;    // main.js puffs some dust when this happens
      }
    } else if (this.state === 'fall') {
      this.vy -= 25 * dt;
      this.mesh.position.y += this.vy * dt;
      this.mesh.rotation.x += dt * 1.5;
      this.mesh.rotation.z += dt * 0.9;
      if (this.timer > 1.2) this.mesh.visible = false;
      if (this.timer > 3.5) {   // magically rebuilt (only if Bolt isn't standing where it goes)
        const p = player.pos;
        const inside = p.x > this.solid.min.x - 0.4 && p.x < this.solid.max.x + 0.4 && p.z > this.solid.min.z - 0.4 && p.z < this.solid.max.z + 0.4 && Math.abs(p.y - this.pos.y) < 1.2;
        if (!inside) { this.reset(); this.popIn = 0.3; }
      }
    }
    if (this.popIn > 0) {   // grows back in
      this.popIn -= dt;
      this.mesh.scale.setScalar(1 - Math.max(0, this.popIn) / 0.3 * 0.6);
    }
  }

  check() { return null; }
}

// Pendulum: a big stone blade on a long chain swinging across the path (from side to side, along x).
export class Pendulum {
  constructor(root, x, pivotY, z, length = 4.5, amp = 1.1, period = 2.4, phase = 0) {
    this.pivot = new THREE.Vector3(x, pivotY, z);
    this.length = length; this.amp = amp; this.period = period; this.phase = phase;
    this.pos = new THREE.Vector3();
    this.sound = null;
    this.mesh = new THREE.Group();
    this.mesh.position.copy(this.pivot);
    const mount = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.3, 0.6), M.darkStone);
    root.add(mount);
    mount.position.copy(this.pivot).add(new THREE.Vector3(0, 0.15, 0));
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, length, 6), M.metal);
    rod.position.y = -length / 2;
    // the blade: a half-moon of metal with a stone weight
    const shape = new THREE.Shape();
    shape.absarc(0, 0, 0.95, Math.PI, Math.PI * 2, false);
    shape.lineTo(0.95, 0.15);
    shape.lineTo(-0.95, 0.15);
    const blade = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.08, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 1 }), M.metal);
    blade.position.set(0, -length + 0.15, -0.04);
    const weight = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.35, 0.3), M.darkStone);
    weight.position.y = -length + 0.3;
    this.mesh.add(rod, blade, weight);
    this.mesh.traverse((m) => { if (m.isMesh) { m.castShadow = true; } });
    root.add(this.mesh);
    this.lastSide = 0;
  }
  reset() {}
  update(dt, t) {
    const a = this.amp * Math.sin(((t + this.phase) / this.period) * Math.PI * 2);
    this.mesh.rotation.z = a;
    this.angle = a;
    // where the middle of the blade is right now
    const r = this.length - 0.15;   // the middle of the half-moon blade
    this.pos.set(this.pivot.x + Math.sin(a) * r, this.pivot.y - Math.cos(a) * r, this.pivot.z);
    const side = Math.sign(a);
    if (side !== this.lastSide && side !== 0) { this.sound = 'whoosh'; this.lastSide = side; }
  }
  check(player) {
    // Bolt's middle vs the blade: close in x/y (the blade's half-moon) and close in z (it's thin)
    const dx = player.pos.x - this.pos.x, dy = player.pos.y + 0.5 - this.pos.y, dz = player.pos.z - this.pos.z;
    if (Math.abs(dz) < 0.5 && Math.hypot(dx, dy) < 1.05) return 'hurt';
    return null;
  }
}

// Wind gust: an open window where strong wind blows across a box-shaped area every few seconds.
// White streaks warn you just before it blows. dir = { x, z } (which way it pushes).
export class WindGust {
  constructor(minX, minY, minZ, maxX, maxY, maxZ, dir, strength = 4, period = 4.5, phase = 0) {
    this.min = new THREE.Vector3(minX, minY, minZ);
    this.max = new THREE.Vector3(maxX, maxY, maxZ);
    this.dir = dir; this.strength = strength; this.period = period; this.phase = phase;
    this.pos = new THREE.Vector3((minX + maxX) / 2, (minY + maxY) / 2, (minZ + maxZ) / 2);
    this.isWind = true;
    this.power = 0;       // 0 = calm … 1 = full gust
    this.warning = false;
    this.sound = null;
  }
  reset() { this.power = 0; }
  update(dt, t, player) {
    const c = (t + this.phase) % this.period;
    const was = this.power > 0.1;
    // calm, then 0.9 s of warning, then a 1.6 s gust
    this.warning = c > this.period - 2.5 && c < this.period - 1.6;
    this.power = c > this.period - 1.6 ? Math.sin(((c - (this.period - 1.6)) / 1.6) * Math.PI) : 0;
    if (!was && this.power > 0.1) this.sound = 'wind';
    const p = player.pos;
    const inside = p.x > this.min.x && p.x < this.max.x && p.y > this.min.y && p.y < this.max.y && p.z > this.min.z && p.z < this.max.z;
    // only blows while Bolt is inside the area (player.js adds it to his speed)
    if (inside) { player.wind.x = this.dir.x * this.strength * this.power; player.wind.z = this.dir.z * this.strength * this.power; }
  }
  check() { return null; }
}
