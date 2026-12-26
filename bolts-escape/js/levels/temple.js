// Level 2: Temple Halls — inside the temple. Torch-lit halls, dart-spitting stone heads, spike floors,
// a giant chamber over a dark pit, falling blocks and armored Stone Beetles.
// Hidden: the Ground Pound and Dash upgrade chips, and 3 memory chips (one needs Dash, one needs Ground Pound).
//
// Map (Bolt walks toward -z):
//   A  Entrance hall      z   4 … -16   spikes; side room on the right (Ground Pound upgrade)
//   B  Dart corridor      z -16 … -34   dart heads; high alcove on the right (memory 1)
//   C  Great chamber      z -34 … -79   platforms over the pit; side path left (Dash upgrade),
//                                       far platform right (memory 2, needs Dash)
//   D  Falling-block hall z -79 … -99
//   N1 Fire corridor      z -99 … -123  rows of fire vents that blast in a wave, a dart head
//   N2 Crumbling chamber  z -123 … -161 crumbling slabs over the pit, a fire platform, a slider, a Stone Beetle;
//                                       far left platform (memory 4, needs Dash or a double jump)
//   N3 Fire-and-block hall z -161 … -199 falling blocks with fire vents in between
//   L1 Pillar hall        z -199 … -229 a wide hall: spikes, fire vents, Stone Beetles, Lina's chalk message,
//                                       a cracked tile → hidden gear room (ground pound)
//   L2 The pit bridge     z -229 … -264 crumbling slabs + a slider; high-ledge SHORTCUT on the left (dash),
//                                       CHALLENGE fire pillars on the right (10 gears)
//   L3 Dart gauntlet      z -264 … -299 dart heads on both walls and falling blocks
//   E  Final hall         z -299 … -318 spikes, Stone Beetles, exit; cracked floor → secret room (memory 3)
import * as THREE from 'three';
import { makeWorld, mats, seeded } from './common.js';
import { rocks, vines, cobweb, brokenStatue } from '../nature.js';
import { Beetle } from '../enemies.js';
import { DartHead, Spikes, FallingBlock, CrumbleSlab } from '../traps.js';
import { FlameJet } from '../hazards.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

const flameMat = new THREE.MeshStandardMaterial({ color: 0xff8a2a, emissive: 0xff5a10, emissiveIntensity: 2.4, transparent: true, opacity: 0.92 });
const ironMat = new THREE.MeshStandardMaterial({ color: 0x2b2622, roughness: 0.6, metalness: 0.5 });

export function buildTemple(root) {
  const { world, kit } = makeWorld(root, {
    label: 'Level 2: Temple Halls',
    name: 'Level 2: Temple Halls',
    subtitle: 'Find a way through the torch-lit halls',
    spawn: V(0, 0, 1.5),
    killY: -5,
    parTime: 560,
    sky: 0x120d09,
    skyTop: null,
    envLight: 0.12,
    surface: 'temple',
    ambience: 'temple',
    reverb: [0.5, 2.8],            // big stone halls: lots of echo
    motes: { rate: 9, color: 0xffb878, glow: true },   // dust glittering in the torchlight
    dustLight: 0.45,
    fogNear: 14,
    fogFar: 62,
    hemi: 0.55,
    sun: 0.8,
    introToast: 'The doors slam shut behind you. Only one way now: deeper.',
    completeTitle: 'Temple Halls complete!',
    completeText: 'A spiral staircase winds up into the light… Next: Level 3, The Crumbling Tower!',
    memories: [
      {
        title: 'The Guardian',
        text: 'A great hall full of people carving stone. In the middle stands a giant made of rock, with a glowing heart. ' +
          '"The Stone Guardian will protect our temple forever," an old man says proudly. The girl frowns. ' +
          '"But Grandpa… it can\'t tell friends from enemies. What if it wakes up angry?"',
      },
      {
        title: 'The Tower',
        text: 'Bolt\'s eyes are almost closed, but he can still hear. Footsteps. The girl\'s voice, shaking: ' +
          '"Everyone escaped up the tower. I have to go too." A gentle tap on his shell. ' +
          '"I\'ll wait for you at the very top, Bolt. No matter how long it takes."',
      },
      {
        title: 'The Heart Key',
        text: 'Deep inside Bolt\'s round shell, something glows: a tiny golden gear. The girl touches it carefully. ' +
          '"This is the Heart Key. It\'s the only thing that can put the Guardian back to sleep. ' +
          'That\'s why I built you, Bolt. You\'re small, you\'re fast… and you never give up."',
      },
      {
        title: 'Hide and Seek',
        text: 'A dark corridor, lit by fire. The girl is pressed flat against the wall, holding her breath, as huge stone feet ' +
          'thunder past. When it is quiet again, she pulls out a piece of chalk and writes on the wall in big letters: ' +
          '"BOLT — I\'M OK. GO UP!" Then she runs.',
      },
    ],
  });
  const { island, mover, gear, chip, checkpoint, exitArch, crackedFloor, upgrade, shopkeeper, sign } = kit;
  const FZ = -200;   // the final hall was moved this far back to make room for the new middle halls

  // ---------- Building helpers ----------
  // A stone wall from (x1, z1) to (x2, z2), from height y0 to y1. Bolt can't walk through it,
  // and the camera won't go through it either.
  function wall(x1, z1, x2, z2, y0 = 0, y1 = 5) {
    const minX = Math.min(x1, x2), maxX = Math.max(x1, x2), minZ = Math.min(z1, z2), maxZ = Math.max(z1, z2);
    const m = new THREE.Mesh(new THREE.BoxGeometry(maxX - minX, y1 - y0, maxZ - minZ), mats.templeWall);
    m.position.set((minX + maxX) / 2, (y0 + y1) / 2, (minZ + maxZ) / 2);
    m.castShadow = true;
    m.receiveShadow = true;
    root.add(m);
    world.solids.push({ min: V(minX, y0, minZ), max: V(maxX, y1, maxZ), delta: V(0, 0, 0) });
    world.camBlockers.push(m);
    walls.push({ minX, maxX, minZ, maxZ, y0, y1 });
    return m;
  }
  const walls = [];

  // A torch on a wall: a flickering flame with real orange light
  function torch(x, y, z, light = true) {
    const g = new THREE.Group();
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.04, 0.55, 6), ironMat);
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.08, 0.16, 8), ironMat);
    cup.position.y = 0.3;
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.38, 7), flameMat);
    flame.position.y = 0.54;
    g.add(stick, cup, flame);
    g.position.set(x, y, z);
    world.fires.push(V(x, y + 0.6, z));
    root.add(g);
    let l = null;
    if (light) {
      l = new THREE.PointLight(0xff9440, 14, 13, 1.6);
      l.position.set(x, y + 0.7, z);
      root.add(l);
    }
    const seed = x * 3.1 + z * 1.7;
    world.animated.push((dt, t) => {
      const f = 0.85 + Math.sin(t * 13 + seed) * 0.08 + Math.sin(t * 29 + seed * 2) * 0.06;
      flame.scale.set(1, f * 1.1, 1);
      if (l) l.intensity = 14 * f;
    });
  }

  // A fire bowl standing on a platform
  function brazier(x, y, z, light = true) {
    const g = new THREE.Group();
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, 0.8, 6), ironMat);
    leg.position.y = 0.4;
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.18, 0.25, 10), ironMat);
    bowl.position.y = 0.9;
    const fire = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.6, 7), flameMat);
    fire.position.y = 1.3;
    g.add(leg, bowl, fire);
    g.position.set(x, y, z);
    world.fires.push(V(x, y + 1.4, z), V(x, y + 1.4, z));
    g.traverse((m) => { if (m.isMesh && m !== fire) m.castShadow = true; });
    root.add(g);
    let l = null;
    if (light) {
      l = new THREE.PointLight(0xff9440, 24, 16, 1.6);
      l.position.set(x, y + 1.6, z);
      root.add(l);
    }
    world.animated.push((dt, t) => {
      const f = 0.85 + Math.sin(t * 11 + x) * 0.09 + Math.sin(t * 23 + z) * 0.06;
      fire.scale.set(1, f * 1.15, 1);
      if (l) l.intensity = 24 * f;
    });
  }

  // A tall stone column (decoration)
  function column(x, z, y0, y1, r = 0.8) {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.1, y1 - y0, 10), mats.templeWall);
    c.position.set(x, (y0 + y1) / 2, z);
    c.receiveShadow = true;
    root.add(c);
  }

  // ======================================================================
  // A  Entrance hall
  // ======================================================================
  island(0, 0, -6, 10, 20, { style: 'temple', h: 2 });
  wall(-5.5, 4.5, -5, -16.5);
  wall(5, 4.5, 5.5, -12);
  shopkeeper(-3.9, 0, 1, Math.PI / 2);   // Gizmo followed you in! (left of the entrance)
  wall(-5.5, 4.5, 5.5, 4);
  wall(-5.5, -16, -2.5, -16.5);
  wall(2.5, -16, 10.5, -16.5);
  // Side room on the right (secret: Ground Pound upgrade on a pedestal)
  island(7.5, 0, -14, 5, 4, { style: 'temple', h: 2 });
  wall(10, -11.5, 10.5, -16.5);
  wall(5.5, -11.5, 10.5, -12);
  island(8.5, 1.6, -14.5, 1.2, 1.2, { style: 'temple', h: 1.6 });
  upgrade(8.5, 2.5, -14.5, 'pound');
  torch(-4.85, 2.4, 0);
  torch(4.85, 2.4, 0, false);
  torch(-4.85, 2.4, -9, false);
  torch(4.85, 2.4, -8.5);
  torch(9.85, 2.4, -14);

  // ======================================================================
  // B  Dart corridor
  // ======================================================================
  island(0, 0, -25, 5, 18, { style: 'temple', h: 2 });
  wall(-3, -16, -2.5, -34);
  wall(2.5, -16, 3, -27.5);
  wall(2.5, -30.5, 3, -34);
  // High alcove on the right (secret: memory 1) — double jump up
  island(3.75, 2.8, -29, 2.5, 3, { style: 'temple', h: 2.8 });
  wall(5, -27, 5.5, -31);
  wall(3, -27, 5, -27.5);
  wall(3, -30.5, 5, -31);
  chip(3.9, 3.6, -29);
  torch(-2.35, 2.6, -18);
  torch(2.35, 2.6, -22, false);
  torch(-2.35, 2.6, -30.5);
  torch(4.85, 3.6, -29, false);

  // ======================================================================
  // C  The great chamber over the pit
  // ======================================================================
  island(0, 0, -37, 6, 6, { style: 'temple', h: 3 });           // L0 landing (checkpoint 1)
  island(0, 0, -44, 3, 3, { style: 'temple', h: 1.5 });         // P1
  const p2 = island(0, 0, -50, 3, 3, { style: 'temple', h: 1 }); // P2 slides side to side
  mover(p2, (t) => V(Math.sin(t * 0.8) * 3, 0, 0));
  island(0, 0.8, -56, 3.5, 3.5, { style: 'temple', h: 1.5 });   // P3
  island(0, 0.8, -63, 7, 6, { style: 'temple', h: 3 });         // P4 (checkpoint 2)
  island(0, 1.6, -69.5, 3, 3, { style: 'temple', h: 1.5 });     // P5
  island(0, 1.6, -76, 8, 6, { style: 'temple', h: 3 });         // P6 (Stone Beetle)
  // Left side path (secret: Dash upgrade)
  island(-7, 0.8, -63, 2.5, 2.5, { style: 'temple', h: 1.5 });
  island(-10.5, 2, -67, 2.5, 2.5, { style: 'temple', h: 1.5 });
  upgrade(-10.5, 2.9, -67, 'dash');
  // Far right platform (secret: memory 2) — too far for a double jump, you need to DASH
  island(12.5, 0.8, -62, 2.5, 2.5, { style: 'temple', h: 1.5 });
  chip(12.5, 1.6, -62);

  // Chamber walls, huge columns and the dark pit far below
  wall(-14.5, -34, -14, -80, -12, 12);
  wall(14, -34, 14.5, -80, -12, 12);
  wall(-14.5, -33.5, -3, -34, -12, 12);
  wall(3, -33.5, 14.5, -34, -12, 12);
  wall(-14.5, -79.5, -3, -80, -12, 12);
  wall(3, -79.5, 14.5, -80, -12, 12);
  wall(-3, -79.5, 3, -80, 7, 12);   // stone above the doorway, so the Guardian's face is carved into a real wall
  const pit = new THREE.Mesh(new THREE.PlaneGeometry(30, 50), mats.darkStone);
  pit.rotation.x = -Math.PI / 2;
  pit.position.set(0, -12, -57);
  root.add(pit);
  for (const [x, z] of [[-9, -42], [9, -45], [-9.5, -54], [7, -70], [-6, -74], [10, -52]]) column(x, z, -12, 9, 0.9);
  // The Guardian's face carved into the far wall, glowing eyes watching you
  const face = new THREE.Group();
  const brow = new THREE.Mesh(new THREE.BoxGeometry(9, 1.2, 0.8), mats.templeStone);
  brow.position.y = 1.6;
  const nose = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.6, 1), mats.templeStone);
  const mouth = new THREE.Mesh(new THREE.BoxGeometry(5, 0.7, 0.6), mats.darkStone);
  mouth.position.y = -2.1;
  face.add(brow, nose, mouth);
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x9ff8ff, emissive: 0x36e0ff, emissiveIntensity: 2 });
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.BoxGeometry(2, 0.6, 0.3), eyeMat);
    eye.position.set(s * 2.4, 0.7, 0.3);
    face.add(eye);
  }
  face.position.set(0, 9.5, -79.2);
  root.add(face);
  world.animated.push((dt, t) => { eyeMat.emissiveIntensity = 1.6 + Math.sin(t * 0.8) * 0.8; });
  brazier(-2.3, 0, -35.2);
  brazier(2.3, 0, -35.2, false);
  brazier(-3, 0.8, -60.6);
  brazier(3, 0.8, -60.6, false);
  brazier(-3.4, 1.6, -78.4);
  brazier(3.4, 1.6, -78.4, false);
  brazier(-11.4, 2, -67.9);
  brazier(13.4, 0.8, -62.9);

  // ======================================================================
  // D  Falling-block hall
  // ======================================================================
  island(0, 1.6, -89, 6, 20, { style: 'temple', h: 3 });
  wall(-3.5, -79.5, -3, -99, -1.4, 6.6);
  wall(3, -79.5, 3.5, -99, -1.4, 6.6);
  torch(-2.85, 3.6, -84);
  torch(2.85, 3.6, -91, false);
  torch(-2.85, 3.6, -96);

  // ======================================================================
  // N1  Fire corridor (NEW)
  // ======================================================================
  island(0, 1.6, -111, 6, 24, { style: 'temple', h: 3 });           // z -99 … -123
  wall(-3.5, -99, -3, -123, -1.4, 6.6);
  wall(3, -99, 3.5, -123, -1.4, 6.6);
  torch(-2.85, 3.6, -101);
  torch(2.85, 3.6, -110.5, false);
  torch(-2.85, 3.6, -120);
  sign(2.2, 1.6, -100.2, 'Fire vents! Wait for the smoke, then the fire, then GO! - L', -0.5);

  // ======================================================================
  // N2  Crumbling chamber over the pit (NEW)
  // ======================================================================
  island(0, 1.6, -126, 6, 6, { style: 'temple', h: 3 });            // landing, z -123 … -129; checkpoint 4
  island(0, 1.6, -144, 3, 3, { style: 'temple', h: 1.5 });          // the fire platform
  const n2slide = island(0, 1.6, -149.5, 2.5, 2.5, { style: 'temple', h: 1 });
  mover(n2slide, (t) => V(Math.sin(t * 0.9) * 3, 0, 0));
  island(0, 1.6, -157.5, 7, 7, { style: 'temple', h: 3 });          // z -154 … -161 (Stone Beetle)
  // far left platform (secret: memory 4) — needs a DASH from the fire platform
  island(-8.5, 1.6, -144, 2.5, 2.5, { style: 'temple', h: 1.5 });
  chip(-8.5, 2.5, -144);
  brazier(-9.3, 1.6, -145, false);
  wall(-14.5, -123, -14, -161, -12, 12);
  wall(14, -123, 14.5, -161, -12, 12);
  wall(-14.5, -122.5, -3, -123, -12, 12);
  wall(3, -122.5, 14.5, -123, -12, 12);
  wall(-14.5, -160.5, -3, -161, -12, 12);
  wall(3, -160.5, 14.5, -161, -12, 12);
  const pit2 = new THREE.Mesh(new THREE.PlaneGeometry(30, 40), mats.darkStone);
  pit2.rotation.x = -Math.PI / 2;
  pit2.position.set(0, -12, -142);
  root.add(pit2);
  for (const [x, z] of [[-8, -130], [9, -134], [-9.5, -152], [8, -155], [10, -146]]) column(x, z, -12, 9, 0.9);
  brazier(-2.3, 1.6, -124.2);
  brazier(2.3, 1.6, -124.2, false);
  brazier(-3, 1.6, -159.5);
  brazier(3, 1.6, -159.5, false);

  // ======================================================================
  // N3  Fire-and-falling-block hall (NEW)
  // ======================================================================
  island(0, 1.6, -180, 6, 38, { style: 'temple', h: 3 });           // z -161 … -199
  wall(-3.5, -161, -3, -199, -1.4, 6.6);
  wall(3, -161, 3.5, -199, -1.4, 6.6);
  torch(-2.85, 3.6, -164);
  torch(2.85, 3.6, -174, false);
  torch(-2.85, 3.6, -184);
  torch(2.85, 3.6, -194, false);

  // ======================================================================
  // L1  Pillar hall: a big wide room (NEW)
  // ======================================================================
  // the floor (z -199 … -229, x -7 … 7) is built in pieces around the hole of the cracked tile
  island(-1.35, 1.6, -214, 11.3, 30, { style: 'temple', h: 3 });
  island(5.65, 1.6, -212.55, 2.7, 26.9, { style: 'temple', h: 3 }).noGrow = true;
  island(5.65, 1.6, -228.75, 2.7, 0.5, { style: 'temple', h: 3 }).noGrow = true;
  island(6.85, 1.6, -227.3, 0.3, 2.4, { style: 'temple', h: 3 }).noGrow = true;
  wall(-7.5, -199, -7, -229, -1.4, 7.5);
  wall(7, -199, 7.5, -229, -1.4, 7.5);
  wall(-7.5, -198.5, -3, -199, -1.4, 7.5);
  wall(3, -198.5, 7.5, -199, -1.4, 7.5);
  for (const [x, z] of [[-4.5, -203], [4.5, -203], [-4.5, -214], [4.5, -214], [-4.5, -225], [4.5, -225]]) {
    column(x, z, 1.6, 7.5, 0.6);
    world.solids.push({ min: V(x - 0.6, 1.6, z - 0.6), max: V(x + 0.6, 7.5, z + 0.6), delta: V(0, 0, 0) });   // solid: Bolt bumps into it
  }
  torch(-6.85, 3.8, -208); torch(6.85, 3.8, -208, false); torch(-6.85, 3.8, -220, false); torch(6.85, 3.8, -220);
  //     Look-around spot: Lina's chalk message on the wall
  sign(-6.2, 1.6, -217, 'In big chalk letters: BOLT - I\'M OK. GO UP!', Math.PI / 2);
  brazier(-6, 1.6, -212);
  //     Secret: a cracked tile in the back corner. Ground pound it to drop into a hidden gear room!
  crackedFloor(5.5, 1.6, -227.3, 2.4, 2.4, 0.5);
  island(5.5, -0.8, -227.3, 2.4, 2.4, { style: 'temple', h: 1 }).noGrow = true;
  island(6, 0.4, -226.65, 0.9, 0.9, { style: 'temple', h: 1.2 }).noGrow = true;   // step to jump back out
  const gearRoom = new THREE.PointLight(0xffc860, 5, 5, 1.6);
  gearRoom.position.set(5.5, 0.5, -227.3);
  root.add(gearRoom);

  // ======================================================================
  // L2  The pit bridge (NEW)
  // ======================================================================
  island(0, 1.6, -232, 6, 6, { style: 'temple', h: 3 });            // landing, z -229 … -235; checkpoint
  const l2slide = island(0, 1.6, -250, 2.5, 2.5, { style: 'temple', h: 1 });
  mover(l2slide, (t) => V(Math.sin(t * 1.0) * 3, 0, 0));
  island(0, 1.6, -259, 6, 8, { style: 'temple', h: 3 });            // z -255 … -263
  //     Shortcut (left): high ledges. Double jump up, then DASH across the long gaps to skip the slabs
  island(-5.2, 3.4, -233.5, 2, 2, { style: 'temple', h: 1 }).noGrow = true;
  island(-5.2, 3.4, -241.5, 2, 2, { style: 'temple', h: 1 }).noGrow = true;
  island(-5.2, 3.4, -249.5, 2, 2, { style: 'temple', h: 1 }).noGrow = true;
  //     Challenge (right): tiny pillars with fire vents on top. 10 gears at the end!
  for (const [x, y, z] of [[5.2, 1.6, -238], [7.6, 2.4, -241.5], [9.6, 3.2, -245]]) island(x, y, z, 1.4, 1.4, { style: 'temple', h: 1.2 }).noGrow = true;
  island(11, 4, -249.5, 2.6, 2.6, { style: 'temple', h: 1.2 }).noGrow = true;
  sign(2.6, 1.6, -233.6, 'CHALLENGE! Fire pillars to the right: 10 gears at the end!', -0.5);
  wall(-14.5, -229, -14, -264, -12, 12);
  wall(14, -229, 14.5, -264, -12, 12);
  wall(-14.5, -228.5, -7.5, -229, -12, 12);
  wall(7.5, -228.5, 14.5, -229, -12, 12);
  wall(-14.5, -263.5, -3, -264, -12, 12);
  wall(3, -263.5, 14.5, -264, -12, 12);
  const pit3 = new THREE.Mesh(new THREE.PlaneGeometry(30, 36), mats.darkStone);
  pit3.rotation.x = -Math.PI / 2;
  pit3.position.set(0, -12, -246);
  root.add(pit3);
  for (const [x, z] of [[-9, -236], [-10, -256], [6, -258], [12, -238]]) column(x, z, -12, 9, 0.9);
  brazier(-2.4, 1.6, -230.2); brazier(2.4, 1.6, -230.2, false); brazier(-2.5, 1.6, -262, false); brazier(2.5, 1.6, -262);

  // ======================================================================
  // L3  Dart gauntlet (NEW)
  // ======================================================================
  island(0, 1.6, -281, 6, 36, { style: 'temple', h: 3 });           // z -263 … -299
  wall(-3.5, -264, -3, -299, -1.4, 6.6);
  wall(3, -264, 3.5, -299, -1.4, 6.6);
  torch(-2.85, 3.6, -268, false); torch(2.85, 3.6, -280); torch(-2.85, 3.6, -292);

  // ======================================================================
  // E  Final hall (with a secret room under the cracked floor)
  // ======================================================================
  island(-1.5, 1.6, -108.5 + FZ, 5, 19, { style: 'temple', h: 3 });     // left part (x -4…1)
  island(2.5, 1.6, -100.75 + FZ, 3, 3.5, { style: 'temple', h: 3 });    // right part, in pieces around the hole
  island(2.5, 1.6, -103.25 + FZ, 3, 1.5, { style: 'temple', h: 0.6 });
  crackedFloor(2.5, 1.6, -105.25 + FZ, 3, 2.5, 0.5);
  island(2.5, 1.6, -107.25 + FZ, 3, 1.5, { style: 'temple', h: 0.6 });
  island(2.5, 1.6, -113 + FZ, 3, 10, { style: 'temple', h: 3 });
  // Secret room below
  island(2.5, -0.6, -105.25 + FZ, 3, 5.5, { style: 'temple', h: 1 });
  island(3.2, 0.4, -105.25 + FZ, 1.2, 1.2, { style: 'temple', h: 1 });  // step to jump back out
  chip(2.5, 0.2, -107.3 + FZ);
  const roomLight = new THREE.PointLight(0x5fe8ff, 6, 6, 1.6);
  roomLight.position.set(2.5, 0.6, -103.5 + FZ);
  root.add(roomLight);
  // Walls
  wall(-4.5, -99 + FZ, -4, -118.5 + FZ, -1.6, 6.6);
  wall(4, -99 + FZ, 4.5, -118.5 + FZ, -1.6, 6.6);
  wall(-4.5, -118 + FZ, 4.5, -118.5 + FZ, 1.6, 9);
  wall(3, -98.5 + FZ, 4.5, -99 + FZ, 1.6, 6.6);
  wall(-4.5, -98.5 + FZ, -3, -99 + FZ, 1.6, 6.6);
  torch(-3.85, 3.6, -103 + FZ);
  torch(3.85, 3.6, -109.5 + FZ);
  torch(-3.85, 3.6, -114.5 + FZ);
  torch(3.85, 3.6, -115.5 + FZ, false);
  exitArch(0, 1.6, -117 + FZ);

  // ======================================================================
  // Enemies and traps
  // ======================================================================
  world.enemies.push(
    // A: spike rows (take turns)
    new Spikes(root, 0, 0, -6, 10, 1.6, 2.6, 0),
    new Spikes(root, 0, 0, -11, 10, 1.6, 2.6, 1.3),
    // B: dart heads (low = jump over, high = wait)
    new DartHead(root, -2.45, 0.45, -20, 1, 5, 2.0, 0),
    new DartHead(root, -2.45, 0.9, -23.5, 1, 5, 2.0, 0.7),
    new DartHead(root, -2.45, 0.45, -26.5, 1, 5, 1.6, 1.2),
    new DartHead(root, 2.45, 0.9, -32, -1, 5, 2.0, 0.3),
    // C: Stone Beetle guarding the last platform
    new Beetle(root, V(-3, 1.6, -76), V(3, 1.6, -76), 1.6, true),
    // D: falling blocks
    new FallingBlock(root, world, 0, 1.6, -83.5, 5.8, 2.4, 4.5),
    new FallingBlock(root, world, 0, 1.6, -88.5, 5.8, 2.4, 4.5),
    new FallingBlock(root, world, 0, 1.6, -93.5, 5.8, 2.4, 4.5),
    // E: spikes and two more Stone Beetles
    new Spikes(root, 0, 1.6, -101.5 + FZ, 8, 1.6, 2.6, 0),
    new Beetle(root, V(-3.2, 1.6, -108.5 + FZ), V(3.2, 1.6, -108.5 + FZ), 1.4, true),
    new Spikes(root, 0, 1.6, -111.5 + FZ, 8, 1.6, 2.4, 1.2),
    new Beetle(root, V(3.2, 1.6, -114.2 + FZ), V(-3.2, 1.6, -114.2 + FZ), 1.8, true),
  );
  // NEW N1: four rows of fire vents that blast one after another (a wave rolling toward you), and a dart head
  [-103, -108, -113, -118].forEach((z, row) => {
    for (const x of [-2.25, -0.75, 0.75, 2.25]) world.enemies.push(new FlameJet(root, x, 1.6, z, { r: 0.68, h: 3.2, period: 3, onFor: 1.2, phase: -row * 0.75, light: x === -0.75 }));
  });
  world.enemies.push(new DartHead(root, -2.95, 2.05, -110.5, 1, 6, 2.2, 0.4));
  // NEW N2: crumbling slabs, the fire platform, a Stone Beetle
  for (const [x, z] of [[0, -131.5], [1.5, -135], [-1, -139.2]]) world.enemies.push(new CrumbleSlab(root, world, x, 1.6, z, 2, 2));
  world.enemies.push(
    new FlameJet(root, 0, 1.6, -144, { r: 0.8, h: 3.5, period: 2.6, onFor: 1.0, phase: 0 }),
    new Beetle(root, V(-2.8, 1.6, -157.5), V(2.8, 1.6, -157.5), 1.8, true),
  );
  // L1: spikes, fire vents and two Stone Beetles in the pillar hall
  world.enemies.push(
    new Spikes(root, 0, 1.6, -206, 13, 1.6, 2.6, 0),
    new Spikes(root, 0, 1.6, -221, 13, 1.6, 2.4, 1.3),
    new Beetle(root, V(-6, 1.6, -210), V(6, 1.6, -210), 1.8, true),
    new Beetle(root, V(6, 1.6, -217), V(-6, 1.6, -217), 2, true),
  );
  for (const [x, z, ph] of [[-2, -213.5, 0], [2, -213.5, 1.5], [0, -225, 0.7], [-3, -201.5, 2.1], [3, -201.5, 0.4]]) world.enemies.push(new FlameJet(root, x, 1.6, z, { r: 0.7, h: 3.2, period: 3, onFor: 1.2, phase: ph }));
  // L2: crumbling slabs, a dart head across the shortcut, fire on the challenge pillars
  for (const [x, z] of [[0, -238.5], [1.4, -242], [-0.8, -245.5]]) world.enemies.push(new CrumbleSlab(root, world, x, 1.6, z, 2, 2));
  world.enemies.push(new DartHead(root, -13.9, 3.85, -245.5, 1, 13, 2.4, 0));
  [[5.2, -238], [7.6, -241.5], [9.6, -245]].forEach(([x, z], i) => {
    const y = [1.6, 2.4, 3.2][i];
    world.enemies.push(new FlameJet(root, x, y, z, { r: 0.4, h: 2.8, period: 3.3, onFor: 1.1, phase: -i * 1.1, light: i === 1 }));
  });
  // L3: dart heads on both walls, falling blocks
  [[-270, 1], [-275, -1], [-284, 1], [-289, -1], [-294, 1]].forEach(([z, dir], i) => world.enemies.push(new DartHead(root, dir > 0 ? -2.95 : 2.95, 2.05, z, dir, 6, 2.2, i * 0.45)));
  for (const z of [-279.5, -291.5]) world.enemies.push(new FallingBlock(root, world, 0, 1.6, z, 5.8, 2.4, 4.5));
  // NEW N3: falling blocks, with rows of fire vents in between
  for (const z of [-166, -177, -188]) world.enemies.push(new FallingBlock(root, world, 0, 1.6, z, 5.8, 2.4, 4.5));
  [-171.5, -182.5, -193.5].forEach((z, row) => {
    for (const x of [-2.25, -0.75, 0.75, 2.25]) world.enemies.push(new FlameJet(root, x, 1.6, z, { r: 0.68, h: 3, period: 3.2, onFor: 1.1, phase: row * 1.1, light: x === 0.75 }));
  });

  // ======================================================================
  // Gears
  // ======================================================================
  const gearSpots = [
    // A
    [0, 1, -1.5], [-3, 1, -3.5], [3, 1, -3.5], [0, 1, -8.5], [-3, 1, -13.5], [3, 1, -13.5],
    [6.5, 1, -13], [8.5, 3.3, -14.5],
    // B
    [0, 1, -18.5], [0, 1.6, -21.8], [0, 1, -25], [0, 1, -28.5], [0, 1, -31.5], [3.9, 4.1, -28],
    // C
    [0, 1, -38.5], [0, 1.4, -44], [0, 2, -47], [0, 1.4, -50], [0, 1.8, -56], [-2, 1.8, -63], [2, 1.8, -63],
    [0, 2.6, -69.5], [-2.5, 2.6, -75], [2.5, 2.6, -75], [-7, 1.8, -63], [-9, 2.8, -65],
    [6.5, 2.4, -62], [9.5, 2.4, -62],
    // D
    [0, 2.6, -81], [0, 2.6, -86], [0, 2.6, -91], [0, 2.6, -96],
    // E
    [-2, 2.6, -104 + FZ], [-2, 2.6, -110 + FZ], [0, 2.6, -113 + FZ], [2.5, 0.5, -103.5 + FZ],
    // NEW N1
    [0, 2.6, -100.5], [0, 2.6, -105.5], [0, 2.6, -110.5], [0, 2.6, -115.5], [0, 2.6, -120.5],
    // NEW N2
    [0, 2.6, -126], [0, 2.6, -131.5], [1.5, 2.6, -135], [-1, 2.6, -139.2], [0, 3.6, -141.3], [0, 2.6, -149.5],
    [-3.5, 3.2, -144], [-6, 3.2, -144], [-8.5, 3.6, -144.8], [-2, 2.6, -157], [2, 2.6, -157],
    // NEW N3
    [0, 2.6, -163.5], [0, 2.6, -169], [0, 2.6, -174.5], [0, 2.6, -180], [0, 2.6, -185.5], [0, 2.6, -191], [0, 2.6, -196.5],
    // L1 (and the hidden gear room)
    [0, 2.6, -203], [-5, 2.6, -208], [5, 2.6, -208], [0, 2.6, -217], [-5, 2.6, -221], [5, 2.6, -221], [0, 2.6, -227],
    [-6, 2.6, -214], [-6, 2.6, -219],
    [4.9, 0.2, -226.7], [4.9, 0.2, -227.9], [5.8, 0.2, -228], [6, 1.4, -226.65], [5.2, 0.2, -227.3],
    // L2: main path, shortcut, challenge
    [0, 2.6, -232], [0, 2.6, -238.5], [1.4, 2.6, -242], [-0.8, 2.6, -245.5], [0, 2.6, -250], [0, 2.6, -257],
    [-5.2, 4.4, -233.5], [-5.2, 4.6, -237.5], [-5.2, 4.4, -241.5], [-5.2, 4.6, -245.5], [-5.2, 4.4, -249.5],
    [10.2, 5, -248.5], [11, 5, -248.5], [11.8, 5, -248.5], [10.2, 5, -249.5], [11.8, 5, -249.5],
    [10.2, 5, -250.5], [11, 5, -250.5], [11.8, 5, -250.5], [11, 6, -249.5], [11, 5, -249.5],
    // L3
    [0, 2.6, -268], [0, 2.6, -274], [0, 2.6, -280], [0, 2.6, -286], [0, 2.6, -292], [0, 2.6, -297],
  ];
  for (const [x, y, z] of gearSpots) gear(x, y, z);

  decorateRuins();

  checkpoint(0, 0, -37, -2.6);
  checkpoint(0, 0.8, -62, -2.2);
  checkpoint(0, 1.6, -97.5, -2.2);
  checkpoint(0, 1.6, -125, -2.4);
  checkpoint(0, 1.6, -162.5, -2.2);
  checkpoint(0, 1.6, -200.5, -2.6);
  checkpoint(0, 1.6, -231, -2.4);
  checkpoint(0, 1.6, -265, -2.2);

  // ---------- Hints ----------
  world.hints = [
    { z: 99, text: 'Inside the temple. It\'s dark… follow the torches.' },
    { z: -3.5, text: 'Spike traps! When they poke up, they\'re about to strike. Cross when they go down.' },
    { z: -17.5, text: 'Stone heads spit darts. Jump over the LOW ones. Wait for the HIGH ones to fly past.' },
    { z: -39, text: 'A huge chamber! Jump across the platforms. Don\'t fall into the dark.' },
    { z: -71.5, text: 'A Stone Beetle! Too hard to squash — jumping on it just bounces you off. Hop over it.' },
    { z: -80.5, text: 'Falling blocks! When one starts shaking, KEEP RUNNING.' },
    { z: -99.2, text: 'Fire vents! Smoke puffs = fire is coming. Run right behind the flames as they die down.' },
    { z: -123.5, text: 'Cracked slabs crumble after you land! The fire platform blasts every few seconds.' },
    { z: -161.5, text: 'Falling blocks AND fire. Keep moving, but watch the vents!' },
    { z: -199.5, text: 'A great hall of pillars. Is one of those floor tiles cracked?' },
    { z: -229.5, text: 'Slabs crumble! Or try the high ledges on the left… with a DASH.' },
    { z: -263.5, text: 'A dart gauntlet! Time your run between the darts.' },
    { z: -99.8 + FZ, text: 'Last hall! Some of these floor tiles look cracked…' },
  ];

  // ======================================================================
  // Ruins: rubble along the walls, hanging vines, cobwebs in the corners, broken statues
  // (all just for looks: Bolt doesn't bump into rubble, vines or webs)
  // ======================================================================
  function decorateRuins() {
    const rand = seeded(2024);
    const moving = new Set(world.movers.map((m) => m.solid));
    // the floor height under (x, z), only counting floors lower than maxY
    const floorAt = (x, z, maxY) => {
      let best = null;
      for (const s of world.solids) {
        if (s.breakable || moving.has(s)) continue;
        if (x < s.min.x || x > s.max.x || z < s.min.z || z > s.max.z || s.max.y > maxY) continue;
        if (best === null || s.max.y > best) best = s.max.y;
      }
      return best;
    };
    const pebbles = [];
    for (const w of walls) {
      const alongX = (w.maxX - w.minX) >= (w.maxZ - w.minZ);
      const len = alongX ? w.maxX - w.minX : w.maxZ - w.minZ;
      for (const side of [-1, 1]) {
        // a point just in front of this face of the wall, at distance `off`, and `t` along it
        const at = (t, off) => alongX
          ? [w.minX + t, side < 0 ? w.minZ - off : w.maxZ + off]
          : [side < 0 ? w.minX - off : w.maxX + off, w.minZ + t];
        const out = alongX ? new THREE.Vector3(0, 0, side) : new THREE.Vector3(side, 0, 0);
        // rubble piles at the foot of the wall
        for (let t = 0.6; t < len - 0.4; t += 0.9 + rand() * 1.2) {
          if (rand() < 0.45) continue;
          const [x, z] = at(t, 0.3);
          const f = floorAt(x, z, w.y1 - 2);
          if (f === null) continue;
          const n = 2 + Math.floor(rand() * 4);
          for (let k = 0; k < n; k++) {
            const [px, pz] = at(t + (rand() - 0.5) * 0.8, 0.12 + rand() * 0.45);
            pebbles.push([px, f, pz, 0.06 + rand() * 0.16]);
          }
        }
        // vines hanging down the wall
        for (let t = 1 + rand() * 2; t < len - 0.5; t += 2.5 + rand() * 3) {
          if (rand() < 0.4) continue;
          const [x, z] = at(t, 0.05);
          const f = floorAt(...at(t, 0.5), w.y1 - 2);
          if (f === null) continue;
          const top = Math.min(w.y1, f + 5.5);
          vines(root, world, rand, x, top, z, out, 2 + Math.floor(rand() * 3), 1.5 + rand() * 2);
        }
      }
    }
    rocks(root, mats.templeStone, pebbles);

    // cobwebs where two walls meet in an inside corner
    for (const a of walls) {
      if (a.maxX - a.minX < a.maxZ - a.minZ) continue;          // a runs along x
      for (const b of walls) {
        if (b.maxX - b.minX >= b.maxZ - b.minZ) continue;       // b runs along z
        const acx = (a.minX + a.maxX) / 2, bcz = (b.minZ + b.maxZ) / 2, bcx = (b.minX + b.maxX) / 2, acz = (a.minZ + a.maxZ) / 2;
        const e1 = Math.sign(acx - bcx), e2 = Math.sign(bcz - acz);
        const xf = e1 > 0 ? b.maxX : b.minX, zf = e2 < 0 ? a.minZ : a.maxZ;
        const nearEnd = (v, lo, hi) => v > lo - 0.1 && v < hi + 0.1 && Math.min(Math.abs(v - lo), Math.abs(v - hi)) < 0.8;
        if (!nearEnd(xf, a.minX, a.maxX) || !nearEnd(zf, b.minZ, b.maxZ)) continue;
        const f = floorAt(xf + e1 * 0.5, zf + e2 * 0.5, Math.min(a.y1, b.y1) - 2);
        if (f === null || rand() < 0.25) continue;
        const y = Math.min(a.y1, b.y1, f + 4.6) - 0.15;
        cobweb(root, new THREE.Vector3(xf, y, zf), new THREE.Vector3(e1, -0.25, 0), new THREE.Vector3(0, -0.25, e2), 1 + rand() * 0.8);
      }
    }

    // two broken statues guarding the entrance (solid, so Bolt can't walk through them)
    for (const s of [-1, 1]) {
      brokenStatue(root, mats.templeStone, s * 3.9, 0, 3.1, s * 0.5);
      world.solids.push({ min: V(s * 3.9 - 0.55, 0, 2.55), max: V(s * 3.9 + 0.55, 0.62, 3.65), delta: V(0, 0, 0) });
    }
  }

  return world;
}
