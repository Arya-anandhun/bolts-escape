// Shared building blocks for every level: islands, trees, gears, memory chips, flags, doors and moving rafts.
import * as THREE from 'three';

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
  cloud: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, flatShading: true }),
  ground: new THREE.MeshStandardMaterial({ color: 0x3d7a34, roughness: 1 }),
  river: new THREE.MeshStandardMaterial({ color: 0x3aa0c8, roughness: 0.3, metalness: 0.1 }),
  wood: new THREE.MeshStandardMaterial({ color: 0xa8743f, roughness: 0.9 }),
  woodDark: new THREE.MeshStandardMaterial({ color: 0x6e4823, roughness: 1 }),
  board: new THREE.MeshStandardMaterial({ color: 0x1f7a4a, roughness: 0.5, metalness: 0.2 }),
  chipCore: new THREE.MeshStandardMaterial({ color: 0x111418, roughness: 0.3, metalness: 0.5 }),
  glow: new THREE.MeshStandardMaterial({ color: 0x9ff8ff, emissive: 0x36e0ff, emissiveIntensity: 2.5 }),
  beam: new THREE.MeshBasicMaterial({ color: 0x7ff6ff, transparent: true, opacity: 0.22, depthWrite: false }),
  crackedStone: new THREE.MeshStandardMaterial({ color: 0xa39a86, roughness: 1, flatShading: true }),
  crack: new THREE.MeshBasicMaterial({ color: 0x2a2219 }),
  upBoard: new THREE.MeshStandardMaterial({ color: 0x8a3c12, roughness: 0.5, metalness: 0.3 }),
  upGlow: new THREE.MeshStandardMaterial({ color: 0xffd07a, emissive: 0xff8a1a, emissiveIntensity: 2.4 }),
  upBeam: new THREE.MeshBasicMaterial({ color: 0xffb04a, transparent: true, opacity: 0.25, depthWrite: false }),
};

export const geo = {
  islandBottom: new THREE.ConeGeometry(Math.SQRT1_2, 1, 4).rotateY(Math.PI / 4).rotateX(Math.PI),
  gearDisc: new THREE.CylinderGeometry(0.3, 0.3, 0.12, 20).rotateX(Math.PI / 2),
  gearTooth: new THREE.BoxGeometry(0.13, 0.13, 0.12),
  gearHub: new THREE.CylinderGeometry(0.1, 0.1, 0.14, 12).rotateX(Math.PI / 2),
  leafBall: new THREE.IcosahedronGeometry(1, 0),
  trunk: new THREE.CylinderGeometry(0.15, 0.22, 1.6, 8),
};

// A tiny random number maker that gives the same "random" world every time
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
    introToast: '', completeTitle: 'Level complete!', completeText: '',
    memories: [],
    solids: [], gears: [], chips: [], checkpoints: [], hints: [], enemies: [], movers: [], animated: [],
    upgrades: [], breakables: [],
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
      w, d, h, group: g, delta: new THREE.Vector3(),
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
  function tree(x, y, z, s = 1) {
    const g = new THREE.Group();
    const trunk = new THREE.Mesh(geo.trunk, mats.trunk);
    trunk.position.y = 0.8;
    g.add(trunk);
    const blobs = [[0, 1.9, 0, 0.9, mats.leaf], [0.45, 1.6, 0.2, 0.6, mats.leaf2], [-0.4, 1.7, -0.2, 0.65, mats.leaf2]];
    for (const [bx, by, bz, r, m] of blobs) {
      const leaf = new THREE.Mesh(geo.leafBall, m);
      leaf.position.set(bx, by, bz);
      leaf.scale.setScalar(r);
      g.add(leaf);
    }
    g.position.set(x, y, z);
    g.scale.setScalar(s);
    shadowy(g);
    root.add(g);
    return g;
  }

  function bush(x, y, z, s = 1) {
    const g = new THREE.Group();
    for (const [bx, by, bz, r, m] of [[0, 0.35, 0, 0.55, mats.leaf3], [0.45, 0.28, 0.1, 0.4, mats.leaf], [-0.4, 0.3, -0.1, 0.45, mats.leaf]]) {
      const leaf = new THREE.Mesh(geo.leafBall, m);
      leaf.position.set(bx, by, bz);
      leaf.scale.setScalar(r);
      g.add(leaf);
    }
    g.position.set(x, y, z);
    g.scale.setScalar(s);
    g.rotation.y = x * 1.7 + z;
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
        const puff = new THREE.Mesh(geo.leafBall, mats.cloud);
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

  // ---------- Collectibles ----------
  function gear(x, y, z) {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(geo.gearDisc, mats.gold));
    g.add(new THREE.Mesh(geo.gearHub, mats.hub));
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const tooth = new THREE.Mesh(geo.gearTooth, mats.gold);
      tooth.position.set(Math.cos(a) * 0.35, Math.sin(a) * 0.35, 0);
      tooth.rotation.z = a;
      g.add(tooth);
    }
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
      crackedFloor, upgrade,
    },
  };
}
