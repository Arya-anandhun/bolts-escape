// Shared building blocks for every level: islands, trees, gears, memory chips, flags, doors and moving rafts.
import * as THREE from 'three';
import { texturize } from '../textures.js';
import { makeTree, makeBush } from '../nature.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const mats = {
  grass: new THREE.MeshStandardMaterial({ color: 0x67c23a, roughness: 0.9 }),
  jungleGrass: new THREE.MeshStandardMaterial({ color: 0x4fa83a, roughness: 0.9 }),
  dirt: new THREE.MeshStandardMaterial({ color: 0x8a5a32, roughness: 1 }),
  stone: new THREE.MeshStandardMaterial({ color: 0xb7ae9a, roughness: 0.95, flatShading: true }),
  moss: new THREE.MeshStandardMaterial({ color: 0x7f9a5a, roughness: 1 }),
  darkStone: new THREE.MeshStandardMaterial({ color: 0x1a1712, roughness: 1 }),
  trunk: new THREE.MeshStandardMaterial({ color: 0x7a4b2a, roughness: 1 }),
  leaf: new THREE.MeshStandardMaterial({ color: 0x3f9e3a, roughness: 0.9, flatShading: true }),
  leaf2: new THREE.MeshStandardMaterial({ color: 0x5bbf44, roughness: 0.9, flatShading: true }),
  leaf3: new THREE.MeshStandardMaterial({ color: 0x2f7d33, roughness: 0.9, flatShading: true }),
  gold: new THREE.MeshStandardMaterial({ color: 0xffc93c, metalness: 0.7, roughness: 0.3, emissive: 0x6b4a00, emissiveIntensity: 0.6 }),
  hub: new THREE.MeshStandardMaterial({ color: 0x8a6420, metalness: 0.6, roughness: 0.4 }),
  pole: new THREE.MeshStandardMaterial({ color: 0xdedede, roughness: 0.5 }),
  cloud: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, emissive: 0x8a96a8, transparent: true, opacity: 0.92 }),
  ground: new THREE.MeshStandardMaterial({ color: 0x3d7a34, roughness: 1 }),
  river: new THREE.MeshStandardMaterial({ color: 0x3aa0c8, roughness: 0.3, metalness: 0.1 }),
  wood: new THREE.MeshStandardMaterial({ color: 0xa8743f, roughness: 0.9 }),
  woodDark: new THREE.MeshStandardMaterial({ color: 0x6e4823, roughness: 1 }),
  board: new THREE.MeshStandardMaterial({ color: 0x1f7a4a, roughness: 0.5, metalness: 0.2 }),
  chipCore: new THREE.MeshStandardMaterial({ color: 0x111418, roughness: 0.3, metalness: 0.5 }),
  glow: new THREE.MeshStandardMaterial({ color: 0x9ff8ff, emissive: 0x36e0ff, emissiveIntensity: 2.5 }),
  beam: new THREE.MeshBasicMaterial({ color: 0x7ff6ff, transparent: true, opacity: 0.22, depthWrite: false }),
  templeStone: new THREE.MeshStandardMaterial({ color: 0x8f8573, roughness: 0.95, flatShading: true }),
  templeTile: new THREE.MeshStandardMaterial({ color: 0xa89c86, roughness: 0.9 }),
  templeWall: new THREE.MeshStandardMaterial({ color: 0x6f6658, roughness: 1, flatShading: true }),
  crackedStone: new THREE.MeshStandardMaterial({ color: 0xa39a86, roughness: 1, flatShading: true }),
  crack: new THREE.MeshBasicMaterial({ color: 0x2a2219 }),
  upBoard: new THREE.MeshStandardMaterial({ color: 0x8a3c12, roughness: 0.5, metalness: 0.3 }),
  upGlow: new THREE.MeshStandardMaterial({ color: 0xffd07a, emissive: 0xff8a1a, emissiveIntensity: 2.4 }),
  upBeam: new THREE.MeshBasicMaterial({ color: 0xffb04a, transparent: true, opacity: 0.25, depthWrite: false }),
};

// Realistic surfaces (texture, how big one copy is in world units, how bumpy)
texturize(mats.grass, 'grass', 3, 0.6);
texturize(mats.jungleGrass, 'grass', 3, 0.6);
texturize(mats.ground, 'grass', 5, 0.5);
texturize(mats.dirt, 'dirt', 3, 1.2);
texturize(mats.stone, 'stone', 3, 1.5);
texturize(mats.moss, 'grass', 2, 0.6);
texturize(mats.darkStone, 'stone', 4, 1);
texturize(mats.templeStone, 'stone', 3, 1.5);
texturize(mats.templeTile, 'tile', 4, 1.2);
texturize(mats.templeWall, 'tile', 5, 1.5);
texturize(mats.crackedStone, 'stone', 2, 2);
texturize(mats.wood, 'wood', 2, 1);
texturize(mats.woodDark, 'wood', 2, 1);
texturize(mats.trunk, 'bark', 1.2, 1.5);
// flat shading fights with the bumpy textures, so turn it off on textured stone
for (const m of [mats.stone, mats.templeStone]) { m.flatShading = false; m.needsUpdate = true; }

export const geo = {
  islandBottom: new THREE.ConeGeometry(Math.SQRT1_2, 1, 4).rotateY(Math.PI / 4).rotateX(Math.PI),
  gearDisc: new THREE.CylinderGeometry(0.3, 0.3, 0.12, 20).rotateX(Math.PI / 2),
  gearTooth: new THREE.BoxGeometry(0.13, 0.13, 0.12),
  gearHub: new THREE.CylinderGeometry(0.1, 0.1, 0.14, 12).rotateX(Math.PI / 2),
  leafBall: new THREE.IcosahedronGeometry(1, 0),
  cloudPuff: new THREE.IcosahedronGeometry(1, 3),
  trunk: new THREE.CylinderGeometry(0.15, 0.22, 1.6, 8),
};

// A tiny random number maker that gives the same "random" world every time
// the gold part of a gear: the disc and its 8 teeth joined into one shape (faster to draw)
geo.gearBody = mergeGeometries([geo.gearDisc.toNonIndexed(), ...Array.from({ length: 8 }, (_, i) => {
  const a = (i / 8) * Math.PI * 2;
  return geo.gearTooth.clone().rotateZ(a).translate(Math.cos(a) * 0.35, Math.sin(a) * 0.35, 0).toNonIndexed();
})]);

export function seeded(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shadowy(obj) {
  obj.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
  return obj;
}

export function makeWorld(root, options) {
  const world = Object.assign({
    name: '', subtitle: '', label: '',
    spawn: new THREE.Vector3(), killY: -7,
    sky: 0xa8e0f0, fogNear: 45, fogFar: 170,
    skyTop: 0x3f8fd8,              // sky color straight up (null = no sky, e.g. indoors)
    envLight: 0.3,                 // how much soft reflected light everything gets
    hemi: 1.0, sun: 2.6,           // how bright the sky light and sunlight are (lower = darker, for indoors)
    camBlockers: [],               // walls the camera shouldn't go through
    introToast: '', completeTitle: 'Level complete!', completeText: '',
    memories: [],
    solids: [], gears: [], chips: [], checkpoints: [], hints: [], enemies: [], movers: [], animated: [],
    upgrades: [], breakables: [],
    grassTops: [],                 // grassy surfaces that get grass tufts and flowers
    surface: 'grass',              // what the ground is made of when nothing else says (for footsteps + dust)
    ambience: 'meadow',            // background sounds: 'meadow', 'jungle', 'temple'
    reverb: [0.08, 1.2],           // echo: [how loud, how many seconds]
    motes: { rate: 3, color: 0xfffbe6, glow: false },   // tiny specks floating in the air (pollen)
    dustLight: 1,                  // dust gets darker in dim levels
    fires: [],                     // where embers float up from
    shops: [],                     // shopkeeper stalls (walk up to one to open the Gear Shop)
    parTime: 120,                  // finish faster than this (seconds) for the biggest bonus
    goal: null,
  }, options);

  // ---------- Islands (things you can stand on) ----------
  // style: 'grass' (floating island), 'jungle' (ground block), 'stone' (mossy rock), 'raft' (wooden raft)
  function island(x, top, z, w, d, o = {}) {
    const h = o.h ?? 1.5;
    const style = o.style ?? 'grass';
    const g = new THREE.Group();
    g.position.set(x, top, z);
    const box = (bw, bh, bd, mat, y) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), mat);
      m.position.y = y;
      g.add(m);
      return m;
    };
    if (style === 'grass' || style === 'jungle') {
      // dirt stops just under the grass so the two surfaces don't flicker
      box(w, h - 0.2, d, mats.dirt, -0.2 - (h - 0.2) / 2);
      box(w + 0.12, 0.25, d + 0.12, style === 'jungle' ? mats.jungleGrass : mats.grass, -0.125);
      if (o.grass !== false) world.grassTops.push({ x, y: top, z, w, d, island: g });
      if (style === 'grass' && o.bottom !== false) {
        const coneH = Math.min(w, d) * 0.9;
        const cone = new THREE.Mesh(geo.islandBottom, mats.dirt);
        cone.scale.set(w * 0.92, coneH, d * 0.92);
        cone.position.y = -h - coneH / 2;
        g.add(cone);
      }
    } else if (style === 'stone') {
      box(w, h - 0.12, d, mats.stone, -0.12 - (h - 0.12) / 2);
      box(w + 0.06, 0.12, d + 0.06, mats.moss, -0.06);
    } else if (style === 'temple') {
      box(w, h - 0.1, d, mats.templeStone, -0.1 - (h - 0.1) / 2);
      box(w + 0.02, 0.1, d + 0.02, mats.templeTile, -0.05);
    } else if (style === 'raft') {
      const n = 4;
      for (let i = 0; i < n; i++) {
        const plank = box(w / n - 0.06, h, d, i % 2 ? mats.wood : mats.woodDark, -h / 2);
        plank.position.x = -w / 2 + (i + 0.5) * (w / n);
      }
      for (const s of [-1, 1]) {
        const beam = box(w + 0.1, 0.12, 0.25, mats.woodDark, -h * 0.35);
        beam.position.z = s * d * 0.3;
        beam.position.y = 0.01;
      }
    }
    shadowy(g);
    root.add(g);
    const solid = {
      min: new THREE.Vector3(x - w / 2, top - h, z - d / 2),
      max: new THREE.Vector3(x + w / 2, top, z + d / 2),
      w, d, h, group: g, delta: new THREE.Vector3(), surface: style,
    };
    world.solids.push(solid);
    return solid;
  }

  // An invisible wall/block (for buildings Bolt shouldn't walk through)
  function block(minX, minY, minZ, maxX, maxY, maxZ) {
    world.solids.push({
      min: new THREE.Vector3(minX, minY, minZ), max: new THREE.Vector3(maxX, maxY, maxZ), delta: new THREE.Vector3(),
    });
  }

  // A cracked stone floor: a ground pound smashes right through it
  function crackedFloor(x, top, z, w, d, h = 0.5) {
    const g = new THREE.Group();
    g.position.set(x, top, z);
    const slab = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mats.crackedStone);
    slab.position.y = -h / 2;
    g.add(slab);
    // dark zig-zag cracks on top
    const rand = seeded(Math.round(x * 100 + z * 7));
    for (let i = 0; i < 7; i++) {
      const c = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.02, 0.4 + rand() * 0.6), mats.crack);
      c.position.set((rand() - 0.5) * w * 0.8, 0.005, (rand() - 0.5) * d * 0.8);
      c.rotation.y = rand() * Math.PI;
      g.add(c);
    }
    shadowy(g);
    root.add(g);
    const solid = {
      min: new THREE.Vector3(x - w / 2, top - h, z - d / 2),
      max: new THREE.Vector3(x + w / 2, top, z + d / 2),
      w, d, h, group: g, delta: new THREE.Vector3(), breakable: true, broken: false,
    };
    world.solids.push(solid);
    world.breakables.push(solid);
    return solid;
  }

  // Smash a cracked floor (called when Bolt ground-pounds onto it)
  world.breakFloor = (solid) => {
    if (solid.broken) return;
    solid.broken = true;
    solid.group.visible = false;
    world.solids.splice(world.solids.indexOf(solid), 1);
  };

  // Make an island move. fn(t) returns how far from its start position it should be.
  function mover(solid, fn) {
    world.movers.push({ solid, base: solid.group.position.clone(), fn });
  }

  // ---------- Plants ----------
  // a fluffy, lumpy tree with a crooked trunk (see nature.js)
  function tree(x, y, z, s = 1) {
    const g = makeTree(mats.trunk, x * 0.731 + z * 0.377);
    g.rotation.y = x * 2.3 + z * 1.1;
    g.position.set(x, y, z);
    g.scale.setScalar(s);
    shadowy(g);
    root.add(g);
    return g;
  }

  function bush(x, y, z, s = 1) {
    const g = makeBush(x * 1.7 + z);
    g.position.set(x, y, z);
    g.scale.setScalar(s);
    shadowy(g);
    root.add(g);
    return g;
  }

  // Lots of big trees in the background
  function backdropTrees(rand, count, { xMin, xMax, zMin, zMax, y, sMin = 2.5, sMax = 5 }) {
    for (let i = 0; i < count; i++) {
      const side = rand() < 0.5 ? -1 : 1;
      const x = side * (xMin + rand() * (xMax - xMin));
      const z = zMax - rand() * (zMax - zMin);
      const tr = tree(x, y, z, sMin + rand() * (sMax - sMin));
      tr.rotation.y = rand() * Math.PI;
      tr.traverse((m) => { m.castShadow = false; });
    }
  }

  function clouds(rand, count = 12) {
    for (let i = 0; i < count; i++) {
      const c = new THREE.Group();
      const n = 3 + Math.floor(rand() * 3);
      for (let j = 0; j < n; j++) {
        const puff = new THREE.Mesh(geo.cloudPuff, mats.cloud);
        puff.position.set(j * 1.8 - n, rand() * 0.8, rand() * 1.2);
        puff.scale.set(2 + rand(), 1.3 + rand() * 0.6, 1.8);
        c.add(puff);
      }
      c.position.set(-80 + rand() * 160, 26 + rand() * 14, 10 - rand() * 160);
      const speed = 0.4 + rand() * 0.6;
      root.add(c);
      world.animated.push((dt) => {
        c.position.x += speed * dt;
        if (c.position.x > 90) c.position.x = -90;
      });
    }
  }

  // ---------- Gizmo the shopkeeper: a friendly robot with a little market stall ----------
  // He stands at (x, y, z) behind his counter, facing direction `rot`. Walk up to the counter to shop.
  function shopkeeper(x, y, z, rot = 0) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = rot;
    const M = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.5, ...o });
    const add = (geo, mat, px, py, pz, parent = g) => { const m = new THREE.Mesh(geo, mat); m.position.set(px, py, pz); parent.add(m); return m; };
    // counter and awning
    const wood = mats.wood;
    add(new THREE.BoxGeometry(2.2, 0.9, 0.6), wood, 0, 0.45, 0.6);
    add(new THREE.BoxGeometry(2.3, 0.08, 0.7), mats.woodDark, 0, 0.92, 0.6);
    for (const s of [-1, 1]) add(new THREE.CylinderGeometry(0.05, 0.05, 2.4, 8), mats.woodDark, s * 1.05, 1.2, 0.85);
    for (let i = 0; i < 6; i++) {
      const stripe = add(new THREE.BoxGeometry(0.4, 0.06, 1.2), M(i % 2 ? 0xffffff : 0xd83a2a), -1.0 + i * 0.4, 2.45, 0.45);
      stripe.rotation.x = 0.25;
    }
    // sign
    const c = document.createElement('canvas'); c.width = 256; c.height = 96;
    const cx = c.getContext('2d');
    cx.fillStyle = '#ffd34d'; cx.fillRect(0, 0, 256, 96);
    cx.fillStyle = '#3a2a00'; cx.font = 'bold 58px Trebuchet MS, sans-serif'; cx.textAlign = 'center'; cx.textBaseline = 'middle';
    cx.fillText('⚙ SHOP', 128, 52);
    const signTex = new THREE.CanvasTexture(c); signTex.colorSpace = THREE.SRGBColorSpace;
    add(new THREE.BoxGeometry(1.3, 0.48, 0.05), new THREE.MeshStandardMaterial({ map: signTex, emissive: 0xffffff, emissiveMap: signTex, emissiveIntensity: 0.35 }), 0, 2.05, 1.07);
    // a few gears on the counter
    for (const gx of [-0.7, 0.75]) { const gg = add(geo.gearBody, mats.gold, gx, 1.0, 0.6); gg.rotation.x = -Math.PI / 2; gg.scale.setScalar(0.6); }
    // Gizmo: boxy body on one wheel, screen face with a smile, waving arm
    const bot = new THREE.Group(); g.add(bot);
    const teal = M(0x2fb5a3, { metalness: 0.4, roughness: 0.35 });
    add(new THREE.CylinderGeometry(0.2, 0.2, 0.18, 16), mats.chipCore, 0, 0.2, 0, bot).rotation.z = Math.PI / 2;
    add(new THREE.BoxGeometry(0.7, 0.75, 0.5), teal, 0, 0.72, 0, bot);
    add(new THREE.BoxGeometry(0.62, 0.5, 0.48), teal, 0, 1.4, 0, bot);
    const fc = document.createElement('canvas'); fc.width = 128; fc.height = 96;
    const f = fc.getContext('2d');
    f.fillStyle = '#071a1c'; f.fillRect(0, 0, 128, 96);
    f.fillStyle = '#7ff6ff'; f.beginPath(); f.arc(40, 38, 10, 0, 7); f.arc(88, 38, 10, 0, 7); f.fill();
    f.strokeStyle = '#7ff6ff'; f.lineWidth = 7; f.beginPath(); f.arc(64, 52, 24, 0.3, Math.PI - 0.3); f.stroke();
    const faceTex = new THREE.CanvasTexture(fc); faceTex.colorSpace = THREE.SRGBColorSpace;
    add(new THREE.PlaneGeometry(0.5, 0.36), new THREE.MeshBasicMaterial({ map: faceTex }), 0, 1.42, 0.245, bot);
    add(new THREE.CylinderGeometry(0.015, 0.015, 0.3, 6), mats.pole, 0, 1.8, 0, bot);
    add(new THREE.SphereGeometry(0.05, 10, 8), mats.upGlow, 0, 1.96, 0, bot);
    const arm = new THREE.Group(); arm.position.set(0.42, 0.95, 0); bot.add(arm);
    add(new THREE.BoxGeometry(0.12, 0.5, 0.12), teal, 0, 0.22, 0, arm);
    add(new THREE.SphereGeometry(0.09, 10, 8), mats.pole, 0, 0.5, 0, arm);
    add(new THREE.BoxGeometry(0.12, 0.5, 0.12), teal, -0.42 * 2, 0.7, 0.1, bot);
    shadowy(g);
    root.add(g);
    // the counter is solid
    const dx = Math.sin(rot), dz = Math.cos(rot);
    const cxw = x + dx * 0.6, czw = z + dz * 0.6;
    const hw = Math.abs(Math.cos(rot)) * 1.1 + Math.abs(Math.sin(rot)) * 0.3, hd = Math.abs(Math.sin(rot)) * 1.1 + Math.abs(Math.cos(rot)) * 0.3;
    world.solids.push({ min: new THREE.Vector3(cxw - hw, y, czw - hd), max: new THREE.Vector3(cxw + hw, y + 0.96, czw + hd), delta: new THREE.Vector3() });
    // you shop by standing just in front of the counter
    world.shops.push({ pos: new THREE.Vector3(x + dx * 1.55, y, z + dz * 1.55) });
    const ph = x + z;
    world.animated.push((dt, t) => {
      bot.position.y = Math.abs(Math.sin(t * 3 + ph)) * 0.05;
      arm.rotation.z = 2.4 + Math.sin(t * 6) * 0.5;   // waving hello
    });
  }

  // ---------- Collectibles ----------
  function gear(x, y, z) {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(geo.gearBody, mats.gold));   // disc + 8 teeth in one shape
    g.add(new THREE.Mesh(geo.gearHub, mats.hub));
    g.traverse((m) => { m.castShadow = true; });
    g.position.set(x, y, z);
    root.add(g);
    world.gears.push({ mesh: g, pos: new THREE.Vector3(x, y, z), taken: false, pop: 0, phase: x * 1.3 + z * 0.7 });
  }

  // A memory chip: a little glowing circuit board with a beam of light above it so you can spot it from far away
  function chip(x, y, z) {
    const g = new THREE.Group();
    const spin = new THREE.Group();
    const board = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.44, 0.06), mats.board);
    const core = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.2, 0.09), mats.chipCore);
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), mats.glow);
    led.position.set(0.21, 0.14, 0.04);
    spin.add(board, core, led);
    for (let i = 0; i < 5; i++) {
      for (const s of [-1, 1]) {
        const pin = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.09, 0.03), mats.gold);
        pin.position.set(-0.2 + i * 0.1, s * 0.26, 0);
        spin.add(pin);
      }
    }
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.03, 8, 32), mats.glow);
    spin.add(ring);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 7, 8, 1, true), mats.beam);
    beam.position.y = 3.8;
    g.add(spin, beam);
    g.position.set(x, y, z);
    root.add(g);
    world.chips.push({ mesh: g, spin, beam, pos: new THREE.Vector3(x, y, z), taken: false, pop: 0 });
  }

  // An upgrade chip: orange and glowing with a lightning bolt. Teaches Bolt a new move.
  // move: 'dash' | 'pound' | 'wall' | 'slide'
  function upgrade(x, y, z, move) {
    const g = new THREE.Group();
    const spin = new THREE.Group();
    spin.add(new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.7, 0.08), mats.upBoard));
    // lightning bolt shape made of 3 tilted bars
    for (const [bx, by, rz] of [[0.06, 0.16, -0.5], [-0.02, 0, 0.9], [-0.07, -0.16, -0.5]]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.26, 0.12), mats.upGlow);
      bar.position.set(bx, by, 0);
      bar.rotation.z = rz;
      spin.add(bar);
    }
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.04, 8, 32), mats.upGlow);
    spin.add(ring);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 7, 8, 1, true), mats.upBeam);
    beam.position.y = 3.8;
    const light = new THREE.PointLight(0xffa040, 4, 6);
    g.add(spin, beam, light);
    g.position.set(x, y, z);
    root.add(g);
    world.upgrades.push({ mesh: g, spin, pos: new THREE.Vector3(x, y, z), move, taken: false, pop: 0 });
  }

  // ---------- Checkpoint flags ----------
  function checkpoint(x, y, z, flagX = x - 2) {
    const g = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.2, 8), mats.pole);
    pole.position.y = 1.1;
    const flagMat = new THREE.MeshStandardMaterial({ color: 0xe5484d, roughness: 0.6, side: THREE.DoubleSide });
    const flag = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.45, 0.03), flagMat);
    flag.position.set(0.4, 1.95, 0);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.3, 0.15, 10), mats.stone);
    base.position.y = 0.075;
    g.add(pole, flag, base);
    g.position.set(flagX, y, z);
    shadowy(g);
    root.add(g);
    world.checkpoints.push({ pos: new THREE.Vector3(x, y, z), flagMat, active: false });
    world.animated.push((dt, t) => { flag.rotation.y = Math.sin(t * 3 + z) * 0.25; });
  }

  // ---------- A little wooden sign with a note on it (Lina leaves these for Bolt) ----------
  function sign(x, y, z, text, rotY = 0) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.2, 0.12), mats.woodDark);
    post.position.y = 0.6;
    const c = document.createElement('canvas');
    c.width = 256; c.height = 160;
    const cx = c.getContext('2d');
    cx.fillStyle = '#d9b27a'; cx.fillRect(0, 0, 256, 160);
    cx.strokeStyle = '#8a5a2a'; cx.lineWidth = 8; cx.strokeRect(4, 4, 248, 152);
    cx.fillStyle = '#3a2410';
    cx.font = 'bold 26px Comic Sans MS, Chalkboard, sans-serif';
    cx.textAlign = 'center'; cx.textBaseline = 'middle';
    // wrap the words onto lines
    const words = text.split(' '), lines = [];
    let line = '';
    for (const w of words) {
      if (cx.measureText(line + ' ' + w).width > 220 && line) { lines.push(line); line = w; } else line = line ? line + ' ' + w : w;
    }
    lines.push(line);
    lines.forEach((l, i) => cx.fillText(l, 128, 80 + (i - (lines.length - 1) / 2) * 30));
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const board = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.7, 0.06), [mats.wood, mats.wood, mats.wood, mats.wood,
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 }), mats.wood]);
    board.position.y = 1.25;
    g.add(post, board);
    shadowy(g);
    root.add(g);
    return g;
  }

  // ---------- Waterfall (just for looks) ----------
  // A sheet of falling water from (x, top, z) down to y = bottom, w wide, facing +z, with foam and mist at the bottom.
  let fallTex = null;
  function waterfall(x, top, z, w, bottom, rotY = 0) {
    if (!fallTex) {   // white streaks on blue, shared by all waterfalls
      const c = document.createElement('canvas');
      c.width = 64; c.height = 256;
      const g = c.getContext('2d');
      g.fillStyle = '#5fb8d8'; g.fillRect(0, 0, 64, 256);
      for (let i = 0; i < 60; i++) {
        g.fillStyle = `rgba(255,255,255,${0.15 + Math.random() * 0.45})`;
        g.fillRect(Math.random() * 64, Math.random() * 256, 1 + Math.random() * 3, 20 + Math.random() * 60);
      }
      fallTex = new THREE.CanvasTexture(c);
      fallTex.wrapS = fallTex.wrapT = THREE.RepeatWrapping;
      fallTex.colorSpace = THREE.SRGBColorSpace;
    }
    const h = top - bottom;
    const tex = fallTex.clone();
    tex.needsUpdate = true;
    tex.repeat.set(w / 2, h / 6);
    const mat = new THREE.MeshStandardMaterial({ map: tex, transparent: true, opacity: 0.85, roughness: 0.2, emissive: 0x2a6a8a, emissiveIntensity: 0.4, side: THREE.DoubleSide, depthWrite: false });
    const g = new THREE.Group();
    g.position.set(x, bottom, z);
    g.rotation.y = rotY;
    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(w, h, 1, 8), mat);
    // bend the sheet so it curves out over the edge at the top
    const pos = sheet.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) { const k = (pos.getY(i) + h / 2) / h; pos.setZ(i, Math.pow(k, 3) * 0.8); }
    sheet.geometry.computeVertexNormals();
    sheet.position.y = h / 2;
    g.add(sheet);
    const foamMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6, depthWrite: false });
    const foams = [];
    for (let i = 0; i < 9; i++) {
      const f = new THREE.Mesh(new THREE.SphereGeometry(0.5, 8, 6), foamMat);
      f.position.set((i / 8 - 0.5) * w, 0.1, 0.4 + (i % 3) * 0.3);
      f.scale.set(1, 0.35, 1);
      g.add(f);
      foams.push(f);
    }
    root.add(g);
    world.animated.push((dt, t) => {
      tex.offset.y = t * 1.4;
      foams.forEach((f, i) => { const k = 0.8 + Math.sin(t * 4 + i * 1.3) * 0.25; f.scale.set(k, 0.35 * k, k); });
    });
    return g;
  }

  // ---------- Glowing exit doorway ----------
  function exitArch(x, y, z) {
    const arch = new THREE.Group();
    const pillarGeo = new THREE.BoxGeometry(0.8, 3.6, 0.8);
    for (const s of [-1, 1]) {
      const p = new THREE.Mesh(pillarGeo, mats.stone);
      p.position.set(1.6 * s, 1.8, 0);
      arch.add(p);
    }
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.7, 1), mats.stone);
    lintel.position.y = 3.95;
    arch.add(lintel);
    shadowy(arch);
    const portal = glowingPortal(2.4, 3.6);
    portal.position.y = 1.8;
    arch.add(portal);
    arch.position.set(x, y, z);
    root.add(arch);
    world.goal = { pos: new THREE.Vector3(x, y, z) };
    return arch;
  }

  function glowingPortal(w, h) {
    const g = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({
      color: 0x6ff3ff, emissive: 0x29d6ff, emissiveIntensity: 1.5, transparent: true, opacity: 0.6, side: THREE.DoubleSide,
    });
    g.add(new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat));
    const light = new THREE.PointLight(0x5fe8ff, 6, 8);
    light.position.set(0, 0.2, 1);
    g.add(light);
    world.animated.push((dt, t) => {
      mat.opacity = 0.5 + Math.sin(t * 3) * 0.15;
      mat.emissiveIntensity = 1.3 + Math.sin(t * 5) * 0.4;
    });
    return g;
  }

  // ---------- Every frame ----------
  world.update = (dt, t, player) => {
    for (const fn of world.animated) fn(dt, t);

    for (const m of world.movers) {
      const off = m.fn(t);
      const s = m.solid;
      const nx = m.base.x + off.x, ny = m.base.y + off.y, nz = m.base.z + off.z;
      s.delta.set(nx - s.group.position.x, ny - s.group.position.y, nz - s.group.position.z);
      s.group.position.set(nx, ny, nz);
      s.min.set(nx - s.w / 2, ny - s.h, nz - s.d / 2);
      s.max.set(nx + s.w / 2, ny, nz + s.d / 2);
    }

    for (const g of world.gears) {
      if (g.taken && g.pop <= 0) continue;
      g.mesh.rotation.y += dt * 2.5;
      if (g.taken) {
        g.pop -= dt;
        const k = 1 - g.pop / 0.3;
        g.mesh.position.y = g.pos.y + k * 1.2;
        g.mesh.scale.setScalar(1 + k * 0.6);
        if (g.pop <= 0) g.mesh.visible = false;
      } else {
        g.mesh.position.y = g.pos.y + Math.sin(t * 2.5 + g.phase) * 0.12;
      }
    }

    for (const c of world.chips) {
      if (c.taken && c.pop <= 0) continue;
      c.spin.rotation.y += dt * 1.8;
      if (c.taken) {
        c.pop -= dt;
        const k = 1 - c.pop / 0.4;
        c.spin.position.y = k * 1.5;
        c.spin.scale.setScalar(1 + k);
        if (c.pop <= 0) c.mesh.visible = false;
      } else {
        c.spin.position.y = Math.sin(t * 2) * 0.15;
        c.beam.material.opacity = 0.18 + Math.sin(t * 3) * 0.06;
      }
    }

    for (const u of world.upgrades) {
      if (u.taken && u.pop <= 0) continue;
      u.spin.rotation.y += dt * 2.4;
      if (u.taken) {
        u.pop -= dt;
        const k = 1 - u.pop / 0.4;
        u.spin.position.y = k * 1.5;
        u.spin.scale.setScalar(1 + k);
        if (u.pop <= 0) u.mesh.visible = false;
      } else {
        u.spin.position.y = Math.sin(t * 2.4) * 0.15;
      }
    }

    for (const e of world.enemies) e.update(dt, t, player);
  };

  world.reset = () => {
    for (const g of world.gears) {
      g.taken = false;
      g.pop = 0;
      g.mesh.visible = true;
      g.mesh.scale.setScalar(1);
      g.mesh.position.copy(g.pos);
    }
    for (const c of world.chips) {
      c.taken = false;
      c.pop = 0;
      c.mesh.visible = true;
      c.spin.scale.setScalar(1);
      c.spin.position.y = 0;
    }
    for (const c of world.checkpoints) { c.active = false; c.flagMat.color.set(0xe5484d); }
    for (const b of world.breakables) {
      if (b.broken) { b.broken = false; b.group.visible = true; world.solids.push(b); }
    }
    for (const e of world.enemies) e.reset();
  };

  return {
    world,
    kit: {
      island, block, mover, tree, bush, backdropTrees, clouds, gear, chip, checkpoint, exitArch, glowingPortal,
      crackedFloor, upgrade, shopkeeper, sign, waterfall,
    },
  };
}

// ---------------------------------------------------------------------------
// Bigger platforms: after a level is built, every small or narrow platform grows (up to `factor` times
// as wide), but never closer than `gap` metres to anything else nearby. That way stepping stones get
// roomier without growing into walls, into each other, or over a platform you need to jump up from.
// Moving platforms grow a bit less (they need room to move).
// ---------------------------------------------------------------------------
export function growPlatforms(world, factor = 1.5, gap = 0.7, moverFactor = 1.3) {
  const moving = new Set(world.movers.map((m) => m.solid));
  const small = (v) => v <= 4.01;
  for (const s of world.solids) {
    if (!s.group || !s.w || !s.d || s.breakable || s.noGrow) continue;
    if (!small(s.w) && !small(s.d)) continue;
    if (moving.has(s)) {
      const kx = small(s.w) ? moverFactor : 1, kz = small(s.d) ? moverFactor : 1;
      s.w *= kx; s.d *= kz;
      s.group.scale.x *= kx; s.group.scale.z *= kz;
      continue;
    }
    // things near this platform's height that it mustn't grow into
    const near = world.solids.filter((o) => o !== s && o.max.y > s.min.y - 3 && o.min.y < s.max.y + 3);
    const room = (side) => {       // how far this side can grow
      let r = Infinity;
      for (const o of near) {
        const overlapZ = o.max.z > s.min.z - gap && o.min.z < s.max.z + gap;
        const overlapX = o.max.x > s.min.x - gap && o.min.x < s.max.x + gap;
        if (side === '-x' && overlapZ && o.max.x <= s.min.x + 0.01) r = Math.min(r, s.min.x - o.max.x - gap);
        if (side === '+x' && overlapZ && o.min.x >= s.max.x - 0.01) r = Math.min(r, o.min.x - s.max.x - gap);
        if (side === '-z' && overlapX && o.max.z <= s.min.z + 0.01) r = Math.min(r, s.min.z - o.max.z - gap);
        if (side === '+z' && overlapX && o.min.z >= s.max.z - 0.01) r = Math.min(r, o.min.z - s.max.z - gap);
        // something already overlapping this platform (like a pillar on top): don't grow at all
        if (o.max.x > s.min.x && o.min.x < s.max.x && o.max.z > s.min.z && o.min.z < s.max.z && o.min.y < s.max.y + 3 && o.max.y > s.max.y - 0.05 && o.max.y - o.min.y < 50) {
          if (o.min.y > s.max.y - 0.05) continue;    // sitting on top: fine
          r = 0;
        }
      }
      return Math.max(0, r);
    };
    const grow = (size) => (small(size) ? (size * (factor - 1)) / 2 : 0);
    const gx = grow(s.w), gz = grow(s.d);
    const l = Math.min(gx, room('-x')), r = Math.min(gx, room('+x'));
    s.min.x -= l; s.max.x += r;
    const b = Math.min(gz, room('+z')), f = Math.min(gz, room('-z'));
    s.max.z += b; s.min.z -= f;
    const nw = s.max.x - s.min.x, nd = s.max.z - s.min.z;
    s.group.scale.x *= nw / s.w; s.group.scale.z *= nd / s.d;
    s.group.position.x = (s.min.x + s.max.x) / 2;
    s.group.position.z = (s.min.z + s.max.z) / 2;
    for (const gt of world.grassTops) if (gt.island === s.group) { gt.x = s.group.position.x; gt.z = s.group.position.z; gt.w = nw; gt.d = nd; }
    s.w = nw; s.d = nd;
  }
}
