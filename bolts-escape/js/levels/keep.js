// Level 7: Guardian's Mountain Keep — the last level. Bolt climbs the volcano mountain to the old Keep,
// meets Grandpa at the gate, fights through a hall of every danger he has ever seen, races the rising lava,
// crosses the windy ramparts and faces the Stone Guardian at the very top. Then Lina!
//
// Map (Bolt travels toward -z; the lava sea is far below at y -2):
//   A  Mountain path    y 0    z   3 … -12    Gizmo's shop, Lina's note; lava spires on the right (memory 1)
//   B  Lava-crack road  y 0    z -12 … -64    cracks across the road burst into fire; stone minions
//   C  Giant gears      y 0→9  z -64 … -94    ride two huge gear wheels up the cliff (memory 2 above the second)
//   D  The Keep gate    y 10   z -96 … -118   Grandpa! His blueprints; a lookout on the right
//   E  Greatest hits    y 10   z -118 … -206  logs, darts, crumbling floor + blades, mushroom + bees (memory 3),
//                                             stalactites + bats, lava fish
//   F  Lava shaft       y 10→25.5 z -206 … -222  the lava RISES: zig-zag up, then wall-jump the chimney
//   G  Ramparts         y 25.5 z -222 … -292  cracks and minions; a sunset balcony (right), a CHALLENGE of
//                                             pistons (right, 10 gears), a SECRET ledge below the left wall,
//                                             a beam SHORTCUT on the left, and three turning gears
//   H  Summit           y 25→32 z -292 … -336 the third gear wheel; a spire with memory 4; the last bridge
//   I  The arena        y 32   z -336 … -356  THE STONE GUARDIAN. Then Lina, the Heart Gear, and home.
import * as THREE from 'three';
import { makeWorld, mats, seeded } from './common.js';
import { rocks } from '../nature.js';
import { texturize } from '../textures.js';
import { RollingLog } from '../hazards.js';
import { DartHead, CrumbleSlab, Pendulum, WindGust } from '../traps.js';
import { Mushroom, BeeBot } from '../garden.js';
import { Stalactite, CrystalBat } from '../caves.js';
import { JumpFish } from '../lake.js';
import { lavaMaterial, LavaCrack, RisingLava, StoneMinion, TurningGear, StoneGuardian, gearMesh, makeLina, makeGrandpa } from '../keep.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const LAVA = -2;

export function buildKeep(root) {
  const { world, kit } = makeWorld(root, {
    label: 'Level 7: Mountain Keep',
    name: 'Level 7: Guardian\'s Mountain Keep',
    subtitle: 'Bring the Heart Gear home',
    spawn: V(0, 0, 1),
    killY: -1.6,
    lava: true,
    parTime: 900,
    sky: 0xc8603a,
    skyTop: 0x2a1830,
    hillColor: 0x2a1e22,
    envLight: 0.3,
    hemi: 0.8,
    sun: 1.7,
    fogNear: 40,
    fogFar: 170,
    surface: 'stone',
    ambience: 'keep',
    reverb: [0.15, 1.6],
    motes: { rate: 7, color: 0xffa050, glow: true },   // glowing ash in the air
    dustLight: 0.8,
    introToast: 'The Mountain Keep… the Stone Guardian is up there somewhere.',
    completeTitle: 'You did it! THE END',
    completeText: 'The Heart Gear is whole again and the Stone Guardian is sleeping peacefully. Bolt, Lina and Grandpa are going home together. Thank you for playing Bolt\'s Escape!',
    memories: [
      {
        title: 'The First Spark',
        text: 'A messy workshop full of springs and gears. Grandpa holds a tiny round robot body very still while Lina connects the very last wire. ' +
          'Bzzt! Two blue eyes blink open. Lina gasps and grins. "Hello, Bolt," she whispers. "I\'m Lina. You\'re my best friend now, okay?"',
      },
      {
        title: 'The Giant Wakes',
        text: 'Night. The cups rattle on the shelf and the floor starts to shake. Far up on the mountain, two red eyes open in the dark. ' +
          'Grandpa stares out of the window for a long time. "It\'s awake," he says quietly. "I gave it a heart that was much too strong."',
      },
      {
        title: 'Why Bolt Slept',
        text: 'The old jungle temple, long ago. Lina kneels next to Bolt and holds his little hand. "If the Guardian finds you, it will smash you. ' +
          'So you have to sleep here, where it\'s safe." She wipes her eyes. "I\'ll fix everything, and then I\'ll come back for you. I promise."',
      },
      {
        title: 'All of Us',
        text: 'Lina holds up a crayon drawing: a girl with a red ribbon, an old man with a big white beard and a little round robot, ' +
          'all holding hands in front of a huge, smiling stone giant. "When this is over," she says, "this is us. All of us. Even the Guardian."',
      },
    ],
  });
  const { mover, gear, chip, checkpoint, exitArch, shopkeeper, sign } = kit;
  const rand = seeded(707);
  const enemies = [];

  // ---------- Materials ----------
  const basalt = new THREE.MeshStandardMaterial({ color: 0x5a5254, roughness: 0.95 });
  const keepBrick = new THREE.MeshStandardMaterial({ color: 0x9a8a80, roughness: 0.9 });
  const keepTop = new THREE.MeshStandardMaterial({ color: 0x7a6e68, roughness: 0.92 });
  const darkRock = new THREE.MeshStandardMaterial({ color: 0x3a3234, roughness: 0.95, flatShading: true });
  const bronzeMat = new THREE.MeshStandardMaterial({ color: 0xb07a3a, metalness: 0.85, roughness: 0.38 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x4a4644, metalness: 0.7, roughness: 0.5 });
  texturize(basalt, 'stone', 3, 1.5);
  texturize(keepBrick, 'tile', 4, 1.2);
  texturize(keepTop, 'stone', 3, 1.2);
  texturize(darkRock, 'stone', 4, 1.5);

  // ---------- The lava sea, far below ----------
  const sea = lavaMaterial(40);
  const lavaSea = new THREE.Mesh(new THREE.PlaneGeometry(300, 520), sea.mat);
  lavaSea.rotation.x = -Math.PI / 2;
  lavaSea.position.set(0, LAVA, -180);
  root.add(lavaSea);
  world.animated.push((dt, t) => {
    sea.tex.offset.set(t * 0.004, t * 0.007);
    sea.mat.emissiveIntensity = 1.25 + Math.sin(t * 0.9) * 0.12;
  });

  // ---------- Helpers ----------
  // a block of rock (or keep stone) you can stand on
  function slab(x, top, z, w, d, o = {}) {
    const h = o.h ?? 2;
    const g = new THREE.Group();
    g.position.set(x, top, z);
    const side = new THREE.Mesh(new THREE.BoxGeometry(w, h - 0.1, d), o.mat ?? basalt);
    side.position.y = -0.1 - (h - 0.1) / 2;
    const cap = new THREE.Mesh(new THREE.BoxGeometry(w + 0.04, 0.1, d + 0.04), o.top ?? keepTop);
    cap.position.y = -0.05;
    g.add(side, cap);
    g.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
    root.add(g);
    const solid = { min: V(x - w / 2, top - h, z - d / 2), max: V(x + w / 2, top, z + d / 2), w, d, h, group: g, delta: V(), surface: o.surface ?? 'stone' };
    if (o.noGrow) solid.noGrow = true;
    world.solids.push(solid);
    return solid;
  }
  // a wall: a box you can see AND bump into
  function wall(minX, minY, minZ, maxX, maxY, maxZ, mat = keepBrick, solid = true) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(maxX - minX, maxY - minY, maxZ - minZ), mat);
    m.position.set((minX + maxX) / 2, (minY + maxY) / 2, (minZ + maxZ) / 2);
    m.castShadow = m.receiveShadow = true;
    root.add(m);
    if (solid) world.solids.push({ min: V(minX, minY, minZ), max: V(maxX, maxY, maxZ), delta: V(), surface: 'stone' });
    return m;
  }
  // a pool of lava somewhere up high (falling in = too hot!)
  function lavaPool(x0, x1, z0, z1, y) {
    enemies.push(new RisingLava(root, world, x0, x1, z0, z1, { base: y, top: y, speed: 0, delay: 0, quiet: true, baseKill: -1.6 }));
  }
  // a giant gear wheel standing up on its edge (like a water wheel) with flat steps hanging from it.
  // The steps on the near side go UP, over the top, and down the far side. speed = radians per second.
  function wheel(cx, cy, cz, R, n, speed, phase = 0) {
    const spin = new THREE.Group();
    spin.position.set(cx, cy, cz);
    root.add(spin);
    for (const s of [-1, 1]) {
      const gm = gearMesh(R + 0.5, 0.35, 28);
      gm.rotation.z = Math.PI / 2;            // stand it up (its axle points along x)
      gm.position.x = s * 1.5;
      gm.traverse((m) => { if (m.isMesh) m.castShadow = true; });
      spin.add(gm);
    }
    world.animated.push((dt, t) => { spin.rotation.x = -(phase + speed * t); });
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 4.2, 14).rotateZ(Math.PI / 2), ironMat);
    hub.position.set(cx, cy, cz);
    root.add(hub);
    // the big stone legs holding it up, down into the lava
    for (const s of [-1, 1]) wall(cx + s * 2.5 - 0.4, LAVA - 1, cz - 0.6, cx + s * 2.5 + 0.4, cy + 0.4, cz + 0.6, darkRock, false);
    for (let i = 0; i < n; i++) {
      const a0 = phase + (i / n) * Math.PI * 2;
      const y0 = cy + R * Math.sin(a0), z0 = cz + R * Math.cos(a0);
      const step = slab(cx, y0, z0, 2.4, 1.8, { h: 0.4, mat: bronzeMat, top: ironMat, noGrow: true, surface: 'metal' });
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 3.1, 6).rotateZ(Math.PI / 2), ironMat);
      rod.position.y = -0.25;
      step.group.add(rod);
      mover(step, (t) => {
        const a = a0 + speed * t;
        return V(0, cy + R * Math.sin(a) - y0, cz + R * Math.cos(a) - z0);
      });
    }
  }
  // a crack in the floor that bursts into fire
  const crack = (x, y, z, w, phase, light = false) => enemies.push(new LavaCrack(root, x, y, z, { w, phase, light }));
  // battlements along a wall top (just for looks)
  function battlements(x, y, z0, z1) {
    for (let z = z0; z > z1; z -= 1.6) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.7, 0.8), keepBrick);
      b.position.set(x, y + 0.35, z - 0.4);
      b.castShadow = true;
      root.add(b);
    }
  }
  // a torch on a wall (only a few have real light: lights are slow to draw)
  const flameMat = new THREE.MeshBasicMaterial({ color: 0xffa040 });
  const torches = [];
  function torch(x, y, z, light = false) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.6, 6), ironMat);
    post.position.set(x, y, z);
    root.add(post);
    const f = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.4, 6), flameMat);
    f.position.set(x, y + 0.45, z);
    root.add(f);
    torches.push(f);
    if (light) {
      const l = new THREE.PointLight(0xff8a30, 10, 10, 1.6);
      l.position.set(x, y + 0.8, z);
      root.add(l);
    }
  }
  world.animated.push((dt, t) => torches.forEach((f, i) => { f.scale.set(1, 1 + Math.sin(t * 13 + i * 1.7) * 0.2, 1); }));

  // ======================================================================
  // A  The mountain path (y 0)
  // ======================================================================
  slab(0, 0, -4.5, 12, 15, { h: 3 });                       // z 3 … -12
  shopkeeper(-4.6, 0, 0.5, Math.PI / 2);
  sign(-2.6, 0, -10.6, 'Bolt! I took my half of the Heart Gear up to the Keep. Grandpa is waiting at the gate. Hurry! - Lina', 0.4);
  // memory 1: lava spires on the right (the last one needs a double jump)
  slab(4.8, 1.3, -8.5, 1.4, 1.4, { h: 1.3 });
  slab(7.2, 2.9, -12.5, 1.4, 1.4, { h: 6 });
  slab(6.4, 4.6, -16.5, 1.4, 1.4, { h: 8 });
  chip(6.4, 5.5, -16.5);

  // ======================================================================
  // B  The lava-crack road: cracks burst into fire across the road. Wait for each one!
  // ======================================================================
  slab(0, 0, -19.5, 7, 15, { h: 3 });                       // z -12 … -27
  slab(0, 0, -36, 7, 13, { h: 3 });                         // z -29.5 … -42.5
  slab(0, 0, -53.5, 7, 17, { h: 3 });                       // z -45 … -62
  crack(0, 0, -16.5, 7, 0, true);
  crack(0, 0, -22.5, 7, 1.0);
  crack(0, 0, -33, 7, 0.5, true);
  crack(0, 0, -38.5, 7, 1.6);
  crack(0, 0, -48.5, 7, 0.3, true);
  crack(0, 0, -55, 7, 1.4);
  enemies.push(
    new StoneMinion(root, V(-2.6, 0, -19.6), V(2.6, 0, -19.6), { speed: 1.2 }),
    new StoneMinion(root, V(-2.6, 0, -35.8), V(2.6, 0, -35.8)),
    new StoneMinion(root, V(2.6, 0, -51.8), V(-2.6, 0, -51.8)),
  );
  sign(2.8, 0, -27.5 + 1.2, 'Cracks glow brighter right before the fire comes. Wait, then RUN! - L', -0.5);

  // ======================================================================
  // C  Giant gears: ride the wheels up the cliff
  // ======================================================================
  slab(0, 0, -63, 3, 2, { h: 3, noGrow: true });            // the step where you get on (z -62 … -64)
  wheel(0, 2.5, -68.8, 3.5, 6, 0.5);                        // wheel 1: steps from y -1 to y 6
  slab(0, 4, -75.7, 4, 4, { h: 6, noGrow: true });          // ledge between the wheels (z -73.7 … -77.7)
  wheel(0, 6, -83.5, 4.5, 7, 0.4, 0.3);                     // wheel 2: steps from y 1.5 to y 10.5
  chip(0, 12.5, -83.5);                                      // memory 2: way up above wheel 2 (double jump from the top!)
  slab(0, 9, -91.7, 4, 4.4, { h: 10, noGrow: true });       // ledge after the wheels (z -89.5 … -93.9)
  slab(-1.2, 9.6, -96.5, 2.2, 2.2, { h: 10 });
  slab(1, 10.2, -100.2, 2.2, 2.2, { h: 10 });
  // the cliff behind the wheels, with more gears turning in the rock (just for looks)
  wall(-14, LAVA, -95, -7, 12, -62, darkRock, false);
  wall(7, LAVA, -95, 14, 12, -62, darkRock, false);
  for (const [x, y, z, r, sp] of [[-6.8, 6, -70, 3, 0.3], [-6.8, 9, -80, 2.2, -0.45], [6.8, 7, -76, 3.5, -0.25], [6.8, 3, -88, 2, 0.5]]) {
    const gm = gearMesh(r, 0.5, 20);
    gm.rotation.z = Math.PI / 2;
    const holder = new THREE.Group();
    holder.position.set(x, y, z);
    holder.add(gm);
    root.add(holder);
    world.animated.push((dt, t) => { holder.rotation.x = t * sp; });
  }

  // ======================================================================
  // D  The Keep gate (y 10): Grandpa is waiting by his campfire
  // ======================================================================
  slab(0, 10, -110, 14, 16, { h: 4 });                      // z -102 … -118
  const grandpa = makeGrandpa();
  grandpa.group.position.set(-4, 10, -108.5);
  grandpa.group.rotation.y = 0.7;
  root.add(grandpa.group);
  {
    // his campfire, a little tent and a board with the Guardian's blueprints
    for (let i = 0; i < 6; i++) {
      const s = new THREE.Mesh(new THREE.DodecahedronGeometry(0.18, 0), darkRock);
      s.position.set(-4.6 + Math.cos(i) * 0.5, 10.1, -111 + Math.sin(i) * 0.5);
      root.add(s);
    }
    torch(-4.6, 9.9, -111, true);
    const tent = new THREE.Mesh(new THREE.ConeGeometry(1.6, 2.2, 4), new THREE.MeshStandardMaterial({ color: 0x8a6a4a, roughness: 0.9 }));
    tent.position.set(-5.2, 11.1, -114.5);
    tent.rotation.y = Math.PI / 4;
    root.add(tent);
    sign(-6, 10, -105, 'BLUEPRINT: STONE GUARDIAN. Weak spot: the blue crystals on its fists. A ground pound cracks them!', 0.9);
  }
  //     Look-around spot: a lookout on the right, over the whole lava valley
  slab(9.5, 10, -110, 5, 6, { h: 4, noGrow: true });        // x 7 … 12
  for (const z of [-107.2, -109, -110.8, -112.6]) wall(11.75, 10, z - 0.1, 11.95, 11, z + 0.1, ironMat, false);
  wall(11.75, 10.9, -113, 11.95, 11, -107, ironMat, false);
  sign(10.4, 10, -108, 'Down there is our old village. When the Guardian is asleep again, we can all go home. - L', -1.2);
  {
    const scope = new THREE.Group();
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 0.9, 10).rotateX(Math.PI / 2), bronzeMat);
    tube.position.y = 1.15;
    tube.rotation.x = -0.3;
    const legs = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.1, 5), ironMat);
    legs.position.y = 0.55;
    scope.add(tube, legs);
    scope.position.set(10.5, 10, -111.5);
    scope.rotation.y = 2.2;
    root.add(scope);
  }
  // the great gate: two towers and a wall with an open doorway
  wall(-7, 10, -119, -2.6, 17, -117.6);
  wall(2.6, 10, -119, 7, 17, -117.6);
  wall(-2.6, 14.5, -119, 2.6, 17, -117.6, keepBrick, false);
  for (const s of [-1, 1]) {
    wall(s * 7 - 1.5, 10, -120, s * 7 + 1.5, 20, -116.6, keepBrick, false);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(2.4, 3, 4), darkRock);
    roof.position.set(s * 7, 21.5, -118.3);
    roof.rotation.y = Math.PI / 4;
    root.add(roof);
  }
  // the portcullis, pulled up
  for (let x = -2.2; x <= 2.21; x += 0.55) wall(x - 0.05, 14.5, -118.4, x + 0.05, 16.8, -118.3, ironMat, false);

  // ======================================================================
  // E  The greatest hits hall (y 10): a danger from every level so far
  // ======================================================================
  // walls of the hall, with torches
  for (const s of [-1, 1]) {
    wall(s * 4.3 - 0.3, 10, -206, s * 4.3 + 0.3, 16, -119);
    for (let z = -124; z > -204; z -= 10) torch(s * 3.9, 12.5, z, z % 20 === -4);
  }
  // E1  Rolling logs (Level 1)
  slab(0, 10, -126, 8, 16, { h: 4 });                        // z -118 … -134
  enemies.push(
    new RollingLog(root, 0, 10, -133.5, -118.5, { w: 7.4, speed: 5.5, period: 3.6, phase: 0 }),
    new RollingLog(root, 0, 10, -133.5, -118.5, { w: 7.4, speed: 5.5, period: 3.6, phase: 1.8 }),
  );
  // E2  Dart heads (Level 2)
  slab(0, 10, -141.5, 8, 15, { h: 4 });                      // z -134 … -149
  [[-137, 1], [-140.5, -1], [-144, 1], [-147.5, -1]].forEach(([z, dir], i) =>
    enemies.push(new DartHead(root, dir > 0 ? -3.95 : 3.95, i % 2 ? 10.9 : 10.45, z, dir, 8, 2.1, i * 0.5)));
  // E3  Crumbling floor and swinging blades (Level 3), over a pit of lava
  for (const [x, z] of [[0, -151.5], [1.2, -154.5], [-0.8, -157.5], [0.6, -160.5]]) enemies.push(new CrumbleSlab(root, world, x, 10, z, 2, 2));
  enemies.push(new Pendulum(root, 0, 18, -153, 8, 0.62, 3, 0), new Pendulum(root, 0, 18, -159, 8, 0.62, 3, 0.8));
  lavaPool(-4, 4, -149, -162.5, 8.6);
  // E4  Mushroom and bee bots (Level 4)
  slab(0, 10, -169, 8, 12, { h: 4 });                        // z -163 … -175
  enemies.push(
    new Mushroom(root, world, -2.5, 10, -166.5, 1.0, 17),
    new BeeBot(root, 2, 11.6, -168, 5),
    new BeeBot(root, -1, 11.6, -173, 5),
  );
  slab(-2.5, 14.6, -171.5, 3, 3, { h: 1, noGrow: true });   // a high ledge (bounce up to it!)
  chip(-2.5, 15.6, -171.8);                                  // memory 3
  // E5  Stalactites and crystal bats (Level 5)
  slab(0, 10, -181.5, 8, 13, { h: 4 });                      // z -175 … -188
  wall(-4.6, 16, -188, 4.6, 17, -175, darkRock, false);      // a low rocky roof
  enemies.push(
    new Stalactite(root, 0, 16, -178.5, 10, { len: 2.2, trigger: 1.6 }),
    new Stalactite(root, -1, 16, -182, 10, { len: 2.2, every: 3, phase: 0.6 }),
    new Stalactite(root, 1, 16, -185.5, 10, { len: 2.2, trigger: 1.7 }),
    new CrystalBat(root, 1.5, 14, -180, 6.5),
    new CrystalBat(root, -1.5, 13.5, -186, 7),
  );
  // E6  Lava fish (Level 6): hop the stones while robot fish leap out of the lava
  for (const [x, z] of [[0, -190.5], [1.2, -194], [-0.8, -197.5], [0.4, -201]]) slab(x, 10, z, 2.2, 2.2, { h: 2 });
  lavaPool(-4, 4, -188, -202.5, 8.8);
  enemies.push(
    new JumpFish(root, V(-4, 8.8, -192.25), V(4, 8.8, -192.25), { period: 3.2, height: 2.6 }),
    new JumpFish(root, V(4, 8.8, -199.25), V(-4, 8.8, -199.25), { period: 3.6, phase: 1.5, height: 2.6 }),
  );
  slab(0, 10, -204.25, 8, 3.5, { h: 4 });                    // z -202.5 … -206: last stop before the shaft

  // ======================================================================
  // F  The lava shaft: the lava RISES. Zig-zag up the ledges, then wall-jump up the chimney!
  // ======================================================================
  slab(0, 10, -207.75, 8, 3.5, { h: 2, noGrow: true });     // z -206 … -209.5
  for (const [x, top, z] of [[-3, 11.3, -212], [-3, 12.6, -216.2], [0.3, 13.9, -219.6], [3.6, 15.2, -216.6], [3.6, 16.5, -212.6], [3.6, 17.8, -208.8], [-0.2, 19.1, -207.6]]) {
    slab(x, top, z, 2.6, 2.6, { h: 1, noGrow: true });
  }
  slab(0, 20.4, -212.75, 3, 6.5, { h: 1, noGrow: true });   // the chimney floor (x -1.5 … 1.5, z -209.5 … -216)
  wall(-2, 20.4, -216, -1.5, 25.6, -213.2);                 // chimney walls: jump from one to the other!
  wall(1.5, 20.4, -216, 2, 25.6, -213.2);
  wall(-2, 19.4, -216.4, 2, 23, -216);                       // back of the chimney, under the landing
  slab(0, 23.9, -217, 10, 2, { h: 1, noGrow: true });       // landing just above the chimney (z -216 … -218)
  slab(0, 24.7, -218.75, 10, 1.5, { h: 1, noGrow: true });   // one step up
  slab(0, 25.5, -221, 10, 3, { h: 1.5, noGrow: true });      // the top (z -219.5 … -222.5)
  enemies.push(new RisingLava(root, world, -5.5, 5.5, -206, -222.5, { base: 8.8, top: 23.2, speed: 0.8, delay: 1.5, baseKill: -1.6 }));
  // the shaft's walls
  wall(-6.4, 8, -222.6, -5.6, 26, -206, darkRock, false);
  wall(5.6, 8, -222.6, 6.4, 26, -206, darkRock, false);
  wall(-6.4, 8, -223.4, 6.4, 24, -222.6, darkRock, false);

  // ======================================================================
  // G  The ramparts (y 25.5), high on the walls of the Keep
  // ======================================================================
  slab(0, 25.5, -236.25, 5, 27.5, { h: 1.5 });              // G1, z -222.5 … -250
  battlements(-2.75, 25.5, -223, -250);
  crack(0, 25.5, -227, 5, 0, true);
  crack(0, 25.5, -233, 5, 1.1);
  crack(0, 25.5, -240.5, 5, 0.5, true);
  crack(0, 25.5, -246.5, 5, 1.7);
  enemies.push(
    new StoneMinion(root, V(-1.8, 25.5, -230), V(1.8, 25.5, -230)),
    new StoneMinion(root, V(1.8, 25.5, -243.5), V(-1.8, 25.5, -243.5)),
  );
  //     Look-around spot: a sunset balcony on the right
  slab(4.25, 25.5, -229, 3.5, 4, { h: 1.5, noGrow: true });  // x 2.5 … 6
  sign(5.2, 25.5, -227.6, 'Grandpa built this Keep when he was young. The Guardian was meant to look after it. - L', -1.0);
  {
    const bench = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.15, 1.6), mats.wood);
    bench.position.set(5.4, 25.95, -229.8);
    root.add(bench);
    for (const dz of [-0.6, 0.6]) wall(5.3, 25.5, -229.85 + dz, 5.5, 25.9, -229.75 + dz, mats.woodDark, false);
  }
  //     CHALLENGE (right): pistons pumping up and down. 10 gears at the top!
  sign(2.3, 25.5, -237.7, 'CHALLENGE! Ride the pistons. 10 gears at the top!', -0.8);
  for (let i = 0; i < 4; i++) {
    const top = 25.5 + i * 0.9;
    const p = slab(5 + i * 3, top, -240, 1.6, 1.6, { h: 6, mat: ironMat, top: bronzeMat, noGrow: true, surface: 'metal' });
    mover(p, (t) => V(0, 0.9 + Math.sin(t * 1.6 + i * 1.3) * 0.9, 0));
  }
  slab(17.5, 29.5, -240, 3, 3, { h: 3, noGrow: true });
  for (const [x, top, z] of [[13.5, 28, -244.5], [10, 27, -245.5], [5.6, 26.2, -245]]) slab(x, top, z, 1.6, 1.6, { h: 4, noGrow: true });   // the way back
  //     SECRET (left): drop off the wall here… there's a hidden ledge underneath!
  slab(-5.2, 22.6, -242, 2.6, 3, { h: 2, noGrow: true });
  slab(-4.4, 24.3, -244.6, 1.3, 1.3, { h: 2, noGrow: true });  // the step back up
  sign(-5.9, 22.6, -241, 'Grandpa\'s old hideout! "Every giant needs a gentle heart."', 1.2);
  //     SHORTCUT (left): a narrow beam high above the wall. Watch out for the wind!
  slab(-4.2, 26.4, -220.8, 1.2, 1.2, { h: 0.9, noGrow: true });
  slab(-4.2, 27.4, -245.5, 0.9, 46, { h: 0.4, mat: mats.woodDark, top: mats.wood, noGrow: true, surface: 'raft' });
  for (let z = -226; z > -268; z -= 7) wall(-4.35, LAVA, z - 0.15, -4.05, 27, z + 0.15, mats.woodDark, false);
  // G2  Three giant gears lying flat and turning. They carry you round: watch your step!
  enemies.push(
    new TurningGear(root, world, 0, 25.5, -253.3, 2.4, 0.12),
    new TurningGear(root, world, 0, 25.5, -258.5, 2.4, -0.15),
    new TurningGear(root, world, 0, 25.5, -263.6, 2.4, 0.12),
    new WindGust(-5, 25, -267, 3, 31, -250, { x: 1, z: 0 }, 3.5, 5, 0),
  );
  // G3
  slab(0, 25.5, -279.5, 5, 25, { h: 1.5 });                 // z -267 … -292
  battlements(2.75, 25.5, -268, -292);
  crack(0, 25.5, -275, 5, 0.6, true);
  crack(0, 25.5, -283, 5, 1.8);
  enemies.push(
    new StoneMinion(root, V(-1.8, 25.5, -279), V(1.8, 25.5, -279), { chase: 3.2 }),
    new StoneMinion(root, V(1.8, 25.5, -287.5), V(-1.8, 25.5, -287.5), { chase: 3.2 }),
  );

  // ======================================================================
  // H  The summit: the third gear wheel, a spire, and the last bridge
  // ======================================================================
  wheel(0, 29, -296.5, 4, 7, 0.45, 0.6);                     // steps from y 25 to y 33
  slab(0, 31.5, -304.5, 5, 5, { h: 4, noGrow: true });      // z -302 … -307
  //     memory 4: a tall spire on the right (the slabs crumble!)
  enemies.push(new CrumbleSlab(root, world, 4.5, 32.3, -305, 2, 2), new CrumbleSlab(root, world, 7.5, 33.1, -306.5, 2, 2));
  slab(10.5, 34, -306, 2, 2, { h: 9, noGrow: true });
  chip(10.5, 35, -306);
  slab(6.2, 31.5, -308.6, 1.6, 1.6, { h: 6, noGrow: true });   // the way back down
  // the last bridge
  slab(0, 32, -317.5, 4, 17, { h: 2 });                     // z -309 … -326
  crack(0, 32, -313, 4, 0.4, true);
  crack(0, 32, -320.5, 4, 1.6);
  enemies.push(
    new StoneMinion(root, V(-1.4, 32, -317), V(1.4, 32, -317), { chase: 3.2 }),
    new StoneMinion(root, V(1.4, 32, -324), V(-1.4, 32, -324), { chase: 3.2 }),
  );
  slab(0, 32, -331, 8, 10, { h: 3 });                       // z -326 … -336: the arena entrance

  // ======================================================================
  // I  The arena: THE STONE GUARDIAN
  // ======================================================================
  const AY = 32, AZ = -346;
  const tiles = [], breakTiles = [];
  const falls = new Set(['-1,0', '1,0', '-2,0', '2,0', '-2,1', '2,1', '-1,4', '1,4', '-2,4', '2,4', '-2,3', '2,3']);
  for (let ix = -2; ix <= 2; ix++) {
    for (let iz = 0; iz < 5; iz++) {
      const s = slab(ix * 4, AY, -338 - iz * 4, 4, 4, { h: 2, mat: darkRock, top: (ix + iz) % 2 ? keepTop : keepBrick, noGrow: true });
      tiles.push(s);
      if (falls.has(`${ix},${iz}`)) breakTiles.push(s);
    }
  }
  const guardian = new StoneGuardian(root, world, 0, AY, AZ, { hx: 10, hz: 10, tiles, breakTiles });
  enemies.push(guardian);
  // a lake of lava all round the arena (the Guardian stands in it)
  {
    const pool = lavaMaterial(8);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(80, 60), pool.mat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(0, AY - 5.05, AZ - 8);
    root.add(m);
    world.animated.push((dt, t) => pool.tex.offset.set(t * 0.006, t * 0.01));
    lavaPool(-40, 40, -336.5, -380, AY - 5);
    // The lake sits in a crater on top of the mountain: craggy rock cliffs all the way down to the lava sea,
    // so you never see the flat edge of the lake hanging in the air.
    {
      const X0 = -40, X1 = 40, Z0 = AZ - 8 + 30, Z1 = AZ - 8 - 30;   // the lake's edges (z -324 … -384)
      const top = AY - 4.4, bottom = LAVA - 1;
      let seed = 7;
      const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
      const spots = [];
      const edge = (ax, az, bx, bz) => {
        const len = Math.hypot(bx - ax, bz - az), n = Math.ceil(len / 3.6);
        for (let i = 0; i <= n; i++) spots.push([ax + (bx - ax) * (i / n), az + (bz - az) * (i / n)]);
      };
      edge(X0, Z0, X1, Z0); edge(X1, Z0, X1, Z1); edge(X1, Z1, X0, Z1); edge(X0, Z1, X0, Z0);
      const tiers = [];
      for (let y = top; y > bottom; y -= 4.2) tiers.push(y);
      const rocks = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), darkRock, spots.length * tiers.length);
      const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(), pos = new THREE.Vector3();
      let k = 0;
      for (const [x, z] of spots) {
        tiers.forEach((y, ti) => {
          // the higher rocks hug the lake; lower down the cliff bulges out a little, like a real mountain
          const out = ti * 0.45 + rnd() * 1.2;
          const ox = x <= X0 + 0.1 ? -out : x >= X1 - 0.1 ? out : 0;
          const oz = z >= Z0 - 0.1 ? out : z <= Z1 + 0.1 ? -out : 0;
          const r = 2.6 + rnd() * 1.8 + ti * 0.15;
          pos.set(x + ox + (rnd() - 0.5) * 1.5, ti === 0 ? y - r * 0.55 : y - rnd() * 1.5, z + oz + (rnd() - 0.5) * 1.5);
          // keep the top row under the bridge into the arena
          if (ti === 0 && Math.abs(x) < 6 && z > Z0 - 4) pos.y = Math.min(pos.y, top - r * 0.6 - 1.2);
          q.setFromEuler(e.set(rnd() * 3, rnd() * 3, rnd() * 3));
          sc.set(r * (0.9 + rnd() * 0.4), r * (0.8 + rnd() * 0.5), r * (0.9 + rnd() * 0.4));
          rocks.setMatrixAt(k++, mtx.compose(pos, q, sc));
        });
      }
      rocks.castShadow = rocks.receiveShadow = true;
      root.add(rocks);
      // a solid dark core inside the cliffs, so there are no holes to see through
      wall(X0 + 1, bottom, Z1 + 1, X1 - 1, top - 0.8, Z0 - 1, darkRock, false);
    }
    const glow = new THREE.PointLight(0xff5a10, 40, 40, 1.2);
    glow.position.set(0, AY - 2, AZ);
    root.add(glow);
  }
  // Lina, hiding on a rock pillar on the left. When the Guardian is beaten she jumps down.
  slab(-15, 36, -347, 3, 3, { h: 12, mat: darkRock, noGrow: true });
  const lina = makeLina();
  const LINA_HIDE = V(-15, 36, -347), LINA_DOWN = V(-2.6, AY, -341);
  lina.group.position.copy(LINA_HIDE);
  lina.group.rotation.y = 1.2;
  root.add(lina.group);
  // the exit: a glowing doorway that rises out of the floor at the end
  const arch = exitArch(0, AY, -352.5);
  const goalPos = world.goal.pos.clone();
  const linaNpc = {
    pos: LINA_HIDE.clone(),
    name: 'Lina',
    title: 'Lina! At last!',
    text: '"BOLT!! You came! I knew you would!" Lina throws her arms round you and squeezes until your antenna wobbles. ' +
      '"You were SO brave. I\'m sorry I made you sleep in the temple… I only wanted to keep you safe." She holds up her half of the Heart Gear. ' +
      '"Okay. Your half, my half. Together?" CLICK! The two halves snap into one, glowing warm and gold. "Now let\'s give the Guardian a gentle heart."',
  };
  const grandpaNpc = {
    pos: V(-4, 10, -108.5),
    name: 'Grandpa',
    title: 'Grandpa, the Inventor',
    text: '"Well I never… Bolt! Lina told me all about you. I\'m her grandpa. A long time ago I built the Stone Guardian to look after this valley, ' +
      'but I gave it a heart that was much too strong. Now Lina has gone up to the top of the Keep with her half of the Heart Gear. ' +
      'Listen, little one: when the Guardian smashes its fist down, a blue crystal glows on top. Jump up and GROUND POUND it! ' +
      'Six cracks and it will stop. Then the two of you can put the Heart Gear back together. Off you go, and be careful!"',
  };
  world.npcs = [grandpaNpc, linaNpc];
  world.people = [grandpa, lina];   // they turn to look at Bolt when he's near
  // the Heart Gear, whole again: it flies into the Guardian's chest
  const wholeGear = new THREE.Group();
  {
    const gm = gearMesh(0.55, 0.14, 10);
    gm.rotation.x = Math.PI / 2;
    gm.traverse((m) => { if (m.isMesh) m.material = new THREE.MeshStandardMaterial({ color: 0xffb040, emissive: 0xff7a10, emissiveIntensity: 2.2, metalness: 0.8, roughness: 0.25 }); });
    wholeGear.add(gm);
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 10), new THREE.MeshStandardMaterial({ color: 0xff8aa0, emissive: 0xff4a70, emissiveIntensity: 2.5 }));
    wholeGear.add(core);
    const l = new THREE.PointLight(0xffb050, 0, 9, 1.5);
    wholeGear.add(l);
    wholeGear.userData.light = l;
  }
  wholeGear.visible = false;
  root.add(wholeGear);
  // the ending, step by step
  let ending = { stage: 0, t: 0 };
  world.animated.push((dt, t) => {
    grandpa.animate(t, grandpaNpc.talked ? 'wave' : 'idle');
    const e = ending;
    if (e.stage === 0) {                     // fighting: Lina hides and cheers
      lina.animate(t, guardian.phase > 0 ? 'wave' : 'idle');
      lina.group.position.copy(LINA_HIDE);
      linaNpc.pos.copy(LINA_HIDE).add(V(0, 50, 0));   // (too far away to talk to)
      if (guardian.defeated) { e.stage = 1; e.t = 0; }
    } else if (e.stage === 1) {              // she waits a moment, then jumps down in a big arc
      e.t += dt;
      const k = Math.min(1, Math.max(0, (e.t - 2.2) / 1.4));
      lina.group.position.lerpVectors(LINA_HIDE, LINA_DOWN, k);
      lina.group.position.y += Math.sin(k * Math.PI) * 4;
      lina.group.rotation.y = 1.2 + k * 1.0;
      lina.animate(t, k > 0 && k < 1 ? 'run' : 'wave');
      if (k >= 1) { e.stage = 2; linaNpc.pos.copy(LINA_DOWN); }
    } else if (e.stage === 2) {              // waiting for Bolt to come and say hello
      lina.animate(t, 'wave');
      if (linaNpc.talked) { e.stage = 3; e.t = 0; wholeGear.visible = true; }
    } else if (e.stage === 3) {              // the Heart Gear floats up and flies into the Guardian's chest
      e.t += dt;
      lina.animate(t, 'idle');
      lina.gear.visible = false;
      const start = V(LINA_DOWN.x + 1, AY + 1.4, LINA_DOWN.z - 0.8);
      const chest = new THREE.Vector3();
      guardian.core.getWorldPosition(chest);
      const k = smoothK((e.t - 1) / 2.6);
      wholeGear.position.lerpVectors(start, chest, k);
      wholeGear.position.y += Math.min(1, e.t) * 1.2 * (1 - k) + Math.sin(k * Math.PI) * 3;
      wholeGear.rotation.y = t * 3;
      wholeGear.scale.setScalar(1 + k * 1.5);
      wholeGear.userData.light.intensity = 10;
      if (e.t > 3.6) {
        e.stage = 4; e.t = 0;
        wholeGear.visible = false;
        guardian.sleep = true;
      }
    } else if (e.stage === 4) {              // calm gold light; the doorway home rises out of the floor
      e.t += dt;
      lina.animate(t, 'wave');
      guardian.coreMat.color.set(0xffc050);
      guardian.coreMat.emissive.set(0xffa020);
      guardian.coreLight.color.set(0xffc060);
      arch.visible = true;
      arch.position.y = AY - 4.5 + smoothK(e.t / 2) * 4.5;
      if (e.t > 2) { world.goal.pos.copy(goalPos); e.stage = 5; }
    } else lina.animate(t, 'wave');
  });
  const smoothK = (k) => { k = Math.min(1, Math.max(0, k)); return k * k * (3 - 2 * k); };
  // reset the ending if the level starts again
  const oldReset = world.reset;
  world.reset = () => {
    oldReset();
    ending = { stage: 0, t: 0 };
    arch.visible = false;
    world.goal.pos.set(0, -999, 0);
    wholeGear.visible = false;
    lina.gear.visible = true;
    guardian.sleep = false;
    guardian.coreMat.color.set(0xff5a20);
    guardian.coreMat.emissive.set(0xff3a10);
    guardian.coreLight.color.set(0xff4a10);
    for (const n of world.npcs) n.talked = false;
  };
  arch.visible = false;
  world.goal.pos.set(0, -999, 0);
  // tall towers round the arena, and old banners
  for (const [x, z, h] of [[-13, -335, 12], [13, -335, 12], [-14, -357, 16], [14, -357, 16]]) {
    wall(x - 1.6, AY - 6, z - 1.6, x + 1.6, AY + h, z + 1.6, keepBrick, false);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(2.6, 3.5, 4), darkRock);
    roof.position.set(x, AY + h + 1.75, z);
    roof.rotation.y = Math.PI / 4;
    root.add(roof);
    const banner = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 3.5), new THREE.MeshStandardMaterial({ color: 0x8a2a2a, side: THREE.DoubleSide, roughness: 0.9 }));
    banner.position.set(x + (x < 0 ? 1.65 : -1.65), AY + h - 3, z);
    banner.rotation.y = Math.PI / 2;
    root.add(banner);
  }

  world.enemies.push(...enemies);

  // ---------- Checkpoints ----------
  checkpoint(0, 0, -59.5, -2.4);
  checkpoint(0, 10, -104, 2.4);
  checkpoint(0, 10, -165, 2.4);
  checkpoint(0, 10, -203.5, -2.4);
  checkpoint(0, 25.5, -224, 2.2);
  checkpoint(0, 25.5, -269, 2);
  checkpoint(0, 31.5, -303.5, -2);
  checkpoint(0, 32, -329, -3);

  // ---------- Gears ----------
  const gearSpots = [
    // A
    [0, 1, -3], [-2, 1, -7], [2, 1, -7], [4.8, 2.3, -8.5], [7.2, 3.9, -12.5],
    // B
    [0, 1, -14], [-2, 1, -19.5], [2, 1, -19.5], [0, 1, -26], [0, 1.3, -28.25], [0, 1, -31], [-2, 1, -36], [2, 1, -36], [0, 1, -41],
    [0, 1.3, -43.75], [0, 1, -46.5], [-2, 1, -51.5], [2, 1, -51.5], [0, 1, -58],
    // C (on the wheels: they ride round)
    [0, 1, -63], [0, 5, -75], [-1, 5, -76.5], [1, 5, -76.5], [0, 10, -91], [-1.2, 10.6, -96.5], [1, 11.2, -100.2],
    // D
    [-2, 11, -104], [2, 11, -106], [8.5, 11, -109], [10, 11, -111], [2, 11, -114], [-2, 11, -116],
    // E
    [0, 11, -121], [-2, 11, -126], [2, 11, -130], [0, 11, -136], [-2, 11, -139], [2, 11, -142.5], [0, 11, -146],
    [0, 11, -151.5], [1.2, 11, -154.5], [-0.8, 11, -157.5], [0.6, 11, -160.5],
    [0, 11, -165], [2, 11, -170], [-2.5, 15.6, -170.6], [-1.5, 15.6, -172.6], [0, 11, -177], [-1.5, 11, -181], [1.5, 11, -184],
    [0, 11, -190.5], [1.2, 11, -194], [-0.8, 11, -197.5], [0.4, 11, -201],
    // F (up the shaft)
    [-3, 12.3, -212], [-3, 13.6, -216.2], [0.3, 14.9, -219.6], [3.6, 16.2, -216.6], [3.6, 17.5, -212.6], [3.6, 18.8, -208.8], [-0.2, 20.1, -207.6], [0, 23, -213.5], [0, 26.5, -219],
    // G
    [0, 26.5, -230], [0, 26.5, -237], [0, 26.5, -243.5], [5, 26.5, -229.5],
    [0, 26.5, -253.3], [0, 26.5, -258.5], [0, 26.5, -263.6], [0, 26.5, -272], [0, 26.5, -279], [0, 26.5, -287],
    // secret ledge (bonus)
    [-4.6, 23.6, -241], [-5.8, 23.6, -241], [-4.6, 23.6, -243], [-5.8, 23.6, -243], [-5.2, 24.6, -242],
    // challenge top (10 gears!)
    [16.7, 30.5, -239.2], [17.5, 30.5, -239.2], [18.3, 30.5, -239.2], [16.7, 30.5, -240], [18.3, 30.5, -240],
    [16.7, 30.5, -240.8], [17.5, 30.5, -240.8], [18.3, 30.5, -240.8], [17.5, 31.5, -240], [17.5, 30.5, -240],
    // shortcut beam
    [-4.2, 28.4, -232], [-4.2, 28.4, -248], [-4.2, 28.4, -262],
    // H
    [0, 32.5, -304.5], [4.5, 33.3, -305], [7.5, 34.1, -306.5], [0, 33, -312], [0, 33, -317], [0, 33, -324], [-2, 33, -331], [2, 33, -331],
  ];
  for (const [x, y, z] of gearSpots) gear(x, y, z);

  // ---------- Hints ----------
  world.hints = [
    { z: 99, text: 'The Mountain Keep! Bring the Heart Gear to Lina at the very top.' },
    { z: -12.5, text: 'Lava cracks! They glow brighter, then burst into fire. Wait… then run past!' },
    { z: -15, text: 'Stone minions run at you when you get close. Jump on their heads!' },
    { z: -61.5, text: 'Giant gears! Hop on a step and ride it up, then jump off at the top.' },
    { z: -101.5, text: 'The Keep gate. Go and say hello to the old man by the fire!' },
    { z: -119, text: 'The Hall of Dangers: a danger from every level. You know them all!' },
    { z: -205.5, text: 'The lava will RISE! Zig-zag up the ledges, then wall-jump the chimney.' },
    { z: -223, text: 'The ramparts! A balcony on the right… and what is under the left wall?' },
    { z: -250, text: 'Turning gears carry you round. Mind the wind!' },
    { z: -293, text: 'The last gear wheel! Ride it to the summit.' },
    { z: -327, text: 'The Stone Guardian! Jump its shockwaves, then GROUND POUND the crystals on its fists!' },
  ];

  // ---------- The mountain all around ----------
  const list = [];
  for (let z = 6; z > -380; z -= 4) {
    for (const s of [-1, 1]) {
      const near = z < -100 ? 22 : 14;
      for (let k = 0; k < 2; k++) list.push([s * (near + rand() * 10 + k * 8), LAVA + rand() * 6 + k * 8 + Math.max(0, -z - 100) * 0.06, z - rand() * 4, 3 + rand() * 4]);
    }
  }
  rocks(root, darkRock, list);
  // big dark mountain peaks far away
  for (let i = 0; i < 14; i++) {
    const s = i % 2 ? 1 : -1;
    const peak = new THREE.Mesh(new THREE.ConeGeometry(18 + rand() * 14, 40 + rand() * 40, 7), darkRock);
    peak.position.set(s * (60 + rand() * 60), LAVA + 15, 20 - i * 32 - rand() * 20);
    root.add(peak);
  }
  // glowing lava falls pouring down the cliffs
  const fallMat = lavaMaterial(1);
  fallMat.tex.repeat.set(1, 6);
  for (const [x, z, h] of [[-13, -40, 14], [13, -70, 18], [-20, -150, 22], [21, -200, 26], [-22, -280, 30], [23, -320, 34]]) {
    const f = new THREE.Mesh(new THREE.PlaneGeometry(2.5, h), fallMat.mat);
    f.position.set(x, LAVA + h / 2, z);
    f.rotation.y = x < 0 ? Math.PI / 2 : -Math.PI / 2;
    root.add(f);
  }
  world.animated.push((dt, t) => { fallMat.tex.offset.y = t * 0.25; });

  return world;
}
