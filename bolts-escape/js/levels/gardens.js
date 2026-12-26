// Level 4: The Cloud Gardens — floating flower islands high above the clouds.
// New dangers: bouncy mushrooms, moving islands, blinking light bridges, thorn bushes and bee bots.
// New person: Gran Willow, the old lady who looks after the gardens. She knows where Lina went.
//
// Map (Bolt travels toward -z):
//   A  Start garden       y 0     z   4 … -8    Gizmo's shop; a mushroom up to a high island (memory 1)
//   B  Moving islands     y 0→1.6 z  -8 … -22   three islands drifting side to side
//   C  Bee meadow         y 1.6   z -22 … -51   a narrow path with thorn bushes and two bee bots
//   D  Light bridge       y 1.6   z -51 … -64   tiles that blink on in a wave; secret ferry to memory 2
//   E  Mushroom climb     y 1.6 → 10.5         bounce up two mushrooms; blue mushroom + dash (memory 3)
//   G1 Spitter meadow     y 10.5  z -94 … -108  seed-spitting flowers, thorns and a bee (NEW)
//   G2 Light bridge 2     y 10.5  z -108 … -128 blinking tiles while a flower spits seeds at you (NEW)
//   G3 Sky hop            y 10.5 → 15           mushroom up, two moving islands; blue mushroom to memory 4 (NEW)
//   G4 Thorn maze         y 15    z -157 … -168 thorns, bees and spitters all together (NEW)
//   G5 Steps down         y 15 → 10.5           down to the last moving island (NEW)
//   H1 Swing meadow       y 10.5  z -194 … -202  Lina's old swing on a side island; a mushroom up to the
//                                        high branch SHORTCUT
//   H2 Light bridge 3     y 10.5  z -203 … -225  six blinking tiles, then a rest island
//   H3 Drifting islands   y 10.5  z -225 … -239  two islands sliding past each other
//   H4 Flower hill        y 10.5  z -239 … -251  CHALLENGE flower pads on the right (10 gears);
//                                        a hidden cloud island below on the left (secret gears)
//   H5 Bee walk           y 10.5  z -252 … -292  thorns, bees and a spitter; a last moving island
//   F  Gran Willow's garden y 10.5 z -294 … -306  her cottage, the big willow tree and the exit
import * as THREE from 'three';
import { makeWorld, mats, seeded } from './common.js';
import { Mushroom, LightBridge, ThornBush, BeeBot } from '../garden.js';
import { SeedSpitter } from '../hazards.js';
import { vines } from '../nature.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const FZ = -200;   // Gran Willow's garden was moved this far back to make room for the new middle part

export function buildGardens(root) {
  const { world, kit } = makeWorld(root, {
    label: 'Level 4: Cloud Gardens',
    name: 'Level 4: The Cloud Gardens',
    subtitle: 'Find Gran Willow',
    spawn: V(0, 0, 2),
    killY: -8,
    parTime: 690,
    sky: 0xd8ecff,
    skyTop: 0x5f9cf0,
    hillColor: 0xe8eef8,           // far-away cloud banks
    fogNear: 50, fogFar: 175,
    hemi: 1.05, sun: 2.6,
    surface: 'grass',
    ambience: 'meadow',
    reverb: [0.08, 1.4],
    motes: { rate: 5, color: 0xfff4c8, glow: false },
    introToast: 'Flowers… floating in the sky. Lina was here!',
    completeTitle: 'Cloud Gardens complete!',
    completeText: 'Gran Willow waves goodbye from her garden. Far below, the Crystal Caves glitter in the dark… Next: Level 5, The Crystal Caves!',
    memories: [
      {
        title: 'Planting Moon-Flowers',
        text: 'Sunshine and soft grass. Lina kneels beside a kind old lady with a straw hat, pressing tiny silver seeds into the soil. ' +
          '"These are moon-flowers," says the old lady. "They glow at night. Your grandpa planted them with me when he was your age." ' +
          'Lina grins. "Then I\'ll plant one for Bolt, too."',
      },
      {
        title: 'Grandpa\'s Secret',
        text: 'Night. A crackling fire. Grandpa stares into the flames for a long time. "Lina… I have to tell you something. ' +
          'A long time ago, I built the Stone Guardian to protect the temple. But I made its heart too strong. ' +
          'Now it won\'t stop, and it\'s all my fault."',
      },
      {
        title: 'The Heart Gear',
        text: 'Lina holds up an old, crumpled drawing of a glowing golden gear. "If we find the Heart Gear, we can put the Guardian to sleep. For good!" ' +
          'In the corner of the drawing, in crayon, is a little round robot with big blue eyes. ' +
          '"And then," she whispers, "Bolt can come home."',
      },
      {
        title: 'The Paper Bird',
        text: 'Lina sits on the edge of a floating island, folding a piece of paper very carefully: wing, wing, beak, tail. ' +
          'She whispers to it, "Find Bolt. Show him the way." Then she holds it up to the wind and lets go. ' +
          'The little paper bird wobbles… and then it flies.',
      },
    ],
  });
  const { island, mover, tree, bush, gear, chip, checkpoint, exitArch, shopkeeper, clouds, sign } = kit;
  const rand = seeded(404);

  // ---------- Decorations ----------
  // a big garden flower on a stem
  const petalMats = [0xff8fb8, 0xffd25a, 0xb98bff, 0xff7a5a].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.7, side: THREE.DoubleSide }));
  const stemMat = new THREE.MeshStandardMaterial({ color: 0x4f9a3a, roughness: 0.8 });
  const centreMat = new THREE.MeshStandardMaterial({ color: 0xffc23a, roughness: 0.6 });
  const petalGeo = new THREE.SphereGeometry(0.28, 10, 6);
  function bigFlower(x, y, z, h = 1.4, c = 0) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, h, 6), stemMat);
    stem.position.y = h / 2;
    g.add(stem);
    const head = new THREE.Group();
    head.position.y = h;
    head.rotation.x = 0.4;
    for (let i = 0; i < 6; i++) {
      const p = new THREE.Mesh(petalGeo, petalMats[c % petalMats.length]);
      p.scale.set(1, 0.25, 0.55);
      p.position.set(Math.cos((i / 6) * Math.PI * 2) * 0.3, 0, Math.sin((i / 6) * Math.PI * 2) * 0.3);
      p.rotation.y = -(i / 6) * Math.PI * 2;
      head.add(p);
    }
    const centre = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), centreMat);
    centre.scale.y = 0.6;
    head.add(centre);
    g.add(head);
    g.traverse((m) => { if (m.isMesh) m.castShadow = true; });
    root.add(g);
    const ph = x * 0.7 + z;
    world.animated.push((dt, t) => { head.rotation.z = Math.sin(t * 1.4 + ph) * 0.12; });
  }
  // a little wooden fence along x or z
  const fenceMat = new THREE.MeshStandardMaterial({ color: 0xf4ead8, roughness: 0.8 });
  function fence(x1, z1, x2, z2, y) {
    const len = Math.hypot(x2 - x1, z2 - z1);
    const n = Math.max(1, Math.round(len / 1.1));
    for (let i = 0; i <= n; i++) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.7, 0.12), fenceMat);
      p.position.set(x1 + ((x2 - x1) * i) / n, y + 0.35, z1 + ((z2 - z1) * i) / n);
      p.castShadow = true;
      root.add(p);
    }
    for (const h of [0.3, 0.55]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.07, len), fenceMat);
      rail.position.set((x1 + x2) / 2, y + h, (z1 + z2) / 2);
      rail.rotation.y = Math.atan2(x2 - x1, z2 - z1);
      rail.castShadow = true;
      root.add(rail);
    }
  }

  // ---------- Gran Willow ----------
  function makeGranWillow(x, y, z, rot) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = rot;
    const m = (c, r = 0.8) => new THREE.MeshStandardMaterial({ color: c, roughness: r });
    const add = (geo, mat, px, py, pz, parent = g) => { const o = new THREE.Mesh(geo, mat); o.position.set(px, py, pz); o.castShadow = true; parent.add(o); return o; };
    const body = new THREE.Group(); g.add(body);
    add(new THREE.CylinderGeometry(0.28, 0.55, 1.15, 16), m(0x8f7ac8), 0, 0.58, 0, body);          // long lavender dress
    add(new THREE.CylinderGeometry(0.25, 0.42, 0.75, 16, 1, true, -0.9, 1.8), m(0xf6f0e2), 0, 0.5, 0.06, body);  // apron
    add(new THREE.TorusGeometry(0.27, 0.1, 8, 18), m(0xd86a6a), 0, 1.12, 0, body).rotation.x = Math.PI / 2;     // shawl
    const head = add(new THREE.SphereGeometry(0.25, 18, 14), m(0xf2c8a0, 0.6), 0, 1.42, 0, body);
    add(new THREE.SphereGeometry(0.26, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.55), m(0xf4f4f4, 0.9), 0, 1.45, -0.02, body);  // white hair
    add(new THREE.SphereGeometry(0.12, 12, 10), m(0xf4f4f4, 0.9), 0, 1.62, -0.18, body);                       // hair bun
    // a wide straw sun hat
    add(new THREE.CylinderGeometry(0.48, 0.5, 0.03, 24), m(0xe8c878, 0.9), 0, 1.6, 0, body);
    add(new THREE.CylinderGeometry(0.2, 0.25, 0.16, 16), m(0xe8c878, 0.9), 0, 1.68, 0, body);
    add(new THREE.CylinderGeometry(0.255, 0.255, 0.04, 16), m(0x7ab85a), 0, 1.62, 0, body);
    // round glasses, rosy cheeks, smile
    const dark = m(0x3a2a20, 0.5);
    for (const s of [-1, 1]) {
      add(new THREE.TorusGeometry(0.06, 0.012, 6, 14), dark, s * 0.08, 1.44, 0.23, body);
      add(new THREE.SphereGeometry(0.025, 8, 6), dark, s * 0.08, 1.44, 0.235, body);
      add(new THREE.SphereGeometry(0.045, 8, 6), m(0xf08a8a, 0.7), s * 0.14, 1.36, 0.2, body);
    }
    add(new THREE.TorusGeometry(0.05, 0.01, 6, 12, Math.PI), dark, 0, 1.33, 0.235, body).rotation.z = Math.PI;
    // arms: one holds a watering can, the other waves
    const skin = m(0xf2c8a0, 0.6);
    const left = new THREE.Group(); left.position.set(-0.3, 1.05, 0); body.add(left);
    add(new THREE.CylinderGeometry(0.06, 0.07, 0.5, 8), m(0x8f7ac8), 0, -0.25, 0, left);
    add(new THREE.SphereGeometry(0.07, 8, 6), skin, 0, -0.5, 0, left);
    const can = new THREE.Group(); can.position.set(0, -0.62, 0.08); left.add(can);
    add(new THREE.CylinderGeometry(0.14, 0.14, 0.22, 14), m(0x6ab0a0, 0.4), 0, -0.05, 0, can);
    add(new THREE.CylinderGeometry(0.02, 0.03, 0.3, 6), m(0x6ab0a0, 0.4), 0, 0.02, 0.2, can).rotation.x = 1.0;
    const right = new THREE.Group(); right.position.set(0.3, 1.05, 0); body.add(right);
    add(new THREE.CylinderGeometry(0.06, 0.07, 0.5, 8), m(0x8f7ac8), 0, 0.25, 0, right);
    add(new THREE.SphereGeometry(0.07, 8, 6), skin, 0, 0.5, 0, right);
    root.add(g);
    world.animated.push((dt, t) => {
      right.rotation.z = -0.5 + Math.sin(t * 5) * 0.35;      // waving hello
      body.rotation.z = Math.sin(t * 1.2) * 0.03;
      head.rotation.y = Math.sin(t * 0.6) * 0.3;
    });
    world.npcs = [{
      look: head,   // turns to watch Bolt when he comes close
      pos: V(x, y, z),
      name: 'Gran Willow',
      title: 'Gran Willow, the Garden Keeper',
      text: '"Oh my stars… you must be Bolt! Lina told me all about you. She stayed here three whole days, helping me plant moon-flowers. ' +
        'Such a brave girl. Her grandpa built the Stone Guardian long ago, and now she wants to fix it. ' +
        'She went down to the Crystal Caves beneath the mountain to find the Heart Gear. Hurry, little one: the caves are no place to be alone!"',
    }];
  }

  // a small garden cottage
  function cottage(x, y, z, rot) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = rot;
    const walls = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.2, 2.6), new THREE.MeshStandardMaterial({ color: 0xfff2dc, roughness: 0.9 }));
    walls.position.y = 1.1;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(2.6, 1.6, 4), new THREE.MeshStandardMaterial({ color: 0xc8504a, roughness: 0.8, flatShading: true }));
    roof.position.y = 3.0;
    roof.rotation.y = Math.PI / 4;
    roof.scale.set(1, 1, 0.85);
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.4, 0.06), new THREE.MeshStandardMaterial({ color: 0x7a5232, roughness: 0.8 }));
    door.position.set(0, 0.7, 1.31);
    const winMat = new THREE.MeshStandardMaterial({ color: 0xffe9a8, emissive: 0xffc860, emissiveIntensity: 0.6 });
    for (const s of [-1, 1]) {
      const w = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.6, 0.06), winMat);
      w.position.set(s * 1.0, 1.3, 1.31);
      g.add(w);
    }
    const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1, 0.4), mats.stone);
    chimney.position.set(0.9, 3.2, -0.4);
    g.add(walls, roof, door, chimney);
    g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    root.add(g);
    // solid so Bolt can't walk through it (it's turned, so use a box that covers it)
    const c = Math.abs(Math.cos(rot)), s = Math.abs(Math.sin(rot));
    const hx = (3.2 * c + 2.6 * s) / 2, hz = (3.2 * s + 2.6 * c) / 2;
    world.solids.push({ min: V(x - hx, y, z - hz), max: V(x + hx, y + 2.2, z + hz), delta: V(0, 0, 0), surface: 'wood' });
  }

  const enemies = [];

  // ======================================================================
  // A  Start garden (y 0)
  // ======================================================================
  island(0, 0, -2, 12, 12, { h: 2 });
  shopkeeper(-4.6, 0, 0.5, Math.PI / 2);
  tree(-4.5, 0, -6, 1.1);
  bush(4.8, 0, 2.5, 1);
  bigFlower(-2.5, 0, 3, 1.5, 0); bigFlower(4.5, 0, -1, 1.2, 1); bigFlower(-4.5, 0, -2.5, 1.3, 2);
  fence(-5.8, 3.8, -1.5, 3.8, 0); fence(1.5, 3.8, 5.8, 3.8, 0);
  // the first bouncy mushroom → high island with memory 1
  enemies.push(new Mushroom(root, world, 3.5, 0.5, -4.5, 1.1, 17));
  island(3.5, 4.6, -8.5, 2.5, 2.5, { h: 1 });
  chip(3.5, 5.5, -8.8);

  // ======================================================================
  // B  Moving islands (drift side to side)
  // ======================================================================
  const m1 = island(0, 0, -11, 3, 3, { h: 1, bottom: true });
  mover(m1, (t) => V(Math.sin(t * 0.9) * 3, 0, 0));
  const m2 = island(0, 0.8, -15.5, 3, 3, { h: 1 });
  mover(m2, (t) => V(Math.sin(t * 0.9 + 2.2) * 3, Math.sin(t * 1.8) * 0.3, 0));
  const m3 = island(0, 1.6, -20, 3, 3, { h: 1 });
  mover(m3, (t) => V(Math.sin(t * 1.15 + 4.4) * 3.5, 0, 0));

  // ======================================================================
  // C  Bee meadow (y 1.6)
  // ======================================================================
  island(0, 1.6, -26, 8, 8, { h: 2 });                 // z -22 … -30; checkpoint 1
  bigFlower(-3, 1.6, -28.5, 1.4, 3); bigFlower(3.2, 1.6, -24, 1.6, 0);
  island(0, 1.6, -37.5, 4, 15, { h: 1.6 });            // the narrow path, z -30 … -45
  enemies.push(
    new ThornBush(root, -0.75, 1.6, -32.5, 0.7),   // zig-zag around these
    new ThornBush(root, 0.75, 1.6, -37, 0.7),
    new ThornBush(root, -0.75, 1.6, -41.5, 0.7),
    new BeeBot(root, 3.2, 3.2, -34.5, 6),
    new BeeBot(root, -3.2, 3.4, -42, 6),
  );
  island(0, 1.6, -48, 8, 6, { h: 2 });                 // z -45 … -51; checkpoint 2
  enemies.push(new ThornBush(root, 3, 1.6, -49.5, 0.8));
  tree(-3, 1.6, -49.5, 0.9);
  // a little island for each bee's flower
  island(3.6, 1.2, -34.5, 1.6, 1.6, { h: 0.8 });
  bigFlower(3.6, 1.2, -34.5, 1.3, 1);
  island(-3.6, 1.2, -42, 1.6, 1.6, { h: 0.8 });
  bigFlower(-3.6, 1.2, -42, 1.4, 2);

  // ======================================================================
  // D  Light bridge: the tiles light up one after another, like a wave you can ride
  // ======================================================================
  for (let i = 0; i < 5; i++) enemies.push(new LightBridge(root, world, 0, 1.6, -52.25 - i * 2.5, 2, 2, 3.2, 1.9, -i * 0.45));
  // a little floating stone ferry on the left goes to a secret island (memory 2)
  const ferry = island(-5.5, 1.6, -50, 2.5, 2.5, { style: 'stone', h: 0.6 });   // starts right beside the island
  mover(ferry, (t) => V(0, 0, -(1 - Math.cos(t * 0.7)) * 3.5));
  island(-5.5, 2.4, -61, 2.5, 2.5, { h: 1 });
  chip(-5.5, 3.3, -61);

  // ======================================================================
  // E  Mushroom climb
  // ======================================================================
  island(0, 1.6, -69, 10, 10, { h: 2 });              // z -64 … -74; checkpoint 3
  tree(4, 1.6, -71, 1.2); bush(-4, 1.6, -66, 1);
  bigFlower(-3.5, 1.6, -72, 1.5, 0); bigFlower(3.5, 1.6, -66, 1.2, 3);
  enemies.push(new Mushroom(root, world, 0, 2.1, -72, 1.1, 17));
  island(0, 6, -79, 5, 6, { h: 1.5 });                // z -76 … -82
  enemies.push(new ThornBush(root, -1.5, 6, -78, 0.7));
  enemies.push(new Mushroom(root, world, 1.2, 6.5, -80.5, 1.0, 17));
  island(0, 10.5, -86, 5, 5, { h: 1.5 });             // z -83.5 … -88.5; checkpoint 4
  enemies.push(new BeeBot(root, -2, 12, -87, 5));
  // blue mushroom: launches higher; dash out to the floating island for memory 3
  enemies.push(new Mushroom(root, world, 1.6, 11, -87.4, 0.8, 19, true));
  island(9, 15, -91, 2.6, 2.6, { h: 0.8 });
  chip(9, 15.9, -91);
  // last moving island over to the garden
  const m4 = island(0, 10.5, -91.25, 2.5, 2.5, { h: 1 });
  mover(m4, (t) => V(Math.sin(t * 1.1) * 2.5, 0, 0));

  // ======================================================================
  // G1  Spitter meadow (NEW)
  // ======================================================================
  island(0, 10.5, -101, 8, 14, { h: 2 });                // z -94 … -108
  bigFlower(-3.2, 10.5, -96, 1.3, 1); bigFlower(3.3, 10.5, -106.5, 1.5, 3);
  sign(-3, 10.5, -95, 'Gran Willow\'s garden is just past here. Say hi from me! - Lina', 0.4);
  // ======================================================================
  // G2  Light bridge, with a spitter on a side island (NEW)
  // ======================================================================
  island(4.6, 10.5, -114, 2.2, 2.2, { h: 1 });
  island(0, 10.5, -125, 8, 7, { h: 2 });                 // z -121.5 … -128.5; checkpoint 5
  bigFlower(-3, 10.5, -127, 1.4, 0); tree(3, 10.5, -127.5, 0.9);
  // ======================================================================
  // G3  Sky hop: mushroom up, two moving islands (NEW)
  // ======================================================================
  island(0, 15, -133, 4, 4, { h: 1.2 });                 // z -131 … -135
  const g3a = island(0, 15, -139, 3, 3, { h: 1 });
  mover(g3a, (t) => V(Math.sin(t * 1.0) * 3, 0, 0));
  const g3b = island(0, 15, -144.5, 3, 3, { h: 1 });
  mover(g3b, (t) => V(Math.sin(t * 1.0 + 3.1) * 3, Math.sin(t * 2) * 0.3, 0));
  island(0, 15, -151, 7, 7, { h: 2 });                   // z -147.5 … -154.5
  bigFlower(-2.8, 15, -149, 1.2, 2);
  // memory 4: a blue mushroom launches you up to a little island (then dash across)
  island(7.5, 20.5, -155, 2.4, 2.4, { h: 0.8 });
  chip(7.5, 21.4, -155);
  // ======================================================================
  // G4  Thorn maze on a high meadow (NEW)
  // ======================================================================
  island(0, 15, -162.5, 8, 10, { h: 2 });                // z -157.5 … -167.5
  tree(-3.2, 15, -166, 0.9);
  // ======================================================================
  // G5  Steps down to the last moving island (NEW)
  // ======================================================================
  island(0, 13.5, -171, 2.5, 2.5, { h: 1 });
  island(1.5, 12, -175, 2.5, 2.5, { h: 1 });
  island(0, 10.5, -179.5, 3, 3, { h: 1 });
  island(0, 10.5, -186, 6, 6, { h: 2 });                 // z -183 … -189; checkpoint 6
  bigFlower(2.4, 10.5, -184.5, 1.2, 1);
  const m5 = island(0, 10.5, -191.25, 2.5, 2.5, { h: 1 });
  mover(m5, (t) => V(Math.sin(t * 1.2) * 2.5, 0, 0));

  // ======================================================================
  // H1  Swing meadow (NEW)
  // ======================================================================
  island(0, 10.5, -198, 8, 8, { h: 2 });                  // z -194 … -202
  bigFlower(-3, 10.5, -195.5, 1.1, 3);
  //     Look-around spot: Lina's old swing on a little island to the left
  island(-9, 10.5, -198, 5, 6, { h: 2 });
  tree(-9.8, 10.5, -199.5, 1.3);
  {
    const ropeMat = new THREE.MeshStandardMaterial({ color: 0x8a6a40, roughness: 1 });
    const swing = new THREE.Group();
    for (const sx of [-0.45, 0.45]) {
      const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 2.6, 5), ropeMat);
      rope.position.set(sx, -1.3, 0);
      swing.add(rope);
    }
    const seat = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.08, 0.4), mats.wood || ropeMat);
    seat.position.y = -2.6;
    seat.castShadow = true;
    swing.add(seat);
    swing.position.set(-8.4, 13.6, -197.2);
    root.add(swing);
    world.animated.push((dt, t) => { swing.rotation.x = Math.sin(t * 1.1) * 0.25; });
  }
  sign(-7.4, 10.5, -195.6, "Lina's swing. She swung so high she said she could touch the clouds.", 0.6);
  //     Shortcut: a mushroom bounces you up to a long high branch that skips H2 and H3
  island(4.5, 15, -204.75, 2.5, 2.5, { h: 0.8 }).noGrow = true;
  const branch = island(4.5, 15, -222, 1, 30, { h: 0.5 });   // z -207 … -237
  branch.noGrow = true;

  // ======================================================================
  // H2  Light bridge 3, then a rest island (NEW)
  // ======================================================================
  island(0, 10.5, -222, 6, 6, { h: 2 });                  // z -219 … -225; checkpoint

  // ======================================================================
  // H3  Drifting islands (NEW)
  // ======================================================================
  const h3a = island(0, 10.5, -229, 3, 3, { h: 1 });
  mover(h3a, (t) => V(Math.sin(t * 1.1) * 3, 0, 0));
  const h3b = island(0, 10.5, -235.5, 3, 3, { h: 1 });
  mover(h3b, (t) => V(Math.sin(t * 1.1 + 3.1) * 3, 0, 0));

  // ======================================================================
  // H4  Flower hill (NEW)
  // ======================================================================
  island(0, 10.5, -245, 8, 12, { h: 2 });                 // z -239 … -251; checkpoint
  for (let i = 0; i < 5; i++) bigFlower(-3.2 + i * 1.6, 10.5, -249.8, 1.0 + (i % 2) * 0.3, i + 2);
  //     Challenge (right): tiny flower pads climbing up. 10 gears at the top!
  for (const [x, y, z] of [[6.5, 11.2, -244], [9, 12, -247.5], [11, 12.8, -251], [13, 13.6, -254.5]]) island(x, y, z, 1.3, 1.3, { h: 0.8 }).noGrow = true;
  island(15, 14.4, -259, 2.6, 2.6, { h: 0.8 }).noGrow = true;
  for (const [x, y, z] of [[11.5, 12.8, -263], [7.5, 11.4, -265.5]]) island(x, y, z, 1.6, 1.6, { h: 0.8 }).noGrow = true;   // the way back
  sign(3.2, 10.5, -240, 'CHALLENGE! Flower pads to the right: 10 gears at the top!', -0.5);
  //     Secret: a hidden cloud island below the left edge. A mushroom bounces you back up
  island(-7.5, 7, -246, 3.2, 3.2, { h: 1 });

  // ======================================================================
  // H5  Bee walk (NEW)
  // ======================================================================
  island(0, 10.5, -264, 5, 24, { h: 2 });                 // z -252 … -276
  tree(-1.9, 10.5, -258, 0.9);   // (on the island: it is only 5 wide)
  tree(1.9, 10.5, -270, 0.8);
  const h5 = island(0, 10.5, -280, 2.5, 2.5, { h: 1 });
  mover(h5, (t) => V(Math.sin(t * 1.2) * 2.5, 0, 0));
  island(0, 10.5, -288, 6, 8, { h: 2 });                  // z -284 … -292; checkpoint

  enemies.push(
    // H dangers (NEW)
    new Mushroom(root, world, 2.4, 11, -199.8, 1.0, 17),
    new BeeBot(root, 4.5, 17, -222, 6),
    new SeedSpitter(root, -2.4, 10.5, -221, { range: 9, every: 2.5, phase: 0.4 }),
    new BeeBot(root, 0, 12.5, -232, 5),
    new Mushroom(root, world, -7.5, 7.5, -246, 0.9, 17),
    new BeeBot(root, 11, 15, -252, 5),
    new ThornBush(root, -1.2, 10.5, -256, 0.7), new ThornBush(root, 1.2, 10.5, -260, 0.7),
    new ThornBush(root, -1.2, 10.5, -264.5, 0.7), new ThornBush(root, 1.2, 10.5, -269, 0.7),
    new BeeBot(root, -2, 12.5, -262, 6), new BeeBot(root, 2, 12.5, -271, 6),
    new SeedSpitter(root, 2.2, 10.5, -274.5, { range: 9, every: 2.2, phase: 1.2 }),
    new SeedSpitter(root, -3.2, 10.5, -104, { range: 9, every: 2.2, phase: 0 }),
    new SeedSpitter(root, 3.2, 10.5, -98.5, { range: 9, every: 2.6, phase: 1.1 }),
    new ThornBush(root, -1, 10.5, -100, 0.7),
    new ThornBush(root, 1.2, 10.5, -105, 0.7),
    new BeeBot(root, 2.5, 12.5, -103, 6),
    new SeedSpitter(root, 4.6, 10.5, -114, { range: 10, every: 2.4, phase: 0.5 }),
    new Mushroom(root, world, 0, 11, -126.8, 1.1, 17),
    new SeedSpitter(root, 2.5, 15, -152.5, { range: 8, every: 2.3, phase: 0.3 }),
    new BeeBot(root, -2.5, 17, -151.5, 6),
    new Mushroom(root, world, -2.2, 15.5, -153, 0.8, 19, true),
    new ThornBush(root, -2.2, 15, -159.5, 0.7), new ThornBush(root, 0, 15, -159.5, 0.7),
    new ThornBush(root, 1.8, 15, -162.5, 0.7), new ThornBush(root, 3.3, 15, -162.5, 0.7),
    new ThornBush(root, -3, 15, -165.5, 0.7), new ThornBush(root, -1.2, 15, -165.5, 0.7),
    new BeeBot(root, 3, 17, -160, 6), new BeeBot(root, -3, 17, -164, 6),
    new SeedSpitter(root, 3.2, 15, -166.5, { range: 9, every: 2.1, phase: 0.8 }),
    new BeeBot(root, 2, 12.5, -186, 5),
  );
  for (let i = 0; i < 5; i++) enemies.push(new LightBridge(root, world, 0, 10.5, -109.25 - i * 2.5, 2, 2, 3.0, 1.8, -i * 0.42));
  for (let i = 0; i < 6; i++) enemies.push(new LightBridge(root, world, 0, 10.5, -204.25 - i * 2.5, 2, 2, 3.2, 1.8, -i * 0.42));

  // ======================================================================
  // F  Gran Willow's garden (y 10.5)
  // ======================================================================
  island(0, 10.5, -100 + FZ, 14, 12, { h: 3 });            // z -194 … -206
  cottage(4.2, 10.5, -102.5 + FZ, -0.4);
  // the great willow tree with long hanging branches
  tree(-4.5, 10.5, -103 + FZ, 2.0);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    vines(root, world, rand, -4.5 + Math.cos(a) * 2.4, 16.2, -103 + FZ + Math.sin(a) * 2.4, V(Math.cos(a), 0, Math.sin(a)), 3, 3.5 + rand() * 1.5);
  }
  fence(-6.8, -94.5 + FZ, -1.5, -94.5 + FZ, 10.5); fence(1.5, -94.5 + FZ, 6.8, -94.5 + FZ, 10.5);
  for (let i = 0; i < 8; i++) bigFlower(-6 + i * 1.7, 10.5, -97 + FZ - (i % 2) * 0.6, 1.0 + (i % 3) * 0.2, i);
  makeGranWillow(-1.6, 10.5, -99.5 + FZ, 0.3);
  exitArch(0, 10.5, -105 + FZ);

  world.enemies.push(...enemies);

  // ---------- Checkpoints ----------
  checkpoint(0, 1.6, -23.5, -2.4);
  checkpoint(0, 1.6, -46.5, -2.6);
  checkpoint(0, 1.6, -65.5, -2.6);
  checkpoint(0, 10.5, -84.5, -1.8);
  checkpoint(0, 10.5, -122.5, -2.4);
  checkpoint(0, 10.5, -184, -2.4);
  checkpoint(0, 10.5, -220.5, -2.4);
  checkpoint(0, 10.5, -240.5, -2.8);
  checkpoint(0, 10.5, -285.5, -2.4);

  // ---------- Gears ----------
  const gearSpots = [
    // A
    [0, 1, -1.5], [-2, 1, -4], [2, 1, -1], [3.5, 3, -4.5], [3.5, 5.6, -8], [0, 1, -6.5],
    // B
    [0, 1.2, -11], [0, 2, -15.5], [0, 2.8, -20],
    // C
    [0, 2.6, -25], [1.3, 2.6, -32.5], [-1.3, 2.6, -37], [1.3, 2.6, -41.5], [0, 2.6, -43.5], [3.6, 2.2, -34.5], [-3.6, 2.2, -42],
    // D
    [0, 2.6, -52.25], [0, 2.6, -54.75], [0, 2.6, -57.25], [0, 2.6, -59.75], [0, 2.6, -62.25], [-5.5, 2.6, -56],
    // E
    [0, 2.6, -67], [0, 5, -73.5], [0, 7, -77], [-1, 7, -81], [0, 11.5, -84.5], [4, 16, -88.5], [6, 16.3, -90],
    // F
    [0, 11.5, -91.25], [-2, 11.5, -96 + FZ], [2, 11.5, -96 + FZ], [0, 11.5, -99 + FZ], [-5, 11.5, -100 + FZ], [6, 11.5, -98 + FZ],
    // NEW G1–G5
    [0, 11.5, -96], [0, 11.5, -102.5], [-2.5, 11.5, -107], [4.6, 11.5, -112.5],
    [0, 11.5, -109.25], [0, 11.5, -114.25], [0, 11.5, -119.25], [0, 11.5, -123],
    [0, 13.5, -127], [0, 16, -133], [0, 16, -139], [0, 16, -144.5], [0, 16, -150],
    [-2.2, 18, -153], [3, 21, -154], [5, 21.5, -155],
    [-1.5, 16, -158.5], [2.5, 16, -159.5], [0, 16, -162.5], [-3.5, 16, -162], [1, 16, -165.5], [0, 16, -167],
    [0, 14.5, -171], [1.5, 13, -175], [0, 11.5, -179.5], [0, 11.5, -185], [0, 11.5, -191.25],
    // NEW H1–H5
    [0, 11.5, -196], [-2, 11.5, -200], [-9, 11.5, -196], [-10.5, 11.5, -197.5],
    [4.5, 16, -204.75], [4.5, 16, -212], [4.5, 16, -218], [4.5, 16, -224], [4.5, 16, -230], [4.5, 16, -236],
    [0, 11.5, -206.75], [0, 11.5, -211.75], [0, 11.5, -216.75], [0, 11.5, -222], [0, 11.5, -229], [0, 11.5, -235.5],
    [0, 11.5, -242], [-2.5, 11.5, -246], [2.5, 11.5, -246],
    [-8.3, 8, -245.2], [-6.7, 8, -245.2], [-8.3, 8, -246.8], [-6.7, 8, -246.8], [-7.5, 9.5, -246],
    [14.2, 15.4, -258.2], [15, 15.4, -258.2], [15.8, 15.4, -258.2], [14.2, 15.4, -259], [15.8, 15.4, -259],
    [14.2, 15.4, -259.8], [15, 15.4, -259.8], [15.8, 15.4, -259.8], [15, 16.4, -259], [15, 15.4, -259],
    [0, 11.5, -254], [0, 11.5, -258], [0, 11.5, -262.5], [0, 11.5, -267], [0, 11.5, -271.5], [0, 11.5, -280], [0, 11.5, -286],
  ];
  for (const [x, y, z] of gearSpots) gear(x, y, z);

  // ---------- Hints ----------
  world.hints = [
    { z: 99, text: 'The Cloud Gardens. Find Gran Willow!' },
    { z: -2.5, text: 'Red mushrooms are bouncy! Land on one to fly up high.' },
    { z: -8.2, text: 'Moving islands! Wait for one to come close, then jump on.' },
    { z: -30.5, text: 'Thorns hurt! And bee bots chase you: jump on them, or just outrun them.' },
    { z: -51.2, text: 'The light bridge glows in a wave. Run along just behind the glow!' },
    { z: -70, text: 'Bounce from mushroom to mushroom to climb up.' },
    { z: -93.8, text: 'Seed spitters! They puff up before they spit. Dodge, or jump on their heads.' },
    { z: -128, text: 'Bounce up, then ride the moving islands across.' },
    { z: -157, text: 'A thorn maze full of bees. Find the way through!' },
    { z: -193.5, text: "That mushroom on the right… where does it go? And whose swing is that?" },
    { z: -238.8, text: 'Flower hill! Pads to the right… and is something hiding below the left edge?' },
    { z: -251.6, text: 'Last stretch: thorns, bees and a spitter. Gran Willow is close!' },
  ];

  // ---------- A sea of clouds below ----------
  clouds(rand, 16);
  const seaMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, emissive: 0x8a9ab8, emissiveIntensity: 0.35 });
  const puff = new THREE.IcosahedronGeometry(1, 3);
  for (let i = 0; i < 100; i++) {
    const c = new THREE.Mesh(puff, seaMat);
    c.position.set((rand() - 0.5) * 180, -14 - rand() * 6, 30 - rand() * 380);
    c.scale.set(7 + rand() * 9, 2.5 + rand() * 2.5, 6 + rand() * 8);
    root.add(c);
  }
  // a few far-off floating islands with trees, to make the sky feel big
  for (let i = 0; i < 12; i++) {
    const side = i % 2 ? 1 : -1;
    const x = side * (24 + rand() * 30), y = -2 + rand() * 18, z = 10 - rand() * 330;
    island(x, y, z, 4 + rand() * 4, 4 + rand() * 4, { h: 2, grass: true });
    tree(x, y, z, 0.9 + rand() * 0.6);
  }

  return world;
}
