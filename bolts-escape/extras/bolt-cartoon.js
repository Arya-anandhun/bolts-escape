// Bolt the robot: builds his 3D model and animates him (walking, squash & stretch, blinking).
import * as THREE from 'three';

function angleDiff(a, b) {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export class Bolt {
  constructor() {
    this.group = new THREE.Group(); // sits at Bolt's feet and turns to face where he runs
    this.body = new THREE.Group();  // squashes, stretches and bobs
    this.group.add(this.body);

    const white = new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.35, metalness: 0.1 });
    const orange = new THREE.MeshStandardMaterial({ color: 0xff8a2a, roughness: 0.5 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x1c2333, roughness: 0.25, metalness: 0.3 });
    const eyeMat = new THREE.MeshStandardMaterial({ color: 0x9ff8ff, emissive: 0x36e0ff, emissiveIntensity: 2.2 });
    const tipMat = new THREE.MeshStandardMaterial({ color: 0xffb066, emissive: 0xff7a1a, emissiveIntensity: 1.6 });

    const add = (geo, mat, x, y, z, parent = this.body) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      m.castShadow = true;
      parent.add(m);
      return m;
    };

    // Round shell
    add(new THREE.SphereGeometry(0.45, 32, 24), white, 0, 0.62, 0);
    // Orange belt around the middle
    const belt = add(new THREE.TorusGeometry(0.435, 0.045, 8, 32), orange, 0, 0.5, 0);
    belt.rotation.x = Math.PI / 2;
    // Dark face screen
    const visor = add(new THREE.SphereGeometry(0.3, 24, 16), dark, 0, 0.7, 0.3);
    visor.scale.set(1, 0.72, 0.55);
    // Big glowing eyes
    this.eyes = [-0.11, 0.11].map((x) => {
      const e = add(new THREE.SphereGeometry(0.075, 16, 12), eyeMat, x, 0.71, 0.455);
      e.scale.set(1, 1.35, 0.6);
      return e;
    });
    // Antenna
    add(new THREE.CylinderGeometry(0.02, 0.02, 0.22, 8), dark, 0, 1.15, 0);
    this.tip = add(new THREE.SphereGeometry(0.06, 12, 10), tipMat, 0, 1.29, 0);
    // Little arms
    this.arms = [-1, 1].map((s) => add(new THREE.SphereGeometry(0.1, 12, 10), orange, 0.47 * s, 0.55, 0));
    // Legs (each swings from a hip joint)
    this.legs = [-1, 1].map((s) => {
      const hip = new THREE.Group();
      hip.position.set(0.17 * s, 0.3, 0);
      this.body.add(hip);
      add(new THREE.CylinderGeometry(0.06, 0.06, 0.2, 10), dark, 0, -0.1, 0, hip);
      add(new THREE.BoxGeometry(0.16, 0.08, 0.22), orange, 0, -0.24, 0.03, hip);
      return hip;
    });

    this.t = 0;
    this.phase = 0;
    this.s = 1;   // squash amount (1 = normal)
    this.sv = 0;  // squash speed
    this.blinkTimer = 2;
    this.happy = false;
  }

  stretch(amount = 1.3) { this.s = amount; this.sv = 0; }
  squash(amount = 0.7) { this.s = amount; this.sv = 0; }

  animate(dt, player) {
    this.t += dt;
    const speed = Math.hypot(player.vel.x, player.vel.z);
    const run = Math.min(speed / 5.5, 1);

    // Position and facing
    this.group.position.copy(player.pos);
    this.group.rotation.y += angleDiff(this.group.rotation.y, player.facing) * Math.min(1, dt * 24);

    // Legs + arms
    let bob = 0;
    if (player.onGround && speed > 0.3) {
      this.phase += dt * speed * 2.4;
      const swing = Math.sin(this.phase) * 0.8 * run;
      this.legs[0].rotation.x = swing;
      this.legs[1].rotation.x = -swing;
      this.arms[0].position.z = -swing * 0.12;
      this.arms[1].position.z = swing * 0.12;
      bob = Math.abs(Math.sin(this.phase)) * 0.07 * run;
    } else if (!player.onGround) {
      this.legs[0].rotation.x += (-0.6 - this.legs[0].rotation.x) * Math.min(1, dt * 12);
      this.legs[1].rotation.x += (0.4 - this.legs[1].rotation.x) * Math.min(1, dt * 12);
    } else {
      for (const l of this.legs) l.rotation.x *= Math.max(0, 1 - dt * 10);
      bob = Math.sin(this.t * 2.5) * 0.015; // gentle idle breathing
    }

    // Happy bounce (when a level is finished)
    if (this.happy) bob = Math.abs(Math.sin(this.t * 6)) * 0.35;

    // Squash & stretch spring
    this.sv += (1 - this.s) * 180 * dt;
    this.sv *= Math.exp(-12 * dt);
    this.s += this.sv * dt;
    const side = 1 / Math.sqrt(Math.max(0.3, this.s));
    this.body.scale.set(side, this.s, side);
    this.body.position.y = bob;
    this.body.rotation.x = player.onGround ? run * 0.15 : 0;
    this.body.rotation.y = 0;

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
    }

    // Blinking
    this.blinkTimer -= dt;
    let eyeY = 1.35;
    if (this.blinkTimer < 0) {
      eyeY = 0.15;
      if (this.blinkTimer < -0.12) this.blinkTimer = 2 + Math.random() * 3;
    }
    for (const e of this.eyes) e.scale.y = eyeY;

    // Antenna light pulses
    this.tip.material.emissiveIntensity = 1.2 + Math.sin(this.t * 4) * 0.6;
  }
}
