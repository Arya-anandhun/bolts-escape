// Travel movies: when Bolt reaches a level's exit, a short movie (~13 s) shows him travelling to the next place.
//   Part 1 (in the level): Bolt walks into the glowing exit, white flash.
//   Part 2 (a little movie set): Bolt's journey, told in "beats" (walk, stop and look, jump, get a fright…)
//   with real camera shots (wide shots, close-ups of Bolt's face, sweeps around him) and little story clues.
// Press any key or tap to skip.
import * as THREE from 'three';
import { mats } from './levels/common.js';
import { makeTree, makeBush } from './nature.js';
import { makeLina, makeGrandpa, lavaMaterial } from './keep.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const smooth = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
const lerp = (a, b, k) => a + (b - a) * k;
const PART_A = 1.8;      // seconds in the level before the flash
const UP = V(0, 1, 0);

function seeded(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}
const shade = (g) => { g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); return g; };

// ===========================================================================
// Camera shots. Each returns fn(k, s) where k = 0…1 through the shot and s = { b, dir, right, cam, look, t }.
// ===========================================================================
const tmp = new THREE.Vector3();
const shot = {
  // behind Bolt, a little to the side
  follow: (dist = 3.6, h = 1.6, side = 0.7) => (k, s) => {
    s.cam.copy(s.b).addScaledVector(s.dir, -dist).addScaledVector(s.right, side).addScaledVector(UP, h);
    s.look.copy(s.b).addScaledVector(s.dir, 2).addScaledVector(UP, 0.9);
  },
  // in front of Bolt, looking at his face (close-up)
  face: (dist = 2.3, h = 0.95, side = 0.35, push = 0.4) => (k, s) => {
    const d = dist - push * k;   // slowly pushes in
    s.cam.copy(s.b).addScaledVector(s.dir, d).addScaledVector(s.right, side).addScaledVector(UP, h);
    s.look.copy(s.b).addScaledVector(UP, 0.72);
  },
  // from the side, low (good for jumps)
  side: (dist = 4, h = 0.8, dirSide = 1) => (k, s) => {
    s.cam.copy(s.b).addScaledVector(s.right, dist * dirSide).addScaledVector(UP, h).addScaledVector(s.dir, -0.6);
    s.look.copy(s.b).addScaledVector(UP, 0.8).addScaledVector(s.dir, 0.6);
  },
  // swing around Bolt: angle 0 = behind him, PI/2 = his right side, PI = in front
  orbit: (r = 4.2, h = 1.5, a0 = -1, a1 = 1) => (k, s) => {
    const a = lerp(a0, a1, smooth(0, 1, k));
    s.cam.copy(s.b).addScaledVector(s.dir, -Math.cos(a) * r).addScaledVector(s.right, Math.sin(a) * r).addScaledVector(UP, h);
    s.look.copy(s.b).addScaledVector(UP, 0.8);
  },
  // a camera standing still somewhere, turning to watch Bolt
  fixed: (pos, lookH = 0.8) => (k, s) => { s.cam.copy(pos); s.look.copy(s.b).addScaledVector(UP, lookH); },
  // a camera standing still looking at a spot (not at Bolt)
  at: (pos, target, drift = V(0, 0, 0)) => (k, s) => { s.cam.copy(pos).addScaledVector(drift, k); s.look.copy(target); },
  // over Bolt's shoulder toward something he's looking at
  over: (target, dist = 2.6, h = 1.5, side = -0.9) => (k, s) => {
    tmp.copy(target).sub(s.b).setY(0).normalize();
    const rx = -tmp.z, rz = tmp.x;
    s.cam.set(s.b.x - tmp.x * dist + rx * side, s.b.y + h, s.b.z - tmp.z * dist + rz * side);
    s.look.copy(target);
  },
};

// ===========================================================================
// Little things that make the places feel alive
// ===========================================================================
// butterflies fluttering around a spot
function butterflies(root, rand, n, cx, cz, spread, y = 1) {
  const cols = [0xffd35a, 0xff8fb8, 0x8fd0ff, 0xffffff];
  const geo = new THREE.PlaneGeometry(0.2, 0.15);
  geo.translate(0.1, 0, 0);
  const list = [];
  for (let i = 0; i < n; i++) {
    const g = new THREE.Group();
    const m = new THREE.MeshStandardMaterial({ color: cols[i % cols.length], side: THREE.DoubleSide, roughness: 0.6 });
    const l = new THREE.Mesh(geo, m), r = new THREE.Mesh(geo, m);
    r.scale.x = -1;
    g.add(l, r);
    root.add(g);
    list.push({ g, l, r, x: cx + (rand() - 0.5) * spread, z: cz + (rand() - 0.5) * spread, ph: rand() * 10, y: y + rand() });
  }
  return (t) => {
    for (const b of list) {
      const a = Math.sin(t * 22 + b.ph) * 1.1;
      b.l.rotation.y = a; b.r.rotation.y = -a;
      b.g.position.set(b.x + Math.sin(t * 0.7 + b.ph) * 1.5, b.y + Math.sin(t * 2.3 + b.ph) * 0.3, b.z + Math.cos(t * 0.9 + b.ph) * 1.5);
      b.g.rotation.y = t * 0.7 + b.ph;
    }
  };
}
// leaves drifting down
function fallingLeaves(root, rand, n, cx, cz, w, top, color = 0x5d9a3a) {
  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.18, 0.12), new THREE.MeshStandardMaterial({ color, side: THREE.DoubleSide, roughness: 0.8 }), n);
  const leaves = [];
  for (let i = 0; i < n; i++) leaves.push({ x: cx + (rand() - 0.5) * w, y: rand() * top, z: cz + (rand() - 0.5) * w, ph: rand() * 10, sp: 0.5 + rand() * 0.6 });
  root.add(mesh);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), sc = V(1, 1, 1);
  return (t, dt) => {
    leaves.forEach((l, i) => {
      l.y -= l.sp * dt;
      if (l.y < 0) l.y = top;
      p.set(l.x + Math.sin(t * 1.3 + l.ph) * 0.6, l.y, l.z + Math.cos(t + l.ph) * 0.4);
      e.set(t * 2 + l.ph, t * 1.5, Math.sin(t * 3 + l.ph));
      mesh.setMatrixAt(i, m.compose(p, q.setFromEuler(e), sc));
    });
    mesh.instanceMatrix.needsUpdate = true;
  };
}
// glowing fireflies
function fireflies(root, rand, n, cx, cz, w, y0, y1) {
  const mat = new THREE.MeshBasicMaterial({ color: 0xfff6a0 });
  const geo = new THREE.SphereGeometry(0.045, 6, 4);
  const list = [];
  for (let i = 0; i < n; i++) {
    const f = new THREE.Mesh(geo, mat);
    root.add(f);
    list.push({ f, x: cx + (rand() - 0.5) * w, y: lerp(y0, y1, rand()), z: cz + (rand() - 0.5) * w, ph: rand() * 10 });
  }
  return (t) => {
    for (const l of list) {
      l.f.position.set(l.x + Math.sin(t * 0.6 + l.ph) * 0.8, l.y + Math.sin(t * 1.1 + l.ph) * 0.4, l.z + Math.cos(t * 0.5 + l.ph) * 0.8);
      l.f.scale.setScalar(0.4 + Math.max(0, Math.sin(t * 3 + l.ph)) * 1.4);
    }
  };
}
// small footprints along part of a path (Lina's!)
function footprints(root, path, u0, u1, mat) {
  const geo = new THREE.CircleGeometry(0.09, 10);
  const len = path.getLength();
  const n = Math.floor(((u1 - u0) * len) / 0.32);
  for (let i = 0; i < n; i++) {
    const u = u0 + ((u1 - u0) * i) / n;
    const p = path.getPointAt(u), d = path.getTangentAt(u);
    const side = i % 2 ? 1 : -1;
    const f = new THREE.Mesh(geo, mat);
    f.rotation.x = -Math.PI / 2;
    f.rotation.z = Math.atan2(d.x, -d.z);
    f.scale.set(0.75, 1.4, 1);
    f.position.set(p.x + -d.z * 0.12 * side + 0.35, p.y + 0.03, p.z + d.x * 0.12 * side);
    root.add(f);
  }
}
// a red ribbon waving in the breeze
function ribbon(root, x, y, z) {
  const geo = new THREE.PlaneGeometry(0.08, 0.6, 1, 6);
  geo.translate(0, -0.3, 0);
  const mat = new THREE.MeshStandardMaterial({ color: 0xe0303a, side: THREE.DoubleSide, roughness: 0.6 });
  const g = new THREE.Group();
  g.position.set(x, y, z);
  const bow = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.03, 6, 12), mat);
  const a = new THREE.Mesh(geo, mat), b = new THREE.Mesh(geo.clone(), mat);
  a.rotation.z = 0.25; b.rotation.z = -0.25;
  g.add(bow, a, b);
  root.add(g);
  const wave = (t) => { a.rotation.x = Math.sin(t * 4) * 0.4; b.rotation.x = Math.sin(t * 4 + 1) * 0.4; };
  wave.group = g;
  return wave;
}
// birds that burst up into the sky when startled
function flock(root, n, x, y, z) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([-0.25, 0.08, 0, 0, 0, 0.05, 0.25, 0.08, 0, 0, 0, 0.05, 0, 0, -0.1, 0, 0, 0.05], 3));
  const mat = new THREE.MeshBasicMaterial({ color: 0x2a2a30, side: THREE.DoubleSide });
  const birds = [];
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.visible = false;
    root.add(m);
    birds.push({ m, vx: (Math.random() - 0.5) * 4, vy: 3 + Math.random() * 3, vz: -1 - Math.random() * 3 });
  }
  let go = false;
  return {
    burst() { go = true; birds.forEach((b) => { b.m.visible = true; }); },
    update(t, dt) {
      if (!go) return;
      for (const b of birds) {
        b.m.position.x += b.vx * dt; b.m.position.y += b.vy * dt; b.m.position.z += b.vz * dt;
        b.m.scale.y = 0.4 + Math.abs(Math.sin(t * 18 + b.vx * 10));
        b.m.rotation.y = Math.atan2(b.vx, b.vz);
      }
    },
  };
}
// a paper bird (Lina folds these) flapping along
function paperBird(root) {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0); shape.lineTo(0.35, 0.12); shape.lineTo(0, 0.3); shape.lineTo(0, 0);
  const geo = new THREE.ShapeGeometry(shape);
  geo.rotateX(Math.PI / 2);
  const mat = new THREE.MeshStandardMaterial({ color: 0xfff8ec, side: THREE.DoubleSide, roughness: 0.6, emissive: 0x403830 });
  const g = new THREE.Group();
  const l = new THREE.Mesh(geo, mat), r = new THREE.Mesh(geo, mat);
  r.scale.x = -1;
  const body = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.4, 4), mat);
  body.rotation.x = -Math.PI / 2;
  body.position.z = 0.15;
  g.add(l, r, body);
  root.add(g);
  return {
    g,
    flap(t) { const a = Math.sin(t * 9) * 0.7; l.rotation.z = a; r.rotation.z = -a; },
  };
}
// a kid's chalk drawing of Bolt (Lina drew it), as a texture
function chalkDrawing() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.strokeStyle = 'rgba(255,255,250,0.9)';
  g.fillStyle = 'rgba(255,255,250,0.9)';
  g.lineWidth = 6;
  g.lineCap = 'round';
  const wob = (x, y) => [x + (Math.random() - 0.5) * 3, y + (Math.random() - 0.5) * 3];
  g.beginPath(); g.arc(128, 120, 58, 0, Math.PI * 2); g.stroke();         // round body
  g.beginPath(); g.arc(108, 112, 12, 0, Math.PI * 2); g.fill();            // eyes
  g.beginPath(); g.arc(148, 112, 12, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.arc(128, 135, 18, 0.2, Math.PI - 0.2); g.stroke();      // smile
  g.beginPath(); g.moveTo(...wob(128, 62)); g.lineTo(...wob(128, 35)); g.stroke();   // antenna
  g.beginPath(); g.arc(128, 30, 7, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.moveTo(108, 176); g.lineTo(104, 205); g.moveTo(148, 176); g.lineTo(152, 205); g.stroke();   // legs
  // a little heart
  g.beginPath(); g.moveTo(205, 70); g.bezierCurveTo(190, 50, 172, 70, 205, 92); g.bezierCurveTo(238, 70, 220, 50, 205, 70); g.fill();
  g.font = 'bold 34px Comic Sans MS, Chalkboard, sans-serif';
  g.textAlign = 'center';
  g.fillText('BOLT', 128, 245);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
// the Stone Guardian: a huge, dark, blocky giant with glowing red eyes
function guardian(root, scale = 1) {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0x4a4650, roughness: 1, flatShading: true });
  const eye = new THREE.MeshStandardMaterial({ color: 0xff3020, emissive: 0xff2010, emissiveIntensity: 4, fog: false });
  const box = (w, h, d, x, y, z, m = mat) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); g.add(o); return o; };
  box(10, 12, 6, 0, 6, 0);                 // body
  box(6, 5, 5, 0, 14.5, 0);                // head
  box(1.2, 0.6, 0.3, -1.5, 15, 2.6, eye);  // eyes
  box(1.2, 0.6, 0.3, 1.5, 15, 2.6, eye);
  const armL = box(3, 11, 3, -7, 5, 0), armR = box(3, 11, 3, 7, 5, 0);
  box(4, 8, 4, -2.8, -4, 0); box(4, 8, 4, 2.8, -4, 0);   // legs
  g.scale.setScalar(scale);
  root.add(g);
  return { g, armL, armR };
}

// ===========================================================================
// The movie sets. Each one returns:
//   sky, fog, light, surface, path (Bolt's route)
//   beats: what Bolt does, in order: { walk|run|jump|float: toU, dur } or { pause: dur, look, wave, startle }
//   shots: [time, cameraShot] (cuts to that shot at that time)
//   events: [time, fn] (things that happen: sounds, shakes, birds…)
//   captions: [time, text]
//   update(u, time, b, ctx, dt): animate the set
// ===========================================================================
// A story moment: extra beats slotted in after beat number `after`. Everything that happens later in the
// movie (shots, captions, sounds, feelings, voices) moves later to make room.
//   moment: { after, beats: [...], shots: [[t, fn]], captions: [[t, text]], moods: [[t, mood]], events: [[t, fn]], voices }
//   (the times inside a moment count from the moment's start)
function insertMoment(set, m) {
  let start = 0;
  for (let i = 0; i <= m.after; i++) start += set.beats[i].dur ?? set.beats[i].pause;
  const dur = m.beats.reduce((a, b) => a + (b.dur ?? b.pause), 0);
  set.beats.splice(m.after + 1, 0, ...m.beats);
  const later = (list) => { for (const it of list ?? []) if (it[0] >= start - 1e-6) it[0] += dur; };
  // the shot that was running when the moment starts carries on after it
  const shots = set.shots;
  let running = null;
  for (const sh of shots) if (sh[0] <= start + 1e-6) running = sh;
  later(shots); later(set.captions); later(set.events); later(set.moods); later(set.voices);
  for (const sl of set.slowmo ?? []) if (sl[0] >= start) { sl[0] += dur; sl[1] += dur; }
  const add = (list, items) => { for (const it of items ?? []) list.push([start + it[0], ...it.slice(1)]); };
  add(shots, m.shots);
  if (m.shots?.length && running) shots.push([start + dur, running[1], running[2]]);
  set.captions ??= []; add(set.captions, m.captions);
  if (m.captions?.length) set.captions.push([start + dur, '']);
  set.events ??= []; add(set.events, m.events);
  set.moods ??= []; add(set.moods, m.moods);
  set.voices ??= []; add(set.voices, m.voices);
  for (const list of [shots, set.captions, set.events, set.moods, set.voices]) list.sort((a, b) => a[0] - b[0]);
}

const SETS = [
  // ------------------------------------------------------------------ 0: Training Ground → Jungle Floor
  function meadowToJungle(root, ctx) {
    const rand = seeded(11);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(220, 220), mats.grass);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    root.add(ground);
    const path = new THREE.CatmullRomCurve3([V(0, 0, 4), V(1.5, 0, -6), V(-1.5, 0, -16), V(1, 0, -26), V(0, 0, -38)]);
    const dirtGeo = new THREE.CircleGeometry(1.3, 14);
    for (let i = 0; i <= 90; i++) {
      const p = path.getPoint(i / 90);
      const d = new THREE.Mesh(dirtGeo, mats.dirt);
      d.rotation.x = -Math.PI / 2;
      d.position.set(p.x, 0.02 + (i % 2) * 0.002, p.z);
      d.receiveShadow = true;
      root.add(d);
    }
    footprints(root, path, 0.05, 0.95, new THREE.MeshBasicMaterial({ color: 0x5a3c22 }));
    // flowers in the meadow
    const fl = new THREE.InstancedMesh(new THREE.SphereGeometry(0.08, 6, 4), new THREE.MeshStandardMaterial({ color: 0xffffff }), 260);
    const m4 = new THREE.Matrix4(), c = new THREE.Color();
    const flowerCols = [0xff8fb8, 0xffd35a, 0xffffff, 0xb98bff];
    for (let i = 0; i < 260; i++) {
      const z = 6 - rand() * 30;
      const x = (rand() - 0.5) * 30;
      m4.makeTranslation(Math.abs(x) < 2 ? x + Math.sign(x || 1) * 2.5 : x, 0.15, z);
      fl.setMatrixAt(i, m4);
      fl.setColorAt(i, c.set(flowerCols[i % 4]));
    }
    root.add(fl);
    // trees: meadow trees first, then big crowded jungle trees
    for (let i = 0; i < 80; i++) {
      const z = 8 - rand() * 62;
      const deep = smooth(-5, -30, z);
      const side = rand() < 0.5 ? -1 : 1;
      const x = path.getPoint(Math.min(1, Math.max(0, (4 - z) / 42))).x + side * (3.5 + rand() * (14 - deep * 7));
      if (rand() < 0.75 - deep * 0.25) {
        const t = makeTree(mats.trunk, i * 0.37);
        t.position.set(x, 0, z);
        t.scale.setScalar(0.9 + deep * 1.9 + rand() * 0.6);
        t.rotation.y = rand() * 6;
        root.add(shade(t));
      } else {
        const b = makeBush(i * 0.91);
        b.position.set(x, 0, z);
        b.scale.setScalar(1 + deep);
        root.add(shade(b));
      }
    }
    // the bush with Lina's red ribbon, and a fallen log to jump over
    const ribbonAt = path.getPointAt(0.3);
    const rb = makeBush(3.3);
    rb.position.set(ribbonAt.x - 1.9, 0, ribbonAt.z - 0.6);
    root.add(shade(rb));
    const ribbonWave = ribbon(root, ribbonAt.x - 1.4, 1.05, ribbonAt.z - 0.3);
    // a little red bow that appears on Bolt's antenna (taken off again when the movie ends)
    const bow = new THREE.Group();
    {
      const red = new THREE.MeshStandardMaterial({ color: 0xe0303a, roughness: 0.6 });
      for (const sd of [-1, 1]) {
        const loop = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.014, 6, 10), red);
        loop.position.x = sd * 0.04; loop.rotation.y = Math.PI / 2;
        bow.add(loop);
      }
      const tailGeo = new THREE.PlaneGeometry(0.03, 0.14).translate(0, -0.07, 0);
      for (const sd of [-1, 1]) {
        const tail = new THREE.Mesh(tailGeo, red);
        tail.material.side = THREE.DoubleSide;
        tail.rotation.z = sd * 0.35;
        bow.add(tail);
      }
      bow.scale.setScalar(1.6);
      bow.position.y = 0.2;
      bow.visible = false;
      ctx.bolt.antenna.add(bow);
    }
    const logAt = path.getPointAt(0.545);
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 4, 10), mats.trunk);
    log.rotation.z = Math.PI / 2;
    log.rotation.y = 0.3;
    log.position.set(logAt.x, 0.3, logAt.z);
    root.add(shade(log));
    // a bush full of birds that fly up when Bolt walks by
    const birdsAt = path.getPointAt(0.8);
    const bb = makeBush(7.7);
    bb.position.set(birdsAt.x + 2.2, 0, birdsAt.z);
    bb.scale.setScalar(1.4);
    root.add(shade(bb));
    const birds = flock(root, 7, birdsAt.x + 2.2, 0.8, birdsAt.z);
    const beams = [];
    for (let i = 0; i < 5; i++) {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 1.4, 26, 10, 1, true), mats.beam);
      b.position.set(-6 + i * 3, 12, -34 - (i % 2) * 6);
      b.rotation.z = 0.25;
      root.add(b);
      beams.push(b);
    }
    const fly = butterflies(root, rand, 8, 0, -4, 10);
    const leaves = fallingLeaves(root, rand, 60, 0, -32, 22, 9);
    return {
      sky: [0xb4e2c6, 0x4f9fd4], fog: [30, 120], hemi: 1.1, sun: 2.4, surface: 'grass',
      picture: 'jungle', pictureText: 'Lina was lost, and only Bolt could find her…', music: 'adventure',
      moods: [[0, 'determined'], [2.2, 'surprised'], [3.8, 'happy'], [7.0, 'determined']],
      // STORY MOMENT: Bolt ties Lina's ribbon on his antenna, for luck
      moment: {
        after: 1,
        beats: [
          { pause: 1.8, look: 0.9 },
          { pause: 1.5, hug: true },
          { pause: 1.5, look: 0.25 },
        ],
        moods: [[0, 'sad'], [1.8, 'love'], [3.3, 'determined']],
        shots: [
          [0, shot.face(2.0, 0.95, 0.55, 0.5)],
          [1.8, shot.orbit(2.4, 1.35, 0.5, 1.5)],
          [3.3, shot.face(2.5, 1.0, -0.35, 0.35)],
        ],
        captions: [
          [0.1, 'Lina always tied a ribbon on his antenna when he was scared of the dark.'],
          [1.8, 'Now he keeps it safe, right where she used to tie it.'],
          [3.3, 'Hold on, Lina. I\'m coming.'],
        ],
        events: [[1.8, () => {
          ribbonWave.group.visible = false;
          bow.visible = true;
          ctx.sfx.play('chip');
          ctx.fx.sparkle(ctx.actor.pos.clone().setY(1.3), 18, 0xff6a7a, 0.5);
        }]],
      },
      onEnd() { bow.removeFromParent(); },
      path,
      beats: [
        { walk: 0.27, dur: 2.0 },
        { pause: 1.5, look: 0.9 },                // spots the ribbon
        { walk: 0.5, dur: 1.9 },
        { jump: 0.6, dur: 0.6, h: 1.1 },           // over the log
        { walk: 0.78, dur: 1.6 },
        { pause: 1.0, startle: true },             // birds!
        { run: 1, dur: 1.7 },
      ],
      shots: [
        [0, shot.fixed(V(7, 6, 11))],                                   // wide: the meadow
        [1.3, shot.follow(3.4, 1.4, 0.8)],
        [2.0, shot.face(2.2, 0.95, 0.4)],                               // close-up as he notices something
        [2.7, shot.over(V(ribbonAt.x - 1.4, 0.9, ribbonAt.z - 0.3), 1.6, 1.25, 1.1)],   // …Lina's ribbon!
        [3.5, shot.orbit(4.2, 1.4, -1.4, 0.4)],
        [5.2, shot.side(3.6, 0.6, -1)],                                 // the jump
        [6.0, shot.follow(3.4, 1.5, -0.6)],
        [7.5, shot.face(2.4, 1.0, -0.3, 0.2)],                          // eek!
        [8.5, shot.at(V(0.5, 1.2, -20), V(0, 3, -40), V(0, 0.6, -3))],  // into the jungle
      ],
      events: [
        [7.5, () => { birds.burst(); ctx.sfx.play('whoosh'); }],
      ],
      captions: [
        [0.4, 'Bolt follows the path toward the jungle…'],
        [2.2, 'A red ribbon! Lina was here, and not long ago.'],
        [7.0, 'Into the jungle, toward the beams of light!'],
      ],
      update(u, t, b, ctx, dt) {
        beams.forEach((bm, i) => { bm.material.opacity = 0.18 + Math.sin(t * 1.5 + i) * 0.05; });
        fly(t); leaves(t, dt); ribbonWave(t); birds.update(t, dt);
      },
    };
  },

  // ------------------------------------------------------------------ 1: Jungle Floor → Temple Halls
  function jungleToTemple(root, ctx) {
    const rand = seeded(22);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), mats.jungleGrass);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    root.add(ground);
    for (const s of [-1, 1]) {
      const cliff = new THREE.Mesh(new THREE.BoxGeometry(30, 16, 4), mats.templeWall);
      cliff.position.set(s * 16.6, 8, -16);
      root.add(shade(cliff));
    }
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(3.4, 11, 4), mats.templeWall);
    lintel.position.set(0, 10.5, -16);
    root.add(shade(lintel));
    const eyeMat = new THREE.MeshStandardMaterial({ color: 0x6ff3ff, emissive: 0x3fd8ff, emissiveIntensity: 0 });
    for (const s of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.3, 0.1), eyeMat);
      eye.position.set(s * 0.7, 7, -13.95);
      root.add(eye);
    }
    // the doors, with Lina's chalk drawing of Bolt on the left one
    const doors = [];
    for (const s of [-1, 1]) {
      const d = new THREE.Mesh(new THREE.BoxGeometry(1.7, 5, 0.6), mats.templeStone);
      d.position.set(s * 0.85, 2.5, -14.3);
      root.add(shade(d));
      doors.push({ d, s });
    }
    const drawing = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.2), new THREE.MeshBasicMaterial({ map: chalkDrawing(), transparent: true }));
    drawing.position.set(0, -0.6, 0.31);
    doors[0].d.add(drawing);
    // a waterfall pouring down the cliff
    const wc = document.createElement('canvas');
    wc.width = 32; wc.height = 128;
    const wg = wc.getContext('2d');
    for (let y = 0; y < 128; y += 4) { wg.fillStyle = `rgba(255,255,255,${0.45 + Math.random() * 0.5})`; wg.fillRect(Math.random() * 32, y, 3 + Math.random() * 8, 10); }
    const wtex = new THREE.CanvasTexture(wc);
    wtex.wrapS = wtex.wrapT = THREE.RepeatWrapping;
    wtex.repeat.set(2, 3);
    const water = new THREE.Mesh(new THREE.PlaneGeometry(3, 14), new THREE.MeshStandardMaterial({ color: 0xbfe8ff, map: wtex, transparent: true, opacity: 0.85, emissive: 0x3a6a80, roughness: 0.2 }));
    water.position.set(-8, 7, -13.9);
    root.add(water);
    const pool = new THREE.Mesh(new THREE.CircleGeometry(3, 20), new THREE.MeshStandardMaterial({ color: 0x2f7f8a, roughness: 0.1, metalness: 0.2 }));
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(-8, 0.03, -12);
    root.add(pool);
    // the Guardian's giant stone footprint in the mud
    const mud = new THREE.MeshBasicMaterial({ color: 0x2e2416 });
    const printAt = V(2.2, 0.025, -1.5);
    const sole = new THREE.Mesh(new THREE.CircleGeometry(1, 16), mud);
    sole.rotation.x = -Math.PI / 2;
    sole.scale.set(1.3, 1.9, 1);
    sole.position.copy(printAt);
    root.add(sole);
    for (let i = -1; i <= 1; i++) {
      const toe = new THREE.Mesh(new THREE.CircleGeometry(0.42, 12), mud);
      toe.rotation.x = -Math.PI / 2;
      toe.position.set(printAt.x + i * 0.75, 0.026, printAt.z - 2.25);
      root.add(toe);
    }
    // the dark hall, with torches that light up one by one
    const floor = new THREE.Mesh(new THREE.BoxGeometry(5, 0.2, 30), mats.templeTile);
    floor.position.set(0, -0.08, -32);
    floor.receiveShadow = true;
    root.add(floor);
    for (const s of [-1, 1]) {
      const w = new THREE.Mesh(new THREE.BoxGeometry(0.6, 6, 30), mats.templeWall);
      w.position.set(s * 2.8, 3, -32);
      w.receiveShadow = true;
      root.add(w);
    }
    const roof = new THREE.Mesh(new THREE.BoxGeometry(6, 0.6, 30), mats.templeWall);
    roof.position.set(0, 6.2, -32);
    root.add(roof);
    const back = new THREE.Mesh(new THREE.BoxGeometry(6, 7, 0.6), mats.templeWall);
    back.position.set(0, 3, -47);
    root.add(back);
    const torches = [];
    const flameMat = new THREE.MeshStandardMaterial({ color: 0xff8a20, emissive: 0xff5a10, emissiveIntensity: 1.6 });
    for (let i = 0; i < 6; i++) {
      for (const s of [-1, 1]) {
        const z = -19 - i * 4;
        const holder = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.5, 0.2), mats.darkStone);
        holder.position.set(s * 2.4, 2.2, z);
        const flame = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.34, 8), flameMat);
        flame.position.set(s * 2.4, 2.7, z);
        flame.scale.setScalar(0.001);
        root.add(holder, flame);
        torches.push({ flame, z, lit: false });
      }
    }
    const warm = new THREE.PointLight(0xff9a40, 0, 12, 1.6);
    root.add(warm);
    for (let i = 0; i < 34; i++) {
      const t = makeTree(mats.trunk, i * 0.53);
      const side = rand() < 0.5 ? -1 : 1;
      t.position.set(side * (5 + rand() * 18), 0, 14 - rand() * 26);
      t.scale.setScalar(1.6 + rand() * 1.6);
      root.add(shade(t));
    }
    for (let i = 0; i < 14; i++) {
      const b = makeBush(i * 1.7);
      b.position.set((rand() < 0.5 ? -1 : 1) * (2.5 + rand() * 6), 0, 8 - rand() * 20);
      root.add(shade(b));
    }
    const flies = fireflies(root, rand, 30, 0, -4, 16, 0.4, 3);
    const leaves = fallingLeaves(root, rand, 50, 0, -4, 20, 10, 0x4f8a30);
    const path = new THREE.CatmullRomCurve3([V(0.5, 0, 8), V(0.4, 0, -2), V(0, 0, -11), V(0, 0, -20), V(0, 0, -34)]);
    let lastLit = 0, opened = -1;
    return {
      sky: [0xb4e2c6, 0x4f9fd4], fog: [25, 90], hemi: 1.0, sun: 2.2, surface: 'grass',
      picture: 'temple', pictureText: 'Deep in the jungle, an old secret was waiting…', music: 'adventure',
      moods: [[0, 'normal'], [1.6, 'surprised'], [4.5, 'love'], [7.4, 'scared']],
      // STORY MOMENT: Lina's chalk drawing of Bolt, with a big heart
      moment: {
        after: 3,
        beats: [
          { pause: 2.0, look: -0.15, hug: true },
          { pause: 2.0, look: 0 },
        ],
        moods: [[0, 'love'], [2.0, 'determined']],
        shots: [
          [0, shot.orbit(2.6, 1.2, 2.4, 2.9)],
          [2.0, shot.face(2.2, 0.95, 0.3, 0.45)],
        ],
        captions: [
          [0.1, 'Lina drew him here… with a big heart, so he would know she was okay.'],
          [2.0, 'She believes in him. He won\'t let her down.'],
        ],
        events: [[0.4, () => ctx.fx.sparkle(ctx.actor.pos.clone().setY(1.1), 24, 0xff7a9a, 0.6)]],
      },
      path,
      beats: [
        { walk: 0.2, dur: 1.6 },
        { pause: 1.4, look: 0.8 },                // a giant footprint!
        { walk: 0.43, dur: 1.8 },
        { pause: 1.3, look: -0.15 },              // Lina's drawing on the door
        { pause: 1.6, startle: true },             // BOOM: the doors open
        { walk: 1, dur: 3.6 },
      ],
      shots: [
        [0, shot.fixed(V(7, 6, 14))],                                            // wide: the jungle and the cliff
        [1.3, shot.at(V(printAt.x + 0.5, 5.5, printAt.z + 4), V(printAt.x - 0.3, 0, printAt.z - 0.5))],   // looking down at the footprint
        [3.0, shot.follow(3.4, 1.5, -0.8)],
        [4.4, shot.over(V(-0.85, 1.9, -14), 2.6, 1.3, 0.8)],                     // the drawing on the door
        [5.7, shot.at(V(3.5, 0.5, -6.5), V(0, 3.2, -14))],                       // low: the doors grind open
        [7.3, shot.face(2.6, 1.0, 0.3, 0.6)],                                    // walking into the dark, torches lighting up behind
        [9.2, shot.follow(3.4, 1.4, 0.6)],
      ],
      events: [
        [5.7, () => { opened = 0; ctx.sfx.play('thud'); ctx.shake(0.7); }],
      ],
      captions: [
        [0.4, 'Bolt reaches the old temple in the cliff…'],
        [1.6, 'A giant stone footprint! The Guardian came this way.'],
        [4.5, 'Someone drew Bolt on the door… Lina!'],
        [7.4, 'The doors grind open, and Bolt steps into the dark.'],
      ],
      update(u, t, b, ctx, dt) {
        flies(t); leaves(t, dt);
        wtex.offset.y += dt * 1.6;
        if (Math.random() < 0.3) ctx.fx.splash(V(-8 + (Math.random() - 0.5) * 2, 0.1, -12.6), 1);
        if (opened >= 0) opened += dt;
        const open = smooth(0, 1.4, opened);
        doors.forEach(({ d, s }) => { d.position.x = s * (0.85 + open * 1.8); });
        eyeMat.emissiveIntensity = open * 3;
        const inside = smooth(-12, -18, b.z);
        ctx.light(1 - inside * 0.8, 2.2 * (1 - inside * 0.9));
        ctx.fog(0x0e0b08, 0xb4e2c6, 1 - inside, 25 - inside * 15, 90 - inside * 65);
        warm.intensity = inside * 6;
        warm.position.set(b.x, b.y + 2, b.z - 1);
        for (const tc of torches) {
          if (!tc.lit && b.z < tc.z + 6) { tc.lit = true; if (t - lastLit > 0.25) { ctx.sfx.play('whoosh'); lastLit = t; } }
          if (tc.lit) tc.flame.scale.setScalar(Math.min(1, tc.flame.scale.x + 0.08) * (1 + Math.sin(t * 20 + tc.z) * 0.08));
        }
      },
    };
  },

  // ------------------------------------------------------------------ 2: Temple Halls → Crumbling Tower
  function templeToTower(root, ctx) {
    const H = 18, R = 2.6, TURNS = 2.2;
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, H + 6, 16), mats.templeStone);
    pillar.position.y = H / 2;
    root.add(shade(pillar));
    const wall = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 4.6, H + 10, 24, 1, true), mats.templeWall.clone());
    wall.material.side = THREE.BackSide;
    wall.position.y = H / 2;
    wall.receiveShadow = true;
    root.add(wall);
    const floor = new THREE.Mesh(new THREE.CircleGeometry(4.6, 24), mats.templeTile);
    floor.rotation.x = -Math.PI / 2;
    root.add(floor);
    const steps = Math.round(TURNS * 18);
    const stepGeo = new THREE.BoxGeometry(2.4, 0.3, 1.1);
    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * TURNS * Math.PI * 2;
      const s = new THREE.Mesh(stepGeo, mats.templeTile);
      s.position.set(Math.cos(a) * R, (i / steps) * H - 0.15, Math.sin(a) * R);
      s.rotation.y = -a;
      root.add(shade(s));
    }
    const sky = new THREE.Mesh(new THREE.CircleGeometry(4.5, 24), new THREE.MeshBasicMaterial({ color: 0xfff6dc, fog: false }));
    sky.rotation.x = Math.PI / 2;
    sky.position.y = H + 4.9;
    root.add(sky);
    const top = new THREE.PointLight(0xffe8c0, 40, 30, 1.4);
    top.position.y = H + 3;
    root.add(top);
    const warm = new THREE.PointLight(0xff9a40, 5, 9, 1.6);
    root.add(warm);
    const slitMat = new THREE.MeshBasicMaterial({ color: 0xffe8b0 });
    for (let i = 0; i < 6; i++) {
      const a = i * 2.2;
      const sl = new THREE.Mesh(new THREE.PlaneGeometry(0.25, 1.4), slitMat);
      sl.position.set(Math.cos(a) * 4.55, 3 + i * 2.6, Math.sin(a) * 4.55);
      sl.lookAt(0, sl.position.y, 0);
      root.add(sl);
    }
    const pts = [];
    for (let i = 0; i <= 60; i++) {
      const k = i / 60, a = k * TURNS * Math.PI * 2;
      pts.push(V(Math.cos(a) * R, k * H, Math.sin(a) * R));
    }
    const path = new THREE.CatmullRomCurve3(pts);
    // Lina's little lantern, left glowing on a step
    const lu = 0.3;
    const la = lu * TURNS * Math.PI * 2 + 0.25;
    const lanternPos = V(Math.cos(la) * 3.5, lu * H + 0.25, Math.sin(la) * 3.5);
    const lantern = new THREE.Group();
    const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.3, 10), new THREE.MeshStandardMaterial({ color: 0xffe0a0, emissive: 0xffb040, emissiveIntensity: 2.5 }));
    const lid = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.14, 10), mats.darkStone);
    lid.position.y = 0.22;
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.015, 6, 12, Math.PI), mats.darkStone);
    handle.position.y = 0.3;
    lantern.add(glass, lid, handle);
    lantern.position.copy(lanternPos);
    root.add(lantern);
    const lanternLight = new THREE.PointLight(0xffa040, 6, 5, 1.5);
    lanternLight.position.copy(lanternPos).add(V(0, 0.3, 0));
    root.add(lanternLight);
    // a big window where the Guardian's shadow passes by
    const wu = 0.6;
    const wa = wu * TURNS * Math.PI * 2 + 0.55;
    const winPos = V(Math.cos(wa) * 4.52, wu * H + 1.6, Math.sin(wa) * 4.52);
    const win = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 2.6), new THREE.MeshBasicMaterial({ color: 0xfff0d0 }));
    win.position.copy(winPos);
    win.lookAt(0, winPos.y, 0);
    root.add(win);
    const shadowMat = new THREE.MeshBasicMaterial({ color: 0x050403, transparent: true, opacity: 0.95, fog: false });
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 2.4), shadowMat);
    shadow.position.copy(winPos).multiplyScalar(0.995);
    shadow.lookAt(0, winPos.y, 0);
    shadow.visible = false;
    root.add(shadow);
    const winRight = V(-Math.sin(wa), 0, Math.cos(wa));
    let shadowT = -1;
    return {
      sky: [0x1a140e, null], fog: [6, 26], hemi: 0.3, sun: 0, surface: 'temple',
      picture: 'tower', pictureText: 'In the dark, a little light still burned for him…', music: 'mystery',
      moods: [[0, 'determined'], [2.6, 'happy'], [6.1, 'scared'], [7.8, 'determined']],
      // STORY MOMENT: in the scary dark, Bolt sits down with Lina's warm lantern
      moment: {
        after: 1,
        beats: [
          { pause: 2.2, sit: true, hug: true, look: 0.1 },
          { pause: 1.6, look: 0 },
        ],
        moods: [[0, 'scared'], [1.1, 'love'], [2.2, 'determined']],
        shots: [
          [0, shot.face(1.8, 1.75, 0.3, 0.3)],
          [2.2, shot.face(2.2, 1.0, -0.3, 0.3)],
        ],
        captions: [
          [0.1, 'Bolt is scared of the dark… but the lantern is still warm.'],
          [1.1, 'Lina left a light for him. She was here only a little while ago!'],
          [2.2, 'Up, up! She can\'t be far now.'],
        ],
      },
      path,
      beats: [
        { walk: 0.29, dur: 2.4 },
        { pause: 1.4, look: 0.9 },                 // Lina's lantern
        { walk: 0.58, dur: 2.2 },
        { pause: 1.5, startle: true, look: 1.0 },  // a giant shadow passes the window, BOOM
        { run: 1, dur: 2.6 },
      ],
      shots: [
        [0, shot.at(V(0.2, 9, 0.2), V(R, 0, 0.1), V(0, 3, 0))],                 // looking down the spiral
        [1.2, (k, s) => { const a = Math.atan2(s.b.z, s.b.x) - 0.75; s.cam.set(Math.cos(a) * 3.9, s.b.y + 1.7, Math.sin(a) * 3.9); s.look.set(s.b.x, s.b.y + 0.8, s.b.z); }],
        [2.4, shot.face(2.0, 0.9, 0.3)],                                        // a glow…
        [3.1, shot.over(lanternPos, 1.8, 1.2, -0.4)],                           // …Lina's lantern
        [3.8, shot.orbit(2.6, 1.3, -0.6, 0.9)],
        [6.0, shot.face(2.0, 0.9, -0.3, 0.2)],                                  // eek!
        [6.6, shot.at(V(Math.cos(wa) * 1.6, winPos.y + 0.3, Math.sin(wa) * 1.6), winPos)],                        // the shadow at the window
        [7.5, (k, s) => { const a = Math.atan2(s.b.z, s.b.x) - 0.8; s.cam.set(Math.cos(a) * 3.9, s.b.y + 1.9, Math.sin(a) * 3.9); s.look.set(s.b.x, s.b.y + 0.8 + smooth(0.5, 1, k) * 5, s.b.z); }],
      ],
      events: [
        [6.0, () => { shadowT = 0; shadow.visible = true; ctx.sfx.play('thud'); ctx.shake(0.8); }],
      ],
      captions: [
        [0.3, 'Up and up the spiral stairs…'],
        [2.6, 'Lina\'s little lantern. It\'s still warm!'],
        [6.1, 'BOOM… something enormous walks past outside.'],
        [7.8, 'Run, Bolt! Up toward the light!'],
      ],
      update(u, t, b, ctx, dt) {
        ctx.light(0.3 + u * 0.9, 0);
        warm.position.set(b.x * 0.7, b.y + 1.5, b.z * 0.7);
        ctx.fog(0x1a140e, 0xfff0d8, smooth(0.6, 1, u), 6 + u * 10, 26 + u * 30);
        lanternLight.intensity = 5 + Math.sin(t * 9) * 0.8;
        if (shadowT >= 0) {
          shadowT += dt;
          const k = shadowT / 1.6;
          shadow.position.copy(winPos).multiplyScalar(0.995).addScaledVector(winRight, lerp(-1.6, 1.6, k));
          shadow.visible = k < 1;
          if (shadowT < 1.2 && Math.random() < 0.5) ctx.fx.dust(V(b.x + (Math.random() - 0.5) * 2, b.y + 3, b.z + (Math.random() - 0.5) * 2), 2, 0x8a7a66, 1, 0.3);
        }
      },
    };
  },

  // ------------------------------------------------------------------ 3: Crumbling Tower → Cloud Gardens
  function towerToGardens(root, ctx) {
    const rand = seeded(44);
    const topPlat = new THREE.Mesh(new THREE.BoxGeometry(6, 1, 6), mats.templeTile);
    topPlat.position.set(0, -0.5, 4);
    root.add(shade(topPlat));
    const towerBody = new THREE.Mesh(new THREE.BoxGeometry(5, 40, 5), mats.templeWall);
    towerBody.position.set(0, -21, 4);
    root.add(towerBody);
    const tileMat = new THREE.MeshStandardMaterial({ color: 0x9ff4ff, emissive: 0x3fd8ff, emissiveIntensity: 1.4, transparent: true, opacity: 0.85 });
    const tiles = [];
    for (let i = 0; i < 24; i++) {
      const tl = new THREE.Mesh(new THREE.BoxGeometry(2, 0.2, 1.6), tileMat);
      tl.position.set(0, -0.1 + Math.sin(i * 0.25) * 0.3, 0.2 - i * 1.7);
      tl.scale.setScalar(0.001);
      root.add(tl);
      tiles.push(tl);
    }
    const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, emissive: 0xb08a80, emissiveIntensity: 0.3 });
    const puff = new THREE.IcosahedronGeometry(1, 2);
    const clouds = [];
    for (let i = 0; i < 46; i++) {
      const c = new THREE.Mesh(puff, cloudMat);
      c.position.set((rand() - 0.5) * 90, -6 - rand() * 8, 10 - rand() * 90);
      c.scale.set(5 + rand() * 6, 1.5 + rand() * 2, 4 + rand() * 5);
      root.add(c);
      clouds.push({ c, sp: 0.3 + rand() * 0.5 });
    }
    // the first floating garden, where the bridge ends
    const landZ = 0.2 - 24 * 1.7 - 2.5;
    const land = new THREE.Group();
    const lTop = new THREE.Mesh(new THREE.BoxGeometry(7, 0.5, 6), mats.grass);
    lTop.position.y = -0.25;
    const lDirt = new THREE.Mesh(new THREE.ConeGeometry(4, 6, 6), mats.dirt);
    lDirt.rotation.x = Math.PI;
    lDirt.position.y = -3.5;
    const lt = makeTree(mats.trunk, 4.4);
    lt.position.set(2, 0, -1.5);
    land.add(lTop, lDirt, lt);
    land.position.set(0, 0, landZ);
    root.add(shade(land));
    const fly = butterflies(root, rand, 6, 0, landZ, 5, 0.8);
    for (let i = 0; i < 7; i++) {
      const g = new THREE.Group();
      const w = 4 + rand() * 4;
      const top = new THREE.Mesh(new THREE.BoxGeometry(w, 0.4, w), mats.grass);
      const dirt = new THREE.Mesh(new THREE.ConeGeometry(w * 0.6, w * 0.9, 6), mats.dirt);
      dirt.rotation.x = Math.PI;
      dirt.position.y = -w * 0.45 - 0.2;
      g.add(top, dirt);
      const t = makeTree(mats.trunk, i * 0.71);
      t.position.y = 0.2;
      g.add(t);
      g.position.set((i % 2 ? 1 : -1) * (6 + rand() * 10), -1 + rand() * 7, landZ - 6 - rand() * 22);
      root.add(shade(g));
    }
    // the Stone Guardian, far away, rising out of the clouds
    const giant = guardian(root, 1.6);
    giant.g.position.set(46, -40, -26);
    giant.g.rotation.y = -1.2;
    // Lina's paper bird leads the way
    const bird = paperBird(root);
    const path = new THREE.CatmullRomCurve3([V(0, 0, 4), V(0, 0, -6), V(0, 0.2, -20), V(0, 0, landZ + 2.5), V(0, 0, landZ)]);
    const sunset = [new THREE.Color(0xf0b890), new THREE.Color(0x3c4f8e)];
    const day = [new THREE.Color(0xd8ecff), new THREE.Color(0x5f9cf0)];
    const ch = new THREE.Color(), ct = new THREE.Color();
    let sparkT = 0, rise = -1;
    const gPos = V(46, 4, -26);
    return {
      sky: [0xf0b890, 0x3c4f8e], fog: [45, 160], hemi: 0.9, sun: 2.2, surface: 'stone',
      picture: 'bridge', pictureText: 'Then, a message on the wind…', music: 'adventure',
      moods: [[0, 'happy'], [1.3, 'love'], [5.0, 'scared'], [7.6, 'determined']],
      // STORY MOMENT: Bolt holds the paper bird close, like a hug from far away
      moment: {
        after: 1,
        beats: [
          { pause: 2.8, hug: true, look: 0.2 },
        ],
        moods: [[0, 'love']],
        shots: [[0, shot.orbit(2.5, 1.1, 0.3, 1.2)]],
        captions: [[0.3, 'He holds the paper bird close. It feels like a hug from Lina.']],
        events: [[0.2, () => ctx.fx.sparkle(ctx.actor.pos.clone().setY(1.0), 20, 0xfff0c0, 0.5)]],
      },
      voices: [[0.4, 'lina-bird', 'Lina (on the paper bird)', "Bolt… if you find this, follow the bridge. I'm going to fix everything. I promise."]],
      path,
      beats: [
        { walk: 0.1, dur: 1.3 },
        { pause: 1.1, look: 0.0, wave: true },     // waves at the paper bird
        { walk: 0.42, dur: 2.4 },
        { pause: 1.8, startle: true, look: -1.1 },  // the Guardian rises out of the clouds!
        { run: 0.88, dur: 2.1 },
        { jump: 0.97, dur: 0.6, h: 1.2 },
        { pause: 1.0, wave: true },
        { pause: 1.8, look: 0.4, mood: 'determined' },   // (lets Lina's message finish)
      ],
      shots: [
        [0, shot.fixed(V(10, 5, 9))],                                           // wide: the top of the tower at sunset
        [1.3, shot.face(2.2, 1.0, 0.3)],                                        // waving
        [2.4, shot.side(4.5, 0.6, -1)],                                         // walking on the light
        [4.8, shot.face(2.4, 1.0, 0.4, 0.3)],                                   // !!!
        [5.4, shot.over(gPos, 3, 1.8, 0.9)],                                    // the Guardian, far away
        [6.6, shot.follow(3.6, 1.3, 0.5)],
        [8.6, shot.side(4, 0.4, -1)],                                           // the jump
        [9.2, shot.orbit(4.2, 1.6, 2.4, 3.5)],                                  // arrived!
      ],
      events: [
        [4.8, () => { rise = 0; ctx.sfx.play('thud'); ctx.shake(0.4); }],
      ],
      captions: [
        [0.3, 'A paper bird! Lina must have sent it.'],
        [2.5, 'Across the Sky Bridge, high above the clouds…'],
        [5.0, 'Far below, the Stone Guardian is searching for him.'],
        [7.6, 'Faster, Bolt! The Cloud Gardens are just ahead!'],
      ],
      update(u, t, b, ctx, dt) {
        tiles.forEach((tl) => {
          const show = b.z - 6 < tl.position.z;
          const s = tl.scale.x;
          if (show && s < 1) { tl.scale.setScalar(Math.min(1, s + dt * 4)); if (s < 0.01) ctx.sfx.play('blip'); }
        });
        if (b.z > landZ + 3) b.y = Math.max(b.y, Math.sin(((0.2 - b.z) / 1.7) * 0.25) * 0.3);
        const k = smooth(0.25, 0.9, u);
        ch.copy(sunset[0]).lerp(day[0], k);
        ct.copy(sunset[1]).lerp(day[1], k);
        ctx.sky(ch, ct);
        for (const c of clouds) c.c.position.x += c.sp * dt;
        sparkT += dt;
        if (sparkT > 0.08 && b.z > landZ + 3) { sparkT = 0; ctx.fx.sparkle(V(b.x, b.y + 0.1, b.z), 2, 0x9ff4ff, 0.3); }
        // the bird flutters a few metres ahead of Bolt
        bird.flap(t);
        bird.g.position.set(b.x + Math.sin(t * 1.3) * 1.2, b.y + 2.2 + Math.sin(t * 2) * 0.3, b.z - 3.2);
        bird.g.rotation.y = Math.PI + Math.sin(t * 1.3) * 0.3;
        if (rise >= 0) {
          rise += dt;
          giant.g.position.y = lerp(-40, -14, smooth(0, 2.5, rise));
          giant.armR.rotation.x = Math.sin(rise * 1.2) * 0.4;
          giant.g.rotation.y = -1.2 + Math.sin(rise * 0.5) * 0.3;
        }
        fly(t);
      },
    };
  },

  // ------------------------------------------------------------------ 4: Cloud Gardens → Crystal Caves
  function gardensToCaves(root, ctx) {
    const rand = seeded(55);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(240, 240), mats.jungleGrass);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    root.add(ground);
    const mountain = new THREE.Mesh(new THREE.ConeGeometry(26, 34, 9), mats.stone);
    mountain.position.set(0, 17, -40);
    root.add(shade(mountain));
    const cave = new THREE.Mesh(new THREE.CircleGeometry(3.2, 20, 0, Math.PI), new THREE.MeshBasicMaterial({ color: 0x120a1e }));
    cave.position.set(0, 0.02, -13.7);
    root.add(cave);
    const arch = new THREE.Mesh(new THREE.TorusGeometry(3.4, 0.7, 8, 20, Math.PI), mats.stone);
    arch.position.set(0, 0, -13.6);
    root.add(shade(arch));
    const crystalMats = [0x6ff3ff, 0xc08aff, 0xff8ad8].map((c) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 1.6, roughness: 0.2 }));
    const crystalGeo = new THREE.OctahedronGeometry(0.5, 0);
    for (let i = 0; i < 18; i++) {
      const c = new THREE.Mesh(crystalGeo, crystalMats[i % 3]);
      const a = Math.PI * (0.1 + rand() * 0.8);
      c.position.set(Math.cos(a) * (2.6 + rand() * 1.4), Math.sin(a) * 2.4 * rand(), -13.3 + rand() * 0.6);
      c.scale.set(0.6 + rand() * 0.6, 1.2 + rand() * 1.6, 0.6 + rand() * 0.6);
      c.rotation.z = (rand() - 0.5) * 0.8;
      root.add(c);
    }
    const glow = new THREE.PointLight(0x9a7aff, 30, 16, 1.5);
    glow.position.set(0, 2, -11.5);
    root.add(glow);
    for (let i = 0; i < 40; i++) {
      const t = makeTree(mats.trunk, i * 0.61);
      const side = rand() < 0.5 ? -1 : 1;
      t.position.set(side * (5 + rand() * 30), 0, 20 - rand() * 40);
      t.scale.setScalar(1.2 + rand() * 1.4);
      root.add(shade(t));
    }
    // the edge of the Cloud Gardens, high up, where Bolt starts
    const isle = new THREE.Group();
    const iTop = new THREE.Mesh(new THREE.BoxGeometry(8, 0.6, 7), mats.grass);
    iTop.position.y = -0.3;
    const iDirt = new THREE.Mesh(new THREE.ConeGeometry(4.6, 7, 6), mats.dirt);
    iDirt.rotation.x = Math.PI;
    iDirt.position.y = -4;
    const iTree = makeTree(mats.trunk, 9.1);
    iTree.position.set(-2.4, 0, 1.5);
    isle.add(iTop, iDirt, iTree);
    isle.position.set(0, 30, 10);
    root.add(shade(isle));
    const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, emissive: 0x8a9ab8, emissiveIntensity: 0.35, transparent: true, opacity: 0.85 });
    const puff = new THREE.IcosahedronGeometry(1, 2);
    for (let i = 0; i < 30; i++) {
      const c = new THREE.Mesh(puff, cloudMat);
      const side = i % 2 ? 1 : -1;
      c.position.set(side * (7 + rand() * 25), 16 + rand() * 4, 12 - rand() * 40);
      c.scale.set(5 + rand() * 6, 1.5 + rand() * 1.5, 4 + rand() * 5);
      root.add(c);
    }
    // Bolt's route: walk to the edge, float down, land, follow Lina's footprints into the cave
    const pathPts = [V(0, 30, 12), V(0, 30, 7.2)];
    for (let i = 1; i <= 36; i++) {
      const k = i / 36;
      pathPts.push(V(Math.sin(k * 9) * 2.5 * (1 - k), 30 - k * 29.6, 7 - k * 13));
    }
    pathPts.push(V(0, 0, -8.5), V(0, 0, -12));
    const path = new THREE.CatmullRomCurve3(pathPts);
    footprints(root, new THREE.CatmullRomCurve3([V(-0.4, 0, -2), V(-0.3, 0, -8), V(0, 0, -13)]), 0, 1, new THREE.MeshBasicMaterial({ color: 0x24381c }));
    // the leaf parachute
    const leafShape = new THREE.Shape();
    leafShape.moveTo(0, -1.3);
    leafShape.quadraticCurveTo(1.1, 0, 0, 1.3);
    leafShape.quadraticCurveTo(-1.1, 0, 0, -1.3);
    const leaf = new THREE.Mesh(new THREE.ShapeGeometry(leafShape, 10), new THREE.MeshStandardMaterial({ color: 0x5fae3a, roughness: 0.7, side: THREE.DoubleSide }));
    leaf.rotation.x = -Math.PI / 2;
    leaf.castShadow = true;
    const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.1, 5), mats.trunk);
    stalk.position.y = -0.55;
    const chute = new THREE.Group();
    chute.add(leaf, stalk);
    chute.visible = false;
    root.add(chute);
    const bird = paperBird(root);
    const fly = butterflies(root, rand, 6, 0, -6, 8, 0.6);
    const landU = 0.88;
    return {
      sky: [0xd8ecff, 0x5f9cf0], fog: [40, 160], hemi: 1.05, sun: 2.4, surface: 'grass',
      picture: 'leaf', pictureText: 'Down, down, down they went…', music: 'adventure',
      moods: [[0, 'normal'], [2.5, 'happy'], [8.0, 'determined']],
      // STORY MOMENT: Lina's little footprints… and giant stone ones right behind them
      moment: {
        after: 3,
        beats: [
          { pause: 2.3, look: 0.5 },
          { pause: 1.6, look: 0 },
        ],
        moods: [[0, 'surprised'], [0.8, 'scared'], [2.3, 'determined']],
        shots: [
          [0, (k, sh) => {                       // looking down at the footprints ahead
            sh.cam.copy(sh.b).addScaledVector(sh.dir, -1.2 - k * 0.4).addScaledVector(UP, 2.4 + k * 0.4).addScaledVector(sh.right, 0.6);
            sh.look.copy(sh.b).addScaledVector(sh.dir, 3);
          }],
          [2.3, shot.face(2.2, 0.9, 0.35, 0.4)],
        ],
        captions: [
          [0.1, 'Lina\'s little footprints… and giant stone ones, right behind them!'],
          [2.3, 'The Guardian is following her. Bolt has to hurry!'],
        ],
        events: [[0.1, () => ctx.sfx.play('bonk')]],
      },
      path,
      beats: [
        { walk: 0.04, dur: 1.0 },
        { pause: 1.2, look: 0 },                  // gulp… it's a long way down
        { float: landU, dur: 5.6 },               // down on the leaf
        { pause: 1.1, startle: true },            // bump! lands
        { walk: 1, dur: 2.2 },                    // following Lina's footprints into the cave
      ],
      shots: [
        [0, shot.follow(3.3, 1.5, 0.8)],
        [1.0, shot.face(2.1, 0.5, 0.2, 0.2)],                                   // looking down over the edge
        [1.8, (k, s) => { s.cam.set(s.b.x + 1, s.b.y + 2.5, s.b.z + 2.5); s.look.set(s.b.x, s.b.y - 6, s.b.z - 6); }],   // the view down
        [2.6, shot.orbit(4.6, 1.8, -0.5, 1.8)],                                 // floating
        [5.0, (k, s) => { s.cam.set(s.b.x + 3, s.b.y - 3.5, s.b.z + 3.5); s.look.set(s.b.x, s.b.y + 1.5, s.b.z); }],   // from below
        [7.2, shot.at(V(3.5, 0.6, -1), V(0, 2, -9))],                           // landing
        [8.6, shot.follow(3.6, 1.6, 0.6)],                                      // into the glowing cave
      ],
      events: [],
      captions: [
        [0.3, 'From the edge of the Cloud Gardens…'],
        [2.5, 'Down, down through the clouds on a giant leaf!'],
        [9.0, 'Lina\'s footprints lead into the Crystal Caves…'],   // (comes after the footprints moment)
      ],
      update(u, t, b, ctx, dt) {
        const floating = u > 0.04 && u < landU;
        chute.visible = floating;
        chute.position.set(b.x, b.y + 2.2, b.z);
        chute.rotation.z = Math.sin(t * 2.2) * 0.25;
        chute.rotation.x = Math.sin(t * 1.7) * 0.15;
        bird.flap(t);
        bird.g.position.set(b.x + Math.cos(t * 1.4) * 2.2, b.y + 1.6 + Math.sin(t * 2) * 0.4, b.z + Math.sin(t * 1.4) * 2.2);
        bird.g.rotation.y = -t * 1.4;
        crystalMats.forEach((m, i) => { m.emissiveIntensity = 1.4 + Math.sin(t * 2 + i) * 0.4; });
        fly(t);
      },
    };
  },
  // ------------------------------------------------------------------ 5: Crystal Caves → Sunken Lake
  function cavesToLake(root, ctx) {
    const rand = seeded(66);
    const rock = new THREE.MeshStandardMaterial({ color: 0x3a3842, roughness: 0.95, side: THREE.BackSide });
    const wood = mats.wood, woodDark = mats.woodDark;
    const TOP = 40;
    // the old mine shaft: a rocky tube going straight down, with wooden rings holding it up
    // (it comes out through the roof of the lake cave at y 14: below that the lift hangs over the water)
    const ROOF = 14;
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(3, 3.4, TOP + 6 - ROOF, 18, 8, true), rock);
    shaft.position.set(0, (TOP + 6 + ROOF) / 2, 0);
    root.add(shaft);
    for (let y = ROOF + 2; y < TOP + 4; y += 4) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(2.85, 0.12, 6, 18), woodDark);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(0, y, 0);
      root.add(ring);
    }
    // little lanterns on the walls going down
    const lanternMat = new THREE.MeshStandardMaterial({ color: 0xfff0b0, emissive: 0xffb040, emissiveIntensity: 3 });
    for (let i = 0; i < 4; i++) {
      const y = TOP - 2 - i * 6, a = i * 2.1;
      const l = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), lanternMat);
      l.position.set(Math.cos(a) * 2.7, y, Math.sin(a) * 2.7);
      root.add(l);
      const pl = new THREE.PointLight(0xffb060, 6, 9, 1.6);
      pl.position.copy(l.position).multiplyScalar(0.9);
      root.add(pl);
    }
    // the top landing where Bolt starts (the edge of the caves)
    const landing = new THREE.Mesh(new THREE.BoxGeometry(4, 0.4, 6), mats.stone);
    landing.position.set(0, TOP - 0.2, 5);
    root.add(shade(landing));
    const beam = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.4, 0.4), woodDark);   // the beam the rope hangs from
    beam.position.set(0, TOP + 4, 0);
    root.add(beam);
    // the lift: a wooden platform on ropes
    const lift = new THREE.Group();
    const deck = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.2, 2.2), wood);
    deck.position.y = -0.1;
    lift.add(deck);
    for (const sx of [-1, 1]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.6, 2.2), woodDark);
      rail.position.set(sx * 1.06, 0.3, 0);
      lift.add(rail);
    }
    const ropes = new THREE.Group();
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const r = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1, 5), mats.trunk);
      r.position.set(x, 0, z);
      ropes.add(r);
    }
    root.add(shade(lift), ropes);
    // the bottom: the shaft opens out into a huge cave with a glowing lake
    const dome = new THREE.Mesh(new THREE.SphereGeometry(48, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), rock);   // its roof is at y 14 right above the lift
    dome.position.set(0, -2, -45);
    root.add(dome);
    const waterMat = new THREE.MeshStandardMaterial({ color: 0x1a6a78, emissive: 0x0e4a58, emissiveIntensity: 0.9, roughness: 0.08, metalness: 0.3 });
    const water = new THREE.Mesh(new THREE.PlaneGeometry(140, 140), waterMat);
    water.rotation.x = -Math.PI / 2;
    water.position.set(0, 0, -45);
    root.add(water);
    const floor = new THREE.Mesh(new THREE.BoxGeometry(7, 1, 7), mats.stone);
    floor.position.set(0, 0.5, 0);
    root.add(shade(floor));
    // a wooden pier out over the water, with lantern posts and Lina's ribbon
    const pier = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.2, 16), wood);
    pier.position.set(0, 0.9, -11);
    root.add(shade(pier));
    for (let z = -4; z >= -18; z -= 3.5) {
      for (const sx of [-1, 1]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 2.2, 6), woodDark);
        post.position.set(sx * 1.25, 0.6, z);
        root.add(post);
      }
    }
    const ribbonWave = ribbon(root, 1.25, 1.75, -11);
    // glowing old ruins sticking out of the lake, and crystals
    const ruin = new THREE.MeshStandardMaterial({ color: 0x8aa0a0, roughness: 0.9 });
    for (let i = 0; i < 16; i++) {
      const side = i % 2 ? 1 : -1;
      const c = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.7, 3 + rand() * 6, 10), ruin);
      c.position.set(side * (6 + rand() * 25), 1, -8 - rand() * 60);
      c.rotation.z = (rand() - 0.5) * 0.4;
      root.add(shade(c));
    }
    const crystalMats = [0x6ff3e0, 0x8ab0ff, 0xc08aff].map((c) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 1.8, roughness: 0.2 }));
    const crystalGeo = new THREE.OctahedronGeometry(0.5, 0);
    for (let i = 0; i < 40; i++) {
      const c = new THREE.Mesh(crystalGeo, crystalMats[i % 3]);
      const a = rand() * Math.PI * 2, r = 26 + rand() * 18;
      c.position.set(Math.cos(a) * r, rand() * 0.8, -45 + Math.sin(a) * r);   // poking up out of the water
      c.scale.set(1 + rand(), 2 + rand() * 3, 1 + rand());
      root.add(c);
    }
    // far away across the lake: the sunken shrine, glowing warm gold (the Heart Gear!)
    const shrine = new THREE.Group();
    for (const sx of [-1, 1]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(1.4, 9, 1.4), ruin);
      p.position.set(sx * 3, 4.5, 0);
      shrine.add(p);
    }
    const roof = new THREE.Mesh(new THREE.ConeGeometry(5, 3, 4), ruin);
    roof.position.y = 10.5;
    roof.rotation.y = Math.PI / 4;
    shrine.add(roof);
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xffb040, emissive: 0xff7a10, emissiveIntensity: 3 });
    const heart = new THREE.Mesh(new THREE.TorusGeometry(1, 0.3, 8, 18), goldMat);
    heart.position.y = 5;
    shrine.add(heart);
    const goldLight = new THREE.PointLight(0xffa040, 60, 40, 1.4);
    goldLight.position.y = 5;
    shrine.add(goldLight);
    shrine.position.set(0, 0, -70);
    root.add(shrine);
    // Captain Moss's ferry: a tiny lantern drifting far out on the water
    const ferry = new THREE.Group();
    const fRaft = new THREE.Mesh(new THREE.BoxGeometry(2, 0.3, 2.6), wood);
    const fLamp = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 6), lanternMat);
    fLamp.position.set(0.6, 1.2, -1);
    const fLight = new THREE.PointLight(0xffc060, 10, 12, 1.5);
    fLight.position.copy(fLamp.position);
    const shell = new THREE.Mesh(new THREE.SphereGeometry(0.7, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x5a6a3a, roughness: 0.8 }));
    shell.position.y = 0.15;
    ferry.add(fRaft, fLamp, fLight, shell);
    root.add(ferry);
    // a robot fish that leaps out of the water near the pier
    const fish = new THREE.Group();
    const fBody = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8), new THREE.MeshStandardMaterial({ color: 0x5a6a7a, metalness: 0.7, roughness: 0.35 }));
    fBody.scale.set(0.7, 0.8, 1.3);
    const fTail = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.35, 4), new THREE.MeshStandardMaterial({ color: 0xd04a3a }));
    fTail.rotation.x = -Math.PI / 2;
    fTail.position.z = -0.45;
    fish.add(fBody, fTail);
    fish.visible = false;
    root.add(fish);
    const boltLight = new THREE.PointLight(0xffe2b0, 8, 9, 1.4);
    root.add(boltLight);
    const lights = [];   // glowing specks deep in the water
    for (let i = 0; i < 60; i++) {
      const m = new THREE.Mesh(new THREE.CircleGeometry(0.3 + rand() * 0.6, 8), new THREE.MeshBasicMaterial({ color: 0x5ff0d0, transparent: true, opacity: 0.4 }));
      m.rotation.x = -Math.PI / 2;
      m.position.set((rand() - 0.5) * 60, 0.02, -4 - rand() * 70);
      root.add(m);
      lights.push(m);
    }

    // Bolt's route: across the landing, onto the lift, all the way down, then along the pier
    const pts = [V(0, TOP, 4.5), V(0, TOP, 0.2)];
    for (let i = 1; i <= 13; i++) pts.push(V(0, TOP - (i / 13) * (TOP - 1), 0));
    pts.push(V(0, 1, -2.5), V(0, 1, -8), V(0, 1, -16));
    const path = new THREE.CatmullRomCurve3(pts, false, 'centripetal');   // centripetal = no dipping at the corners
    // find how far along the path (0…1) a spot is
    const uOf = (p) => { let best = 0, bd = 1e9; for (let i = 0; i <= 600; i++) { const d = path.getPointAt(i / 600).distanceToSquared(p); if (d < bd) { bd = d; best = i / 600; } } return best; };
    const uLift = uOf(V(0, TOP, 0.2)), uSnap = uOf(V(0, 9, 0)), uDown = uOf(V(0, 1, 0));
    let snapped = false;
    return {
      sky: [0x0a1a24, null], fog: [18, 110], hemi: 1.0, sun: 0.7, surface: 'wood',
      picture: 'lake', pictureText: 'Far below the world, something was calling…', music: 'mystery',
      moods: [[0, 'scared'], [6.4, 'surprised'], [8.1, 'happy'], [11.0, 'love']],
      // STORY MOMENT: so tired… then a little glowing firefly gives him hope
      moment: {
        after: 5,
        beats: [
          { pause: 2.6, sit: true, look: 0.3 },
          { pause: 1.4, sit: true, look: -0.5 },
          { pause: 1.0, look: 0 },
        ],
        moods: [[0, 'sleepy'], [2.6, 'surprised'], [3.3, 'happy'], [4.0, 'determined']],
        shots: [
          [0, shot.fixed(V(3.5, 2.2, 3), 0.5)],
          [2.6, shot.face(2.0, 0.85, -0.4, 0.4)],
        ],
        captions: [
          [0.1, 'Bolt is so tired. His battery is nearly empty…'],
          [2.6, 'A little firefly lands on his antenna, glowing warm and gold.'],
          [4.0, 'He isn\'t alone down here. Keep going, Bolt!'],
        ],
        events: [[2.6, () => { ctx.sfx.play('chip'); ctx.fx.sparkle(ctx.actor.pos.clone().setY(1.35), 26, 0xffd35a, 0.45); }]],
      },
      voices: [[0.6, 'lina-echo', 'A faraway echo', 'Hello…? Is anyone down here…? Grandpa…?']],
      path,
      beats: [
        { walk: uLift, dur: 1.2 },
        { pause: 1.0, look: 0 },                 // peering down the deep, dark shaft
        { float: uSnap, dur: 4.2 },              // creak… creak… down on the old lift
        { float: uDown, dur: 0.6 },              // SNAP! the last bit is a fall
        { pause: 1.0, startle: true },           // CRASH. Bolt is okay!
        { walk: 0.93, dur: 2.8 },                // out along the pier
        { pause: 1.8, wave: true },              // waves at the far-off ferry light
      ],
      shots: [
        [0, shot.follow(3.4, 1.7, 0.8)],
        [1.2, (k, s) => { s.cam.set(s.b.x + 0.9, s.b.y + 1.2, s.b.z + 2.2); s.look.set(s.b.x, s.b.y - 8, s.b.z - 0.5); }],   // the long way down
        [2.2, (k, s) => { s.cam.set(s.b.x + 0.8, s.b.y + 4.2 - k, s.b.z + 1.3); s.look.set(s.b.x, s.b.y - 2, s.b.z); }],      // from above, going down
        [4.3, shot.orbit(2.1, 0.6, 0.4, 2.4)],                                                                             // round and round the shaft
        [6.2, (k, s) => { s.cam.set(4.2, 2.4, 3.6); s.look.set(s.b.x, s.b.y + 0.6, s.b.z); }],                           // from the bottom: here he comes!
        [8.0, (k, s) => { s.cam.set(0.4, 3.4 + k * 1.2, 2.6 + k * 1.5); s.look.set(0, 1.5, -30); }],                       // the big reveal: the lake
        [9.5, shot.follow(3.5, 1.4, 0.9)],
        [11.0, shot.over(V(0, 5, -70), 2.8, 1.4, -0.8)],                                                                   // the golden glow far away
      ],
      events: [
        [2.3, () => ctx.sfx.play('clack')],
        [4.0, () => ctx.sfx.play('clack')],
        [5.6, () => { ctx.sfx.play('shake'); ctx.shake(0.15); }],
        [6.4, () => { snapped = true; ctx.sfx.play('snap'); ctx.shake(0.4); }],
        [7.0, () => { ctx.sfx.play('thud'); ctx.shake(0.7); ctx.fx.dust(V(0, 1, 0), 18, 0xb7ae9a, 3, 0.6); }],
        [9.0, () => ctx.sfx.play('splash')],
      ],
      captions: [
        [0.3, 'Down the old mine shaft…'],
        [3.4, 'Creak… creak…'],
        [6.4, 'SNAP!'],
        [8.1, 'The Sunken Lake!'],
        [11.0, 'Far away, something glows warm and gold…'],
      ],
      update(u, t, b, ctx, dt) {
        // the lift carries Bolt down (and stays crashed at the bottom)
        const y = Math.max(1, Math.min(TOP, b.y));
        if (u <= uDown) lift.position.set(0, u < uLift ? TOP : y, 0);
        lift.rotation.z = snapped ? 0.08 : Math.sin(t * 3) * 0.015;
        lift.rotation.x = snapped ? -0.05 : 0;
        ropes.visible = !snapped;
        const ropeLen = TOP + 4 - lift.position.y;
        ropes.position.set(0, lift.position.y + ropeLen / 2, 0);
        ropes.children.forEach((r) => { r.scale.y = ropeLen; });
        boltLight.position.set(b.x, b.y + 1.6, b.z + 0.6);
        ribbonWave(t);
        // the ferry drifts slowly across, far away
        ferry.position.set(-20 + t * 0.9, Math.sin(t * 1.5) * 0.05, -38);
        ferry.rotation.z = Math.sin(t * 1.2) * 0.05;
        // a fish leaps out near the pier
        const fk = (t - 10.6) / 1.1;
        fish.visible = fk > 0 && fk < 1;
        if (fish.visible) {
          fish.position.set(4 - fk * 6, 4 * 2 * fk * (1 - fk), -12);
          fish.rotation.set(-Math.atan2(4 * 2 * (1 - 2 * fk), 6) , -Math.PI / 2, 0);
        }
        heart.rotation.y = t * 0.8;
        goldLight.intensity = 55 + Math.sin(t * 3) * 10;
        waterMat.emissiveIntensity = 0.85 + Math.sin(t * 0.9) * 0.1;
        lights.forEach((m, i) => { m.material.opacity = 0.3 + Math.sin(t * 1.3 + i) * 0.15; });
        crystalMats.forEach((m, i) => { m.emissiveIntensity = 1.6 + Math.sin(t * 2 + i) * 0.4; });
      },
    };
  },
  // ------------------------------------------------------------------ 6: Sunken Lake → Mountain Keep
  function lakeToKeep(root, ctx) {
    const rand = seeded(77);
    const rock = new THREE.MeshStandardMaterial({ color: 0x4a4048, roughness: 1, flatShading: true });
    const dark = new THREE.MeshStandardMaterial({ color: 0x2a2228, roughness: 1, flatShading: true });
    // stone stairs climbing out of the lake cave, up into the evening air
    for (let i = 0; i < 14; i++) {
      const st = new THREE.Mesh(new THREE.BoxGeometry(3, 0.5, 1.2), mats.stone);
      st.position.set(0, i * 0.5 - 0.25, -i * 1.2);
      root.add(shade(st));
    }
    const cliffTop = new THREE.Mesh(new THREE.BoxGeometry(14, 2, 16), rock);
    cliffTop.position.set(0, 6, -24.4);
    root.add(shade(cliffTop));
    // the cave mouth behind Bolt
    for (const sx of [-1, 1]) {
      const w = new THREE.Mesh(new THREE.BoxGeometry(3, 12, 18), dark);
      w.position.set(sx * 3, 3, -6);
      root.add(w);
    }
    // the mountain far away, with the Keep on top and lava running down it
    const mountain = new THREE.Mesh(new THREE.CylinderGeometry(22, 60, 80, 9), dark);   // flat top for the Keep
    mountain.position.set(0, 30, -170);
    root.add(mountain);
    const { mat: lava } = lavaMaterial(4);
    for (let i = 0; i < 5; i++) {
      const fall = new THREE.Mesh(new THREE.BoxGeometry(2.5, 50, 0.5), lava);
      const a = -0.6 + i * 0.3;
      fall.position.set(Math.sin(a) * 34, 30, -170 + Math.cos(a) * 34);
      fall.lookAt(0, 30, -170);
      fall.rotateX(-0.6);
      root.add(fall);
    }
    const keep = new THREE.Group();
    const keepMat = new THREE.MeshStandardMaterial({ color: 0x5a4a48, roughness: 0.95 });
    const tower = (x, h, w) => { const t = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), keepMat); t.position.set(x, h / 2, 0); keep.add(t); };
    tower(0, 14, 7); tower(-6, 10, 4); tower(6, 10, 4); tower(-10, 7, 3); tower(10, 7, 3);
    const windowMat = new THREE.MeshStandardMaterial({ color: 0xffa040, emissive: 0xff7020, emissiveIntensity: 3 });
    for (let i = 0; i < 9; i++) {
      const wdw = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1, 0.2), windowMat);
      wdw.position.set((rand() - 0.5) * 16, 3 + rand() * 9, 3.6);
      keep.add(wdw);
    }
    keep.position.set(0, 70, -170);
    root.add(keep);
    // the Stone Guardian, sitting next to the Keep… its eyes open
    const G = guardian(root, 0.9);
    G.g.position.set(14, 77, -158);
    G.g.rotation.y = -0.3;
    const eyes = G.g.children.filter((o) => o.material?.emissive && o.material.emissive.r > 0.5);
    const eyeMat = eyes[0]?.material;
    // a lava sea around the bottom of the mountain
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(400, 260), lava);
    sea.rotation.x = -Math.PI / 2;
    sea.position.set(0, -6, -160);
    root.add(sea);
    const glow = new THREE.PointLight(0xff5a20, 400, 160, 1.2);
    glow.position.set(0, 10, -120);
    root.add(glow);
    // embers floating up in the warm air
    const embers = [];
    const emberMat = new THREE.MeshBasicMaterial({ color: 0xffa040 });
    for (let i = 0; i < 50; i++) {
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.05, 4, 3), emberMat);
      e.userData = { x: (rand() - 0.5) * 20, z: -14 - rand() * 30, s: 0.4 + rand() * 0.8, o: rand() * 10 };
      root.add(e);
      embers.push(e);
    }
    // Lina's ribbon on the last step: she went this way!
    const ribbonWave = ribbon(root, 1.3, 7.8, -23.5);

    const path = new THREE.CatmullRomCurve3([V(0, 0, 2), V(0, 0.2, 0), V(0, 3.5, -8), V(0, 6.6, -16.5), V(0, 7, -19), V(0, 7, -24)], false, 'centripetal');
    return {
      sky: [0x2a1830, 0xc8603a], fog: [40, 320], hemi: 0.8, sun: 0.9, surface: 'stone',
      picture: 'keep', pictureText: 'One last mountain. One last climb.', music: 'epic',
      moods: [[0, 'determined'], [4.4, 'surprised'], [6.4, 'scared'], [9.5, 'love'], [11.2, 'determined']],
      // STORY MOMENT: one look back at the long, long way he came
      moment: {
        after: 2,
        beats: [
          { pause: 2.0, look: 2.4 },
          { pause: 1.8, look: 0 },
        ],
        moods: [[0, 'sad'], [2.0, 'determined']],
        shots: [
          [0, (k, sh) => {                       // high and wide behind him: so small, so far from home
            sh.cam.copy(sh.b).addScaledVector(sh.dir, 1.5 + k * 0.6).addScaledVector(UP, 1.5 + k * 0.5).addScaledVector(sh.right, 0.7);
            sh.look.copy(sh.b).addScaledVector(sh.dir, -12).addScaledVector(UP, -2);
          }],
          [2.0, shot.face(2.3, 0.95, 0.3, 0.45)],
        ],
        captions: [
          [0.1, 'Bolt looks back at the long, long way he came.'],
          [2.0, 'Grandpa. Lina. Just one more climb.'],
        ],
      },
      voices: [[9.7, 'lina-almost', 'Lina (far above)', "I'm almost there, Grandpa. Just a little further."]],
      path,
      beats: [
        { walk: 0.2, dur: 1.2 },
        { walk: 0.72, dur: 3.0 },                  // up the stairs, out of the cave
        { pause: 2.2, look: 0 },                   // the mountain!
        { pause: 1.6, startle: true },             // the red eyes open…
        { walk: 0.86, dur: 1.4 },
        { pause: 1.3, look: 0.4 },                 // Lina's ribbon
        { walk: 1, dur: 1.4 },
      ],
      shots: [
        [0, shot.follow(3.4, 1.6, 0.7)],
        [1.4, shot.side(4.5, 1.2, 1)],
        [4.2, (k, sh) => { sh.cam.set(sh.b.x - 1.2, sh.b.y + 1.8, sh.b.z + 3.2 - k); sh.look.set(0, 40 + k * 20, -170); }],   // the big reveal
        [6.4, shot.at(V(4, 86, -128), V(14, 90, -158), V(-0.5, 0, -2))],                                                 // close on the Guardian
        [8.0, shot.face(2.3, 0.95, 0.35)],
        [9.4, shot.over(V(1.3, 8, -23.5), 2.4, 1.3, -0.8)],
        [10.8, shot.follow(3.8, 1.7, 0.5)],
      ],
      events: [
        [4.6, () => ctx.sfx.play('wind')],
        [6.4, () => { ctx.sfx.play('rumble'); ctx.shake(0.35); }],
        [8.0, () => ctx.sfx.play('bonk')],
      ],
      captions: [
        [0.3, 'Up and out of the Sunken Lake…'],
        [4.4, "Guardian's Mountain Keep."],
        [6.4, 'Something up there is waking up…'],
        [9.5, "Lina's ribbon! She went up the mountain."],
        [11.2, 'The last climb. Bring the Heart Gear home!'],
      ],
      update(u, t) {
        ribbonWave(t);
        const open = smooth(8.2, 8.6, t);
        if (eyeMat) eyeMat.emissiveIntensity = 0.2 + open * 5 + (open > 0.9 ? Math.sin(t * 6) * 0.6 : 0);
        G.armR.rotation.x = -open * 0.3;
        glow.intensity = 380 + Math.sin(t * 2.3) * 60;
        for (const e of embers) {
          const d = e.userData, h = ((t * d.s + d.o) % 6);
          e.position.set(d.x + Math.sin(t + d.o) * 0.5, 4 + h * 2, d.z);
        }
      },
    };
  },

  // ------------------------------------------------------------------ 7: THE END (going home)
  function goingHome(root, ctx) {
    const rand = seeded(88);
    // a grassy hill path at sunset
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(300, 300), mats.grass);
    ground.rotation.x = -Math.PI / 2;
    root.add(shade(ground));
    for (let z = 10; z > -42; z -= 3) {     // the dirt road, in short pieces so its texture isn't stretched
      const road = new THREE.Mesh(new THREE.PlaneGeometry(3, 3), mats.dirt);
      road.rotation.x = -Math.PI / 2;
      road.position.set(0, 0.02, z);
      root.add(road);
    }
    for (let i = 0; i < 26; i++) {
      const side = i % 2 ? 1 : -1;
      const tr = makeTree(mats.trunk, i * 0.61 + 0.2);
      tr.position.set(side * (5 + rand() * 18), 0, 10 - rand() * 80);
      tr.scale.setScalar(0.8 + rand() * 0.6);
      root.add(shade(tr));
    }
    for (let i = 0; i < 18; i++) {
      const b = makeBush(i * 1.3);
      b.position.set((i % 2 ? 1 : -1) * (2.4 + rand() * 6), 0, 6 - rand() * 70);
      root.add(b);
    }
    // the mountain far behind them: the Guardian sits by the Keep, its heart glowing gold, asleep
    const dark = new THREE.MeshStandardMaterial({ color: 0x5a4a58, roughness: 1, flatShading: true });
    const mountain = new THREE.Mesh(new THREE.CylinderGeometry(20, 70, 90, 9), dark);
    mountain.position.set(0, 30, 160);
    root.add(mountain);
    const G = guardian(root, 1.1);
    G.g.position.set(-10, 83, 150);
    G.g.rotation.y = Math.PI + 0.3;
    G.g.children.forEach((o) => { if (o.material?.emissive && o.material.emissive.r > 0.5) { o.material = o.material.clone(); o.material.emissiveIntensity = 0.15; } });
    const heartMat = new THREE.MeshStandardMaterial({ color: 0xffc040, emissive: 0xffa020, emissiveIntensity: 4 });
    const heart = new THREE.Mesh(new THREE.TorusGeometry(1.8, 0.6, 8, 20), heartMat);
    heart.position.set(0, 8, -3.2);
    G.g.add(heart);
    const heartLight = new THREE.PointLight(0xffb040, 300, 60, 1.3);
    heartLight.position.set(-10, 92, 145);
    root.add(heartLight);
    // home: Grandpa's little cottage with warm windows at the end of the road
    const house = new THREE.Group();
    const walls = new THREE.Mesh(new THREE.BoxGeometry(6, 4, 5), mats.wood);
    walls.position.y = 2;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(4.8, 2.6, 4), new THREE.MeshStandardMaterial({ color: 0x8a3a2a, roughness: 0.9 }));
    roof.position.y = 5.3;
    roof.rotation.y = Math.PI / 4;
    const win = new THREE.MeshStandardMaterial({ color: 0xffe0a0, emissive: 0xffb050, emissiveIntensity: 2.5 });
    for (const x of [-1.6, 1.6]) { const w = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 0.1), win); w.position.set(x, 2.3, 2.52); house.add(w); }
    house.add(walls, roof);
    house.position.set(0, 0, -44);
    house.rotation.y = 0;
    root.add(shade(house));
    const homeLight = new THREE.PointLight(0xffc070, 40, 18, 1.4);
    homeLight.position.set(0, 2.5, -40);
    root.add(homeLight);
    const flies = fireflies(root, rand, 30, 0, -30, 16, 0.5, 2.5);
    const birds = flock(root, 7, -2, 1, -30);

    // Lina and Grandpa walk home with Bolt
    const lina = makeLina(), grandpa = makeGrandpa();
    root.add(shade(lina.group), shade(grandpa.group));
    if (lina.gear) lina.gear.visible = false;   // the Heart Gear is back where it belongs
    const L = { x: -1.2, z: 8.6, rot: Math.PI }, Gp = { x: 1.3, z: 9.8, rot: Math.PI };
    ctx.people = { lina, grandpa, L, Gp };   // (handy for testing in the console)
    lina.group.position.set(L.x, 0, L.z);
    grandpa.group.position.set(Gp.x, 0, Gp.z);
    const boltHead = new THREE.Vector3();
    // walk a person toward a spot (with real steps), then face `faceTo` and do `idle`
    function stepTo(p, st, tx, tz, faceTo, idle, t, dt, maxSp) {
      const dx = tx - st.x, dz = tz - st.z, d = Math.hypot(dx, dz);
      const step = Math.min(d, maxSp * dt);
      if (d > 0.03) { st.x += (dx / d) * step; st.z += (dz / d) * step; }
      const sp = step / Math.max(dt, 1e-4);
      const moving = sp > 0.25;
      const want = moving ? Math.atan2(dx, dz) : faceTo;
      let diff = (want - st.rot) % (Math.PI * 2);
      if (diff > Math.PI) diff -= Math.PI * 2;
      if (diff < -Math.PI) diff += Math.PI * 2;
      st.rot += diff * Math.min(1, dt * 5);
      p.group.position.set(st.x, 0, st.z);
      p.group.rotation.y = st.rot;
      p.animate(t, moving ? (sp > 2.6 ? 'run' : 'walk') : idle, dt, sp);
    }

    const path = new THREE.CatmullRomCurve3([V(0, 0, 8), V(0, 0, 0), V(0, 0, -15), V(0, 0, -30), V(0, 0, -38)], false, 'centripetal');
    // beat times (the story, second by second)
    const T = { look: 4.6, thanks: 7.0, hug: 9.6, gp: 12.4, walk2: 17.4, home: 22.0, walk3: 24.0, night: 28.0 };
    return {
      sky: [0xf0a070, 0x6a5a9a], fog: [40, 260], hemi: 1.1, sun: 1.0, surface: 'grass',
      picture: 'ending', pictureText: 'And so, with the Heart Gear whole again…',
      music: 'ending',
      path,
      beats: [
        { walk: 0.12, dur: 4.6, mood: 'happy' },
        { pause: 2.4, look: -1.3, mood: 'love' },        // looking back at the sleeping Guardian
        { pause: 2.6, mood: 'surprised' },               // Lina turns to him…
        { pause: 2.8, mood: 'love' },                    // …and hugs him
        { pause: 5.0, mood: 'happy' },                   // Grandpa: "you were so brave"
        { walk: 0.3, dur: 4.6, mood: 'happy' },
        { pause: 2.0, wave: true, mood: 'happy' },       // home!
        { walk: 0.44, dur: 4.0 },
        { pause: 4.2, look: 1.0, mood: 'sleepy' },       // goodnight
      ],
      slowmo: [[T.hug + 0.2, T.hug + 2.4, 0.5]],          // the hug, in slow motion
      shots: [
        [0, shot.face(3.4, 1.3, 1.2, 0.6)],
        [T.look, shot.at(V(2, 2.2, -2), V(-10, 92, 150))],                       // the Guardian, sleeping peacefully, its gold heart glowing
        [T.look + 1.4, shot.face(1.9, 0.9, -0.5, 0.3)],                          // Bolt's face, glowing with love
        [T.thanks, (k, sh) => {                                                  // over Bolt's shoulder: Lina's face as she thanks him
          const lp = lina.group.position;
          sh.cam.set(sh.b.x - 1.35 - k * 0.1, 1.0, sh.b.z + 0.7 - k * 0.2);
          sh.look.set(lp.x, 1.15, lp.z);
        }],
        [T.hug, shot.orbit(2.3, 0.85, -1.25, -1.75)],                           // the hug, from the side (Grandpa is on the other side)
        [T.gp, (k, sh) => {                                                      // over Bolt's shoulder: Grandpa, wiping a happy tear
          const gpos = grandpa.group.position;
          const dx = sh.b.x - gpos.x, dz = sh.b.z - gpos.z, d = Math.hypot(dx, dz) || 1;
          // stand just behind Bolt (on the side away from Grandpa), a little to the left, and slowly push in
          const back = 1.25 - k * 0.3;
          sh.cam.set(sh.b.x + (dx / d) * back + (dz / d) * 0.7, 1.5, sh.b.z + (dz / d) * back - (dx / d) * 0.7);
          sh.look.set(gpos.x, 1.5, gpos.z);
        }],
        [T.gp + 2.6, shot.face(2.1, 0.95, -0.6, 0.35)],
        [T.walk2, shot.orbit(5, 1.8, 0.4, 1.2)],
        [T.home, shot.over(V(0, 2.5, -44), 3.6, 1.8, -1.2)],
        [T.walk3, shot.side(6, 1.6, -1)],
        [T.night, (k, sh) => { sh.cam.set(0, 4 + k * 8, sh.b.z + 9 + k * 6); sh.look.set(0, 2 + k * 4, sh.b.z - 6); }],   // up and away
      ],
      voices: [
        [T.thanks + 0.3, 'lina-thanks', 'Lina', 'Bolt! You came all this way… for me? Thank you. Thank you so much.'],
        [T.gp + 0.2, 'grandpa-brave', 'Grandpa', 'Oh, my little Bolt. I built you to help people… but you did so much more than that. You were so brave.'],
        [T.walk2 + 0.2, 'lina-home', 'Lina', "Come on, everyone. Let's go home!"],
        [T.home + 0.2, 'grandpa-home', 'Grandpa', 'Home… at last. Who wants hot cocoa?'],
        [T.night + 0.4, 'lina-goodnight', 'Lina', 'Goodnight, Guardian. Sleep well.'],
      ],
      events: [
        [T.look + 0.1, () => ctx.sfx.play('chip')],
        [T.walk2 + 1.5, () => birds.burst()],
      ],
      captions: [
        [0.4, 'The Stone Guardian has its heart back.'],
        [T.look + 0.2, 'Now it sleeps, and keeps the mountain safe.'],
        [T.thanks, ''],
        [T.walk2 + 3.0, 'Lina, Grandpa and Bolt walk home together.'],
        [T.night + 2.6, 'THE END'],
      ],
      update(u, t, b, c, dt) {
        flies(t);
        birds.update(t, dt);
        heartMat.emissiveIntensity = 3.5 + Math.sin(t * 1.5) * 0.8;
        heart.rotation.z = t * 0.4;
        const tau = c.tau;   // movie time (after the storybook page)
        const tan = path.getTangentAt(Math.min(0.999, Math.max(0.001, u)));
        const ahead = Math.atan2(tan.x, tan.z);
        boltHead.set(b.x, b.y + 0.8, b.z);
        const toBolt = (st) => Math.atan2(b.x - st.x, b.z - st.z);
        lina.lookAt(boltHead);
        grandpa.lookAt(boltHead);
        if (tau < T.thanks) {
          // walking beside Bolt; when he stops to look back, they stop too and look at the mountain
          stepTo(lina, L, b.x - 1.2, b.z + 0.3, tau > T.look ? ahead + Math.PI : ahead, 'idle', t, dt, 3);
          stepTo(grandpa, Gp, b.x + 1.3, b.z + 1.4, tau > T.look ? ahead + Math.PI : ahead, 'idle', t, dt, 3);
          lina.setFace('smile'); grandpa.setFace('smile');
          if (tau > T.look) { lina.lookAt(new THREE.Vector3(-10, 85, 150)); grandpa.lookAt(new THREE.Vector3(-10, 85, 150)); }
        } else if (tau < T.gp) {
          // Lina steps in front of Bolt, thanks him, then kneels and hugs him
          const hugging = tau > T.hug;
          stepTo(lina, L, b.x, b.z - (hugging ? 0.62 : 0.95), toBolt(L), hugging ? 'hug' : 'talk', t, dt, 1.6);
          lina.setFace(hugging ? 'cry' : 'happy');
          if (hugging) {
            for (const l of lina.joints.legs) { l.knee.rotation.x = 1.5; l.hip.rotation.x = -0.9; }   // kneeling down to his height
            lina.rig.position.y = -0.36;
          }
          stepTo(grandpa, Gp, b.x + 1.2, b.z + 0.6, toBolt(Gp), 'idle', t, dt, 1.4);
          grandpa.setFace('happy');
        } else if (tau < T.walk2) {
          // Grandpa wipes away a happy tear, then tells Bolt how proud he is
          stepTo(lina, L, b.x - 0.9, b.z - 0.5, toBolt(L), 'idle', t, dt, 1.4);
          lina.setFace('happy');
          stepTo(grandpa, Gp, b.x + 0.85, b.z - 0.4, toBolt(Gp), tau < T.gp + 2.4 ? 'cry' : 'talk', t, dt, 1.2);
          grandpa.setFace(tau < T.gp + 2.4 ? 'cry' : 'happy');
        } else {
          // all walking home together
          const atHome = tau > T.home && tau < T.walk3;
          stepTo(lina, L, b.x - 1.2, b.z + 0.3, ahead, atHome ? 'wave' : tau > T.night ? 'wave' : 'idle', t, dt, 3.2);
          stepTo(grandpa, Gp, b.x + 1.3, b.z + 1.3, ahead, atHome ? 'point' : 'idle', t, dt, 3.2);
          lina.setFace(tau > T.walk2 && tau < T.walk2 + 2.5 ? 'talk' : 'happy');
          grandpa.setFace(atHome && tau < T.home + 3 ? 'talk' : 'smile');
          if (tau > T.home) { lina.lookAt(null); grandpa.lookAt(null); }
          if (tau > T.night) lina.lookAt(new THREE.Vector3(-10, 85, 150));
        }
      },
    };
  },
];

// ===========================================================================
export function createTravel({ scene, camera, bolt, sun, sunOffset, sfx, fx, look: setLook, hideLevel, restore }) {
  const el = document.getElementById('travel');
  const capEl = document.getElementById('travelCaption');
  const subEl = document.getElementById('travelSub');
  const flash = document.getElementById('flash');
  const picEl = document.getElementById('storyPic'), picImg = picEl.querySelector('img'), picText = picEl.querySelector('p');
  const speechEl = document.getElementById('travelSpeech');
  const PIC_T = 4.2;            // how long the painted storybook page shows before the 3D part
  let pic = 0;                  // = PIC_T when this movie starts with a picture
  let shotIndex = -1, blendT = 1;
  const blendCam = new THREE.Vector3(), blendLook = new THREE.Vector3(), lastLook = new THREE.Vector3();
  let voiceIndex = 0, speechTimer = 0;

  // ---- music and voices (real recordings in /audio) ----
  const music = new Audio();
  music.preload = 'auto';
  let musicVol = 0, musicWant = 0, voice = null;
  function playMusic(name) {
    if (!name) return;
    music.src = `audio/music/${name}.m4a`;
    music.currentTime = 0;
    musicVol = 0; musicWant = 0.55;
    music.volume = 0;
    music.play().catch(() => {});
  }
  function playVoice(file, who, text) {
    if (voice) voice.pause();
    voice = new Audio(`audio/voice/${file}.mp3`);
    voice.volume = sfx.isMuted?.() ? 0 : 1;
    voice.play().catch(() => {});
    speechEl.innerHTML = `<b>${who}:</b> “${text}”`;
    speechEl.classList.add('on');
    speechTimer = 3.2 + text.length * 0.045;
  }
  function updateAudio(dt) {
    const ducked = voice && !voice.paused && !voice.ended ? 0.4 : 1;   // music gets quieter while someone talks
    const target = sfx.isMuted?.() ? 0 : musicWant * ducked;
    musicVol += (target - musicVol) * Math.min(1, dt * 2.5);
    music.volume = Math.max(0, Math.min(1, musicVol));
    if (musicWant === 0 && musicVol < 0.01 && !music.paused) music.pause();
    if (speechTimer > 0) { speechTimer -= dt; if (speechTimer <= 0) speechEl.classList.remove('on'); }
  }

  // a pretend player that the Bolt model copies (so he walks, turns, looks around and waves)
  const actor = { pos: new THREE.Vector3(), vel: new THREE.Vector3(), facing: Math.PI, onGround: true, slideTime: 0, dashTime: 0, pound: null, look: undefined, waving: false };
  let active = false, time = 0, set = null, setRoot = null, onDone = null, partA = null, swapped = false, shake = 0;
  let total = 14, beatIndex = -1, eventIndex = 0, caption = '';
  const s = { b: new THREE.Vector3(), dir: new THREE.Vector3(0, 0, -1), right: new THREE.Vector3(1, 0, 0), cam: new THREE.Vector3(), look: new THREE.Vector3(), t: 0 };
  const prev = new THREE.Vector3();
  const startCam = new THREE.Vector3(), startLook = new THREE.Vector3();

  const ctx = {
    sfx, fx, actor, bolt,
    shake: (v) => { shake = Math.max(shake, v); },
    light: (h, sn) => setLook.light(h, sn),
    sky: (h, top) => setLook.sky(h, top),
    fog: (dark, light, k, near, far) => setLook.fogMix(dark, light, k, near, far),
  };

  function skipKey(e) {
    if (!active || time < 0.5) return;
    if (e.type === 'keydown' && (e.key === 'F' || e.key === 'f')) return;
    finish();
  }
  addEventListener('keydown', skipKey);
  addEventListener('pointerdown', skipKey);

  function removeSet() {
    set?.onEnd?.();          // take off anything the movie put on Bolt (like the ribbon bow)
    if (!setRoot) return;
    scene.remove(setRoot);
    setRoot.traverse((o) => { o.geometry?.dispose(); });
    setRoot = null;
  }

  function setCaption(text) {
    if (text === caption) return;
    caption = text;
    capEl.classList.remove('on');
    void capEl.offsetWidth;          // restart the fade-in
    capEl.textContent = text;
    if (text) capEl.classList.add('on');
  }

  function start(fromLevel, boltPos, goalPos, done) {
    removeSet();
    active = true;
    time = 0;
    swapped = false;
    onDone = done;
    set = null;
    total = 14;
    actor.pos.copy(boltPos);
    actor.onGround = true;
    actor.look = undefined;
    actor.waving = false;
    prev.copy(boltPos);
    partA = {
      from: boltPos.clone(),
      goal: goalPos.clone(),
      to: goalPos.clone().add(V(0, 0, -3)),
      make: SETS[fromLevel] ?? null,   // no movie yet for the newest level: just the walk into the exit
      back: Math.hypot(boltPos.x - goalPos.x, boltPos.z - goalPos.z) > 0.3 ? Math.atan2(boltPos.x - goalPos.x, boltPos.z - goalPos.z) : 0,
    };
    startCam.copy(camera.position);
    camera.getWorldDirection(startLook).multiplyScalar(6).add(camera.position);
    setCaption('');
    subEl.textContent = '';
    pic = 0; shotIndex = -1; blendT = 1; voiceIndex = 0;
    picEl.classList.remove('on');
    speechEl.classList.remove('on');
    actor.mood = undefined;
    el.classList.remove('hidden', 'show');
    requestAnimationFrame(() => el.classList.add('show'));
    sfx.play('whoosh');
  }

  function swapToSet() {
    swapped = true;
    hideLevel(true);
    fx.clear();
    setRoot = new THREE.Group();
    scene.add(setRoot);
    set = partA.make(setRoot, ctx);
    setLook.sky(new THREE.Color(set.sky[0]), set.sky[1] === null ? null : new THREE.Color(set.sky[1]));
    setLook.fog(set.sky[0], set.fog[0], set.fog[1]);
    setLook.light(set.hemi, set.sun);
    if (set.moment) insertMoment(set, set.moment);
    // work out when each beat starts
    let acc = 0, u = 0;
    for (const bt of set.beats) {
      bt.t0 = acc; bt.u0 = u;
      acc += bt.dur ?? bt.pause;
      const to = bt.walk ?? bt.run ?? bt.jump ?? bt.float;
      if (to !== undefined) u = to;
      bt.u1 = u;
    }
    set.length = acc;
    pic = set.picture ? PIC_T : 0;
    total = PART_A + pic + acc + 0.5;
    if (set.picture) {
      picImg.src = `pictures/${set.picture}.webp`;
      picText.textContent = set.pictureText ?? '';
      picEl.classList.add('on');
    }
    playMusic(set.music);
    beatIndex = -1;
    eventIndex = 0;
    actor.pos.copy(set.path.getPointAt(0));
    prev.copy(actor.pos);
    subEl.textContent = set.subCaption ?? '';
  }

  function finish() {
    if (!active) return;
    active = false;
    removeSet();
    set = null;
    actor.look = undefined;
    actor.waving = false;
    actor.mood = undefined;
    actor.hugging = actor.sitting = false;
    musicWant = 0;
    // the movie loop stops now, so fade the music out on a timer
    const fade = setInterval(() => {
      if (active) { clearInterval(fade); return; }      // a new movie already started
      music.volume = Math.max(0, music.volume - 0.05);
      if (music.volume <= 0.01) { music.pause(); musicVol = 0; clearInterval(fade); }
    }, 50);
    if (voice) { voice.pause(); voice = null; }
    picEl.classList.remove('on');
    speechEl.classList.remove('on');
    hideLevel(false);
    restore();
    fx.clear();
    el.classList.remove('show');
    setCaption('');
    setTimeout(() => { if (!active) el.classList.add('hidden'); }, 500);
    flash.style.transition = 'none';
    flash.style.opacity = '1';
    requestAnimationFrame(() => { flash.style.transition = 'opacity 0.8s'; flash.style.opacity = '0'; });
    const cb = onDone;
    onDone = null;
    cb?.();
  }

  // where Bolt is and what he's doing at movie time tau
  function playBeats(tau) {
    const beats = set.beats;
    let i = beats.length - 1;
    while (i > 0 && beats[i].t0 > tau) i--;
    const bt = beats[i];
    const k = Math.min(1, Math.max(0, (tau - bt.t0) / (bt.dur ?? bt.pause)));
    if (i !== beatIndex) {        // a new beat starts
      const was = beats[beatIndex];
      beatIndex = i;
      if (was && (was.jump !== undefined || was.float !== undefined)) {   // landing
        bolt.squash(0.72);
        fx.dust(actor.pos.clone(), 8, 0xd8ccb4, 2, 0.4);
        sfx.landOn?.(set.surface, true);
      }
      if (bt.jump !== undefined) { sfx.play('jump'); bolt.stretch(1.3); }
      if (bt.startle) { bolt.squash(0.6); sfx.play('bonk'); }
    }
    const u = bt.pause !== undefined ? bt.u0 : lerp(bt.u0, bt.u1, k);
    actor.pos.copy(set.path.getPointAt(Math.min(1, u)));
    actor.onGround = true;
    if (bt.jump !== undefined) { actor.pos.y += 4 * bt.h * k * (1 - k); actor.onGround = false; }
    if (bt.float !== undefined) actor.onGround = false;
    if (bt.startle) actor.pos.y += Math.max(0, Math.sin(Math.min(1, k * 4) * Math.PI)) * 0.35;   // a little jump of fright
    actor.look = bt.look !== undefined ? bt.look * smooth(0, 0.25, k) * (1 - smooth(0.8, 1, k)) : undefined;
    actor.waving = !!bt.wave && k > 0.1 && k < 0.9;
    actor.hugging = !!bt.hug;     // arms wrapped round something precious
    actor.sitting = !!bt.sit;     // sits down (tired, or thinking)
    if (bt.mood) actor.mood = bt.mood;
    return u;
  }

  function update(dt) {
    if (!active) return;
    updateAudio(dt);
    // slow motion: some moments play slower (everything except the music)
    let scale = 1;
    if (set && swapped) {
      const tauNow = time - PART_A - pic;
      for (const [a, b, sc] of set.slowmo ?? []) if (tauNow >= a && tauNow < b) scale = sc;
    }
    time += dt * scale;
    dt *= scale;

    if (time < PART_A) {
      // ---- Part 1: walk into the exit portal ----
      const k = smooth(0, 1.3, time);
      actor.pos.lerpVectors(partA.from, partA.to, k);
      const a = partA.back + 0.15 + time * 0.12;
      s.cam.set(partA.goal.x + Math.sin(a) * 7, partA.goal.y + 3.1, partA.goal.z + Math.cos(a) * 7);
      s.look.set(partA.goal.x, partA.goal.y + 1.5, partA.goal.z);
      const c = smooth(0, 0.7, time);
      camera.position.lerpVectors(startCam, s.cam, c);
      camera.lookAt(s.look.lerp(startLook, 1 - c));
      flash.style.transition = 'none';
      flash.style.opacity = String(smooth(1.1, PART_A, time));
      bolt.group.visible = time < 1.4;
    } else {
      // ---- Part 2: the journey ----
      if (!partA.make) { finish(); return; }
      if (!swapped) swapToSet();
      bolt.group.visible = true;
      const tau = Math.max(0, time - PART_A - pic);
      if (pic && time - PART_A > pic - 0.9) picEl.classList.remove('on');   // the storybook page fades into the 3D scene
      const u = playBeats(tau);
      for (const [at, mood] of set.moods ?? []) if (at <= tau) actor.mood = mood;
      while (set.voices && voiceIndex < set.voices.length && set.voices[voiceIndex][0] <= tau && time - PART_A >= pic) {
        const [, file, who, text] = set.voices[voiceIndex++];
        playVoice(file, who, text);
      }
      while (eventIndex < set.events.length && set.events[eventIndex][0] <= tau) set.events[eventIndex++][1]();
      let cap = '';
      for (const [at, text] of set.captions) if (at <= tau) cap = text;
      setCaption(tau < set.length - 0.2 ? cap : '');
      ctx.tau = tau;
      set.update?.call(set, u, time, actor.pos, ctx, dt);
      // which way the path goes here (for the camera)
      const d = set.path.getTangentAt(Math.min(0.999, Math.max(0.001, u)));
      s.dir.set(d.x, 0, d.z);
      if (s.dir.lengthSq() < 1e-4) s.dir.set(0, 0, -1);
      s.dir.normalize();
      s.right.set(-s.dir.z, 0, s.dir.x);
      s.b.copy(actor.pos);
      s.t = time;
      // the current camera shot
      const shots = set.shots;
      let j = shots.length - 1;
      while (j > 0 && shots[j][0] > tau) j--;
      const end = j + 1 < shots.length ? shots[j + 1][0] : set.length + 0.5;
      shots[j][1](Math.min(1, (tau - shots[j][0]) / (end - shots[j][0])), s);
      // a new shot: glide smoothly from the old camera (unless the shot says cut: true)
      if (j !== shotIndex) {
        if (shotIndex >= 0 && !shots[j][2]?.cut) { blendCam.copy(camera.position); blendLook.copy(lastLook); blendT = 0; }
        shotIndex = j;
      }
      if (blendT < 1) {
        blendT = Math.min(1, blendT + dt / 0.9);
        const bk = smooth(0, 1, blendT);
        s.cam.lerpVectors(blendCam, s.cam, bk);
        s.look.lerpVectors(blendLook, s.look, bk);
      }
      lastLook.copy(s.look);
      // a gentle handheld sway, like a real camera operator
      s.cam.x += Math.sin(time * 0.71) * 0.035; s.cam.y += Math.sin(time * 0.53 + 1) * 0.025;
      if (shake > 0) { shake = Math.max(0, shake - dt); s.cam.x += (Math.random() - 0.5) * shake * 0.35; s.cam.y += (Math.random() - 0.5) * shake * 0.35; }
      camera.position.copy(s.cam);
      camera.lookAt(s.look);
      flash.style.opacity = String(Math.max(1 - smooth(0, 0.5, time - PART_A), smooth(total - PART_A - pic - 0.5, total - PART_A - pic, tau)));
      if (bolt.stepped && actor.onGround) sfx.footstep(set.surface, 4);
    }

    // turn Bolt the way he's moving
    actor.vel.copy(actor.pos).sub(prev).divideScalar(Math.max(dt, 1e-4));
    if (Math.hypot(actor.vel.x, actor.vel.z) > 0.4) actor.facing = Math.atan2(actor.vel.x, actor.vel.z);
    if (actor.onGround) actor.vel.y = 0;
    prev.copy(actor.pos);
    sun.position.copy(actor.pos).add(sunOffset);
    sun.target.position.copy(actor.pos);

    if (time >= total) finish();
  }

  return { ctx, music, start, update, finish, actor, get active() { return active; }, get time() { return time; }, get total() { return total; } };
}
