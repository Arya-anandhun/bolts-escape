// Level 5: The Crystal Caves — glittering caves deep under the mountain.
// New dangers: falling stalactites, crystal bats, a pitch-dark chasm (only Bolt's lamp and glowing crystals to see by),
// and a wild mine cart ride over a bottomless drop.
// New person: Digby, a grumpy (but kind) old miner mole. Lina had tea with him!
//
// Map (Bolt travels toward -z):
//   A  Cave mouth        y 0      z   4 … -8     Gizmo's shop; crate climb to a high ledge (memory 1)
//   B  Stalactite tunnel y 0      z  -8 … -32    a narrow path under falling rocks, a crystal bat
//   C  The dark chasm    y 0→2    z -32 … -62    tiny pillars in the dark, marked by glowing crystals (memory 2 far out)
//   D  Mine cart ride    y 2→0.5→2.5  z -62 … -117   jump the wooden beams, watch out for the bat
//   E  Crystal climb     y 2.5→9.2    z -117 … -143  moving crystal platforms, stalactites, bats (memory 3 high up)
//   G1 Geyser cavern     y 9.2    z -143 … -165    rows of steam geysers that blast one after another (NEW)
//   G2 Geyser stepping stones z -165 … -189      little platforms over the drop, each with a geyser; memory 4 up high (NEW)
//   G3 Bat gallery       y 9.2→11 z -189 … -221    dark again! crystal-marked ledges, stalactites and bats (NEW)
//   G4 Last steam hall   y 9.2    z -221 … -243    geysers and a bat before the camp (NEW)
//   K1 Crystal grotto    y 9.2    z -243 … -263    a big glowing room: Lina's name in the crystal, a glowing pool;
//                                                  a crate climb to a hidden alcove (secret gears);
//                                                  CHALLENGE moving crystals out over the drop on the right (10 gears)
//   K2 Mine cart ride 2  y 9.2→7.2→9.2  z -263 … -317   a second wild ride: beams and a bat
//   K3 Stalactite run    y 9.2    z -317 … -343    falling rocks and bats; a high scaffold SHORTCUT on the left
//   F  Digby's camp      y 9.2    z -343 … -353    the mole, his tent, and the exit
import * as THREE from 'three';
import { makeWorld, mats, seeded } from './common.js';
import { rocks } from '../nature.js';
import { MineCart, TrackBeam, Stalactite, CrystalBat, CART_FLOOR } from '../caves.js';
import { Geyser } from '../hazards.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const FZ = -200;   // Digby's camp was moved this far back to make room for the new middle part

export function buildCaves(root) {
  const { world, kit } = makeWorld(root, {
    label: 'Level 5: Crystal Caves',
    name: 'Level 5: The Crystal Caves',
    subtitle: 'Find the miner who saw Lina',
    spawn: V(0, 0, 2),
    killY: -6,
    water: -6.4,                   // an underground river far below
    parTime: 840,
    sky: 0x0c0a14,
    skyTop: null,
    envLight: 0.12,
    hemi: 0.6,
    sun: 0.7,
    fogNear: 12,
    fogFar: 52,
    darkFog: 13,
    lamp: 9,                       // Bolt switches on his head lamp in here
    darkZones: [{ from: -33, to: -59 }, { from: -190, to: -220 }],
    surface: 'stone',
    ambience: 'temple',
    reverb: [0.55, 3.2],           // big echoing caves
    motes: { rate: 7, color: 0x9ff4ff, glow: true },   // tiny glittering crystal dust
    dustLight: 0.4,
    introToast: 'It\'s so dark down here… Bolt switches on his lamp.',
    completeTitle: 'Crystal Caves complete!',
    completeText: 'Digby waves his pickaxe goodbye. Lina went down the old mine shaft to the Sunken Lake… Next: Level 6, The Sunken Lake!',
    memories: [
      {
        title: 'The Old Map',
        text: 'Lamplight on an old, torn map. Grandpa\'s finger traces a wiggly line down through the mountain. ' +
          '"The Heart Gear was hidden where the old mine meets the underground lake," he says quietly. ' +
          'Lina\'s eyes go wide. "Then that\'s where I\'m going." Grandpa sighs. "I was afraid you\'d say that."',
      },
      {
        title: 'Alone in the Dark',
        text: 'Darkness. A tiny lantern flickers. Lina is sitting on a rock, hugging her knees, humming a little song, ' +
          'the one she used to sing while she fixed Bolt\'s antenna. "Not scared," she whispers to herself. ' +
          '"Bolt wouldn\'t be scared." Somewhere far away, something rumbles.',
      },
      {
        title: 'Tea with Digby',
        text: 'A cosy camp with a crackling fire. A mole in a yellow helmet pours tea into two chipped cups. ' +
          'Lina shows him her drawing of a little round robot. "If he comes looking for me, will you tell him I\'m okay?" ' +
          'The mole grumbles, "Robots, in MY tunnels?"… but he folds the drawing very carefully and keeps it.',
      },
      {
        title: 'The Spare Lantern',
        text: 'Hissing steam all around. Lina ties a tiny lantern to a crystal with a ribbon and switches it on. ' +
          '"For you, Bolt," she says to the empty cave. "So you don\'t get lost in the dark part." ' +
          'She looks at it for a long time. Then she turns her own light on, takes a deep breath, and walks into the dark.',
      },
    ],
  });
  const { island, mover, gear, chip, checkpoint, exitArch, shopkeeper, sign } = kit;
  const rand = seeded(505);
  const enemies = [];

  // ---------- Decorations ----------
  const caveRock = new THREE.MeshStandardMaterial({ color: 0x4a4552, roughness: 0.95 });
  const caveRockDark = new THREE.MeshStandardMaterial({ color: 0x2a2632, roughness: 1 });
  const crystalCols = [0x6ff3ff, 0xc08aff, 0xff8ad8];
  // glowing crystals; noFog = still glows through the dark (used to mark the pillars in the chasm)
  const crystalMat = crystalCols.map((c) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 1.5, roughness: 0.15, metalness: 0.1 }));
  const markerMat = crystalCols.map((c) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 2.2, roughness: 0.15, fog: false }));
  const crystalGeo = new THREE.OctahedronGeometry(0.5, 0);
  const settleList = [];   // crystal clusters that get set down onto rock once the cave is built (see the end)
  function crystals(x, y, z, n = 5, size = 1, c = 0, { light = false, marker = false } = {}) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(crystalGeo, (marker ? markerMat : crystalMat)[(c + (i % 2)) % 3]);
      const a = rand() * Math.PI * 2, r = i === 0 ? 0 : 0.15 + rand() * 0.3 * size;
      m.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
      m.scale.set(0.25 * size, (0.6 + rand() * 0.9) * size, 0.25 * size);
      m.position.y = m.scale.y * 0.35;
      m.rotation.set((rand() - 0.5) * 0.7, rand() * 3, (rand() - 0.5) * 0.7);
      g.add(m);
    }
    root.add(g);
    if (light) {
      const l = new THREE.PointLight(crystalCols[c], 7, 9, 1.6);
      l.position.set(x, y + 1, z);
      root.add(l);
      g.userData.light = l;
      const ph = rand() * 10;
      world.animated.push((dt, t) => { l.intensity = g.visible ? 6 + Math.sin(t * 1.7 + ph) * 1.2 : 0; });
    }
    if (!marker) settleList.push(g);   // (markers get moved onto their pillars by hand)
    return g;
  }
  // tall rock walls and a rocky ceiling along a stretch of cave
  function caveWalls(z1, z2, floorY, half = 7, ceil = 10) {
    const list = [];
    for (let z = z1; z > z2; z -= 2.2) {
      for (const s of [-1, 1]) {
        for (let k = 0; k < 3; k++) list.push([s * (half + rand() * 2.5 + k * 1.2), floorY - 3 + k * 4 + rand() * 2, z - rand() * 2, 1.8 + rand() * 2.2]);
      }
      list.push([(rand() - 0.5) * half * 2, floorY + ceil + rand() * 2, z, 2.5 + rand() * 2.5]);   // ceiling
    }
    rocks(root, caveRock, list);
  }
  // pointy rocks poking up from the floor (just for looks)
  function stalagmites(list) {
    for (const [x, y, z, h] of list) {
      const m = new THREE.Mesh(new THREE.ConeGeometry(h * 0.28, h, 7), caveRockDark);
      m.position.set(x, y + h / 2, z);
      m.castShadow = true;
      root.add(m);
    }
  }
  // a stack of wooden crates you can stand on
  function crate(x, y, z, s = 1) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(s, s, s), mats.wood);
    m.position.set(x, y + s / 2, z);
    m.castShadow = m.receiveShadow = true;
    root.add(m);
    for (const k of [-1, 1]) {
      const band = new THREE.Mesh(new THREE.BoxGeometry(s + 0.02, 0.08, s + 0.02), mats.woodDark);
      band.position.set(x, y + s / 2 + k * s * 0.35, z);
      root.add(band);
    }
    world.solids.push({ min: V(x - s / 2, y, z - s / 2), max: V(x + s / 2, y + s, z + s / 2), delta: V(0, 0, 0), surface: 'wood' });
  }
  // a cave island: a rock slab with a rough rocky underside
  function ledge(x, top, z, w, d, o = {}) {
    const s = island(x, top, z, w, d, { style: 'stone', h: o.h ?? 1.2 });
    if (o.under !== false) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(Math.min(w, d) * 0.6, Math.min(w, d) * 1.2 + 1, 6), caveRockDark);
      cone.rotation.x = Math.PI;
      cone.position.y = -(o.h ?? 1.2) - (Math.min(w, d) * 1.2 + 1) / 2 + 0.05;
      s.group.add(cone);
    }
    return s;
  }

  // ---------- Digby the miner mole ----------
  function makeDigby(x, y, z, rot) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = rot;
    const m = (c, r = 0.8, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, ...o });
    const add = (geo, mat, px, py, pz, parent = g) => { const o = new THREE.Mesh(geo, mat); o.position.set(px, py, pz); o.castShadow = true; parent.add(o); return o; };
    const fur = m(0x5a4636, 0.95), belly = m(0x9a7a5a, 0.9), pink = m(0xf08a9a, 0.5);
    const body = new THREE.Group(); g.add(body);
    add(new THREE.SphereGeometry(0.55, 20, 16), fur, 0, 0.6, 0, body).scale.set(1, 1.05, 0.9);           // round furry body
    add(new THREE.SphereGeometry(0.42, 18, 14), belly, 0, 0.55, 0.2, body).scale.set(1, 1.05, 0.7);       // belly
    const head = new THREE.Group(); head.position.set(0, 1.15, 0.05); body.add(head);
    add(new THREE.SphereGeometry(0.36, 18, 14), fur, 0, 0, 0, head);
    add(new THREE.SphereGeometry(0.2, 14, 10), belly, 0, -0.08, 0.28, head).scale.set(1, 0.8, 1.1);       // snout
    add(new THREE.SphereGeometry(0.085, 12, 10), pink, 0, -0.02, 0.48, head);                             // big pink nose
    for (const s of [-1, 1]) {
      add(new THREE.SphereGeometry(0.04, 8, 6), m(0x111111, 0.3), s * 0.13, 0.08, 0.3, head);             // tiny eyes
      add(new THREE.TorusGeometry(0.065, 0.012, 6, 14), m(0xc8a040, 0.3, { metalness: 0.7 }), s * 0.13, 0.08, 0.32, head);   // round glasses
      for (let w = -1; w <= 1; w++) {   // whiskers
        const wh = add(new THREE.CylinderGeometry(0.005, 0.005, 0.32, 3), m(0xeeeeee), s * 0.22, -0.06 + w * 0.04, 0.4, head);
        wh.rotation.z = Math.PI / 2 + w * 0.15 * s;
      }
    }
    add(new THREE.CylinderGeometry(0.06, 0.06, 0.02, 6), m(0xc8a040, 0.3, { metalness: 0.7 }), 0, 0.08, 0.33, head).rotation.z = Math.PI / 2;   // glasses bridge
    // yellow mining helmet with a lamp
    add(new THREE.SphereGeometry(0.38, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2), m(0xffc21a, 0.45), 0, 0.08, -0.02, head);
    add(new THREE.CylinderGeometry(0.44, 0.44, 0.04, 20), m(0xffc21a, 0.45), 0, 0.08, 0.02, head);
    add(new THREE.CylinderGeometry(0.08, 0.1, 0.08, 12), m(0x333333), 0, 0.24, 0.32, head).rotation.x = Math.PI / 2 - 0.4;
    add(new THREE.CircleGeometry(0.07, 12), m(0xfff4c0, 0.2, { emissive: 0xffe080, emissiveIntensity: 3 }), 0, 0.26, 0.37, head).rotation.x = -0.4;
    const helmetLight = new THREE.SpotLight(0xffe8b0, 12, 9, 0.6, 0.5, 1.4);
    helmetLight.position.set(0, 0.26, 0.37);
    helmetLight.target.position.set(0, -1.5, 3);
    head.add(helmetLight, helmetLight.target);
    // big digging paws, one holding a pickaxe
    const pawL = new THREE.Group(); pawL.position.set(-0.5, 0.75, 0.15); body.add(pawL);
    add(new THREE.SphereGeometry(0.17, 12, 10), pink, 0, 0, 0, pawL).scale.set(1.2, 0.6, 1);
    const pawR = new THREE.Group(); pawR.position.set(0.5, 0.75, 0.15); body.add(pawR);
    add(new THREE.SphereGeometry(0.17, 12, 10), pink, 0, 0, 0, pawR).scale.set(1.2, 0.6, 1);
    const pick = new THREE.Group(); pick.position.set(0.05, 0, 0.05); pawR.add(pick);
    add(new THREE.CylinderGeometry(0.035, 0.035, 1.1, 8), mats.trunk, 0, 0.35, 0, pick);
    const headPick = add(new THREE.CylinderGeometry(0.04, 0.02, 0.8, 8), m(0x8a8a90, 0.4, { metalness: 0.8 }), 0, 0.88, 0, pick);
    headPick.rotation.z = Math.PI / 2;
    for (const s of [-1, 1]) add(new THREE.SphereGeometry(0.12, 10, 8), fur, s * 0.25, 0.1, 0.05, body).scale.set(1.1, 0.5, 1.4);   // feet
    root.add(g);
    world.animated.push((dt, t) => {
      pawR.rotation.x = -0.6 + Math.sin(t * 2.2) * 0.25;   // leans on his pickaxe, tapping it
      pawL.rotation.z = Math.sin(t * 1.3) * 0.15;
      head.rotation.y = Math.sin(t * 0.7) * 0.35;
      head.rotation.z = Math.sin(t * 0.9) * 0.08;
      body.scale.y = 1 + Math.sin(t * 2) * 0.015;          // breathing
    });
    world.npcs = [{
      look: head,   // turns to watch Bolt when he comes close
      pos: V(x, y, z),
      name: 'Digby',
      title: 'Digby, the Miner Mole',
      text: '"Hmph! Who\'s that clanking through MY tunnels? …Oh. Round, blue eyes, wobbly antenna. You\'re the robot from the drawing! ' +
        'Lina said you\'d come. Brave little thing, she is. Drank three cups of my mushroom tea, then went straight down the old mine shaft ' +
        'to the Sunken Lake. Says the Heart Gear is down there. And mind yourself: the Stone Guardian\'s rumbling gets louder every day."',
    }];
  }
  // Digby's tent, campfire and supplies
  function camp(x, y, z) {
    const tentMat = new THREE.MeshStandardMaterial({ color: 0xb8643a, roughness: 0.9, side: THREE.DoubleSide, flatShading: true });
    const tent = new THREE.Mesh(new THREE.ConeGeometry(1.8, 2.4, 4, 1, true), tentMat);
    tent.position.set(x + 3.5, y + 1.2, z - 1);
    tent.rotation.y = Math.PI / 4;
    tent.castShadow = true;
    root.add(tent);
    world.solids.push({ min: V(x + 2.3, y, z - 2.2), max: V(x + 4.7, y + 2, z + 0.2), delta: V(0, 0, 0) });
    // campfire with a warm flickering light
    const logs = new THREE.Group();
    for (let i = 0; i < 4; i++) {
      const l = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.7, 6), mats.trunk);
      l.rotation.z = Math.PI / 2;
      l.rotation.y = (i / 4) * Math.PI;
      l.position.y = 0.07;
      logs.add(l);
    }
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.6, 8), new THREE.MeshStandardMaterial({ color: 0xff9a2a, emissive: 0xff6a10, emissiveIntensity: 2.6, transparent: true, opacity: 0.9 }));
    flame.position.y = 0.35;
    logs.add(flame);
    logs.position.set(x - 0.2, y, z + 0.3);
    root.add(logs);
    const fireLight = new THREE.PointLight(0xff8a30, 10, 10, 1.5);
    fireLight.position.set(x - 0.2, y + 0.8, z + 0.3);
    root.add(fireLight);
    world.fires.push(V(x - 0.2, y + 0.4, z + 0.3));
    world.animated.push((dt, t) => {
      flame.scale.set(1 + Math.sin(t * 13) * 0.1, 1 + Math.sin(t * 17) * 0.18, 1);
      fireLight.intensity = 9 + Math.sin(t * 11) * 1.5 + Math.sin(t * 23) * 0.8;
    });
    crate(x - 4.2, y, z - 1.5, 0.9); crate(x - 4.2, y + 0.9, z - 1.5, 0.7); crate(x - 3.2, y, z - 2.2, 0.8);
    // a tipped-over old mine cart full of crystals
    const tub = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.7, 1.9), mats.woodDark);
    tub.position.set(x + 4.4, y + 0.5, z + 2.3);
    tub.rotation.set(0, 0.6, 0.45);
    tub.castShadow = true;
    root.add(tub);
    crystals(x + 3.6, y, z + 2.8, 6, 0.8, 1);
  }

  // ======================================================================
  // A  Cave mouth (y 0)
  // ======================================================================
  ledge(0, 0, -2, 12, 12, { h: 2, under: false });
  shopkeeper(-4.6, 0, 0.5, Math.PI / 2);
  crystals(4.5, 0, 2.5, 6, 1.2, 0, { light: true });
  crystals(-4.8, 0, -5.5, 5, 1, 1);
  stalagmites([[5, 0, -1, 1.4], [-5.3, 0, 4.5, 1.8], [5.2, 0, -6.8, 1.1]]);
  // crates up to a high ledge (memory 1): the last jump needs a double jump
  crate(4.6, 0, -4, 1); crate(4.6, 1, -4.2, 0.8);
  ledge(5.2, 4.6, -9, 1.6, 1.6, { h: 0.8 });
  chip(5.2, 5.5, -9);
  enemies.push(new Stalactite(root, 0, 8, -5.5, 0, { len: 2.2 }));

  // ======================================================================
  // B  Stalactite tunnel (y 0): narrow path, rocks fall from above, a crystal bat
  // ======================================================================
  ledge(0, 0, -14, 3.5, 12);                           // z -8 … -20
  ledge(0, 0, -26, 2.2, 12);                           // z -20 … -32 (narrower!)
  const tunnelRocks = [[-0.7, -10.5], [0.8, -13], [-0.6, -15.5], [0.7, -18], [0, -21], [-0.4, -23.5], [0.4, -26], [0, -28.5], [0, -31]];
  tunnelRocks.forEach(([x, z], i) => enemies.push(new Stalactite(root, x, 8.5, z, 0, { len: 2.4, trigger: 1.9, every: i % 3 === 2 ? 2.8 : 0, phase: i * 0.7 })));
  enemies.push(new CrystalBat(root, 1.5, 6.5, -24, 6.5));
  crystals(-1.4, 0, -12, 3, 0.7, 2); crystals(1.6, 0, -17.5, 3, 0.7, 0);
  crystals(-6, 2, -20, 7, 1.6, 1, { light: true });

  // ======================================================================
  // C  The dark chasm: little pillars in the dark, each marked by glowing crystals
  // ======================================================================
  ledge(0, 0, -35, 6, 6, { h: 1.5 });                   // z -32 … -38; checkpoint 1
  crystals(-2.4, 0, -37, 4, 0.9, 0, { light: true });
  const pillars = [
    ledge(0, 0, -41, 1.8, 1.8),
    ledge(2.2, 0.6, -44.5, 1.6, 1.6),
    ledge(0, 1.2, -48, 1.6, 1.6),
    ledge(-2.2, 1.8, -51.5, 1.6, 1.6),
    ledge(0, 1.8, -55, 1.6, 1.6),
  ];
  mover(pillars[2], (t) => V(Math.sin(t * 1.1) * 2, 0, 0));
  mover(pillars[4], (t) => V(0, Math.sin(t * 1.4) * 0.8, 0));
  pillars.forEach((p, i) => {
    // a little glowing crystal on the corner of each pillar, so you can find it in the dark
    const c = crystals(0, 0, 0, 2, 0.45, i % 3, { marker: true });
    root.remove(c);
    c.position.set(p.w / 2 - 0.25, 0, -p.d / 2 + 0.25);
    p.group.add(c);
  });
  enemies.push(new CrystalBat(root, 1.2, 6, -46.5, 7), new CrystalBat(root, -1.5, 6.5, -53.5, 7));
  // memory 2: a far pillar out in the dark (double jump or dash from the moving pillar)
  const far = ledge(-8.4, 1.2, -48, 1.6, 1.6);
  const fc = crystals(0, 0, 0, 3, 0.55, 2, { marker: true });
  root.remove(fc);
  fc.position.set(0.5, 0, 0.5);
  far.group.add(fc);
  chip(-8.4, 2.1, -48);

  // ======================================================================
  // D  Mine cart ride over the chasm
  // ======================================================================
  ledge(0, 2, -60, 6, 5, { h: 1.5 });                   // z -57.5 … -62.5; checkpoint 2 (the start station)
  const rail = [V(0, 2, -63.7), V(0, 2, -72), V(0, 0.5, -83), V(0, 0.5, -95), V(0, 2.5, -105), V(0, 2.5, -115.2)];
  const railY = (z) => {
    for (let i = 1; i < rail.length; i++) {
      if (z >= rail[i].z) { const k = (rail[i - 1].z - z) / (rail[i - 1].z - rail[i].z); return rail[i - 1].y + (rail[i].y - rail[i - 1].y) * k; }
    }
    return rail[rail.length - 1].y;
  };
  // the track: two iron rails on wooden sleepers, held up by tall wooden legs
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x55504a, metalness: 0.8, roughness: 0.35 });
  const sleeperGeo = new THREE.BoxGeometry(1.7, 0.12, 0.3);
  for (let z = -62.8; z > -116.6; z -= 0.75) {
    const y = railY(z);
    const s = new THREE.Mesh(sleeperGeo, mats.woodDark);
    s.position.set(0, y - 0.08, z);
    s.receiveShadow = true;
    root.add(s);
  }
  for (let i = 1; i < rail.length; i++) {
    const a = rail[i - 1], b = rail[i];
    const len = a.distanceTo(b);
    for (const x of [-0.55, 0.55]) {
      const r = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.1, len + 0.05), ironMat);
      r.position.set(x, (a.y + b.y) / 2, (a.z + b.z) / 2);
      r.rotation.x = Math.atan2(b.y - a.y, a.z - b.z);
      root.add(r);
    }
  }
  for (let z = -66; z > -114; z -= 4.5) {
    for (const x of [-0.9, 0.9]) {
      const y = railY(z);
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.22, y + 10, 0.22), mats.woodDark);
      leg.position.set(x, (y - 10) / 2 - 0.15, z);
      root.add(leg);
    }
    const cross = new THREE.Mesh(new THREE.BoxGeometry(2, 0.15, 0.15), mats.woodDark);
    cross.position.set(0, railY(z) - 2, z);
    cross.rotation.z = 0.5;
    root.add(cross);
  }
  enemies.push(new MineCart(root, world, rail, 7.5));
  for (const z of [-69, -78, -90, -101, -110]) enemies.push(new TrackBeam(root, 0, railY(z) + CART_FLOOR + 0.42, z, 3.4, railY(z) + 9));
  enemies.push(new CrystalBat(root, 2.5, 6.5, -88, 8));
  // crystals glittering on the cave walls along the ride
  crystals(-5, 3, -76, 6, 1.4, 0, { light: true });
  crystals(5.5, 1, -92, 6, 1.5, 2, { light: true });
  crystals(-5.5, 4, -106, 5, 1.2, 1);

  // ======================================================================
  // E  Crystal climb (y 2.5 → 9.2)
  // ======================================================================
  ledge(0, 2.5, -120, 6, 6, { h: 1.5 });                 // z -117 … -123; checkpoint 3 (the end station)
  const buffer = new THREE.Mesh(new THREE.BoxGeometry(2, 0.6, 0.4), mats.wood);
  buffer.position.set(0, 2.8, -117.4);
  root.add(buffer);
  ledge(0, 4.2, -125.5, 2, 2);
  const c2 = ledge(2.5, 5.6, -129, 1.6, 1.6);
  mover(c2, (t) => V(0, Math.sin(t * 1.3) * 1.1, 0));
  ledge(0, 7, -132.5, 1.6, 1.6);
  const c4 = ledge(-2.5, 8.2, -136, 1.6, 1.6);
  mover(c4, (t) => V(Math.sin(t * 1.2) * 1.5, 0, 0));
  ledge(0, 9.2, -139.5, 2, 2);
  enemies.push(
    new Stalactite(root, 0, 14, -132.5, 7, { len: 2, trigger: 1.4 }),
    new Stalactite(root, 0, 16, -139.5, 9.2, { len: 2, every: 3.2, phase: 1 }),
    new CrystalBat(root, 0.5, 11.5, -128, 6),
    new CrystalBat(root, -1, 13.5, -138, 6.5),
  );
  crystals(4.5, 2.5, -121.5, 6, 1.3, 1, { light: true });
  crystals(-4, 5, -131, 6, 1.6, 0);
  crystals(4, 8, -137, 5, 1.4, 2, { light: true });
  // memory 3: a high crystal ledge off to the left (jump, double jump and dash)
  ledge(-6.6, 12.2, -141, 1.6, 1.6);
  crystals(-7, 12.2, -141.4, 3, 0.6, 1, { marker: true });
  chip(-6.6, 13.1, -141);

  // ======================================================================
  // G1  Geyser cavern (NEW)
  // ======================================================================
  ledge(0, 9.2, -154, 8, 22, { h: 3, under: false });   // z -143 … -165
  [-148, -153, -158, -162.5].forEach((z, row) => {
    for (const x of [-2.6, 0, 2.6]) enemies.push(new Geyser(root, x + (row % 2 ? 1.3 : 0), 9.2, z, { r: 0.7, h: 5, period: 3.4, onFor: 1.3, phase: -row * 0.8 }));
  });
  enemies.push(new CrystalBat(root, -2, 14, -156, 6.5));
  crystals(-4.5, 9.2, -150, 5, 1.4, 0, { light: true });
  crystals(4.5, 9.2, -160, 5, 1.3, 2, { light: true });
  sign(-3.2, 9.2, -144.2, 'Steam is HOT! Bubbles = it is about to blow. - L', 0.4);

  // ======================================================================
  // G2  Geyser stepping stones over the drop (NEW)
  // ======================================================================
  const g2 = [[0, -167.5], [1.8, -171], [-0.8, -174.5], [1, -178]];
  g2.forEach(([x, z], i) => {
    ledge(x, 9.2, z, 2.6, 2.6);
    enemies.push(new Geyser(root, x, 9.2, z, { r: 0.6, h: 4.5, period: 3.4, onFor: 1.2, phase: -i * 0.85 }));
  });
  ledge(0, 9.2, -184, 6, 6, { h: 3 });                   // z -181 … -187; checkpoint 5
  // memory 4: Lina's spare lantern, on a high crystal ledge to the left (double jump, then dash)
  ledge(-7.2, 11.4, -185, 1.6, 1.6);
  crystals(-7.6, 11.4, -185.4, 3, 0.6, 2, { marker: true });
  chip(-7.2, 12.3, -185);
  const spareLantern = new THREE.PointLight(0xffd27a, 5, 6, 1.6);
  spareLantern.position.set(-7.2, 12.8, -185);
  root.add(spareLantern);

  // ======================================================================
  // G3  Dark bat gallery (NEW): follow the glowing crystals
  // ======================================================================
  const g3 = [[0, 9.2, -190.5], [-1.5, 10.2, -194], [0.5, 11.2, -197.5], [-0.5, 10.4, -204.5]];
  for (const [x, y, z] of g3) {
    ledge(x, y, z, 2, 2);
    crystals(x + 0.6, y, z - 0.6, 2, 0.5, 0, { marker: true });
  }
  const g3m = ledge(1.5, 10.8, -201, 2, 2);
  mover(g3m, (t) => V(Math.sin(t * 1.1) * 1.8, 0, 0));
  // its marker crystal rides along on the sliding ledge (it used to stay behind, floating in the dark)
  g3m.group.add(crystals(0, 0, 0, 2, 0.5, 0, { marker: true }).translateX(0.6).translateZ(-0.6));
  ledge(0, 9.6, -207.5, 3, 3);                           // z -206 … -209
  ledge(0, 9.2, -215, 2.4, 12);                          // a narrow crystal bridge, z -209 … -221
  for (const z of [-211, -214.5, -218]) crystals(-1.3, 9.2, z, 2, 0.5, 1, { marker: true });
  enemies.push(
    new Stalactite(root, 0, 14.5, -207.5, 9.6, { len: 2.2, trigger: 1.6 }),
    new Stalactite(root, 0, 14, -212, 9.2, { len: 2.2, trigger: 1.7 }),
    new Stalactite(root, 0, 14, -216.5, 9.2, { len: 2.2, every: 3, phase: 0.5 }),
    new CrystalBat(root, 1.5, 14, -199, 6.5),
    new CrystalBat(root, -1.5, 13.5, -213, 7),
  );

  // ======================================================================
  // G4  Last steam hall (NEW)
  // ======================================================================
  ledge(0, 9.2, -232, 8, 22, { h: 3, under: false });   // z -221 … -243; checkpoint 6
  [-227, -231.5, -236, -240].forEach((z, row) => {
    for (const x of [-2.6, 0, 2.6]) enemies.push(new Geyser(root, x + (row % 2 ? -1.3 : 0), 9.2, z, { r: 0.7, h: 5, period: 3, onFor: 1.2, phase: row * 0.75 }));
  });
  enemies.push(new CrystalBat(root, 2, 14, -234, 7));
  crystals(4.5, 9.2, -229, 5, 1.4, 1, { light: true });
  crystals(-4.5, 9.2, -238, 5, 1.4, 0, { light: true });

  // ======================================================================
  // K1  Crystal grotto (NEW)
  // ======================================================================
  ledge(0, 9.2, -253, 14, 20, { h: 3, under: false });  // z -243 … -263, x -7 … 7
  crystals(-5.5, 9.2, -246.5, 8, 2.2, 1, { light: true });
  crystals(5.5, 9.2, -251, 6, 1.8, 0, { light: true });
  crystals(0, 9.2, -261.5, 5, 1.5, 2, { light: true });
  stalagmites([[-3, 9.2, -250, 1.4], [3.5, 9.2, -257, 1.8], [-1.2, 9.2, -262, 1.1]]);
  //     Look-around spot: a glowing pool far below on the left, and Lina's name scratched in a crystal
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(10, 18), new THREE.MeshStandardMaterial({ color: 0x2a8ab0, emissive: 0x1a6a9a, emissiveIntensity: 1.1, roughness: 0.1, metalness: 0.2 }));
  pool.rotation.x = -Math.PI / 2;
  pool.position.set(-13, 4.5, -253);
  root.add(pool);
  const poolLight = new THREE.PointLight(0x5ad0ff, 18, 16, 1.5);
  poolLight.position.set(-13, 6, -253);
  root.add(poolLight);
  for (const [x, z, c] of [[-10, -247, 0], [-16, -250, 1], [-11, -259, 2], [-15.5, -257, 0]]) crystals(x, 4.5, z, 6, 2, c);
  sign(-6.2, 9.2, -249, 'Scratched into the crystal: LINA + GRANDPA. Look down: the pool glows like stars!', 0.9);
  //     Secret: climb the crates in the back corner to a hidden alcove
  crate(-5.6, 9.2, -258.5, 1.2);
  crate(-6.2, 9.2, -260.2, 1.2);
  crate(-6.2, 10.4, -260.2, 1.2);
  ledge(-4.6, 13, -261.8, 2.4, 2, { under: false }).noGrow = true;
  const alcoveLamp = new THREE.PointLight(0xffd27a, 5, 6, 1.6);
  alcoveLamp.position.set(-4.6, 14.2, -261.8);
  root.add(alcoveLamp);
  //     Challenge (right): crystals floating out over the drop. 10 gears at the end!
  const k1a = ledge(9.6, 9.2, -247, 1.6, 1.6);
  k1a.noGrow = true;
  mover(k1a, (t) => V(0, Math.sin(t * 1.4) * 0.8, 0));
  const k1b = ledge(12.2, 10.2, -250.5, 1.6, 1.6);
  k1b.noGrow = true;
  mover(k1b, (t) => V(Math.sin(t * 1.2) * 1.2, 0, 0));
  ledge(14.6, 11.2, -254, 1.4, 1.4).noGrow = true;
  ledge(16.4, 12, -258, 2.6, 2.6).noGrow = true;
  ledge(12.6, 10.6, -261.5, 1.6, 1.6).noGrow = true;     // the way back
  ledge(9.6, 9.8, -261.5, 1.6, 1.6).noGrow = true;
  for (const [x, y, z] of [[9.6, 9.2, -247], [14.6, 11.2, -254], [16.4, 12, -258]]) crystals(x + 0.5, y, z + 0.5, 2, 0.5, 2, { marker: true });
  sign(5.2, 9.2, -244, 'CHALLENGE! Floating crystals to the right: 10 gears at the end!', -0.5);

  // ======================================================================
  // K2  Mine cart ride 2 (NEW)
  // ======================================================================
  const rail2 = [V(0, 9.2, -264.7), V(0, 9.2, -270), V(0, 7.2, -280), V(0, 7.2, -292), V(0, 9.2, -302), V(0, 9.2, -310.2)];
  const railY2 = (z) => {
    for (let i = 1; i < rail2.length; i++) {
      if (z >= rail2[i].z) { const k = (rail2[i - 1].z - z) / (rail2[i - 1].z - rail2[i].z); return rail2[i - 1].y + (rail2[i].y - rail2[i - 1].y) * k; }
    }
    return rail2[rail2.length - 1].y;
  };
  for (let z = -263.8; z > -311.6; z -= 0.75) {
    const sl = new THREE.Mesh(sleeperGeo, mats.woodDark);
    sl.position.set(0, railY2(z) - 0.08, z);
    sl.receiveShadow = true;
    root.add(sl);
  }
  for (let i = 1; i < rail2.length; i++) {
    const a = rail2[i - 1], b = rail2[i];
    const len = a.distanceTo(b);
    for (const x of [-0.55, 0.55]) {
      const r = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.1, len + 0.05), ironMat);
      r.position.set(x, (a.y + b.y) / 2, (a.z + b.z) / 2);
      r.rotation.x = Math.atan2(b.y - a.y, a.z - b.z);
      root.add(r);
    }
  }
  for (let z = -267; z > -309; z -= 4.5) {
    for (const x of [-0.9, 0.9]) {
      const y = railY2(z);
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.22, y + 10, 0.22), mats.woodDark);
      leg.position.set(x, (y - 10) / 2 - 0.15, z);
      root.add(leg);
    }
  }
  enemies.push(new MineCart(root, world, rail2, 7.5));
  for (const z of [-274, -284, -293, -305]) enemies.push(new TrackBeam(root, 0, railY2(z) + CART_FLOOR + 0.42, z, 3.4, railY2(z) + 9));
  enemies.push(new CrystalBat(root, -2.5, 13, -288, 8));
  crystals(-5, 8, -278, 6, 1.4, 1, { light: true });
  crystals(5.5, 7, -296, 6, 1.5, 0, { light: true });

  // ======================================================================
  // K3  Stalactite run (NEW)
  // ======================================================================
  ledge(0, 9.2, -315, 6, 6, { h: 1.5 });                  // the end station, z -312 … -318; checkpoint
  const buffer2 = new THREE.Mesh(new THREE.BoxGeometry(2, 0.6, 0.4), mats.wood);
  buffer2.position.set(0, 9.5, -312.4);
  root.add(buffer2);
  ledge(0, 9.2, -330, 5, 26, { h: 3 });                   // z -317 … -343
  enemies.push(
    new Stalactite(root, 0, 14, -320.5, 9.2, { len: 2.2, trigger: 1.6 }),
    new Stalactite(root, -1, 14, -324.5, 9.2, { len: 2.2, every: 3, phase: 0.3 }),
    new Stalactite(root, 1, 14, -328.5, 9.2, { len: 2.2, trigger: 1.7 }),
    new Stalactite(root, 0, 14, -333, 9.2, { len: 2.2, every: 2.8, phase: 1.5 }),
    new Stalactite(root, -1, 14, -337.5, 9.2, { len: 2.2, trigger: 1.6 }),
    new CrystalBat(root, 1.5, 13.5, -326, 7),
    new CrystalBat(root, -1.5, 13.5, -336, 7),
  );
  //     Shortcut: crates up to an old mining scaffold along the left wall, above the rocks
  crate(-2, 9.2, -317.8, 1.2);
  const scaffold = island(-3.6, 11.6, -329, 1.4, 22, { style: 'raft', h: 0.3 });   // z -318 … -340
  scaffold.noGrow = true;
  for (let z = -319; z >= -339; z -= 4) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.2, 2.4, 0.2), mats.woodDark);
    leg.position.set(-3.6, 10.3, z);
    root.add(leg);
  }
  crystals(-1.8, 9.2, -331, 3, 0.8, 1, { light: true });

  // ======================================================================
  // F  Digby's camp (y 9.2)
  // ======================================================================
  ledge(0, 9.2, -148 + FZ, 12, 10, { h: 3, under: false });   // z -243 … -253
  camp(0, 9.2, -148 + FZ);
  makeDigby(-1.8, 9.2, -146 + FZ, 0.5);
  crystals(-5, 9.2, -151.5 + FZ, 7, 1.5, 0, { light: true });
  stalagmites([[5, 9.2, -151.8 + FZ, 1.6], [-5.3, 9.2, -144 + FZ, 1.2]]);
  exitArch(0, 9.2, -152 + FZ);

  world.enemies.push(...enemies);

  // ---------- Checkpoints ----------
  checkpoint(0, 0, -33.5, -2.4);
  checkpoint(0, 2, -58.5, -2.4);
  checkpoint(0, 2.5, -118.5, -2.4);
  checkpoint(0, 9.2, -144, -2.4);
  checkpoint(0, 9.2, -182.5, -2.4);
  checkpoint(0, 9.2, -222.5, -2.4);
  checkpoint(0, 9.2, -244.5, -2.8);
  checkpoint(0, 9.2, -315.5, -2.4);

  // ---------- Gears ----------
  const gearSpots = [
    // A
    [0, 1, -1.5], [-2, 1, -4], [2, 1, -1], [4.6, 2.4, -4], [4.6, 3.4, -6.5], [0, 1, -6.5],
    // B
    [0, 1, -10.5], [0, 1, -15.5], [0, 1, -21], [0, 1, -26], [0, 1, -31],
    // C
    [0, 1, -41], [2.2, 1.6, -44.5], [0, 2.2, -48], [-2.2, 2.8, -51.5], [0, 2.8, -55], [-5.2, 2.6, -48],
    // D (above the cart: grab them while you jump the beams)
    [0, 4.2, -69], [0, 3.4, -78], [0, 2.6, -86], [0, 2.7, -90], [0, 3.8, -101], [0, 4.7, -110],
    // E
    [0, 5.2, -125.5], [2.5, 7, -129], [0, 8, -132.5], [-2.5, 9.2, -136], [0, 10.2, -139.5], [-4.5, 12.5, -140.5],
    // F
    [-3, 10.2, -145.5 + FZ], [3, 10.2, -145.5 + FZ], [0, 10.2, -149 + FZ], [-4.5, 10.2, -149 + FZ], [4.5, 10.2, -150.5 + FZ],
    // NEW G1–G4
    [-1.3, 10.2, -150.5], [1.3, 10.2, -155.5], [-1.3, 10.2, -160], [2, 10.2, -164],
    [0, 10.6, -167.5], [1.8, 10.6, -171], [-0.8, 10.6, -174.5], [1, 10.6, -178], [0, 10.2, -183],
    [-3.5, 11.8, -185], [-5.5, 12.5, -185],
    [0, 10.2, -190.5], [-1.5, 11.2, -194], [0.5, 12.2, -197.5], [1.5, 11.8, -201], [-0.5, 11.4, -204.5],
    [0, 10.6, -207.5], [0, 10.2, -212], [0, 10.2, -216.5], [0, 10.2, -220],
    [-1.3, 10.2, -229.5], [1.3, 10.2, -234], [-1.3, 10.2, -238], [0, 10.2, -242],
    // NEW K1–K3
    [0, 10.2, -246], [-2.5, 10.2, -253], [2.5, 10.2, -253], [0, 10.2, -258],
    [-4.1, 14, -261.4], [-5.1, 14, -261.4], [-4.1, 14, -262.2], [-5.1, 14, -262.2], [-4.6, 15, -261.8],
    [9.6, 10.6, -247], [12.2, 11.6, -250.5], [14.6, 12.2, -254],
    [15.6, 13, -257.2], [16.4, 13, -257.2], [17.2, 13, -257.2], [15.6, 13, -258], [17.2, 13, -258],
    [15.6, 13, -258.8], [16.4, 13, -258.8], [17.2, 13, -258.8], [16.4, 14, -258], [16.4, 13, -258],
    [0, 10.2, -266], [0, 11.6, -274], [0, 10, -284], [0, 9.6, -288], [0, 11, -293], [0, 12, -305],
    [0, 10.2, -314], [0, 10.2, -320], [0, 10.2, -326], [0, 10.2, -332], [0, 10.2, -338],
    [-3.6, 12.6, -322], [-3.6, 12.6, -327], [-3.6, 12.6, -332], [-3.6, 12.6, -337],
  ];
  for (const [x, y, z] of gearSpots) gear(x, y, z);

  // ---------- Hints ----------
  world.hints = [
    { z: 99, text: 'The Crystal Caves. Find the miner who lives down here!' },
    { z: -7.5, text: 'Watch the ceiling! Pointy rocks shake, then fall. Don\'t stop under them!' },
    { z: -32.5, text: 'It\'s pitch dark ahead. Jump from one glowing crystal to the next!' },
    { z: -58, text: 'Hop in the mine cart! JUMP over the striped wooden beams!' },
    { z: -117.5, text: 'Crystal bats dive at where you\'re going. Jump on them, or zig-zag!' },
    { z: -143.5, text: 'Steam geysers! When they bubble, get away. They blast one row after another.' },
    { z: -165.5, text: 'Each stone has a geyser. Stand on the edge, away from the crack, while it blows!' },
    { z: -189, text: 'Dark again… Follow the little glowing crystals.' },
    { z: -221.5, text: 'One more steam hall, then a crystal grotto!' },
    { z: -243.5, text: 'What a grotto! Look around: crates in the back, crystals to the right…' },
    { z: -262.5, text: 'Another mine cart! Jump the beams again.' },
    { z: -317.5, text: 'Falling rocks! Run through, or climb the old scaffold on the left. Digby is close!' },
  ];

  // ---------- The deep cave around everything ----------
  caveWalls(6, -32, 0, 6.5, 9);
  caveWalls(-32, -62, 0, 9, 11);
  caveWalls(-62, -118, 1, 8, 10);
  caveWalls(-118, -243, 6, 8, 11);
  caveWalls(-243, -264, 6, 19, 13);
  caveWalls(-264, -356, 6, 8, 11);
  // the back wall behind the camp, and the cave mouth behind the start
  rocks(root, caveRock, [[0, 9, -358, 6], [-6, 11, -357, 5], [6, 11, -357, 5], [0, 3, 9, 6], [-6, 4, 8, 5], [6, 4, 8, 5], [0, 12, 6, 5]]);
  // the underground river far below, glowing faintly
  const river = new THREE.Mesh(new THREE.PlaneGeometry(50, 380), new THREE.MeshStandardMaterial({ color: 0x1a3a5a, emissive: 0x0a2a4a, emissiveIntensity: 0.6, roughness: 0.15, metalness: 0.3 }));
  river.rotation.x = -Math.PI / 2;
  river.position.set(0, -6.4, -175);
  root.add(river);
  // glowing crystals scattered all over the cave walls
  for (let i = 0; i < 70; i++) {
    const s = rand() < 0.5 ? -1 : 1;
    const z = 4 - rand() * 355;
    crystals(s * (6.5 + rand() * 4), -2 + rand() * 10 + (z < -118 ? 6 : 0), z, 3 + Math.floor(rand() * 3), 0.8 + rand() * 0.9, i % 3);
  }
  // Some crystals ended up hanging in mid-air (random spots, or a ledge that moved when the cave got bigger).
  // Now that the whole cave is built, each one settles: onto the rock below it, or else onto the cave wall
  // beside it (pointing out of the wall). If there's nothing near at all, it's left out.
  root.updateMatrixWorld(true);
  const wallCrystals = settleList.map((g) => ({ g, s: g.position.x < 0 ? -1 : 1 }));
  const crystalSet = new Set(wallCrystals.flatMap(({ g }) => g.children));
  const surfaces = [];
  // (not gears, chips, enemies or moving platforms: a crystal must sit on real, still rock)
  const notGround = new Set();
  const skipAll = (o) => o?.traverse?.((c) => notGround.add(c));
  for (const g of world.gears) skipAll(g.mesh);
  for (const c of world.chips ?? []) skipAll(c.mesh);
  for (const u of world.upgrades ?? []) skipAll(u.mesh);
  for (const e of world.enemies ?? []) { skipAll(e.mesh); skipAll(e.group); }
  for (const m of world.movers ?? []) skipAll(m.solid.group);
  root.traverse((o) => { if (o.isMesh && o !== river && !crystalSet.has(o) && !notGround.has(o) && !(o.material?.transparent)) surfaces.push(o); });
  const ray = new THREE.Raycaster();
  const firstHit = (from, dir, far) => { ray.set(from, dir); ray.far = far; return ray.intersectObjects(surfaces, false)[0]; };
  for (const { g, s } of wallCrystals) {
    const p = g.position, was = p.clone();
    const down = firstHit(new THREE.Vector3(p.x, p.y + 1, p.z), new THREE.Vector3(0, -1, 0), 4);
    const side = !down && firstHit(new THREE.Vector3(p.x - s * 1.5, p.y + 0.3, p.z), new THREE.Vector3(s, 0, 0), 6);
    if (down) p.y = down.point.y - 0.05;
    else if (side) { p.x = side.point.x + s * 0.25; p.y += 0.3; g.rotation.z = s * 1.2; }
    else { g.visible = false; continue; }
    g.userData.light?.position.add(p.clone().sub(was));
  }

  return world;
}
