// Bolt the robot: builds his realistic 3D model and animates him
// (walking with bending knees and elbows, squash & stretch, blinking, springy antenna).
import * as THREE from 'three';
import { surface } from './textures.js';

function angleDiff(a, b) {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

// ---------- Materials: painted metal, chrome, dark steel, rubber, glass ----------
const scuffs = surface('dirt').bump;   // tiny scratches and scuffs (makes some spots shinier than others)
// How Bolt's face looks for each feeling.
//   up = how far the top lid comes down, tilt = top lid angle (+ = sad, - = determined),
//   low = how far the bottom lid comes up (happy), size = eye size, glow = eye brightness,
//   droop = antenna hangs down, lean = body leans forward (sad) or back (surprised)
const MOODS = {
  normal: { up: 0, tilt: 0, low: 0, size: 1, glow: 3.2, droop: 0, lean: 0, hue: 0 },
  happy: { up: 0, tilt: 0, low: 0.075, size: 1.05, glow: 4, droop: -0.15, lean: -0.03, hue: 0 },
  sad: { up: 0.055, tilt: 0.42, low: 0, size: 0.9, glow: 1.6, droop: 0.9, lean: 0.14, hue: 0.06 },
  scared: { up: -0.02, tilt: 0.12, low: 0, size: 1.3, glow: 4.5, droop: 0.3, lean: -0.08, hue: 0 },
  surprised: { up: -0.03, tilt: 0, low: 0, size: 1.32, glow: 4.2, droop: -0.4, lean: -0.1, hue: 0 },
  determined: { up: 0.05, tilt: -0.4, low: 0.02, size: 0.95, glow: 4, droop: -0.1, lean: 0.06, hue: -0.06 },
  sleepy: { up: 0.075, tilt: 0, low: 0.02, size: 0.95, glow: 1.8, droop: 0.5, lean: 0.06, hue: 0 },
  love: { up: 0, tilt: 0.1, low: 0.06, size: 1.08, glow: 4.2, droop: -0.2, lean: -0.02, hue: 0.42 },
};
export const MOOD_NAMES = Object.keys(MOODS);

const MAT = {
  paint: new THREE.MeshPhysicalMaterial({
    color: 0xeeebe4, metalness: 0.3, roughness: 0.34, roughnessMap: scuffs, clearcoat: 0.9, clearcoatRoughness: 0.08, envMapIntensity: 1.5,
  }),
  orange: new THREE.MeshPhysicalMaterial({ color: 0xff7a1f, metalness: 0.35, roughness: 0.32, clearcoat: 0.8, clearcoatRoughness: 0.12, envMapIntensity: 1.4 }),
  chrome: new THREE.MeshStandardMaterial({ color: 0xd8dce2, metalness: 1, roughness: 0.1, envMapIntensity: 1.8 }),
  steel: new THREE.MeshStandardMaterial({ color: 0x2c313b, metalness: 0.9, roughness: 0.28, envMapIntensity: 1.5 }),
  rubber: new THREE.MeshStandardMaterial({ color: 0x18191c, roughness: 0.95 }),
  glass: new THREE.MeshPhysicalMaterial({ color: 0x070a12, metalness: 0.1, roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.03 }),
  eye: new THREE.MeshStandardMaterial({ color: 0xbffbff, emissive: 0x36e0ff, emissiveIntensity: 3.2 }),
  grille: new THREE.MeshStandardMaterial({ color: 0x0f3a40, emissive: 0x36e0ff, emissiveIntensity: 0.8 }),
  tip: new THREE.MeshStandardMaterial({ color: 0xffb066, emissive: 0xff7a1a, emissiveIntensity: 4 }),
  led: new THREE.MeshStandardMaterial({ color: 0x9dffa8, emissive: 0x2cff5a, emissiveIntensity: 3 }),
  lid: new THREE.MeshStandardMaterial({ color: 0x070a12, metalness: 0.1, roughness: 0.1 }),
};

export class Bolt {
  constructor() {
    this.group = new THREE.Group(); // sits at Bolt's feet and turns to face where he runs
    this.body = new THREE.Group();  // squashes, stretches and bobs
    this.group.add(this.body);

    const add = (geo, mat, x, y, z, parent = this.body) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      m.castShadow = true;
      m.receiveShadow = true;
      parent.add(m);
      return m;
    };
    const CY = 0.62; // middle of the round shell

    // ---- Round shell ----
    add(new THREE.SphereGeometry(0.45, 48, 32), MAT.paint, 0, CY, 0);
    // Panel seams (thin dark lines where the metal plates meet)
    const seam = (r, y) => {
      const s = add(new THREE.TorusGeometry(r, 0.006, 6, 64), MAT.steel, 0, y, 0);
      s.rotation.x = Math.PI / 2;
    };
    seam(Math.sqrt(0.45 ** 2 - 0.22 ** 2) + 0.002, CY + 0.22);
    seam(Math.sqrt(0.45 ** 2 - 0.3 ** 2) + 0.002, CY - 0.3);
    add(new THREE.TorusGeometry(0.452, 0.006, 6, 64), MAT.steel, 0, CY, 0); // front/back seam over the top

    // ---- Orange belt with rivets ----
    const belt = add(new THREE.TorusGeometry(0.44, 0.05, 12, 48), MAT.orange, 0, 0.5, 0);
    belt.rotation.x = Math.PI / 2;
    const rivet = new THREE.SphereGeometry(0.014, 8, 6);
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      add(rivet, MAT.chrome, Math.sin(a) * 0.488, 0.5, Math.cos(a) * 0.488);
    }

    // ---- Face: glass visor in a steel frame, glowing lens eyes, little light-up grille ----
    const visor = add(new THREE.SphereGeometry(0.3, 32, 20), MAT.glass, 0, 0.7, 0.3);
    visor.scale.set(1, 0.72, 0.55);
    const frame = add(new THREE.TorusGeometry(0.29, 0.022, 10, 48), MAT.steel, 0, 0.7, 0.355);
    frame.scale.set(1, 0.72, 1);
    this.eyes = [-0.11, 0.11].map((x) => {
      const e = add(new THREE.SphereGeometry(0.068, 20, 14), MAT.eye, x, 0.71, 0.445);
      e.scale.set(1, 1.35, 0.6);
      const ring = add(new THREE.TorusGeometry(0.085, 0.012, 8, 24), MAT.chrome, x, 0.71, 0.448);
      ring.scale.set(1, 1.25, 1);
      return e;
    });
    // Eyelids (the same dark glass as the visor, so you only see them as the eye's shape changing).
    // They slide and tilt to show how Bolt feels: happy ^ ^, sad / \, determined \ /, scared O O
    this.lids = this.eyes.map((e, i) => {
      const sgn = i === 0 ? -1 : 1;            // which side of the face
      const pivot = new THREE.Group();
      pivot.position.set(e.position.x, 0.71, 0.49);
      this.body.add(pivot);
      const upper = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.13, 0.03), MAT.lid);
      const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.03, 24).rotateX(Math.PI / 2), MAT.lid);
      pivot.add(upper, lower);
      return { pivot, upper, lower, sgn };
    });
    this.moodNow = { ...MOODS.normal };
    this.mood = 'normal';
    this.moodTimer = 0;
    for (let i = 0; i < 3; i++) add(new THREE.BoxGeometry(0.11 - i * 0.02, 0.012, 0.02), MAT.grille, 0, 0.6 - i * 0.022, 0.425);

    // ---- Ear pods (side sensors) ----
    for (const s of [-1, 1]) {
      const pod = add(new THREE.CylinderGeometry(0.085, 0.095, 0.07, 24), MAT.chrome, s * 0.44, 0.74, 0);
      pod.rotation.z = Math.PI / 2;
      const rim = add(new THREE.TorusGeometry(0.075, 0.012, 8, 24), MAT.orange, s * 0.478, 0.74, 0);
      rim.rotation.y = Math.PI / 2;
    }

    // ---- Antenna (springs around when Bolt moves) ----
    this.antenna = new THREE.Group();
    this.antenna.position.set(0, 1.065, 0);
    this.body.add(this.antenna);
    add(new THREE.CylinderGeometry(0.06, 0.07, 0.04, 16), MAT.steel, 0, 0, 0, this.antenna);
    add(new THREE.CylinderGeometry(0.018, 0.018, 0.14, 8), MAT.chrome, 0, 0.09, 0, this.antenna);
    add(new THREE.SphereGeometry(0.026, 10, 8), MAT.steel, 0, 0.165, 0, this.antenna);
    add(new THREE.CylinderGeometry(0.011, 0.011, 0.1, 8), MAT.chrome, 0, 0.22, 0, this.antenna);
    this.tip = add(new THREE.SphereGeometry(0.045, 14, 10), MAT.tip, 0, 0.29, 0, this.antenna);
    this.antennaBend = 0;
    this.antennaSpeed = 0;

    // ---- Battery backpack with cables and status lights ----
    const pack = add(new THREE.BoxGeometry(0.34, 0.3, 0.13), MAT.steel, 0, 0.66, -0.43);
    pack.rotation.x = -0.12;
    for (const s of [-1, 1]) {
      const cell = add(new THREE.CylinderGeometry(0.045, 0.045, 0.26, 16), MAT.orange, s * 0.1, 0.66, -0.5);
      cell.rotation.x = -0.12;
      // a curvy cable from the pack into the side of the body
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(s * 0.16, 0.56, -0.46), new THREE.Vector3(s * 0.32, 0.48, -0.38), new THREE.Vector3(s * 0.4, 0.5, -0.2),
      ]);
      add(new THREE.TubeGeometry(curve, 12, 0.014, 6), MAT.rubber, 0, 0, 0);
    }
    this.leds = [0, 1, 2].map((i) => add(new THREE.SphereGeometry(0.014, 8, 6), MAT.led, -0.05 + i * 0.05, 0.79, -0.5));

    // ---- Arms: shoulder ball, upper arm, elbow, forearm, three-finger claw ----
    this.arms = [-1, 1].map((s) => {
      const shoulder = new THREE.Group();
      shoulder.position.set(0.46 * s, 0.6, 0);
      shoulder.rotation.z = 0.28 * s;
      this.body.add(shoulder);
      add(new THREE.SphereGeometry(0.075, 16, 12), MAT.chrome, 0, 0, 0, shoulder);
      add(new THREE.CylinderGeometry(0.032, 0.036, 0.14, 10), MAT.steel, 0, -0.09, 0, shoulder);
      const elbow = new THREE.Group();
      elbow.position.y = -0.17;
      shoulder.add(elbow);
      add(new THREE.SphereGeometry(0.042, 12, 10), MAT.chrome, 0, 0, 0, elbow);
      add(new THREE.CylinderGeometry(0.05, 0.04, 0.12, 12), MAT.paint, 0, -0.07, 0, elbow);
      add(new THREE.SphereGeometry(0.045, 12, 10), MAT.orange, 0, -0.15, 0, elbow); // palm
      for (let f = 0; f < 3; f++) {
        const a = (f / 3) * Math.PI * 2;
        const finger = add(new THREE.BoxGeometry(0.022, 0.07, 0.022), MAT.chrome, Math.sin(a) * 0.03, -0.19, Math.cos(a) * 0.03, elbow);
        finger.rotation.set(Math.cos(a) * 0.35, 0, -Math.sin(a) * 0.35);
      }
      shoulder.userData.elbow = elbow;
      return shoulder;
    });

    // ---- Legs: hip ball, piston thigh, knee, shin, boot with rubber sole ----
    this.legs = [-1, 1].map((s) => {
      const hip = new THREE.Group();
      hip.position.set(0.17 * s, 0.3, 0);
      this.body.add(hip);
      add(new THREE.SphereGeometry(0.06, 14, 10), MAT.chrome, 0, 0, 0, hip);
      add(new THREE.CylinderGeometry(0.046, 0.046, 0.08, 12), MAT.steel, 0, -0.05, 0, hip);
      add(new THREE.CylinderGeometry(0.03, 0.03, 0.06, 10), MAT.chrome, 0, -0.1, 0, hip);
      const knee = new THREE.Group();
      knee.position.y = -0.13;
      hip.add(knee);
      add(new THREE.SphereGeometry(0.043, 12, 10), MAT.steel, 0, 0, 0, knee);
      add(new THREE.CylinderGeometry(0.05, 0.055, 0.06, 12), MAT.paint, 0, -0.04, 0, knee);
      add(new THREE.BoxGeometry(0.16, 0.07, 0.22), MAT.steel, 0, -0.1, 0.03, knee);         // boot
      add(new THREE.BoxGeometry(0.17, 0.025, 0.24), MAT.rubber, 0, -0.145, 0.03, knee);     // sole
      add(new THREE.BoxGeometry(0.15, 0.05, 0.06), MAT.orange, 0, -0.095, 0.13, knee);      // toe cap
      hip.userData.knee = knee;
      return hip;
    });

    // ---- Shop look: a spot on top of his head for hats, and a shield bubble ----
    this.hatSlot = new THREE.Group();
    this.hatSlot.position.y = 1.0;
    this.body.add(this.hatSlot);
    this.shield = new THREE.Mesh(new THREE.SphereGeometry(0.78, 32, 20), new THREE.MeshStandardMaterial({
      color: 0x6ff3ff, emissive: 0x2a9ad0, emissiveIntensity: 0.6, transparent: true, opacity: 0.22, depthWrite: false,
    }));
    this.shield.position.y = 0.6;
    this.shield.visible = false;
    this.group.add(this.shield);

    // Glide wings (shop move): fold out of his back while gliding, with a little fan
    this.glider = new THREE.Group();
    this.glider.position.set(0, 0.72, -0.36);
    this.glider.scale.setScalar(0.001);
    this.body.add(this.glider);
    for (const sd of [-1, 1]) {
      const wing = new THREE.Group();
      wing.position.x = sd * 0.15;
      wing.rotation.z = sd * -0.12;
      this.glider.add(wing);
      const panel = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.03, 0.34), MAT.orange);
      panel.position.x = sd * 0.5;
      panel.rotation.y = sd * 0.18;
      panel.castShadow = true;
      wing.add(panel);
      const spar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1, 8).rotateZ(Math.PI / 2), MAT.chrome);
      spar.position.set(sd * 0.5, 0.025, 0.14);
      wing.add(spar);
      const tipLed = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), MAT.tip);
      tipLed.position.set(sd * 0.98, 0.02, 0);
      wing.add(tipLed);
    }
    this.fan = new THREE.Group();
    this.fan.position.set(0, 0.0, -0.1);
    this.glider.add(this.fan);
    for (let i = 0; i < 3; i++) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.24, 0.015), MAT.steel);
      blade.position.y = 0.11;
      const arm = new THREE.Group();
      arm.rotation.z = (i / 3) * Math.PI * 2;
      arm.add(blade);
      this.fan.add(arm);
    }
    this.glideK = 0;

    this.t = 0;
    this.phase = 0;
    this.s = 1;   // squash amount (1 = normal)
    this.sv = 0;  // squash speed
    this.blinkTimer = 2;
    this.happy = false;
  }

  // Paint color from the shop: { color, metal }
  setColor(c) {
    MAT.paint.color.setHex(c.color);
    MAT.paint.metalness = c.metal ? 0.95 : 0.25;
    MAT.paint.roughness = c.metal ? 0.14 : 0.38;
  }

  // Hat from the shop (see makeHat below)
  setHat(id) {
    if (this.hatId === id) return;
    this.hatId = id;
    for (const o of [...this.hatSlot.children]) { this.hatSlot.remove(o); o.traverse((m) => { m.geometry?.dispose(); }); }
    this.propeller = null;
    const hat = makeHat(id);
    if (hat) {
      hat.traverse((m) => { if (m.isMesh) { m.castShadow = true; } });
      this.hatSlot.add(hat);
      this.propeller = hat.userData.propeller ?? null;
    }
    // most hats sit where the antenna is, so it hides under them
    this.antenna.visible = id === 'none' || id === 'headphones' || id === 'halo' || !id;
  }

  stretch(amount = 1.3) { this.s = amount; this.sv = 0; }
  squash(amount = 0.7) { this.s = amount; this.sv = 0; }

  // Show a feeling for a while (seconds = 0: keep it until changed)
  setMood(name, seconds = 0) {
    if (!MOODS[name]) name = 'normal';
    this.mood = name;
    this.moodTimer = seconds;
  }

  animate(dt, player) {
    this.t += dt;
    const speed = Math.hypot(player.vel.x, player.vel.z);
    const run = Math.min(speed / 5.5, 1);

    // Position and facing
    this.group.position.copy(player.pos);
    const turnBy = angleDiff(this.group.rotation.y, player.facing) * Math.min(1, dt * 24);
    this.group.rotation.y += turnBy;
    // lean into turns like a runner (smoothed)
    const leanTarget = player.onGround ? Math.max(-0.3, Math.min(0.3, -(turnBy / Math.max(dt, 1e-3)) * 0.03 * run)) : 0;
    this.lean = (this.lean ?? 0) + (leanTarget - (this.lean ?? 0)) * Math.min(1, dt * 10);
    this.stepped = false;

    // Legs + arms (knees and elbows bend as he walks)
    let bob = 0;
    const lerp = (a, b, k) => a + (b - a) * Math.min(1, k);
    if (player.onGround && speed > 0.3) {
      const before = Math.sin(this.phase);
      this.phase += dt * speed * 2.4;
      if (Math.sign(Math.sin(this.phase)) !== Math.sign(before)) this.stepped = true;   // a foot touched down
      this.idle = 0;
      const swing = Math.sin(this.phase) * 0.8 * run;
      this.legs.forEach((hip, i) => {
        const sgn = i === 0 ? 1 : -1;
        hip.rotation.x = swing * sgn;
        // the knee bends while that leg swings forward
        hip.userData.knee.rotation.x = Math.max(0, Math.cos(this.phase) * sgn) * 0.9 * run;
      });
      this.arms.forEach((arm, i) => {
        arm.rotation.x = -swing * (i === 0 ? 1 : -1) * 0.7;
        arm.userData.elbow.rotation.x = -0.35 - run * 0.35;
      });
      bob = Math.abs(Math.sin(this.phase)) * 0.06 * run;
    } else if (!player.onGround) {
      // tuck the legs and lift the arms in the air
      this.legs[0].rotation.x = lerp(this.legs[0].rotation.x, -0.6, dt * 12);
      this.legs[1].rotation.x = lerp(this.legs[1].rotation.x, 0.4, dt * 12);
      for (const hip of this.legs) hip.userData.knee.rotation.x = lerp(hip.userData.knee.rotation.x, 0.7, dt * 12);
      for (const arm of this.arms) {
        arm.rotation.x = lerp(arm.rotation.x, -0.5, dt * 10);
        arm.userData.elbow.rotation.x = lerp(arm.userData.elbow.rotation.x, -0.9, dt * 10);
      }
    } else {
      // standing still: relax, gentle idle breathing
      for (const hip of this.legs) {
        hip.rotation.x *= Math.max(0, 1 - dt * 10);
        hip.userData.knee.rotation.x *= Math.max(0, 1 - dt * 10);
      }
      for (const arm of this.arms) {
        arm.rotation.x = lerp(arm.rotation.x, Math.sin(this.t * 2.5) * 0.04, dt * 8);
        arm.userData.elbow.rotation.x = lerp(arm.userData.elbow.rotation.x, -0.25, dt * 8);
      }
      bob = Math.sin(this.t * 2.5) * 0.012;
      this.idle = (this.idle ?? 0) + dt;
    }
    if (!player.onGround) this.idle = 0;

    // Happy bounce (when a level is finished): arms up, waving
    if (this.happy) {
      bob = Math.abs(Math.sin(this.t * 6)) * 0.35;
      for (const arm of this.arms) arm.rotation.x = -2.6 + Math.sin(this.t * 12) * 0.3;
    }

    // Waving one arm hello (travel movies)
    if (player.waving) {
      this.arms[1].rotation.x = -2.8;
      this.arms[1].rotation.z = Math.sin(this.t * 14) * 0.45;
      this.arms[1].userData.elbow.rotation.x = -0.4;
    } else if (this.arms[1].rotation.z) this.arms[1].rotation.z *= Math.max(0, 1 - dt * 10);

    // Squash & stretch spring
    this.sv += (1 - this.s) * 180 * dt;
    this.sv *= Math.exp(-12 * dt);
    this.s += this.sv * dt;
    const side = 1 / Math.sqrt(Math.max(0.3, this.s));
    this.body.scale.set(side, this.s, side);
    this.body.position.y = bob;
    this.body.rotation.x = player.onGround ? run * 0.15 : 0;
    this.body.rotation.z = this.lean;
    // standing still for a while: Bolt looks around curiously
    let glance = 0;
    if ((this.idle ?? 0) > 2.5) {
      const g = (this.idle - 2.5) % 7;
      glance = g < 1.2 ? Math.sin((g / 1.2) * Math.PI) * 0.6 : (g > 3.5 && g < 4.7 ? -Math.sin(((g - 3.5) / 1.2) * Math.PI) * 0.5 : 0);
    }
    if (this.watch != null && !this.happy) glance = this.watch * 0.75;   // keeping an eye on a nearby enemy
    if (player.look !== undefined) glance = player.look;   // the travel movies make Bolt turn his head to look at things
    this.glance = (this.glance ?? 0) + (glance - (this.glance ?? 0)) * Math.min(1, dt * 6);
    this.body.rotation.y = this.glance;

    // Special move poses
    if (player.slideTime > 0) {
      this.body.rotation.x = 1.25;                    // belly slide, face first
      this.body.position.y = 0.05;
    } else if (player.dashTime > 0) {
      this.body.rotation.x = 0.55;                    // lean into the dash
    } else if (player.pound === 'hang') {
      this.spin = (this.spin ?? 0) + dt * 40;         // quick spin before the slam
      this.body.rotation.y = this.spin;
      this.body.rotation.x = 0;
    } else if (player.pound === 'fall') {
      this.body.scale.set(0.85, 1.3, 0.85);           // stretched like a falling rock
    } else if (player.charge >= 0) {
      const c = player.charge;                         // Charge Jump: squat down lower and lower, shaking when full
      this.body.scale.set(1 + c * 0.16, 1 - c * 0.3, 1 + c * 0.16);
      this.body.position.x = c > 0.95 ? Math.sin(this.t * 70) * 0.025 : 0;
      for (const hip of this.legs) hip.userData.knee.rotation.x = c * 1.1;
      for (const arm of this.arms) arm.rotation.x = c * 0.7;
    } else if (player.grab > 0) {
      for (const arm of this.arms) arm.rotation.x = -2.9;   // Magnet Hand: arms up, pulling himself onto the ledge
      this.body.rotation.x = 0.35;
    }
    if (player.charge === undefined || player.charge < 0) this.body.position.x = 0;

    // Ouch! Knocked back for a moment: leans back, arms fly up
    if (this.flinch > 0) {
      this.flinch -= dt;
      const f = Math.sin(Math.min(1, this.flinch / 0.45) * Math.PI);
      this.body.rotation.x -= 0.55 * f;
      for (const arm of this.arms) { arm.rotation.x = -1.6 * f; arm.userData.elbow.rotation.x = -0.2; }
    }
    // On the edge of a drop: wobble back and forth, windmilling the arms
    this.teeterK = (this.teeterK ?? 0) + ((this.teeter ? 1 : 0) - (this.teeterK ?? 0)) * Math.min(1, dt * 8);
    if (this.teeterK > 0.02) {
      const w = this.teeterK;
      this.body.rotation.x += Math.sin(this.t * 9) * 0.22 * w + 0.1 * w;
      this.arms.forEach((arm, i) => {
        arm.rotation.x = -1.4 * w + Math.sin(this.t * 14 + i * Math.PI) * 1.4 * w;
        arm.rotation.z = (i === 0 ? -1 : 1) * 0.6 * w;
      });
    }
    // Hugging something close (the movies): both arms wrap round in front
    this.hugK = (this.hugK ?? 0) + ((player.hugging ? 1 : 0) - (this.hugK ?? 0)) * Math.min(1, dt * 6);
    if (this.hugK > 0.02) {
      const h = this.hugK;
      this.arms.forEach((arm, i) => {
        arm.rotation.x = arm.rotation.x * (1 - h) - 1.25 * h;
        arm.rotation.z = (i === 0 ? 1 : -1) * 0.75 * h;
        arm.userData.elbow.rotation.x = -1.1 * h;
      });
      this.body.rotation.x += 0.12 * h + Math.sin(this.t * 2) * 0.03 * h;   // gentle rocking
    }
    // Fast asleep, or sitting down in a movie: sits down low, head nodding, arms hanging
    this.sitK = (this.sitK ?? 0) + ((player.sitting ? 1 : 0) - (this.sitK ?? 0)) * Math.min(1, dt * 4);
    const seat = Math.max(this.sleep ?? 0, this.sitK);
    if (seat > 0.01) {
      const z = seat;
      const breathe = Math.sin(this.t * 1.6);
      this.body.scale.y *= 1 - 0.12 * z + breathe * 0.02 * z;
      this.body.position.y -= 0.1 * z;
      this.body.rotation.x += (player.sitting ? 0.02 + breathe * 0.02 : 0.28 + breathe * 0.05) * z;   // asleep: head nods forward
      for (const hip of this.legs) { hip.rotation.x = -1.2 * z; hip.userData.knee.rotation.x = 1.2 * z; }
      for (const arm of this.arms) arm.rotation.x = 0.15 * z;
    }

    // Glide wings fold out while gliding
    this.glideK += ((player.gliding ? 1 : 0) - this.glideK) * Math.min(1, dt * 12);
    this.glider.visible = this.glideK > 0.02;
    this.glider.scale.setScalar(Math.max(0.001, this.glideK));
    if (this.glider.visible) {
      this.fan.rotation.z += dt * 40;
      for (const [i, arm] of this.arms.entries()) arm.rotation.z = (i === 0 ? -1 : 1) * 1.1 * this.glideK;
      this.body.rotation.x = 0.3 * this.glideK;      // lean forward like a glider
    } else if (!player.waving && this.arms[0].rotation.z) this.arms[0].rotation.z *= Math.max(0, 1 - dt * 10);

    // Springy antenna: it lags behind when Bolt speeds up, falls or lands
    const target = -run * 0.35 + Math.max(-0.5, Math.min(0.5, player.vel.y * 0.03));
    this.antennaSpeed += (target - this.antennaBend) * 140 * dt;
    this.antennaSpeed *= Math.exp(-7 * dt);
    this.antennaBend += this.antennaSpeed * dt;
    this.antenna.rotation.x = this.antennaBend;

    // Feelings: the movies set player.mood, the game uses setMood()
    if (this.moodTimer > 0) { this.moodTimer -= dt; if (this.moodTimer <= 0) this.mood = 'normal'; }
    const now = player.mood ?? (this.moodTimer > 0 ? this.mood : this.baseMood ?? 'normal');
    const want = MOODS[now] ?? MOODS.normal;
    const mk = Math.min(1, dt * 9);
    for (const key in want) this.moodNow[key] += (want[key] - this.moodNow[key]) * mk;
    const md = this.moodNow;
    const scared = now === 'scared';

    // Blinking (scared eyes don't blink much, sleepy eyes blink slowly)
    this.blinkTimer -= dt;
    let eyeY = 1.35;
    if (this.blinkTimer < 0) {
      eyeY = 0.15;
      if (this.blinkTimer < -0.12) this.blinkTimer = (scared ? 4 : 2) + Math.random() * 3;
    }
    this.eyes.forEach((e, i) => {
      e.scale.set(md.size, eyeY * md.size, 0.6);
      e.position.x = (i === 0 ? -0.11 : 0.11) + (scared ? Math.sin(this.t * 60 + i) * 0.003 : 0);
    });
    MAT.eye.emissiveIntensity = md.glow;
    MAT.eye.emissive.setHSL(0.53 + md.hue, 1, 0.55);
    for (const l of this.lids) {
      l.upper.position.y = 0.155 - md.up;             // top lid slides down
      l.upper.rotation.z = l.sgn * -md.tilt;          // and tilts (sad: outer corner down, determined: inner corner down)
      l.lower.position.y = -0.19 + md.low;            // bottom lid comes up for a smile
    }
    this.antenna.rotation.z = md.droop * 0.5;
    this.body.rotation.x += md.lean;

    // Halo bobs, wizard stars twinkle
    const hat = this.hatSlot.children[0];
    if (hat?.userData.halo) hat.position.y = Math.sin(this.t * 2.5) * 0.04;
    if (hat?.userData.twinkle) HAT.star.emissiveIntensity = 1.8 + Math.sin(this.t * 7) * 1.2;
    // Propeller cap: spins fast in the air, lazily on the ground
    if (this.propeller) this.propeller.rotation.y += dt * (player.onGround ? 3 : 32);
    if (this.shield.visible) {
      this.shield.material.opacity = 0.18 + Math.sin(this.t * 4) * 0.05;
      this.shield.rotation.y += dt;
    }

    // Antenna light pulses, backpack lights fill up one by one
    this.tip.material.emissiveIntensity = 3 + Math.sin(this.t * 4) * 1.5;
    const k = Math.floor(this.t * 3) % 3;
    this.leds.forEach((l, i) => { l.visible = i <= k; });
  }
}

// ---------- Hats ----------
const HAT = {
  black: new THREE.MeshStandardMaterial({ color: 0x18181c, roughness: 0.6 }),
  red: new THREE.MeshStandardMaterial({ color: 0xc8322c, roughness: 0.5 }),
  brown: new THREE.MeshStandardMaterial({ color: 0x8a5a2e, roughness: 0.8 }),
  darkBrown: new THREE.MeshStandardMaterial({ color: 0x4a2e18, roughness: 0.8 }),
  khaki: new THREE.MeshStandardMaterial({ color: 0xcdb98a, roughness: 0.85 }),
  gold: new THREE.MeshStandardMaterial({ color: 0xffc84a, metalness: 1, roughness: 0.2 }),
  gem: new THREE.MeshStandardMaterial({ color: 0xff2a4a, emissive: 0x80001a, emissiveIntensity: 0.6, roughness: 0.1, metalness: 0.3 }),
  white: new THREE.MeshStandardMaterial({ color: 0xf2f2ee, roughness: 0.6 }),
  blue: new THREE.MeshStandardMaterial({ color: 0x2f6fd0, roughness: 0.5 }),
  yellow: new THREE.MeshStandardMaterial({ color: 0xf2c230, roughness: 0.5 }),
  lamp: new THREE.MeshStandardMaterial({ color: 0xfff6c0, emissive: 0xffe08a, emissiveIntensity: 3 }),
  cushion: new THREE.MeshStandardMaterial({ color: 0x2a2a30, roughness: 0.9 }),
  partyPink: new THREE.MeshStandardMaterial({ color: 0xf05aa8, roughness: 0.5 }),
  wizard: new THREE.MeshStandardMaterial({ color: 0x2c2a7a, roughness: 0.7 }),
  star: new THREE.MeshStandardMaterial({ color: 0xfff0a0, emissive: 0xffd040, emissiveIntensity: 2.5 }),
  iron: new THREE.MeshStandardMaterial({ color: 0x8a8f96, metalness: 0.9, roughness: 0.35 }),
  horn: new THREE.MeshStandardMaterial({ color: 0xeee2c4, roughness: 0.6 }),
  haloMat: new THREE.MeshStandardMaterial({ color: 0xfff2a0, emissive: 0xffd040, emissiveIntensity: 2.2, metalness: 0.5, roughness: 0.3 }),
};

function makeHat(id) {
  const g = new THREE.Group();
  const add = (geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    g.add(m);
    return m;
  };
  switch (id) {
    case 'headphones': {
      g.position.y = -0.26;   // the band goes from ear to ear over the top
      add(new THREE.TorusGeometry(0.47, 0.03, 8, 32, Math.PI), HAT.black);
      for (const s of [-1, 1]) {
        add(new THREE.CylinderGeometry(0.14, 0.14, 0.1, 20), HAT.red, s * 0.5, 0, 0, 0, 0, Math.PI / 2);
        add(new THREE.CylinderGeometry(0.11, 0.11, 0.04, 20), HAT.cushion, s * 0.455, 0, 0, 0, 0, Math.PI / 2);
      }
      break;
    }
    case 'helmet': {
      const dome = add(new THREE.SphereGeometry(0.36, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), HAT.khaki, 0, -0.02, 0);
      dome.scale.set(1, 0.75, 1);
      add(new THREE.CylinderGeometry(0.56, 0.58, 0.03, 32), HAT.khaki, 0, -0.03, 0);
      add(new THREE.CylinderGeometry(0.365, 0.365, 0.05, 32, 1, true), HAT.darkBrown, 0, 0.01, 0);
      // head lamp: a real light that shines where Bolt is looking
      add(new THREE.CylinderGeometry(0.07, 0.08, 0.1, 16), HAT.black, 0, 0.06, 0.34, Math.PI / 2);
      add(new THREE.CircleGeometry(0.06, 16), HAT.lamp, 0, 0.06, 0.395);
      const light = new THREE.SpotLight(0xfff0c8, 30, 16, 0.55, 0.6, 1.4);
      light.position.set(0, 0.06, 0.4);
      light.target.position.set(0, -1.2, 5);
      g.add(light, light.target);
      break;
    }
    case 'cowboy': {
      const brim = add(new THREE.CylinderGeometry(0.62, 0.62, 0.03, 32), HAT.brown, 0, 0.0, 0);
      brim.scale.set(1, 1, 0.85);
      add(new THREE.CylinderGeometry(0.26, 0.31, 0.32, 24), HAT.brown, 0, 0.17, 0);
      add(new THREE.CylinderGeometry(0.315, 0.315, 0.05, 24), HAT.darkBrown, 0, 0.05, 0);
      add(new THREE.SphereGeometry(0.26, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), HAT.brown, 0, 0.32, 0).scale.set(1, 0.3, 1);
      // curled-up sides
      for (const s of [-1, 1]) add(new THREE.CylinderGeometry(0.12, 0.12, 0.5, 16, 1, true, 0, Math.PI), HAT.brown, s * 0.55, 0.08, 0, Math.PI / 2, 0, s * 0.3);
      break;
    }
    case 'tophat': {
      add(new THREE.CylinderGeometry(0.42, 0.42, 0.03, 32), HAT.black, 0, 0, 0);
      add(new THREE.CylinderGeometry(0.26, 0.24, 0.5, 32), HAT.black, 0, 0.26, 0);
      add(new THREE.CylinderGeometry(0.248, 0.248, 0.08, 32), HAT.red, 0, 0.07, 0);
      g.rotation.z = -0.12;
      break;
    }
    case 'pirate': {
      const tri = add(new THREE.CylinderGeometry(0.52, 0.48, 0.24, 3), HAT.black, 0, 0.1, 0, 0, Math.PI / 6);
      tri.scale.set(1, 1, 0.85);
      add(new THREE.SphereGeometry(0.3, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), HAT.black, 0, 0.2, 0).scale.set(1, 0.7, 1);
      // skull and crossbones on the front
      add(new THREE.SphereGeometry(0.06, 12, 8), HAT.white, 0, 0.16, 0.36);
      for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.16, 0.025, 0.02), HAT.white, 0, 0.09, 0.37, 0, 0, s * 0.6);
      break;
    }
    case 'propeller': {
      add(new THREE.SphereGeometry(0.33, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), HAT.blue, 0, -0.03, 0).scale.set(1, 0.7, 1);
      for (let i = 0; i < 4; i++) add(new THREE.SphereGeometry(0.335, 6, 12, (i * Math.PI) / 2, 0.35, 0, Math.PI / 2), i % 2 ? HAT.red : HAT.yellow, 0, -0.03, 0).scale.set(1, 0.71, 1);
      const visor = add(new THREE.CylinderGeometry(0.24, 0.24, 0.025, 24, 1, false, -Math.PI / 2, Math.PI), HAT.red, 0, -0.02, 0.24);
      visor.scale.set(1, 1, 0.9);
      add(new THREE.CylinderGeometry(0.015, 0.015, 0.14, 8), HAT.gold, 0, 0.26, 0);
      const prop = new THREE.Group();
      prop.position.y = 0.33;
      g.add(prop);
      for (const s of [-1, 1]) {
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.01, 0.07), s > 0 ? HAT.red : HAT.yellow);
        blade.position.x = s * 0.17;
        blade.rotation.x = s * 0.3;
        prop.add(blade);
      }
      prop.add(new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), HAT.gold));
      g.userData.propeller = prop;
      break;
    }
    case 'crown': {
      add(new THREE.CylinderGeometry(0.27, 0.24, 0.16, 32, 1, true), HAT.gold, 0, 0.06, 0);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        add(new THREE.ConeGeometry(0.06, 0.16, 8), HAT.gold, Math.sin(a) * 0.26, 0.21, Math.cos(a) * 0.26);
        add(new THREE.SphereGeometry(0.022, 8, 6), HAT.gold, Math.sin(a) * 0.26, 0.3, Math.cos(a) * 0.26);
        add(new THREE.SphereGeometry(0.035, 10, 8), HAT.gem, Math.sin(a + 0.52) * 0.265, 0.06, Math.cos(a + 0.52) * 0.265);
      }
      g.rotation.z = 0.08;
      break;
    }
    case 'party': {
      const cone = add(new THREE.ConeGeometry(0.2, 0.5, 24), HAT.partyPink, 0, 0.22, 0);
      for (let i = 0; i < 3; i++) add(new THREE.TorusGeometry(0.2 - i * 0.055 - 0.04, 0.018, 6, 24), HAT.yellow, 0, 0.06 + i * 0.13, 0, Math.PI / 2);
      add(new THREE.SphereGeometry(0.06, 12, 8), HAT.white, 0, 0.49, 0);
      void cone;
      g.rotation.z = 0.15;
      break;
    }
    case 'santa': {
      add(new THREE.TorusGeometry(0.3, 0.07, 10, 32), HAT.white, 0, 0.02, 0, Math.PI / 2);
      const top = add(new THREE.ConeGeometry(0.29, 0.55, 24), HAT.red, 0, 0.28, -0.04, -0.35);
      void top;
      add(new THREE.SphereGeometry(0.075, 12, 8), HAT.white, 0, 0.5, -0.2);
      break;
    }
    case 'wizard': {
      add(new THREE.CylinderGeometry(0.55, 0.55, 0.03, 32), HAT.wizard, 0, 0, 0);
      const cone = add(new THREE.ConeGeometry(0.3, 0.75, 24), HAT.wizard, 0, 0.38, -0.03, -0.18);
      void cone;
      // little glowing stars on the hat
      for (const [x, y, z] of [[0.18, 0.2, 0.17], [-0.15, 0.36, 0.1], [0.06, 0.52, 0.04], [-0.2, 0.12, -0.15]]) {
        add(new THREE.OctahedronGeometry(0.04, 0), HAT.star, x, y, z);
      }
      g.userData.twinkle = true;
      break;
    }
    case 'viking': {
      add(new THREE.SphereGeometry(0.36, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), HAT.iron, 0, -0.03, 0).scale.set(1, 0.8, 1);
      add(new THREE.TorusGeometry(0.36, 0.035, 8, 32), HAT.brown, 0, -0.01, 0, Math.PI / 2);
      add(new THREE.BoxGeometry(0.05, 0.05, 0.3), HAT.brown, 0, 0.27, 0.0);
      for (const sd of [-1, 1]) {
        const horn = add(new THREE.ConeGeometry(0.07, 0.38, 12), HAT.horn, sd * 0.4, 0.16, 0, 0, 0, sd * -0.9);
        void horn;
      }
      break;
    }
    case 'halo': {
      const ring = add(new THREE.TorusGeometry(0.28, 0.035, 10, 40), HAT.haloMat, 0, 0.35, 0, Math.PI / 2);
      void ring;
      g.userData.halo = true;
      break;
    }
    default:
      return null;
  }
  return g;
}
