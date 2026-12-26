// Level 1: Jungle Floor — riverbanks, rafts, stepping stones, beetle bots and snapping plants.
// The main path runs straight to the temple; four hidden spots hold Bolt's memory chips.
// The long middle part (z -84 … -186): rolling logs, a river crossing on sliding rafts, and a log bridge.
// The waterfall part (z -186 … -286): a big clearing (waterfall spot + a secret ledge), the gorge (raft, a challenge
// tower of tiny pillars, a high plank shortcut), and old stone steps up to a last log run.
import * as THREE from 'three';
import { makeWorld, mats, seeded } from './common.js';
import { waterNormals } from '../textures.js';
import { rocks } from '../nature.js';
import { Beetle, SnapPlant } from '../enemies.js';
import { RollingLog } from '../hazards.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const FZ = -200;   // the temple yard at the end was moved this far back to make room for the new middle parts

export function buildJungle(root) {
  const { world, kit } = makeWorld(root, {
    label: 'Level 1: Jungle Floor',
    name: 'Level 1: Jungle Floor',
    subtitle: 'Follow the river to the temple',
    spawn: V(0, 0, 3),
    killY: -1.0, // falling in the river
    parTime: 450,
    sky: 0xb4e2c6,
    skyTop: 0x4f9fd4,
    hillColor: 0x3a6a30,
    ambience: 'jungle',
    reverb: [0.12, 1.5],
    water: -0.6,                   // the river's surface (for splashes)
    fogNear: 28,
    fogFar: 115,
    introToast: 'Those beams of light… something is glowing out there.',
    completeTitle: 'Jungle Floor complete!',
    completeText: 'The great stone doors grind open… and Bolt steps into the dark.',
    memories: [
      {
        title: 'The Workshop',
        text: 'A workshop full of lanterns. Small, paint-covered hands click a round shell into place. ' +
          'A girl leans close, so close her face fills the whole world. "Hold still, little one," she whispers. ' +
          '"Just one more gear… there. Can you see me?"',
      },
      {
        title: 'A Name',
        text: 'The same girl, a little older now, paints letters on the shell with a tiny brush: B-O-L-T. ' +
          '"Because you\'re quick as lightning," she laughs. Then her smile fades. ' +
          '"And because one day, you\'ll need to be."',
      },
      {
        title: 'The Warning',
        text: 'The temple is shaking. Torches go out one by one. Somewhere deep below, something enormous is waking up. ' +
          'The girl kneels and reaches for Bolt\'s off-switch. "The Guardian is coming. Sleep, Bolt. ' +
          'When you wake up — RUN."',
      },
      {
        title: 'The Treehouse',
        text: 'Rain drums on a leafy roof. The girl sits in a treehouse with Bolt in her lap, swinging her legs. ' +
          '"When I was little, Grandpa built this for me," she says. "He builds everything. Even things he shouldn\'t." ' +
          'She goes quiet for a moment. "Promise me something, Bolt. If I ever get lost… come and find me."',
      },
    ],
  });
  const { island, block, mover, tree, bush, backdropTrees, gear, chip, checkpoint, shopkeeper, sign, waterfall } = kit;
  const rand = seeded(21);

  // ---------- River and riverbanks ----------
  // Shiny water with two layers of ripples drifting in different directions
  const ripples = waterNormals().clone();
  ripples.repeat.set(60, 60);
  ripples.needsUpdate = true;
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x1f6f7a, roughness: 0.14, metalness: 0.2,
    normalMap: ripples, normalScale: new THREE.Vector2(0.5, 0.5),
  });
  const water = new THREE.Mesh(new THREE.PlaneGeometry(500, 600), waterMat);
  world.animated.push((dt, t) => {
    ripples.offset.set(t * 0.012, -t * 0.03);              // the river flows toward you
    waterMat.normalScale.setScalar(0.45 + Math.sin(t * 0.7) * 0.08);
  });
  water.rotation.x = -Math.PI / 2;
  water.position.set(0, -0.6, -120);
  water.receiveShadow = true;
  root.add(water);
  for (const s of [-1, 1]) {
    const bank = new THREE.Mesh(new THREE.PlaneGeometry(100, 640), mats.ground);
    bank.rotation.x = -Math.PI / 2;
    bank.position.set(s * 64, 0, -150);
    bank.receiveShadow = true;
    root.add(bank);
  }
  backdropTrees(rand, 330, { xMin: 18, xMax: 70, zMin: -335, zMax: 25, y: 0 });

  // ---------- The main path ----------
  island(0, 0, 0, 10, 12, { style: 'jungle', h: 3 });          // S1 start
  island(0, 0, -14, 8, 12, { style: 'jungle', h: 3 });         // S2 beetles
  island(0, 0.8, -27, 4.5, 8, { style: 'jungle', h: 3.8 });    // S3 snapping plants
  const raft = island(0, -0.2, -36, 3, 3, { style: 'raft', h: 0.4 }); // raft across the river
  mover(raft, (t) => V(0, Math.sin(t * 2.2) * 0.03, Math.sin(t * 0.9) * 3));
  island(0, 0.6, -46, 8, 10, { style: 'jungle', h: 3.6 });     // S5 checkpoint 1
  island(-1.5, 0.4, -54.5, 1.8, 1.8, { style: 'stone', h: 2 }); // stepping stones
  island(1.5, 0.4, -57.5, 1.8, 1.8, { style: 'stone', h: 2 });
  island(-1, 0.4, -60.5, 1.8, 1.8, { style: 'stone', h: 2 });
  island(0, 1.5, -70, 10, 14, { style: 'jungle', h: 4.5 });    // S7 beetles + plant
  island(0, 4, -81.5, 6, 5, { style: 'jungle', h: 7 });        // S8 high ledge (double jump); checkpoint 2
  island(0, 4, -94 + FZ, 12, 16, { style: 'jungle', h: 7 });   // S9 temple yard

  // ---------- WATERFALL PART (z -186 … -286) ----------
  // K1  The big clearing (y 4)
  island(0, 4, -196, 14, 20, { style: 'jungle', h: 7 });        // z -186 … -206
  tree(-5.5, 4, -188, 1.1); tree(5.6, 4, -190, 0.9); bush(-6, 4, -203.5, 1.1); bush(4.5, 4, -195, 0.9);
  tree(6, 4, -202.5, 1.2);                                       // hides the secret ledge behind it
  //     Look-around spot (left): a waterfall pours down the cliff into the river
  island(-12.5, 4, -196, 6, 8, { style: 'jungle', h: 7 });      // x -15.5 … -9.5
  const cliff = new THREE.Mesh(new THREE.BoxGeometry(6, 18, 22), mats.stone);
  cliff.position.set(-22, 7, -196);
  cliff.castShadow = cliff.receiveShadow = true;
  root.add(cliff);
  waterfall(-18.7, 14, -196, 5, -0.6, Math.PI / 2);
  sign(-11, 4, -193.6, 'Grandpa and I swam under this waterfall every summer. - L', 0.9);
  bush(-14, 4, -199, 1); tree(-13.5, 4, -192.5, 0.8);
  //     Secret (right): ledges up behind the big tree, full of gears (double jump)
  island(10.2, 6.2, -201, 2.6, 2.6, { style: 'stone', h: 4 });
  island(13, 8.4, -197, 2.4, 2.4, { style: 'stone', h: 5 });
  // K2  The gorge: stones down to the river, a raft, or the high plank shortcut
  island(0, 3, -209.5, 2, 2, { style: 'stone', h: 4.6 });
  island(1.6, 2, -213, 2, 2, { style: 'stone', h: 3.6 });
  island(-0.8, 1, -216.5, 2, 2, { style: 'stone', h: 2.6 });
  const gorgeRaft = island(0, -0.2, -221, 3, 3, { style: 'raft', h: 0.4 });
  mover(gorgeRaft, (t) => V(0, Math.sin(t * 2.3) * 0.03, -(1 - Math.cos(t * 0.7)) * 4));   // drifts -221 … -229 and back
  island(0, 1, -238, 8, 10, { style: 'jungle', h: 4 });         // z -233 … -243; checkpoint
  //     Shortcut (left): a rickety plank walkway high above the gorge. Narrow, and a beetle walks on it!
  const planks = island(-3.6, 6.2, -222, 1.1, 26, { style: 'raft', h: 0.3 });   // z -209 … -235
  planks.noGrow = true;
  for (const z of [-212, -222, -232]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.18, 7.2, 6), mats.trunk);
    post.position.set(-3.6, 2.5, z);
    root.add(post);
  }
  //     Challenge (right): a tower of tiny pillars. 10 gears at the top!
  for (const [x, y, z, w] of [[6.6, 2.4, -238, 1.2], [9, 3.8, -235, 1.2], [11.2, 5.2, -231.5, 1], [13.4, 6.6, -228, 1]]) {
    const pil = island(x, y, z, w, w, { style: 'stone', h: y + 1 });
    pil.noGrow = true;
  }
  island(15.6, 7.6, -224, 3, 3, { style: 'stone', h: 8.6 }).noGrow = true;
  sign(3.6, 1, -240.2, 'CHALLENGE! Tiny pillars to the top: 10 gears up there!', -0.6);
  // K3  Old stone steps back up, then a last log run
  island(0, 2, -245, 6, 4, { style: 'stone', h: 3 });
  island(0, 3, -249, 6, 4, { style: 'stone', h: 4 });
  island(0, 4, -270, 7, 31, { style: 'jungle', h: 7 });         // z -254.5 … -285.5
  island(0, 4, -253, 6, 3, { style: 'stone', h: 5 });
  tree(-3.3, 4, -262, 1); tree(3.3, 4, -276, 1); bush(3, 4, -258, 1); bush(-3.2, 4, -281, 1);


  // ---------- NEW middle part ----------
  // N1  Log run (y 4): logs roll down the path at you. Jump over them! A beetle walks across too.
  island(0, 4, -99, 7, 26, { style: 'jungle', h: 7 });          // z -86 … -112
  //     Secret D: ledges out over the river on the left (double jump), full of gears
  island(-6.5, 6.2, -103, 2.2, 2.2, { style: 'stone', h: 8.2 });
  island(-9.5, 7.4, -107.5, 2.2, 2.2, { style: 'stone', h: 9.4 });
  // N2  Down the steps to the river, a snapping-plant island, then two rafts sliding sideways
  island(0, 3, -114.5, 1.8, 1.8, { style: 'stone', h: 4.6 });
  island(1.6, 2, -117.5, 1.8, 1.8, { style: 'stone', h: 3.6 });
  island(-0.5, 1, -120.5, 1.8, 1.8, { style: 'stone', h: 2.6 });
  island(0, 0.6, -127, 8, 10, { style: 'jungle', h: 3.6 });     // z -122 … -132; checkpoint 3
  const raftA = island(0, -0.2, -135, 3, 3, { style: 'raft', h: 0.4 });
  mover(raftA, (t) => V(Math.sin(t * 1.1) * 3, Math.sin(t * 2.2) * 0.03, 0));
  const raftB = island(0, -0.2, -139.5, 3, 3, { style: 'raft', h: 0.4 });
  mover(raftB, (t) => V(Math.sin(t * 1.1 + 2.6) * 3, Math.sin(t * 2.4) * 0.03, 0));
  island(0, 0.8, -147, 5, 8, { style: 'jungle', h: 3.8 });      // z -143 … -151
  // N3  The old log bridge: a narrow path where logs come rolling down
  island(0, 0.8, -161.5, 2.6, 21, { style: 'jungle', h: 3.8 }); // z -151 … -172
  //     Secret E: a tall rock beside the bridge (double jump), memory 4
  island(4.2, 3.4, -163, 2, 2, { style: 'stone', h: 4.4 });
  chip(4.2, 4.2, -163);
  // back up to the temple yard
  island(1.2, 2.1, -174.5, 1.8, 1.8, { style: 'stone', h: 3.1 });
  island(-1, 3.2, -177.5, 1.8, 1.8, { style: 'stone', h: 4.2 });
  island(0, 4, -182.5, 6, 7, { style: 'jungle', h: 7 });        // z -179 … -186
  // Lina's notes along the way
  sign(2.6, 4, -88, 'BOLT! Logs roll down here. JUMP! - L', -0.4);
  sign(-3, 0.6, -124.5, 'Almost at the temple! Don\'t give up! - Lina', 0.5);
  sign(-1.3, 4, -180.5, 'Lina + Bolt', 0.3);
  tree(3, 4, -110, 1.0); tree(-3.2, 4, -91, 0.9); tree(3.2, 0.6, -130.5, 1.0); bush(-3.3, 0.6, -129, 1.0);
  tree(-1.8, 0.8, -149.5, 0.9); bush(2.5, 4, -184.5, 1); tree(-2.4, 4, -184.2, 0.8);

  // ---------- Secret A: ledges up to the left of the plants ----------
  island(-6, 2.2, -27, 2, 2, { style: 'stone', h: 3.2 });
  island(-9, 3.7, -25, 2.5, 2.5, { style: 'stone', h: 4.6 });
  chip(-9, 4.5, -25);

  // ---------- Secret B: hidden behind the bushes on the right ----------
  for (const z of [-42.3, -44.2, -46.1, -48, -49.9]) bush(3.7, 0.6, z, 1.15);
  island(7.5, 1.2, -47, 3, 4, { style: 'jungle', h: 3 });
  chip(8, 2, -47.8);

  // ---------- Secret C: a tall stone pillar beside the high ledge ----------
  island(-5, 6.6, -84, 2.5, 2.5, { style: 'stone', h: 7.4 });
  chip(-5, 7.4, -84);

  // ---------- The temple ----------
  const temple = new THREE.Group();
  const wall = new THREE.Mesh(new THREE.BoxGeometry(24, 12, 3), mats.stone);
  wall.position.set(0, 6, 0);
  const roof1 = new THREE.Mesh(new THREE.BoxGeometry(20, 3, 3.4), mats.stone);
  roof1.position.set(0, 13.5, 0);
  const roof2 = new THREE.Mesh(new THREE.BoxGeometry(12, 3, 3.8), mats.stone);
  roof2.position.set(0, 16.5, 0);
  const doorway = new THREE.Mesh(new THREE.BoxGeometry(3.4, 4.6, 0.2), mats.darkStone);
  doorway.position.set(0, 2.3, 1.45);
  temple.add(wall, roof1, roof2, doorway);
  for (const s of [-1, 1]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(1, 5.6, 1), mats.stone);
    pillar.position.set(s * 2.4, 2.8, 1.8);
    const eye = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.5, 0.2), mats.glow);
    eye.position.set(s * 2.5, 10, 1.55); // the temple's glowing "eyes"
    temple.add(pillar, eye);
  }
  temple.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
  temple.position.set(0, 4, -104 + FZ);
  root.add(temple);
  block(-12, 4, -105.5 + FZ, 12, 22, -102.5 + FZ); // you can't walk through the temple wall
  world.goal = { pos: V(0, 4, -101.6 + FZ) };

  // ---------- Trees and bushes along the path ----------
  shopkeeper(-3.5, 0.6, -47.3, Math.PI / 2);   // Gizmo's shop at checkpoint 1
  tree(-4, 0, 4.5, 1.2);
  tree(4.2, 0, 4, 1.1);
  tree(-3.6, 0, -19.4, 0.9);
  tree(-3.4, 0.6, -50.2, 1.0);
  tree(-4.4, 1.5, -76.2, 1.1);
  tree(4.4, 1.5, -63.6, 1.0);
  tree(-5, 4, -100.5 + FZ, 1.2);
  tree(5, 4, -100.5 + FZ, 1.2);
  tree(-5.4, 4, -87 + FZ, 1.0);
  bush(4.2, 0, -1.5);
  bush(-4.2, 0, -10);
  bush(3.6, 0, -9.2, 0.8);
  bush(4.4, 1.5, -76, 1.1);
  bush(5.3, 4, -91 + FZ);

  // ---------- Enemies ----------
  world.enemies.push(
    new Beetle(root, V(-3, 0, -12), V(3, 0, -12), 1.6),
    new Beetle(root, V(3, 0, -17), V(-3, 0, -17), 1.8),
    new SnapPlant(root, 0, 0.8, -25.5, 0),
    new SnapPlant(root, 0, 0.8, -29.2, 1.3),
    new Beetle(root, V(-3, 0.6, -48.5), V(3, 0.6, -48.5), 2),
    new Beetle(root, V(-4, 1.5, -66), V(4, 1.5, -66), 2.2),
    new SnapPlant(root, 0, 1.5, -69.8, 0.6),
    new Beetle(root, V(4, 1.5, -73.5), V(-4, 1.5, -73.5), 2.2),
    new Beetle(root, V(-4.5, 4, -90 + FZ), V(4.5, 4, -90 + FZ), 2.4),
    new Beetle(root, V(4.5, 4, -96 + FZ), V(-4.5, 4, -96 + FZ), 2.6),
    // NEW middle part
    new RollingLog(root, 0, 4, -111, -87, { w: 6.4, speed: 5, period: 4.4, phase: 0 }),
    new RollingLog(root, 0, 4, -111, -87, { w: 6.4, speed: 5, period: 4.4, phase: 2.2 }),
    new Beetle(root, V(-3, 4, -99), V(3, 4, -99), 2.0),
    new SnapPlant(root, -1.2, 0.6, -125, 0.4),
    new SnapPlant(root, 1.2, 0.6, -128.5, 1.5),
    new Beetle(root, V(3, 0.6, -130.5), V(-3, 0.6, -130.5), 2.2),
    new Beetle(root, V(-2, 0.8, -146), V(2, 0.8, -146), 1.8),
    new RollingLog(root, 0, 0.8, -171.5, -151.5, { w: 2.6, r: 0.38, speed: 5.5, period: 3.8, phase: 0 }),
    new RollingLog(root, 0, 0.8, -171.5, -151.5, { w: 2.6, r: 0.38, speed: 5.5, period: 3.8, phase: 1.9 }),
    new SnapPlant(root, 0, 4, -183.5, 0.8),
    // WATERFALL PART
    new RollingLog(root, 0, 4, -205.5, -186.5, { w: 6, speed: 5, period: 4.2, phase: 1 }),
    new Beetle(root, V(-5, 4, -192), V(5, 4, -192), 2.2),
    new Beetle(root, V(5, 4, -199.5), V(-5, 4, -199.5), 2.4),
    new SnapPlant(root, -2.5, 4, -204, 0.3),
    new SnapPlant(root, 2.5, 4, -204, 1.2),
    new Beetle(root, V(-3.6, 6.2, -212), V(-3.6, 6.2, -232), 1.6),   // on the plank shortcut
    new SnapPlant(root, 2.8, 1, -235, 0.5),
    new Beetle(root, V(-3, 1, -240.5), V(3, 1, -240.5), 2),
    new RollingLog(root, 0, 4, -285, -255.5, { w: 6.4, speed: 5.5, period: 4, phase: 0 }),
    new RollingLog(root, 0, 4, -285, -255.5, { w: 6.4, speed: 5.5, period: 4, phase: 2 }),
    new Beetle(root, V(-3, 4, -267), V(3, 4, -267), 2.4),
    new SnapPlant(root, -2.8, 4, -279, 0.9),
  );

  // ---------- Gears ----------
  const gearSpots = [
    [0, 1, -2], [0, 1, -4.5], [0, 1.6, -7],
    [-2, 1, -10], [2, 1, -10], [0, 1, -15], [-2.5, 1, -19], [2.5, 1, -19],
    [0, 1.8, -23.5], [0, 1.8, -30.5],
    [-6, 3, -27],                                   // secret A path
    [0, 0.9, -36],                                  // over the raft
    [-2, 1.6, -43], [2, 1.6, -43], [0, 1.6, -49.5],
    [3.7, 1.4, -47], [7, 2, -45.8], [8.5, 2, -49],  // secret B
    [-1.5, 1.4, -54.5], [1.5, 1.4, -57.5], [-1, 1.4, -60.5],
    [-3, 2.5, -64], [3, 2.5, -64], [-4, 2.5, -70], [4, 2.5, -70], [0, 2.5, -75],
    [0, 3.4, -78], [0, 5, -82.5],
    [-3, 5, -88 + FZ], [3, 5, -88 + FZ], [0, 5, -96 + FZ], [-4, 5, -99 + FZ], [4, 5, -99 + FZ],
    // NEW middle part
    [0, 5, -89], [-2, 5, -94], [2, 5, -104], [0, 5, -109],
    [-6.5, 7.2, -103], [-8, 8.2, -105.2], [-9.5, 8.4, -107.5], [-9.5, 9.4, -107.5],   // secret D
    [0, 4, -114.5], [1.6, 3, -117.5], [-0.5, 2, -120.5],
    [-2.5, 1.6, -123.5], [2.5, 1.6, -126.5], [0, 1.6, -131],
    [0, 0.7, -135], [0, 0.7, -139.5], [0, 1.8, -144.5],
    [0, 1.8, -155], [0, 1.8, -160], [0, 1.8, -165], [0, 1.8, -170], [2.4, 3.6, -163],
    [1.2, 3.1, -174.5], [-1, 4.2, -177.5], [0, 5, -181],
    // WATERFALL PART
    [0, 5, -189], [-3, 5, -196], [3, 5, -196], [0, 5, -203],
    [-8.2, 5.6, -196], [-12.5, 5, -196], [-14, 5, -194], [-14, 5, -198],                         // waterfall spot
    [8.6, 6, -201], [10.2, 7.2, -201], [13, 9.4, -197], [12, 9.6, -195.6], [14, 9.6, -195.6], [12, 9.6, -198.4], [14, 9.6, -198.4], [13, 10.6, -197],   // secret
    [0, 4, -209.5], [1.6, 3, -213], [-0.8, 2, -216.5], [0, 0.8, -221], [0, 0.8, -225], [0, 0.8, -229],
    [-3.6, 7.2, -214], [-3.6, 7.2, -220], [-3.6, 7.2, -226], [-3.6, 7.2, -232],                   // shortcut
    [6.6, 3.4, -238], [9, 4.8, -235], [11.2, 6.2, -231.5], [13.4, 7.6, -228],                    // challenge
    [14.6, 8.6, -223], [15.6, 8.6, -223], [16.6, 8.6, -223], [14.6, 8.6, -224], [16.6, 8.6, -224],
    [14.6, 8.6, -225], [15.6, 8.6, -225], [16.6, 8.6, -225], [15.6, 9.6, -224], [15.6, 8.6, -224],
    [0, 2, -236], [0, 3, -245], [0, 4, -249], [0, 5, -253], [0, 5, -260], [0, 5, -266], [0, 5, -272], [0, 5, -278], [0, 5, -284],
  ];
  for (const [x, y, z] of gearSpots) gear(x, y, z);

  checkpoint(0, 0.6, -44.5, -3);
  checkpoint(0, 4, -81.5, -2.4);
  checkpoint(0, 0.6, -123.5, -3);
  checkpoint(0, 4, -180, -2.4);
  checkpoint(0, 1, -234.5, -3);
  checkpoint(0, 4, -256.5, -2.4);

  // ---------- Hints ----------
  world.hints = [
    { z: 99, text: 'Find the way to the temple. Beams of light mark hidden memory chips!' },
    { z: -7.5, text: 'Beetle Bots! Jump on their backs to knock them out. Bumping into them hurts.' },
    { z: -21.5, text: 'Snapping Plants! They open wide before they bite. Wait for the SNAP, then run past.' },
    { z: -31, text: 'Ride the raft across the river. Don\'t fall in!' },
    { z: -52, text: 'Hop across the stepping stones.' },
    { z: -77, text: 'Too high! Double jump up to the ledge.' },
    { z: -85, text: 'Rolling logs! Jump over them as they roll at you.' },
    { z: -112.5, text: 'Carved into a tree trunk: "L + B". Lina carved it!' },
    { z: -133, text: 'The rafts slide side to side. Hop across when they line up!' },
    { z: -151.5, text: 'An old log bridge. More logs are rolling down it. Jump!' },
    { z: -186.5, text: 'A big clearing! Look around: there are secrets on both sides.' },
    { z: -206.5, text: 'Hop down to the raft… or take the high plank walkway on the left. Risky shortcut!' },
    { z: -243.5, text: 'Up the old steps. More rolling logs ahead!' },
    { z: -86.5 + FZ, text: 'The temple! Run through the dark doorway.' },
  ];

  // Mossy boulders where the islands meet the river
  {
    const r2 = seeded(77), list = [];
    for (const t of world.grassTops) {
      const per = Math.round((t.w + t.d) * 0.7);
      for (let k = 0; k < per; k++) {
        const side = Math.floor(r2() * 4), u = r2() - 0.5;
        const x = t.x + (side < 2 ? u * t.w : (side === 2 ? -1 : 1) * (t.w / 2 + 0.1));
        const z = t.z + (side >= 2 ? u * t.d : (side === 0 ? -1 : 1) * (t.d / 2 + 0.1));
        list.push([x, -0.95, z, 0.3 + r2() * 0.5]);
      }
    }
    rocks(root, mats.stone, list);
  }

  return world;
}
