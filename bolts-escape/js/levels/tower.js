// Level 3: The Crumbling Tower — climb the ruined tower above the clouds at sunset.
// New dangers: crumbling slabs, swinging pendulum blades, wind gusts at the open windows.
// New moves to learn here: Slide (needed for the low wall) and Wall Jump (needed for the shaft).
// New person: Pip, the tower's old caretaker robot, waiting at the top with a clue.
//
// Map (Bolt climbs toward -z, higher and higher):
//   A  Base hall          y 0     z   4 … -10   Gizmo's shop; high ledge on the right (memory 1, double jump)
//   B  Crumbling bridge   y 2.4   z -14 … -32   slabs fall after you step on them; ledge underneath (memory 2)
//   C  Pendulum walkway   y 2.4   z -32 … -62   learn Slide; 3 swinging blades; slide under the low wall
//   D  Wind climb         y 3.6 → 7.2           gusts blow you sideways; far platform (memory 3, needs Dash)
//   E  Wall-jump shaft    y 7.2 → 12            learn Wall Jump, climb between two walls
//   T1 Spin-bar walkway   y 12    z -96 … -118  two spinning spiked bars to jump over (NEW)
//   T2 Crumbling stairs   y 12 → 16.8           slabs going up, with a blade swinging across (NEW)
//   T3 Windy bridge       y 16.8  z -140 … -170 wind gusts and a spin bar on a narrow bridge; memory 4 out in the wind (NEW)
//   T4 Second shaft       y 16.8 → 21.8         spin bars, then wall-jump up again (NEW)
//   U1 The ramparts       y 21.8  z -195 … -225 open-air wall walk: spin bars, a blade, wind; a balcony to look out
//                                       from; a hidden ledge below the wall on the left (gears)
//   U2 Broken bridge      y 21.8  z -225 … -261 crumbling slabs under swinging blades; a high beam SHORTCUT;
//                                       CHALLENGE pillars in the wind on the right (10 gears)
//   U3 Third shaft        y 21.8 → 26.8         spin bar, then wall-jump up once more
//   F  The top            y 26.8                a blade, a last crumbling bridge, Pip's room and the exit
import * as THREE from 'three';
import { makeWorld, mats, seeded } from './common.js';
import { CrumbleSlab, Pendulum, WindGust } from '../traps.js';
import { SpinBar } from '../hazards.js';
import { vines, rocks } from '../nature.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
// The top (Pip's room) was moved this far back and up, to make room for the new middle part
const FZ = -200, FY = 14.8;

export function buildTower(root) {
  const { world, kit } = makeWorld(root, {
    label: 'Level 3: Crumbling Tower',
    name: 'Level 3: The Crumbling Tower',
    subtitle: 'Climb to the very top',
    spawn: V(0, 0, 1.5),
    killY: -6,
    parTime: 630,
    sky: 0xf0b890,                 // warm sunset near the horizon…
    skyTop: 0x3c4f8e,              // …deep blue-purple overhead
    hillColor: 0x6a6a5a,
    fogNear: 45, fogFar: 150,
    hemi: 0.85, sun: 2.3,
    envLight: 0.3,
    surface: 'stone',
    ambience: 'meadow',
    reverb: [0.22, 1.8],
    motes: { rate: 3, color: 0xfff0d8, glow: false },
    introToast: 'The tower… she said she\'d wait at the very top.',
    completeTitle: 'Crumbling Tower complete!',
    completeText: 'Pip waves goodbye from the top of the tower. A bridge of light stretches out into the clouds… Next: Level 4, the Cloud Gardens!',
    memories: [
      {
        title: 'The Name on the Toolbox',
        text: 'A cosy workshop, full of springs and wires. The girl is screwing on Bolt\'s very first leg, tongue sticking out as she concentrates. ' +
          'Her old red toolbox has a name painted on the lid in wobbly letters: LINA. ' +
          '"There," she whispers. "Now you can walk, little one."',
      },
      {
        title: 'Up the Stairs',
        text: 'Everyone is running up the tower stairs. BOOM. BOOM. The whole tower shakes: the Stone Guardian is awake. ' +
          'Lina stops halfway up and looks back down into the dark, where Bolt is sleeping. ' +
          'Her grandpa pulls her hand. "Come on, Lina! He\'ll find you. He always does."',
      },
      {
        title: 'The Sky Bridge',
        text: 'The top of the tower, at sunset. Lina points to a shimmering bridge of light stretching out into the clouds. ' +
          '"Grandpa says there are gardens up there, floating in the sky," she says. ' +
          '"When you wake up, Bolt, we\'ll cross it together. I promise."',
      },
      {
        title: 'Counting Sunsets',
        text: 'Lina sits on the windy tower wall with her legs dangling over the clouds. She scratches another line into the stone: ' +
          'one line for every sunset she has waited. There are a lot of lines. ' +
          '"Pip says you might sleep for a hundred years," she sighs. "That\'s okay. I\'m very good at waiting."',
      },
    ],
  });
  const { island, gear, chip, checkpoint, exitArch, upgrade, shopkeeper, clouds, sign } = kit;
  const rand = seeded(303);

  // ---------- Building helpers ----------
  const walls = [];
  // a stone wall from (x1, z1) to (x2, z2), height y0 … y1 (solid, and the camera stays out of it)
  function wall(x1, z1, x2, z2, y0, y1, mat = mats.templeWall) {
    const minX = Math.min(x1, x2), maxX = Math.max(x1, x2), minZ = Math.min(z1, z2), maxZ = Math.max(z1, z2);
    const m = new THREE.Mesh(new THREE.BoxGeometry(maxX - minX, y1 - y0, maxZ - minZ), mat);
    m.position.set((minX + maxX) / 2, (y0 + y1) / 2, (minZ + maxZ) / 2);
    m.castShadow = m.receiveShadow = true;
    root.add(m);
    world.solids.push({ min: V(minX, y0, minZ), max: V(maxX, y1, maxZ), delta: V(0, 0, 0), surface: 'stone' });
    world.camBlockers.push(m);
    walls.push({ minX, maxX, minZ, maxZ, y0, y1 });
    return m;
  }
  // a low stone railing along the edge of a walkway (stops knockbacks from throwing you off)
  function railing(x, z1, z2, y) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.45, Math.abs(z2 - z1)), mats.templeStone);
    m.position.set(x, y + 0.225, (z1 + z2) / 2);
    m.castShadow = m.receiveShadow = true;
    root.add(m);
    world.solids.push({ min: V(x - 0.15, y, Math.min(z1, z2)), max: V(x + 0.15, y + 0.45, Math.max(z1, z2)), delta: V(0, 0, 0), surface: 'stone' });
    // little posts along it
    for (let z = Math.max(z1, z2); z >= Math.min(z1, z2); z -= 2) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.65, 0.4), mats.templeStone);
      p.position.set(x, y + 0.32, z);
      p.castShadow = true;
      root.add(p);
    }
  }
  // the old tower stonework going down from a platform into the clouds
  function pillarBelow(x, top, z, w, d) {
    const h = top + 46;
    const m = new THREE.Mesh(new THREE.BoxGeometry(w * 0.86, h, d * 0.86), mats.templeWall);
    m.position.set(x, top - h / 2 - 0.4, z);
    m.receiveShadow = true;
    root.add(m);
  }
  // a cloth banner hanging on a wall, waving in the wind
  const bannerMat = new THREE.MeshStandardMaterial({ color: 0x9a2a2a, roughness: 0.9, side: THREE.DoubleSide });
  function banner(x, y, z, rotY) {
    const geo = new THREE.PlaneGeometry(0.9, 2.2, 1, 8);
    geo.translate(0, -1.1, 0);
    const m = new THREE.Mesh(geo, bannerMat);
    m.position.set(x, y, z);
    m.rotation.y = rotY;
    m.castShadow = true;
    root.add(m);
    const base = geo.attributes.position.array.slice();
    const ph = x + z;
    world.animated.push((dt, t) => {
      const p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const y0 = base[i * 3 + 1];
        p.setZ(i, Math.sin(t * 2.2 + y0 * 2 + ph) * 0.12 * -y0 / 2.2);
      }
      p.needsUpdate = true;
    });
  }

  // ---------- Pip: the tower's old caretaker robot ----------
  function makePip(x, y, z) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    const rust = new THREE.MeshStandardMaterial({ color: 0xa8653a, metalness: 0.6, roughness: 0.65 });
    const brass = new THREE.MeshStandardMaterial({ color: 0xc8a050, metalness: 0.9, roughness: 0.3 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x2a2622, roughness: 0.6 });
    const eye = new THREE.MeshStandardMaterial({ color: 0xffe8a0, emissive: 0xffb030, emissiveIntensity: 2.5 });
    const add = (geo, mat, px, py, pz, parent = g) => { const m = new THREE.Mesh(geo, mat); m.position.set(px, py, pz); m.castShadow = true; parent.add(m); return m; };
    const body = new THREE.Group(); g.add(body);
    add(new THREE.CylinderGeometry(0.32, 0.38, 0.7, 16), rust, 0, 0.55, 0, body);         // tin-can body
    add(new THREE.TorusGeometry(0.35, 0.03, 6, 24), brass, 0, 0.75, 0, body).rotation.x = Math.PI / 2;
    add(new THREE.SphereGeometry(0.3, 18, 12), rust, 0, 1.08, 0, body);                     // round head
    add(new THREE.CylinderGeometry(0.17, 0.17, 0.08, 18), brass, 0, 1.1, 0.27, body).rotation.x = Math.PI / 2;
    add(new THREE.SphereGeometry(0.12, 14, 10), eye, 0, 1.1, 0.29, body);                   // one big friendly eye
    add(new THREE.CylinderGeometry(0.2, 0.2, 0.06, 6), dark, 0, 1.38, 0, body);              // a little flat cap
    add(new THREE.CylinderGeometry(0.13, 0.13, 0.12, 12), dark, 0, 0.12, 0, body).rotation.z = Math.PI / 2;  // wheel
    // his broom
    const arm = new THREE.Group(); arm.position.set(0.36, 0.7, 0.05); body.add(arm);
    add(new THREE.CylinderGeometry(0.03, 0.03, 1.3, 6), new THREE.MeshStandardMaterial({ color: 0x8a6a3a }), 0, -0.1, 0.12, arm).rotation.x = 0.25;
    add(new THREE.ConeGeometry(0.16, 0.35, 10), new THREE.MeshStandardMaterial({ color: 0xd8b860, roughness: 1 }), 0, -0.8, 0.28, arm);
    root.add(g);
    world.animated.push((dt, t) => {
      body.rotation.y = Math.sin(t * 0.7) * 0.4;      // looks around
      arm.rotation.x = Math.sin(t * 3) * 0.25;         // sweeping
      body.position.y = Math.abs(Math.sin(t * 3)) * 0.03;
    });
    world.npcs = [{
      look: body,   // turns to watch Bolt when he comes close
      pos: V(x, y, z),
      name: 'Pip',
      title: 'Pip, the Tower Keeper',
      text: '"B-Bolt? Is it really you?!" The little rusty robot drops his broom. "I\'m Pip! I\'ve looked after this tower for a hundred years. ' +
        'Lina waited right here for you, every single sunset. But the Guardian kept getting closer… so she crossed the Sky Bridge to the Cloud Gardens. ' +
        'She asked me to tell you: follow the light, and find Gran Willow in the gardens. She\'ll know what to do next!"',
    }];
  }

  // ======================================================================
  // A  Base hall (y 0)
  // ======================================================================
  island(0, 0, -3, 10, 14, { style: 'temple', h: 3 });
  pillarBelow(0, -3, -3, 10, 14);
  wall(-5.5, 4.5, -5, -10, 0, 5);
  wall(5, 4.5, 5.5, -10, 0, 5);
  wall(-5.5, 4.5, 5.5, 4, 0, 5);
  banner(-4.95, 4.2, -2, Math.PI / 2);
  banner(4.95, 4.2, -6, -Math.PI / 2);
  shopkeeper(-3.9, 0, -1, Math.PI / 2);
  // high ledge on the right (memory 1, double jump up)
  island(3.9, 2.6, -7, 2, 2, { style: 'temple', h: 2.6 });
  chip(3.9, 3.5, -7);
  // two big steps up to the bridge
  island(0, 1.2, -11.5, 4, 3, { style: 'temple', h: 4.2 });
  island(0, 2.4, -17, 6, 6, { style: 'temple', h: 5.4 });
  pillarBelow(0, -3, -17, 6, 6);

  // ======================================================================
  // B  Crumbling bridge (y 2.4)
  // ======================================================================
  const slabs = [];
  for (const [x, z] of [[0, -22], [0.6, -24.75], [-0.6, -27.5], [0.3, -30.25]]) slabs.push(new CrumbleSlab(root, world, x, 2.4, z, 2, 2));
  // secret ledge underneath, and a way back up (memory 2)
  island(-4.5, 0.4, -26, 2.2, 2.2, { style: 'temple', h: 1 });
  island(-4.5, 1.4, -30.5, 2, 2, { style: 'temple', h: 1 });
  chip(-4.5, 1.3, -26);

  // ======================================================================
  // C  Pendulum walkway (y 2.4) — learn Slide here
  // ======================================================================
  island(0, 2.4, -35, 6, 6, { style: 'temple', h: 3 });           // landing; checkpoint 1
  pillarBelow(0, -0.6, -35, 6, 6);
  upgrade(2.2, 3.3, -36.5, 'slide');
  island(0, 2.4, -47, 3, 18, { style: 'temple', h: 1.2 });        // the walkway, z -38 … -56
  railing(-1.65, -38, -56, 2.4);
  railing(1.65, -38, -56, 2.4);
  const pendulums = [
    new Pendulum(root, 0, 11.3, -41, 8, 0.62, 3, 0),
    new Pendulum(root, 0, 11.3, -45.5, 8, 0.62, 3, 0.8),
    new Pendulum(root, 0, 11.3, -50, 8, 0.62, 3, 1.6),
  ];
  // stone arches that hold the pendulums
  for (const z of [-41, -45.5, -50]) {
    for (const s of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.7, 26, 0.7), mats.templeWall);
      post.position.set(s * 5.2, -1.7 + 3, z);
      post.castShadow = true;
      root.add(post);
    }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(11.1, 0.6, 0.8), mats.templeWall);
    beam.position.set(0, 11.6, z);
    beam.castShadow = true;
    root.add(beam);
  }
  // the low wall: only a sliding robot fits under it
  wall(-3, -53.5, 3, -55, 3.15, 6.5);
  island(0, 2.4, -59, 5, 6, { style: 'temple', h: 3 });           // z -56 … -62
  pillarBelow(0, -0.6, -59, 5, 6);

  // ======================================================================
  // D  Wind climb up the outside of the tower
  // ======================================================================
  island(0, 3.6, -64.5, 3, 3, { style: 'temple', h: 1.2 });
  island(0.5, 4.8, -68.5, 3, 3, { style: 'temple', h: 1.2 });
  island(-0.5, 6.0, -72.5, 3, 3, { style: 'temple', h: 1.2 });
  island(0, 7.2, -76.5, 3, 3, { style: 'temple', h: 1.2 });
  // the broken tower wall on the left: the wind blows in through its gaps and pushes Bolt to the right
  for (const [z, h] of [[-63, 6], [-67, 4.5], [-71, 7], [-75, 5]]) {
    // the wall reaches all the way down like the rest of the tower (it used to start in mid-air at y 3)
    const w = new THREE.Mesh(new THREE.BoxGeometry(1, h + 49, 2.2), mats.templeWall);
    w.position.set(-4.5, 3 + h - (h + 49) / 2, z);
    w.castShadow = true;
    root.add(w);
  }
  const gust = new WindGust(-4, 2.8, -78, 3, 10, -62.5, { x: 1, z: 0 }, 4, 4.5, 0);
  // far platform out to the right (memory 3): too far for a jump, you need to DASH
  island(9, 6.0, -72.5, 2, 2, { style: 'temple', h: 1.2 });
  chip(9, 6.9, -72.5);

  // ======================================================================
  // E  Wall-jump shaft (learn Wall Jump first)
  // ======================================================================
  island(0, 7.2, -84.5, 7, 12, { style: 'temple', h: 3 });         // z -78.5 … -90.5 (the shaft's floor too); checkpoint 2
  pillarBelow(0, 4.2, -84.5, 7, 12);
  upgrade(2.3, 8.1, -83.5, 'wall');
  wall(-2.0, -85.5, -1.5, -90.5, 7.2, 13.5);
  wall(1.5, -85.5, 2.0, -90.5, 7.2, 13.5);
  banner(-1.45, 13, -88, Math.PI / 2);
  island(0, 12, -93, 10, 5, { style: 'temple', h: 5 });            // top ledge, z -90.5 … -95.5 (wide, so you land safely)
  pillarBelow(0, 7, -93, 10, 5);

  // ======================================================================
  // T1  Spin-bar walkway (NEW)
  // ======================================================================
  island(0, 12, -106.75, 6, 22.5, { style: 'temple', h: 3 });       // z -95.5 … -118
  pillarBelow(0, 9, -106.75, 6, 22.5);
  railing(-2.85, -96, -118, 12);
  railing(2.85, -96, -118, 12);
  banner(-2.85, 16, -107, Math.PI / 2);
  sign(-2.1, 12, -97, 'I waited here for 100 sunsets. Keep climbing, Bolt! - Lina', 0.4);

  // ======================================================================
  // T2  Crumbling stairs going up, with a blade swinging across (NEW)
  // ======================================================================
  const newSlabs = [[0, 13.2, -120.5], [1.4, 14.4, -124], [-0.6, 15.6, -127.5], [0.8, 16.8, -131]]
    .map(([x, y, z]) => new CrumbleSlab(root, world, x, y, z, 2, 2));
  const t2blade = new Pendulum(root, 0, 25.6, -127.5, 8, 0.62, 3, 0.6);
  for (const s of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.7, 40, 0.7), mats.templeWall);
    post.position.set(s * 5.2, 6, -127.5);
    root.add(post);
  }
  const t2beam = new THREE.Mesh(new THREE.BoxGeometry(11.1, 0.6, 0.8), mats.templeWall);
  t2beam.position.set(0, 25.9, -127.5);
  root.add(t2beam);
  island(0, 16.8, -137, 6, 6, { style: 'temple', h: 3 });           // landing, z -134 … -140; checkpoint 4
  pillarBelow(0, 13.8, -137, 6, 6);

  // ======================================================================
  // T3  Windy bridge (NEW): gusts blow from the right, a spin bar in the middle
  // ======================================================================
  island(0, 16.8, -155, 3.8, 30, { style: 'temple', h: 1.2 });        // z -140 … -170
  pillarBelow(0, 15.6, -147, 3.8, 4);
  pillarBelow(0, 15.6, -163, 3.8, 4);
  for (const [z, h] of [[-144, 5], [-150, 7], [-158, 4.5], [-165, 6]]) {   // broken wall on the right where the wind comes in
    const w = new THREE.Mesh(new THREE.BoxGeometry(1, h + 62.2, 2.2), mats.templeWall);   // down to the tower's base too
    w.position.set(5, 16.2 + h - (h + 62.2) / 2, z);
    w.castShadow = true;
    root.add(w);
  }
  const gust2 = new WindGust(-3, 16, -168, 5, 23, -141, { x: -1, z: 0 }, 4.2, 5, 1.5);
  // memory 4: a little platform out to the left. The wind blows toward it… use a gust, or DASH
  island(-7.5, 16.8, -153, 2, 2, { style: 'temple', h: 1.2 });
  chip(-7.5, 17.7, -153);

  // ======================================================================
  // T4  Second wall-jump shaft (NEW)
  // ======================================================================
  island(0, 16.8, -180.25, 7, 20.5, { style: 'temple', h: 3 });     // z -170 … -190.5
  pillarBelow(0, 13.8, -180.25, 7, 20.5);
  wall(-2.0, -185.5, -1.5, -190.5, 16.8, 23.3);
  wall(1.5, -185.5, 2.0, -190.5, 16.8, 23.3);
  banner(1.45, 23, -188, -Math.PI / 2);
  island(0, 21.8, -193, 10, 5, { style: 'temple', h: 5 });          // top ledge, z -190.5 … -195.5
  pillarBelow(0, 16.8, -193, 10, 5);

  // ======================================================================
  // U1  The ramparts: an open wall walk high above the clouds (NEW)
  // ======================================================================
  island(0, 21.8, -210.25, 10, 29.5, { style: 'temple', h: 3 });   // z -195.5 … -225
  pillarBelow(0, 18.8, -210.25, 10, 29.5);
  for (let z = -197; z > -224; z -= 2.5) {        // battlements along both edges (just for looks)
    for (const sx of [-1, 1]) {
      if (sx === 1 && z < -201 && z > -209) continue;   // the gap to the balcony
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.8, 1.2), mats.templeStone);
      m.position.set(sx * 4.9, 22.2, z);
      m.castShadow = true;
      root.add(m);
    }
  }
  //     Look-around spot: a balcony out over the clouds, where Lina counted sunsets
  island(8.6, 21.8, -205, 5, 6, { style: 'temple', h: 1.5 });
  railing(10.95, -202.2, -207.8, 21.8);
  sign(9.5, 21.8, -203, 'One line for every sunset I waited: |||||||||||||||| - L', -Math.PI / 2);
  banner(6.2, 25.5, -207.9, 0);
  //     Secret: a ledge hanging below the wall on the left. Drop down… then double jump back up!
  island(-7.2, 19.8, -217, 2.4, 2.4, { style: 'temple', h: 1 });

  // ======================================================================
  // U2  The broken bridge, under swinging blades (NEW)
  // ======================================================================
  const u2Slabs = [[0, -228], [1.3, -231.5], [-1, -235], [0.6, -242.5], [-0.8, -246], [0.5, -249.5]]
    .map(([x, z]) => new CrumbleSlab(root, world, x, 21.8, z, 2, 2));
  island(0, 21.8, -239, 3, 3, { style: 'temple', h: 1.5 });          // a solid rest stop in the middle
  pillarBelow(0, 20.3, -239, 3, 3);
  const u2Blades = [-231.5, -239, -246].map((z, i) => new Pendulum(root, 0, 30.6, z, 8, 0.62, 3, i * 0.9));
  for (const z of [-231.5, -239, -246]) {
    for (const sx of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.7, 50, 0.7), mats.templeWall);
      post.position.set(sx * 5.2, 6, z);
      root.add(post);
    }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(11.1, 0.6, 0.8), mats.templeWall);
    beam.position.set(0, 30.9, z);
    root.add(beam);
  }
  island(0, 21.8, -257.25, 6, 7.5, { style: 'temple', h: 3 });       // z -253.5 … -261; checkpoint
  pillarBelow(0, 18.8, -257.25, 6, 7.5);
  //     Shortcut: a narrow beam high above the bridge, on the left. The wind blows across it!
  island(-3.6, 24.4, -240, 0.9, 24, { style: 'temple', h: 0.4 }).noGrow = true;    // z -228 … -252
  const u2gust = new WindGust(-6, 23.5, -253, 0, 28, -227, { x: 1, z: 0 }, 3.2, 5, 2.5);
  //     Challenge: tiny pillars out in the wind on the right. 10 gears at the end!
  for (const [x, y, z] of [[7, 22.6, -230], [9.4, 23.4, -233.5], [11.4, 24.2, -237.5], [13.4, 25, -241.5]]) {
    island(x, y, z, 1.2, 1.2, { style: 'temple', h: 1 }).noGrow = true;
    pillarBelow(x, y - 1, z, 1.2, 1.2);
  }
  island(15, 25.8, -246.5, 2.6, 2.6, { style: 'temple', h: 1.2 }).noGrow = true;
  for (const [x, y, z] of [[11.5, 24.4, -251], [7, 23, -254.5]]) {   // the way back down to the path
    island(x, y, z, 1.6, 1.6, { style: 'temple', h: 1 }).noGrow = true;
    pillarBelow(x, y - 1, z, 1.6, 1.6);
  }
  const u2gust2 = new WindGust(6, 22, -250, 17, 30, -228, { x: 1, z: 0 }, 3.4, 4.6, 0);
  sign(2.4, 21.8, -224, 'CHALLENGE! Pillars in the wind on the right: 10 gears at the end!', -0.5);

  // ======================================================================
  // U3  Third wall-jump shaft (NEW)
  // ======================================================================
  island(0, 21.8, -273, 7, 24, { style: 'temple', h: 3 });          // z -261 … -285 (it goes on under the shaft)
  pillarBelow(0, 18.8, -273, 7, 24);
  wall(-2.0, -280, -1.5, -285, 21.8, 27.3);
  wall(1.5, -280, 2.0, -285, 21.8, 27.3);
  banner(-1.45, 27, -282.5, Math.PI / 2);
  island(0, 26.8, -289, 10, 8, { style: 'temple', h: 5 });          // top ledge, z -285 … -293
  pillarBelow(0, 21.8, -289, 10, 8);

  // ======================================================================
  // F  The top: one blade, a last crumbling bridge, Pip's room
  // ======================================================================
  const topBlade = new Pendulum(root, 0, 20.9 + FY, -94 + FZ, 8, 0.6, 3, 0.4);
  for (const s of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.7, 40, 0.7), mats.templeWall);
    post.position.set(s * 5.0, 7.1 + 3 + FY - 6, -94 + FZ);
    root.add(post);
  }
  const topBeam = new THREE.Mesh(new THREE.BoxGeometry(10.7, 0.6, 0.8), mats.templeWall);
  topBeam.position.set(0, 21.2 + FY, -94 + FZ);
  root.add(topBeam);
  for (const [x, z] of [[0, -97], [-0.5, -99.75], [0.5, -102.5]]) slabs.push(new CrumbleSlab(root, world, x, 12 + FY, z + FZ, 2, 2));
  island(0, 12 + FY, -108 + FZ, 9, 8, { style: 'temple', h: 3 });            // Pip's room, z -104 … -112
  pillarBelow(0, 9 + FY, -108 + FZ, 9, 8);
  wall(-4.5, -104.5 + FZ, -4, -112 + FZ, 12 + FY, 15.5 + FY);
  wall(4, -104.5 + FZ, 4.5, -112 + FZ, 12 + FY, 15.5 + FY);
  banner(-3.95, 15.3 + FY, -107 + FZ, Math.PI / 2);
  banner(3.95, 15.3 + FY, -107 + FZ, -Math.PI / 2);
  makePip(-1.8, 12 + FY, -107.5 + FZ);
  exitArch(0, 12 + FY, -111 + FZ);

  // NEW: spin bars on the walkway and in the shaft room
  const spinBars = [
    new SpinBar(root, world, 0, 12, -101.5, { len: 2.7, speed: 1.6 }),
    new SpinBar(root, world, 0, 12, -112, { len: 2.7, speed: -1.9, phase: 1 }),
    new SpinBar(root, world, 0, 16.8, -155, { len: 1.8, speed: 2.0 }),
    new SpinBar(root, world, 0, 16.8, -176.5, { len: 3.3, speed: 1.4, phase: 2 }),
  ];
  // U1–U3 dangers
  spinBars.push(
    new SpinBar(root, world, -1.5, 21.8, -201, { len: 3.2, speed: 1.5 }),
    new SpinBar(root, world, 1.5, 21.8, -219, { len: 3.2, speed: -1.7, phase: 1.2 }),
    new SpinBar(root, world, 0, 21.8, -271, { len: 3.3, speed: 1.6, phase: 0.5 }),
  );
  const u1blade = new Pendulum(root, 0, 30.6, -210, 8, 0.7, 2.8, 0.3);
  for (const sx of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.7, 50, 0.7), mats.templeWall);
    post.position.set(sx * 5.7, 6, -210);
    root.add(post);
  }
  const u1beam = new THREE.Mesh(new THREE.BoxGeometry(12.1, 0.6, 0.8), mats.templeWall);
  u1beam.position.set(0, 30.9, -210);
  root.add(u1beam);
  const u1gust = new WindGust(-5, 21.5, -224, 5, 28, -212, { x: 1, z: 0 }, 3.5, 5.5, 1);
  world.enemies.push(...slabs, ...pendulums, gust, topBlade, ...newSlabs, t2blade, gust2, ...spinBars,
    u1blade, u1gust, ...u2Slabs, ...u2Blades, u2gust, u2gust2);

  // ---------- Checkpoints ----------
  checkpoint(0, 2.4, -34, -2.4);
  checkpoint(0, 7.2, -80, -2.6);
  checkpoint(0, 12, -92, -2);
  checkpoint(0, 16.8, -135.5, -2.4);
  checkpoint(0, 21.8, -192, -2);
  checkpoint(0, 21.8, -256.5, -2.4);
  checkpoint(0, 26.8, -286.5, -2);

  // ---------- Gears ----------
  const gearSpots = [
    // A
    [0, 1, -1.5], [0, 1, -4.5], [-3, 1, -6], [3, 1, -3], [0, 1, -8.5], [0, 2.2, -11.5], [0, 3.4, -15.5], [3.9, 3.6, -6.2],
    // B
    [0, 3.4, -22], [0.6, 3.4, -24.75], [-0.6, 3.4, -27.5], [0.3, 3.4, -30.25], [-4.5, 1.4, -24.5], [-4.5, 2.4, -30.5],
    // C
    [0, 3.4, -38.5], [0, 3.4, -43.2], [0, 3.4, -47.7], [0, 3.4, -52], [0, 2.9, -54.2], [0, 3.4, -58],
    // D
    [0, 4.6, -64.5], [0.5, 5.8, -68.5], [-0.5, 7, -72.5], [0, 8.2, -76.5], [4.5, 7.6, -72.5],
    // E
    [-2, 8.2, -80.5], [0, 9.5, -87], [0, 11.2, -88.5], [0, 13, -92],
    // F
    [0, 13 + FY, -97 + FZ], [-0.5, 13 + FY, -99.75 + FZ], [0.5, 13 + FY, -102.5 + FZ], [0, 13 + FY, -105.5 + FZ], [2.5, 13 + FY, -108 + FZ],
    // NEW T1–T4
    [0, 13, -97.5], [-1.8, 13, -104], [1.8, 13, -107], [0, 13, -115.5],
    [0, 14.2, -120.5], [1.4, 15.4, -124], [-0.6, 16.6, -127.5], [0.8, 17.8, -131],
    [0, 17.8, -137], [0, 17.8, -145], [0, 17.8, -150], [0, 17.8, -160], [0, 17.8, -165], [-3.5, 18, -153], [-5.5, 18, -153],
    [-2.5, 17.8, -173], [2.5, 17.8, -179], [0, 19.5, -188], [0, 21.2, -189], [0, 22.8, -192],
    // U1–U3
    [0, 22.8, -198], [-3, 22.8, -204], [3, 22.8, -214], [0, 22.8, -222], [7.5, 22.8, -204], [9.5, 22.8, -206],
    [-6.6, 20.8, -216.4], [-7.8, 20.8, -216.4], [-6.6, 20.8, -217.6], [-7.8, 20.8, -217.6], [-7.2, 21.8, -217],
    [0, 22.8, -228], [1.3, 22.8, -231.5], [-1, 22.8, -235], [0, 22.8, -239], [0.6, 22.8, -242.5], [-0.8, 22.8, -246], [0.5, 22.8, -249.5],
    [-3.6, 25.4, -230], [-3.6, 25.4, -236], [-3.6, 25.4, -242], [-3.6, 25.4, -248],
    [14.2, 26.8, -245.7], [15, 26.8, -245.7], [15.8, 26.8, -245.7], [14.2, 26.8, -246.5], [15.8, 26.8, -246.5],
    [14.2, 26.8, -247.3], [15, 26.8, -247.3], [15.8, 26.8, -247.3], [15, 27.8, -246.5], [15, 26.8, -246.5],
    [0, 22.8, -258], [-2.5, 22.8, -265], [2.5, 22.8, -276], [0, 24.5, -282.5], [0, 26.2, -283], [0, 27.8, -287],
  ];
  for (const [x, y, z] of gearSpots) gear(x, y, z);

  // ---------- Hints ----------
  world.hints = [
    { z: 99, text: 'The Crumbling Tower. Climb all the way to the top!' },
    { z: -19.5, text: 'Cracked slabs crumble a moment after you land. Keep hopping!' },
    { z: -38, text: 'Swinging blades! Wait for one to swing past, then run.' },
    { z: -52.5, text: 'A low wall! Run at it and SLIDE underneath.' },
    { z: -61.5, text: 'Wind! White streaks mean a gust is coming. Hold against it or wait on a platform.' },
    { z: -84.5, text: 'Jump into a wall, then jump again to spring off it. Bounce between the walls to climb!' },
    { z: -96, text: 'Spinning bars! Jump over them as they sweep past.' },
    { z: -118.5, text: 'Crumbling stairs going up, and a blade swinging across. Don\'t stop!' },
    { z: -140.5, text: 'The wind blows from the right here. Brace yourself!' },
    { z: -182, text: 'Another shaft! Wall-jump your way up to the very top.' },
    { z: -196, text: 'The ramparts! Look out from the balcony on the right… and peek over the left wall.' },
    { z: -225, text: 'Crumbling bridge under swinging blades. Or try the high beam on the left!' },
    { z: -262, text: 'One last shaft. Wall-jump all the way up to Pip!' },
  ];

  // ---------- The world around: clouds below, the jungle far down, sunset sky ----------
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), mats.ground);
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, -48, -50);
  root.add(ground);
  kit.backdropTrees(rand, 150, { xMin: 25, xMax: 140, zMin: -400, zMax: 60, y: -48, sMin: 5, sMax: 9 });
  clouds(rand, 14);
  // a layer of clouds below the tower
  const lowCloud = new THREE.MeshStandardMaterial({ color: 0xfff0e8, roughness: 1, emissive: 0x8a6a60, transparent: true, opacity: 0.85 });
  const puff = new THREE.IcosahedronGeometry(1, 3);
  for (let i = 0; i < 40; i++) {
    const c = new THREE.Mesh(puff, lowCloud);
    const side = rand() < 0.5 ? -1 : 1;
    c.position.set(side * (9 + rand() * 60), -10 - rand() * 12, 10 - rand() * 340);
    c.scale.set(6 + rand() * 8, 2 + rand() * 2, 5 + rand() * 6);
    root.add(c);
  }

  // ---------- Ruins: vines and rubble ----------
  for (const w of walls) {
    if (w.y1 - w.y0 < 3) continue;
    const alongX = (w.maxX - w.minX) >= (w.maxZ - w.minZ);
    const len = alongX ? w.maxX - w.minX : w.maxZ - w.minZ;
    for (let t = 1 + rand() * 2; t < len - 0.5; t += 3 + rand() * 3) {
      if (rand() < 0.4) continue;
      for (const side of [-1, 1]) {
        const x = alongX ? w.minX + t : (side < 0 ? w.minX - 0.05 : w.maxX + 0.05);
        const z = alongX ? (side < 0 ? w.minZ - 0.05 : w.maxZ + 0.05) : w.minZ + t;
        vines(root, world, rand, x, w.y1, z, alongX ? V(0, 0, side) : V(side, 0, 0), 2 + Math.floor(rand() * 2), 1.5 + rand() * 2);
      }
    }
  }
  const pebbles = [];
  for (let i = 0; i < 40; i++) {
    const [x, y, z] = [[-4.4, 0, -4], [4.4, 0, -2], [-2.6, 2.4, -36], [2.6, 2.4, -60], [-3, 7.2, -84], [3.5, 12 + FY, -110 + FZ]][i % 6];
    pebbles.push([x + (rand() - 0.5) * 1.6, y, z + (rand() - 0.5) * 3, 0.06 + rand() * 0.18]);
  }
  rocks(root, mats.templeStone, pebbles);

  return world;
}
