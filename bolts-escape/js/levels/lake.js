// Level 6: The Sunken Lake — a huge glowing lake deep under the mountain, full of old sunken ruins.
// New dangers: jumping robot fish, sinking lily pads, a basin where the tide rises and falls,
// a boat ride under fallen beams, a giant whirlpool and a fast current.
// New person: Captain Moss, an old turtle ferryman. At the end Bolt finds HALF of the Heart Gear.
//
// Map (Bolt travels toward -z; the lake surface is at y -0.6):
//   A  The shore         y 0      z   3 … -11    Gizmo's shop; ruined pillars out over the water (memory 1)
//   B  Lily pad path     y 0      z -11 … -47    lily pads sink if you stand still, fish leap across
//   C  Tide basin        y 0.2/1.6 z -47 … -88   low stones (covered at high tide) and two high ruins (memory 2)
//   D  Boat ride         y -0.2   z -88 … -153   jump the fallen beams and the leaping fish (memory 3 above the boat)
//   E  The whirlpool     y 0      z -153 … -186  ride the floating planks round the whirlpool (memory 4 in the middle)
//   F  The current       y 0.2    z -186 … -224  a fast current pushes you sideways; lily pads and fish
//   H1 Sunken plaza      y 3      z -224 … -240  old ruins; Lina's carving; a waterfall on the right hides a secret ledge
//   H2 Twin whirlpools   y 0      z -240 … -265  lily pads between two whirlpools, fish;
//                                                CHALLENGE fast-sinking lily pads out to the right (10 gears)
//   H3 Second tide basin y 0.2/1.6 z -267 … -305 low stones and high ruins; an old aqueduct SHORTCUT on the left
//   G  Sunken shrine     y 3      z -306 … -322  Captain Moss, half of the Heart Gear, and the exit
import * as THREE from 'three';
import { makeWorld, mats, seeded } from './common.js';
import { rocks } from '../nature.js';
import { waterNormals } from '../textures.js';
import { TrackBeam, CART_FLOOR } from '../caves.js';
import { JumpFish, LilyPad, Tide, Whirlpool, Current, Boat, HeartGearHalf } from '../lake.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const WATER = -0.6;
const FZ = -82;   // the shrine was moved this far back to make room for the new part H

export function buildLake(root) {
  const { world, kit } = makeWorld(root, {
    label: 'Level 6: Sunken Lake',
    name: 'Level 6: The Sunken Lake',
    subtitle: 'Find the Heart Gear',
    spawn: V(0, 0, 1),
    killY: -1.0,
    water: WATER,
    parTime: 780,
    sky: 0x0a1a24,
    skyTop: null,
    envLight: 0.2,
    hemi: 0.75,
    sun: 0.9,
    fogNear: 16,
    fogFar: 70,
    lamp: 5,
    surface: 'stone',
    ambience: 'lake',
    reverb: [0.5, 3],
    motes: { rate: 6, color: 0x9ff4e0, glow: true },
    dustLight: 0.5,
    introToast: 'The Sunken Lake… the water glows in the dark.',
    completeTitle: 'Sunken Lake complete!',
    completeText: 'Bolt has half of the Heart Gear! Lina has the other half, and she\'s gone home to face the Stone Guardian. Next: Level 7, the Mountain Keep. The last level!',
    memories: [
      {
        title: 'Skipping Stones',
        text: 'A sunny lake, long ago. Lina and Grandpa skip stones across the water: one, two, three… seven skips! ' +
          '"Did you see, Bolt?!" Grandpa smiles, but his eyes are sad. "When I was young, I built a giant to guard this valley," he says. ' +
          '"I gave it a heart that was too strong. One day it might wake up, and I\'m too old to stop it now."',
      },
      {
        title: 'The Ferryman',
        text: 'Dark water, glowing softly. Lina sits on the shell of a huge old turtle in a captain\'s hat, holding up her lantern. ' +
          'The turtle hums an old sea song as he paddles. "You\'re very brave for someone so small," he rumbles. ' +
          'Lina hugs her knees. "I\'m not brave. I just have to be."',
      },
      {
        title: 'Two Halves',
        text: 'A shrine under the lake, sparkling with water light. Lina lifts the glowing Heart Gear from its stand… and CRACK! ' +
          'It breaks in two in her hands. She gasps. Then she takes a deep breath. "Okay. One half for me," she whispers, ' +
          'and puts the other half carefully back. "And one half for Bolt. We\'ll fix it together."',
      },
      {
        title: 'See You at Home',
        text: 'The long stone stairs that lead up out of the lake. Lina stops at the very top and looks back into the dark. ' +
          'Far, far away, the ground rumbles: the Stone Guardian is waking up. She waves, even though nobody is there to see. ' +
          '"Hurry home, Bolt," she says. "I\'ll be waiting."',
      },
    ],
  });
  const { island, mover, gear, chip, checkpoint, exitArch, shopkeeper, sign, waterfall } = kit;
  const rand = seeded(606);
  const enemies = [];

  // ---------- Materials ----------
  const caveRock = new THREE.MeshStandardMaterial({ color: 0x3a4a52, roughness: 0.95 });
  const ruinStone = new THREE.MeshStandardMaterial({ color: 0x8aa0a0, roughness: 0.9 });
  const algae = new THREE.MeshStandardMaterial({ color: 0x3f7a5a, roughness: 1 });

  // ---------- The lake: glowing water with drifting ripples ----------
  const ripples = waterNormals().clone();
  ripples.repeat.set(50, 50);
  ripples.needsUpdate = true;
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x1a6a78, emissive: 0x0a3a48, emissiveIntensity: 0.7, roughness: 0.1, metalness: 0.25,
    normalMap: ripples, normalScale: new THREE.Vector2(0.4, 0.4),
  });
  const lake = new THREE.Mesh(new THREE.PlaneGeometry(180, 460), waterMat);
  lake.rotation.x = -Math.PI / 2;
  lake.position.set(0, WATER, -150);
  lake.receiveShadow = true;
  root.add(lake);
  world.animated.push((dt, t) => {
    ripples.offset.set(t * 0.01, -t * 0.006);
    waterMat.emissiveIntensity = 0.65 + Math.sin(t * 0.8) * 0.1;
  });
  // glowing things down in the deep water (just for looks)
  const glowMat = new THREE.MeshBasicMaterial({ color: 0x4ff0d0, transparent: true, opacity: 0.35, depthWrite: false });
  for (let i = 0; i < 70; i++) {
    const m = new THREE.Mesh(new THREE.CircleGeometry(0.2 + rand() * 0.5, 10).rotateX(-Math.PI / 2), glowMat);
    m.position.set((rand() - 0.5) * 40, WATER - 0.05 - i * 0.003, 4 - rand() * 250);   // each at its own depth: no flicker where two overlap
    root.add(m);
  }

  // ---------- Helpers ----------
  // a rock slab sticking up out of the water
  function stone(x, top, z, w = 2, d = 2) {
    const s = island(x, top, z, w, d, { style: 'stone', h: top - WATER + 1.2 });
    const weed = new THREE.Mesh(new THREE.BoxGeometry(w + 0.04, 0.25, d + 0.04), algae);
    weed.position.y = WATER - top + 0.05;
    s.group.add(weed);
    return s;
  }
  // an old carved column, maybe broken
  function column(x, y, z, h = 5, r = 0.5, broken = false) {
    // the column and its two caps lean together (a broken one tilts a little)
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.z = broken ? 0.12 : 0;
    const c = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.9, r, h, 10), ruinStone);
    c.position.y = h / 2;
    c.castShadow = true;
    g.add(c);
    for (const k of [0, 1]) {
      const cap = new THREE.Mesh(new THREE.BoxGeometry(r * 2.4, 0.3, r * 2.4), ruinStone);
      cap.position.y = k ? h - 0.15 : 0.15;
      g.add(cap);
    }
    root.add(g);
  }
  // glowing crystals on the cave walls and ruins
  const crystalCols = [0x6ff3e0, 0x8ab0ff, 0xc08aff];
  const crystalMat = crystalCols.map((c) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 1.6, roughness: 0.15 }));
  const crystalGeo = new THREE.OctahedronGeometry(0.5, 0);
  function crystals(x, y, z, n = 4, size = 1, c = 0, light = false) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(crystalGeo, crystalMat[(c + i) % 3]);
      const a = rand() * Math.PI * 2, r = i === 0 ? 0 : 0.2 + rand() * 0.3 * size;
      m.scale.set(0.25 * size, (0.6 + rand() * 0.9) * size, 0.25 * size);
      m.position.set(Math.cos(a) * r, m.scale.y * 0.35, Math.sin(a) * r);
      m.rotation.set((rand() - 0.5) * 0.7, rand() * 3, (rand() - 0.5) * 0.7);
      g.add(m);
    }
    root.add(g);
    let l = null;
    if (light) {
      l = new THREE.PointLight(crystalCols[c], 6, 10, 1.6);
      l.position.set(x, y + 1, z);
      root.add(l);
    }
    return { g, l };
  }

  // ---------- Captain Moss, the turtle ferryman ----------
  function makeCaptainMoss(x, y, z, rot) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = rot;
    g.scale.setScalar(1.3);   // a big old turtle
    const m = (c, r = 0.8, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, ...o });
    const add = (geo, mat, px, py, pz, parent = g) => { const o = new THREE.Mesh(geo, mat); o.position.set(px, py, pz); o.castShadow = true; parent.add(o); return o; };
    const skin = m(0x7aa86a, 0.85), shellMat = m(0x6a5a3a, 0.7), plate = m(0x8a7a4a, 0.75), moss = m(0x4a8a3a, 1), belly = m(0xd8c890, 0.8);
    const body = new THREE.Group(); g.add(body);
    // the big domed shell, with plates and moss growing on top
    const shell = add(new THREE.SphereGeometry(0.85, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2), shellMat, 0, 0.55, 0, body);
    shell.scale.set(1, 0.85, 1.15);
    add(new THREE.CylinderGeometry(0.88, 0.9, 0.14, 24), belly, 0, 0.5, 0, body).scale.set(1, 1, 1.15);   // rim
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const p = add(new THREE.CylinderGeometry(0.22, 0.24, 0.06, 6), plate, Math.cos(a) * 0.48, 0.98, Math.sin(a) * 0.55, body);
      p.rotation.set(Math.sin(a) * 0.6, 0, -Math.cos(a) * 0.6);
    }
    add(new THREE.CylinderGeometry(0.26, 0.28, 0.06, 6), plate, 0, 1.27, 0, body);
    for (let i = 0; i < 9; i++) {   // moss clumps
      const a = rand() * Math.PI * 2, r = rand() * 0.5;
      add(new THREE.IcosahedronGeometry(0.12 + rand() * 0.08, 0), moss, Math.cos(a) * r, 1.2 - r * 0.35, Math.sin(a) * r, body);
    }
    // head with a beak, sleepy eyes and a captain's hat
    const head = new THREE.Group(); head.position.set(0, 0.95, 0.95); body.add(head);
    add(new THREE.CylinderGeometry(0.17, 0.2, 0.4, 12), skin, 0, -0.2, -0.1, head).rotation.x = 0.6;   // neck
    add(new THREE.SphereGeometry(0.3, 18, 14), skin, 0, 0, 0, head).scale.set(1, 0.9, 1.1);
    add(new THREE.ConeGeometry(0.12, 0.18, 8), m(0x5a6a4a, 0.6), 0, -0.05, 0.33, head).rotation.x = Math.PI / 2;   // beak
    for (const s of [-1, 1]) {
      add(new THREE.SphereGeometry(0.07, 10, 8), m(0xffffff, 0.3), s * 0.15, 0.08, 0.23, head);
      add(new THREE.SphereGeometry(0.04, 8, 6), m(0x111111, 0.3), s * 0.15, 0.08, 0.29, head);
      const lid = add(new THREE.SphereGeometry(0.075, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), skin, s * 0.15, 0.09, 0.23, head);   // sleepy eyelids
      lid.rotation.x = 0.5;
    }
    add(new THREE.CylinderGeometry(0.22, 0.24, 0.16, 18), m(0xf4f4f0, 0.5), 0, 0.3, 0, head);          // white hat
    add(new THREE.CylinderGeometry(0.3, 0.3, 0.03, 18), m(0x1a1a2a, 0.4), 0.0, 0.23, 0.06, head);      // black brim
    add(new THREE.CylinderGeometry(0.245, 0.245, 0.05, 18), m(0x1a1a2a, 0.4), 0, 0.25, 0, head);       // hat band
    add(new THREE.SphereGeometry(0.05, 8, 6), m(0xffc93c, 0.3, { metalness: 0.8 }), 0, 0.3, 0.23, head);   // gold anchor badge
    // flippers and a paddle
    const flipL = new THREE.Group(); flipL.position.set(-0.75, 0.5, 0.5); body.add(flipL);
    add(new THREE.SphereGeometry(0.18, 10, 8), skin, -0.15, 0, 0, flipL).scale.set(1.8, 0.4, 0.9);
    const flipR = new THREE.Group(); flipR.position.set(0.75, 0.6, 0.5); body.add(flipR);
    add(new THREE.SphereGeometry(0.18, 10, 8), skin, 0.15, 0, 0, flipR).scale.set(1.8, 0.4, 0.9);
    const paddle = new THREE.Group(); paddle.position.set(0.3, 0, 0.05); flipR.add(paddle);
    add(new THREE.CylinderGeometry(0.04, 0.04, 1.8, 8), mats.trunk, 0, 0.5, 0, paddle);
    add(new THREE.BoxGeometry(0.28, 0.5, 0.05), mats.wood, 0, 1.45, 0, paddle);
    for (const s of [-1, 1]) add(new THREE.SphereGeometry(0.2, 10, 8), skin, s * 0.55, 0.2, -0.5, body).scale.set(1.2, 0.6, 1.2);   // back feet
    root.add(g);
    world.animated.push((dt, t) => {
      head.position.y = 0.95 + Math.sin(t * 1.1) * 0.03;
      head.rotation.y = Math.sin(t * 0.5) * 0.3;
      head.rotation.z = Math.sin(t * 0.8) * 0.06;
      flipL.rotation.z = Math.sin(t * 1.4) * 0.2;
      paddle.rotation.z = Math.sin(t * 0.9) * 0.1;
      body.scale.y = 1 + Math.sin(t * 1.2) * 0.012;   // slow turtle breathing
    });
    world.npcs = [{
      look: head,   // turns to watch Bolt when he comes close
      pos: V(x, y, z),
      name: 'Captain Moss',
      title: 'Captain Moss, the Turtle Ferryman',
      text: '"Ahoy there, little robot! Round, blue eyes… wobbly antenna… you must be Bolt! I ferried your Lina across this very lake. ' +
        'She found the Heart Gear in this shrine, but the poor old thing broke clean in two! She took one half and hurried home, ' +
        'the Stone Guardian is waking up, you see. The other half she left for you. Take it, lad, and get it to her, quick as you can!"',
    }];
  }

  // ======================================================================
  // A  The shore (y 0)
  // ======================================================================
  island(0, 0, -4, 12, 14, { style: 'stone', h: 2 });          // z 3 … -11
  shopkeeper(-4.6, 0, 0.5, Math.PI / 2);
  crystals(4.6, 0, 2, 5, 1.2, 0, true);
  column(-5, 0, -8.5, 4.5, 0.45, true);
  sign(-2.6, 0, -9.6, 'Captain Moss will take you across, Bolt! Meet you on the other side. - Lina', 0.4);
  // memory 1: ruined pillars out over the water on the right (the last one needs a double jump)
  stone(4.6, 1.2, -8, 1.4, 1.4);
  stone(5.8, 2.8, -11.5, 1.4, 1.4);
  stone(5.2, 4.6, -15, 1.4, 1.4);
  chip(5.2, 5.5, -15);

  // ======================================================================
  // B  Lily pad path: pads sink if you stand on them too long; fish leap across the gaps
  // ======================================================================
  for (const [x, z, f] of [[0, -14.5, 0], [1.2, -18, 1], [-0.4, -21.5, 0], [0.8, -31.5, 1], [-0.6, -35, 0], [0.5, -38.5, 1]]) {
    enemies.push(new LilyPad(root, world, x, 0, z, { flower: !!f }));
  }
  stone(0, 0.4, -26, 4, 4);                                     // a broken statue base to rest on
  column(-1.6, 0.4, -27.4, 2.2, 0.35, true);
  island(0, 0, -44, 7, 6, { style: 'stone', h: 2 });            // z -41 … -47; checkpoint 1
  enemies.push(
    new JumpFish(root, V(-5, WATER, -19.75), V(5, WATER, -19.75), { period: 3.2, height: 2.4 }),
    new JumpFish(root, V(5, WATER, -33.2), V(-5, WATER, -33.2), { period: 3.6, phase: 1.5, height: 2.4 }),
    new JumpFish(root, V(-5, WATER, -37), V(5, WATER, -37), { period: 4.2, phase: 0.6, height: 2.4 }),
  );

  // ======================================================================
  // C  Tide basin: the water rises and falls. Low stones are only safe at low tide!
  // ======================================================================
  for (const [x, z] of [[0, -50.5], [1.5, -54], [-0.5, -57.5], [-1.5, -66.5], [0, -70], [1.5, -73.5], [0, -82.5], [-1, -86]]) stone(x, 0.2, z);
  stone(0, 1.6, -62, 3, 3);                                     // high ruin 1 (always dry)
  stone(0, 1.6, -78, 3, 3);                                     // high ruin 2
  column(1.2, 1.6, -63.2, 2.5, 0.3, true);
  column(-1.2, 1.6, -79.2, 3, 0.3);
  // memory 2: a tall ruin to the left of high ruin 2 (double jump)
  stone(-5, 3.4, -78, 1.4, 1.4);
  chip(-5, 4.3, -78);
  enemies.push(new Tide(root, world, -7.5, 7.5, -47, -88, { low: -0.5, high: 0.95, period: 12 }));
  enemies.push(new JumpFish(root, V(6, WATER, -70), V(-6, WATER, -70), { period: 4, phase: 2, height: 2.6 }));
  // the stone walls of the basin, with tide marks
  for (const s of [-1, 1]) {
    for (let z = -48; z > -88; z -= 4) {
      const w = new THREE.Mesh(new THREE.BoxGeometry(1.2, 2.6 + rand() * 1.5, 4.1), ruinStone);
      w.position.set(s * 8.1, 0.4, z - 2);
      w.castShadow = w.receiveShadow = true;
      root.add(w);
      const mark = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.12, 4.12), algae);
      mark.position.set(s * 8.1, 0.95, z - 2);
      root.add(mark);
    }
  }
  island(0, 1.4, -91, 6, 6, { style: 'stone', h: 3 });          // the boat dock, z -88 … -94; checkpoint 2

  // ======================================================================
  // D  Boat ride: hop in the boat, jump the fallen beams and the leaping fish
  // ======================================================================
  const BY = -0.75;   // the boat's "rail" height: its floor is at BY + CART_FLOOR
  const route = [V(0, BY, -95.6), V(0, BY, -100), V(2.5, BY, -110), V(-2.5, BY, -122), V(0, BY, -134), V(0, BY, -145.6)];
  const routeX = (z) => {   // where the boat is (x) when it gets to z
    for (let i = 1; i < route.length; i++) {
      const a = route[i - 1], b = route[i];
      if (z <= a.z && z >= b.z) return a.x + (b.x - a.x) * ((z - a.z) / (b.z - a.z));
    }
    return 0;
  };
  enemies.push(new Boat(root, world, route, 6));
  const floor = BY + CART_FLOOR;
  for (const z of [-104, -116, -128, -140]) enemies.push(new TrackBeam(root, routeX(z), floor + 0.42, z, 3.6, 4));
  for (const z of [-110, -134]) {
    const x = routeX(z);
    enemies.push(new JumpFish(root, V(x - 4, WATER, z), V(x + 4, WATER, z), { trigger: 7.5, height: 1.25, dur: 1.1, warn: 0.5 }));
  }
  // memory 3: floating high above the boat's path (double jump from the boat)
  chip(routeX(-125), 3.5, -125);
  // ruins along the way
  for (const [x, z, h, b] of [[-5, -102, 5, false], [5.5, -113, 3, true], [-6, -119, 6, false], [5, -131, 4, true], [-5.5, -141, 3.5, true]]) column(x, WATER - 1, z, h, 0.55, b);
  crystals(-6, WATER, -108, 5, 1.4, 1, true);
  crystals(6, WATER, -124, 5, 1.4, 0, true);
  crystals(-6, WATER, -138, 5, 1.4, 2, true);
  island(0, 0.4, -150, 6, 6, { style: 'stone', h: 2.5 });       // landing dock, z -147 … -153; checkpoint 3

  // ======================================================================
  // E  The whirlpool: floating planks circle round it. Ride one round to the far side.
  // ======================================================================
  stone(0, 0.2, -156.5);
  const WX = 0, WZ = -167, WR = 5.5, WSPEED = 0.45;
  enemies.push(new Whirlpool(root, WX, WATER, WZ, { r: 8, pull: 3, swirl: 1.4 }));
  for (let i = 0; i < 4; i++) {
    const a0 = (i / 4) * Math.PI * 2;
    const bx = WX + Math.cos(a0) * WR, bz = WZ + Math.sin(a0) * WR;
    const plank = island(bx, 0, bz, 2.6, 2.6, { style: 'raft', h: 0.4 });
    mover(plank, (t) => {
      const a = a0 + t * WSPEED;
      return V(WX + Math.cos(a) * WR - bx, Math.sin(t * 2 + i) * 0.04, WZ + Math.sin(a) * WR - bz);
    });
  }
  // memory 4: a little rock right in the eye of the whirlpool
  stone(WX, 0.3, WZ, 1.6, 1.6);
  chip(WX, 1.2, WZ);
  stone(0, 0.2, -177);
  island(0, 0.4, -183, 6, 6, { style: 'stone', h: 2.5 });       // z -180 … -186; checkpoint 4
  crystals(-5.5, WATER, -160, 4, 1.2, 0, true);
  crystals(5.5, WATER, -175, 4, 1.2, 2, true);

  // ======================================================================
  // F  The current: fast water pushes everything to the right
  // ======================================================================
  enemies.push(new Current(root, -9, 9, -186.5, -212, WATER, { x: 1, z: 0 }, 2.6));
  stone(-1, 0.2, -189.5);
  stone(-2, 0.2, -193);
  stone(-0.5, 0.2, -196.5);
  enemies.push(new LilyPad(root, world, -2, 0, -200, { hold: 0.9 }));
  stone(-0.5, 0.2, -203.5);
  enemies.push(new LilyPad(root, world, -2, 0, -207, { hold: 0.9, flower: true }));
  stone(-1, 0.2, -210.5);
  stone(0, 0.2, -214);
  enemies.push(
    new JumpFish(root, V(5, WATER, -198.3), V(-5, WATER, -198.3), { period: 3.4, height: 2.4 }),
    new JumpFish(root, V(-5, WATER, -205.3), V(5, WATER, -205.3), { period: 3.8, phase: 1.7, height: 2.4 }),
  );
  stone(0, 1.2, -217.5);
  stone(0.8, 2.2, -221);

  // ======================================================================
  // H1  The sunken plaza (NEW)
  // ======================================================================
  island(0, 3, -232, 12, 16, { style: 'stone', h: 4 });         // z -224 … -240
  for (const [x, z, h, b] of [[-5.3, -226, 4.5, true], [-5.3, -238, 5, false], [5.3, -238, 3, true]]) column(x, 3, z, h, 0.45, b);
  crystals(-4, 3, -233, 4, 1, 2, true);
  //     Look-around spot: Lina's carving, and a giant stone turtle half sunk in the lake on the left
  sign(-3.6, 3, -228, 'Carved in the stone: "Moss says this was a city once. Turtles built it!" - L', 0.6);
  {
    const shell = new THREE.Mesh(new THREE.SphereGeometry(7, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2), ruinStone);
    shell.scale.set(1, 0.55, 1.2);
    shell.position.set(-22, WATER - 0.6, -236);
    root.add(shell);
    const head = new THREE.Mesh(new THREE.SphereGeometry(2.2, 18, 14), ruinStone);
    head.scale.set(1, 0.9, 1.3);
    head.position.set(-15, 1.2, -236);
    root.add(head);
    const moss = new THREE.Mesh(new THREE.SphereGeometry(7.05, 24, 10, 0, Math.PI * 2, 0, 0.5), algae);
    moss.scale.set(1, 0.55, 1.2);
    moss.position.copy(shell.position);
    root.add(moss);
    for (const sz of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.35, 10, 8), new THREE.MeshStandardMaterial({ color: 0x5ad0c0, emissive: 0x2aa090, emissiveIntensity: 1.4 }));
      eye.position.set(-13.2, 1.7, -236 + sz * 1.1);
      root.add(eye);
    }
  }
  //     Secret: a waterfall pours down on the right… and there is a ledge hidden behind it!
  waterfall(8.4, 9, -232, 4, WATER, -Math.PI / 2);
  stone(10.2, 3.4, -232, 2.4, 2.4).noGrow = true;
  {
    const cliff = new THREE.Mesh(new THREE.BoxGeometry(3, 12, 10), ruinStone);
    cliff.position.set(13, 3, -232);
    root.add(cliff);
  }

  // ======================================================================
  // H2  Twin whirlpools (NEW): lily pads between two whirlpools
  // ======================================================================
  for (const [x, z, f] of [[0, -243.5, 0], [1.2, -247, 1], [-1, -254, 0], [0.2, -257.5, 1]]) enemies.push(new LilyPad(root, world, x, 0, z, { hold: 1.0, flower: !!f }));
  stone(0, 0.2, -250.5);
  enemies.push(
    new Whirlpool(root, 6.5, WATER, -249, { r: 6, pull: 2.6, swirl: 1.4 }),
    new Whirlpool(root, -6.5, WATER, -255.5, { r: 6, pull: 2.6, swirl: 1.4 }),
    new JumpFish(root, V(-5, WATER, -245.3), V(5, WATER, -245.3), { period: 3.4, phase: 0.8, height: 2.4 }),
    new JumpFish(root, V(5, WATER, -255.75), V(-5, WATER, -255.75), { period: 3.9, phase: 2.2, height: 2.4 }),
  );
  island(0, 0.4, -262.5, 8, 5, { style: 'stone', h: 2.5 });     // rest island, z -260 … -265, x -4 … 4; checkpoint
  //     Challenge (right): lily pads that sink FAST. 10 gears on the far stone!
  for (const [x, z] of [[6.2, -262.5], [9.4, -262.8], [12.6, -263.4], [15.8, -264.2]]) enemies.push(new LilyPad(root, world, x, 0, z, { hold: 0.55 }));
  stone(18.6, 1.4, -266, 2.6, 2.6).noGrow = true;
  for (const [x, top, z] of [[15.4, 0.6, -269.5], [12, 0.4, -270], [8.8, 0.4, -268.5], [6.3, 0.4, -266.2]]) stone(x, top, z, 1.4, 1.4).noGrow = true;   // the way back
  sign(3, 0.4, -260.6, 'CHALLENGE! These lily pads sink FAST. 10 gears on the far stone!', -0.5);
  crystals(19.5, 1.4, -267, 3, 0.8, 1, true);

  // ======================================================================
  // H3  Second tide basin (NEW), with an old aqueduct along the left
  // ======================================================================
  for (const [x, z] of [[0, -268.5], [1.3, -272], [-1, -281], [0.5, -284.5], [-0.5, -293.5], [0.8, -297]]) stone(x, 0.2, z);
  stone(0, 1.6, -276.5, 3, 3);                                  // high ruin 3
  stone(0, 1.6, -289, 3, 3);                                    // high ruin 4
  column(-1.1, 1.6, -277.6, 2.4, 0.3, true);
  column(1.1, 1.6, -290.1, 2.8, 0.3);
  enemies.push(new Tide(root, world, -7.5, 7.5, -267.5, -299, { low: -0.5, high: 0.95, period: 11 }));
  enemies.push(new JumpFish(root, V(6, WATER, -280.5), V(-6, WATER, -280.5), { period: 3.8, phase: 1, height: 2.6 }));
  //     Shortcut: climb onto the old aqueduct on the left and run along the top, high above the tide
  stone(-5.6, 1.8, -264.5, 1.4, 1.4).noGrow = true;
  stone(-5.6, 3, -282, 1, 30).noGrow = true;                     // z -267 … -297
  for (let z = -269; z >= -295; z -= 5.2) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.9, 3.4, 0.9), ruinStone);
    leg.position.set(-5.6, 0.9, z);
    root.add(leg);
  }
  for (const s of [-1, 1]) {   // tide-marked basin walls
    for (let z = -268; z > -299; z -= 4) {
      const w = new THREE.Mesh(new THREE.BoxGeometry(1.2, 2.6 + rand() * 1.5, 4.1), ruinStone);
      w.position.set(s * 8.1 + (s < 0 ? -0.6 : 0), 0.4, z - 2);
      w.castShadow = w.receiveShadow = true;
      root.add(w);
    }
  }
  island(0, 1.4, -302, 6, 6, { style: 'stone', h: 3 });          // z -299 … -305; checkpoint

  // ======================================================================
  // G  The sunken shrine (y 3): Captain Moss, half of the Heart Gear, the exit
  // ======================================================================
  island(0, 3, -232 + FZ, 12, 16, { style: 'stone', h: 4 });    // z -306 … -322
  makeCaptainMoss(-3, 3, -229.5 + FZ, 0.5);
  enemies.push(new HeartGearHalf(root, world, 0, 3, -234 + FZ));
  exitArch(0, 3, -238.5 + FZ);
  for (const [x, z, h, b] of [[-5.3, -226, 5, false], [5.3, -226, 5, false], [-5.3, -233, 4, true], [5.3, -233, 5, false], [-5.3, -239, 5, false], [5.3, -239, 3.5, true]]) column(x, 3, z + FZ, h, 0.45, b);
  crystals(4, 3, -229 + FZ, 5, 1.2, 1, true);
  crystals(-4.5, 3, -237 + FZ, 4, 1, 0);
  // Captain Moss's ferry raft, tied up by the shrine
  const raft = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.3, 3), mats.wood);
  raft.position.set(-7.5, WATER + 0.1, -228 + FZ);
  root.add(raft);
  world.animated.push((dt, t) => { raft.rotation.z = Math.sin(t * 1.3) * 0.04; raft.position.y = WATER + 0.1 + Math.sin(t * 1.7) * 0.04; });

  world.enemies.push(...enemies);

  // ---------- Checkpoints ----------
  checkpoint(0, 0, -42.5, -2.4);
  checkpoint(0, 1.4, -89.5, -2.4);
  checkpoint(0, 0.4, -148.5, -2.4);
  checkpoint(0, 0.4, -181.5, -2.4);
  checkpoint(0, 3, -225.5, -2.4);
  checkpoint(0, 0.4, -261, -2.8);
  checkpoint(0, 1.4, -300.5, -2.4);
  checkpoint(0, 3, -225.5 + FZ, 2.4);   // flag on the right, so it doesn't hide Captain Moss

  // ---------- Gears ----------
  const gearSpots = [
    // A
    [0, 1, -2], [-2, 1, -6], [2, 1, -6], [4.6, 2.2, -8], [5.8, 3.8, -11.5],
    // B
    [0, 1, -14.5], [1.2, 1, -18], [-0.4, 1, -21.5], [0, 1.4, -26], [0.8, 1, -31.5], [-0.6, 1, -35], [0.5, 1, -38.5],
    // C
    [0, 1.2, -50.5], [1.5, 1.2, -54], [-0.5, 1.2, -57.5], [0, 2.6, -62], [-1.5, 1.2, -66.5], [0, 1.2, -70], [1.5, 1.2, -73.5],
    [0, 2.6, -78], [-3, 3.5, -78], [0, 1.2, -82.5], [-1, 1.2, -86],
    // D (above the boat: jump for them)
    [0, 1.2, -100], [routeX(-104), 1.8, -104], [routeX(-110), 0.8, -110], [routeX(-116), 1.8, -116], [routeX(-128), 1.8, -128],
    [routeX(-134), 0.8, -134], [routeX(-140), 1.8, -140],
    // E
    [0, 1.2, -156.5], [0, 1.2, -161.5], [0, 1.2, -172.5], [-3, 2, -167], [3, 2, -167], [0, 1.2, -177],
    // F
    [-1, 1.2, -189.5], [-2, 1.2, -193], [-0.5, 1.2, -196.5], [-2, 1, -200], [-0.5, 1.2, -203.5], [-2, 1, -207], [-1, 1.2, -210.5],
    [0, 2.2, -217.5], [0.8, 3.2, -221],
    // H (NEW)
    [0, 4, -227], [-2, 4, -232], [2, 4, -236],
    [9.6, 4.4, -231.4], [10.8, 4.4, -231.4], [9.6, 4.4, -232.6], [10.8, 4.4, -232.6], [10.2, 5.4, -232],
    [0, 1, -243.5], [1.2, 1, -247], [0, 1.2, -250.5], [-1, 1, -254], [0.2, 1, -257.5], [0, 1.4, -262.5],
    [6.2, 1, -262.5], [9.4, 1, -262.8], [12.6, 1, -263.4],
    [17.8, 2.4, -265.2], [18.6, 2.4, -265.2], [19.4, 2.4, -265.2], [17.8, 2.4, -266], [19.4, 2.4, -266],
    [17.8, 2.4, -266.8], [18.6, 2.4, -266.8], [19.4, 2.4, -266.8], [18.6, 3.4, -266], [18.6, 2.4, -266],
    [0, 1.2, -268.5], [1.3, 1.2, -272], [0, 2.6, -276.5], [-1, 1.2, -281], [0.5, 1.2, -284.5], [0, 2.6, -289], [-0.5, 1.2, -293.5], [0.8, 1.2, -297],
    [-5.6, 4, -270], [-5.6, 4, -276], [-5.6, 4, -282], [-5.6, 4, -288], [-5.6, 4, -294],
    // G
    [-2, 4, -227 + FZ], [2, 4, -227 + FZ], [3, 4, -232 + FZ], [-3, 4, -235 + FZ], [2, 4, -236.5 + FZ],
  ];
  for (const [x, y, z] of gearSpots) gear(x, y, z);

  // ---------- Hints ----------
  world.hints = [
    { z: 99, text: 'The Sunken Lake. Find Captain Moss, the turtle ferryman!' },
    { z: -10.5, text: 'Lily pads sink if you stand still on them. Keep hopping! Watch for fish!' },
    { z: -47.5, text: 'Tide basin! When the water rises, get onto the HIGH stones and wait.' },
    { z: -88.5, text: 'Hop in the boat! Jump over the beams and the leaping fish.' },
    { z: -153.5, text: 'A whirlpool! Ride a floating plank round to the far side. Don\'t fall in!' },
    { z: -186, text: 'A fast current pushes you to the right. Aim left when you jump!' },
    { z: -223.5, text: 'An old sunken city! Look around… what is behind that waterfall?' },
    { z: -240.5, text: 'Two whirlpools! They pull you in while you are in the air. Short hops!' },
    { z: -265.6, text: 'Another tide basin! High ruins… or the old aqueduct on the left.' },
    { z: -223.5 + FZ, text: 'The sunken shrine! Talk to Captain Moss.' },
  ];

  // ---------- The great cave around the lake ----------
  const list = [];
  for (let z = 8; z > -332; z -= 3) {
    for (const s of [-1, 1]) {
      for (let k = 0; k < 3; k++) list.push([s * (14 + rand() * 6 + k * 3), -2 + k * 5 + rand() * 3, z - rand() * 3, 2.5 + rand() * 3]);
    }
    list.push([(rand() - 0.5) * 30, 16 + rand() * 4, z, 3.5 + rand() * 3]);   // the ceiling, high above
  }
  list.push([0, 4, 10, 6], [-6, 5, 9, 5], [6, 5, 9, 5], [0, 6, -328, 7], [-7, 8, -327, 6], [7, 8, -327, 6]);
  rocks(root, caveRock, list);
  const wallCrystals = [];
  for (let i = 0; i < 55; i++) {
    const s = rand() < 0.5 ? -1 : 1;
    wallCrystals.push({ s, ...crystals(s * (13 + rand() * 4), -1 + rand() * 9, 4 - rand() * 325, 3 + Math.floor(rand() * 3), 0.8 + rand() * 1, i % 3, i % 5 === 0) });
  }
  // Those were dropped at random spots, so some hung in mid-air. Now each one settles onto the rock below it,
  // or else onto the cave wall beside it (pointing out of the wall). Nothing near at all: it's left out.
  root.updateMatrixWorld(true);
  const crystalSet = new Set(wallCrystals.flatMap(({ g }) => g.children));
  const surfaces = [];
  // (not gears, chips, enemies or moving platforms: a crystal must sit on real, still rock)
  const notGround = new Set();
  const skipAll = (o) => o?.traverse?.((c) => notGround.add(c));
  for (const g of world.gears) skipAll(g.mesh);
  for (const c of world.chips ?? []) skipAll(c.mesh);
  for (const u of world.upgrades ?? []) skipAll(u.mesh);
  for (const e of world.enemies ?? []) { skipAll(e.mesh); skipAll(e.group); }
  for (const e of enemies) { skipAll(e.mesh); skipAll(e.group); }
  for (const m of world.movers ?? []) skipAll(m.solid.group);
  root.traverse((o) => { if (o.isMesh && o !== lake && !crystalSet.has(o) && !notGround.has(o) && !(o.material?.transparent)) surfaces.push(o); });
  const ray = new THREE.Raycaster();
  const firstHit = (from, dir, far) => { ray.set(from, dir); ray.far = far; return ray.intersectObjects(surfaces, false)[0]; };
  for (const { g, l, s } of wallCrystals) {
    const p = g.position, was = p.clone();
    const down = firstHit(new THREE.Vector3(p.x, p.y + 1, p.z), new THREE.Vector3(0, -1, 0), 4);
    const side = !down && firstHit(new THREE.Vector3(p.x - s * 1.5, p.y + 0.3, p.z), new THREE.Vector3(s, 0, 0), 6);
    if (down) p.y = down.point.y - 0.05;
    else if (side) { p.x = side.point.x + s * 0.25; p.y += 0.3; g.rotation.z = s * 1.2; }
    else { g.visible = false; if (l) l.intensity = 0; continue; }
    if (l) l.position.add(p.clone().sub(was));
  }

  return world;
}
