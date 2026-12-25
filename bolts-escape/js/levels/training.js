// Training Ground: floating sky islands where Bolt learns to run, jump and double jump.
import * as THREE from 'three';
import { makeWorld, mats, seeded } from './common.js';

export function buildTraining(root) {
  const { world, kit } = makeWorld(root, {
    label: 'Training Ground',
    name: 'Training Ground',
    subtitle: 'The Waking Clearing',
    spawn: new THREE.Vector3(0, 0, 2.5),
    killY: -7,
    parTime: 60,
    introToast: 'Bzzt… where am I?',
    completeTitle: 'Training complete!',
    completeText: "Bolt's legs work. Now the real escape begins: the Jungle Floor!",
  });
  const { island, tree, gear, checkpoint, exitArch, backdropTrees, clouds, shopkeeper } = kit;
  const rand = seeded(7);

  // ---------- Floating islands ----------
  island(0, 0, 0, 10, 10, { h: 3 });   // start
  island(6.5, 1.5, -3, 2, 2);           // secret ledge (right)
  island(0, 0, -9, 5, 5);
  island(0, 1, -15, 4, 4);
  island(0, 2, -21, 5, 5);              // checkpoint 1
  island(-4.5, 4.8, -21.5, 2, 2);       // secret ledge (needs a double jump)
  island(0, 4.6, -27, 4, 4);            // tall step: double jump
  island(0, 4.6, -37, 5, 5);            // after the big gap; checkpoint 2
  island(2.5, 5.2, -43, 2.2, 2.2);      // pillar hops
  island(-1.5, 5.8, -46.5, 2.2, 2.2);
  island(2, 6.4, -50, 2.2, 2.2);
  island(0, 6.4, -57, 7, 7, { h: 2 });  // exit

  shopkeeper(4.2, 0, -2, -Math.PI / 2);   // Gizmo's shop, on the right of the start
  tree(-3.8, 0, 3.6, 1.2);
  tree(3.9, 0, 3.2, 1.0);
  tree(-4, 0, -3.5, 0.9);
  tree(1.9, 4.6, -38.8, 0.8);
  tree(-2.8, 6.4, -59.5, 1.1);
  tree(2.8, 6.4, -59.5, 1.1);

  // ---------- The jungle far below ----------
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(500, 500), mats.ground);
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, -10, -40);
  ground.receiveShadow = true;
  const river = new THREE.Mesh(new THREE.PlaneGeometry(14, 260), mats.river);
  river.rotation.x = -Math.PI / 2;
  river.position.set(0, -9.95, -50);
  root.add(ground, river);
  backdropTrees(rand, 80, { xMin: 10, xMax: 65, zMin: -125, zMax: 25, y: -10 });

  // The temple in the distance
  for (let i = 0; i < 5; i++) {
    const size = 44 - i * 8;
    const step = new THREE.Mesh(new THREE.BoxGeometry(size, 5, size * 0.8), mats.stone);
    step.position.set(0, -7.5 + i * 5, -125);
    root.add(step);
  }
  const door = new THREE.Mesh(new THREE.BoxGeometry(5, 7, 1), mats.darkStone);
  door.position.set(0, -6.5, -107.7);
  root.add(door);

  clouds(rand);

  // ---------- Gears ----------
  const gearSpots = [
    [0, 1, -1.5], [0, 1.9, -5.8], [0, 1, -9], [0, 2.6, -12.3], [0, 2, -15], [0, 3.2, -17.8],
    [-1.5, 3, -21.5], [1.5, 3, -21.5], [0, 5.6, -26.5],
    [0, 6.6, -30.5], [0, 7.1, -32], [0, 6.6, -33.5], [0, 5.6, -37],
    [2.5, 6.2, -43], [-1.5, 6.8, -46.5], [2, 7.4, -50], [0, 7.4, -55],
    [6.5, 2.6, -3],     // secret
    [-4.5, 5.8, -21.5], // secret
  ];
  for (const [x, y, z] of gearSpots) gear(x, y, z);

  checkpoint(0, 2, -21, -2);
  checkpoint(0, 4.6, -37, -2);
  exitArch(0, 6.4, -58.5);

  // ---------- Tutorial hints ----------
  world.hints = [
    { z: 99, desktop: 'Move with WASD or the arrow keys. Turn the camera with Q / E or by dragging the mouse.',
      touch: 'Move with the joystick. Drag the screen to turn the camera.' },
    { z: -3.5, desktop: 'Press SPACE to jump. Hold it to jump higher!', touch: 'Tap JUMP to jump. Hold it to jump higher!' },
    { z: -18.5, desktop: 'That ledge is too high! Jump, then press SPACE again in the air to DOUBLE JUMP.',
      touch: 'That ledge is too high! Jump, then tap JUMP again in the air to DOUBLE JUMP.' },
    { z: -29.5, text: 'Big gap! Run, jump, and double jump near the top.' },
    { z: -40.5, text: "Hop across the pillars. Watch Bolt's shadow to see where he'll land." },
    { z: -53, text: 'Run into the glowing doorway!' },
  ];

  return world;
}
