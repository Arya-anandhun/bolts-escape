// Level 1: Jungle Floor — riverbanks, rafts, stepping stones, beetle bots and snapping plants.
// The main path runs straight to the temple; three hidden spots hold Bolt's memory chips.
import * as THREE from 'three';
import { makeWorld, mats, seeded } from './common.js';
import { Beetle, SnapPlant } from '../enemies.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

export function buildJungle(root) {
  const { world, kit } = makeWorld(root, {
    label: 'Level 1: Jungle Floor',
    name: 'Level 1: Jungle Floor',
    subtitle: 'Follow the river to the temple',
    spawn: V(0, 0, 3),
    killY: -1.0, // falling in the river
    sky: 0xb4e2c6,
    fogNear: 28,
    fogFar: 115,
    introToast: 'Those beams of light… something is glowing out there.',
    completeTitle: 'Jungle Floor complete!',
    completeText: 'The great stone doors grind open… Level 2: Temple Halls is coming next!',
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
    ],
  });
  const { island, block, mover, tree, bush, backdropTrees, gear, chip, checkpoint } = kit;
  const rand = seeded(21);

  // ---------- River and riverbanks ----------
  const water = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshStandardMaterial({
    color: 0x2f8f9a, roughness: 0.25, metalness: 0.15,
  }));
  water.rotation.x = -Math.PI / 2;
  water.position.set(0, -0.6, -50);
  water.receiveShadow = true;
  root.add(water);
  for (const s of [-1, 1]) {
    const bank = new THREE.Mesh(new THREE.PlaneGeometry(100, 320), mats.ground);
    bank.rotation.x = -Math.PI / 2;
    bank.position.set(s * 64, 0, -50);
    bank.receiveShadow = true;
    root.add(bank);
  }
  backdropTrees(rand, 130, { xMin: 15, xMax: 60, zMin: -135, zMax: 25, y: 0 });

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
  island(0, 4, -94, 12, 16, { style: 'jungle', h: 7 });        // S9 temple yard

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
  temple.position.set(0, 4, -104);
  root.add(temple);
  block(-12, 4, -105.5, 12, 22, -102.5); // you can't walk through the temple wall
  world.goal = { pos: V(0, 4, -101.6) };

  // ---------- Trees and bushes along the path ----------
  tree(-4, 0, 4.5, 1.2);
  tree(4.2, 0, 4, 1.1);
  tree(-3.6, 0, -19.4, 0.9);
  tree(-3.4, 0.6, -50.2, 1.0);
  tree(-4.4, 1.5, -76.2, 1.1);
  tree(4.4, 1.5, -63.6, 1.0);
  tree(-5, 4, -100.5, 1.2);
  tree(5, 4, -100.5, 1.2);
  tree(-5.4, 4, -87, 1.0);
  bush(4.2, 0, -1.5);
  bush(-4.2, 0, -10);
  bush(3.6, 0, -9.2, 0.8);
  bush(4.4, 1.5, -76, 1.1);
  bush(5.3, 4, -91);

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
    new Beetle(root, V(-4.5, 4, -90), V(4.5, 4, -90), 2.4),
    new Beetle(root, V(4.5, 4, -96), V(-4.5, 4, -96), 2.6),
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
    [-3, 5, -88], [3, 5, -88], [0, 5, -96], [-4, 5, -99], [4, 5, -99],
  ];
  for (const [x, y, z] of gearSpots) gear(x, y, z);

  checkpoint(0, 0.6, -44.5, -3);
  checkpoint(0, 4, -81.5, -2.4);

  // ---------- Hints ----------
  world.hints = [
    { z: 99, text: 'Find the way to the temple. Beams of light mark hidden memory chips!' },
    { z: -7.5, text: 'Beetle Bots! Jump on their backs to knock them out. Bumping into them hurts.' },
    { z: -21.5, text: 'Snapping Plants! They open wide before they bite. Wait for the SNAP, then run past.' },
    { z: -31, text: 'Ride the raft across the river. Don\'t fall in!' },
    { z: -52, text: 'Hop across the stepping stones.' },
    { z: -77, text: 'Too high! Double jump up to the ledge.' },
    { z: -86.5, text: 'The temple! Run through the dark doorway.' },
  ];

  return world;
}
