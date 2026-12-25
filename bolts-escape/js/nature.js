// Nature and world detail, in the style of Road Riot: fluffy lumpy trees, bushes, grass tufts and
// flowers that sway in the wind, birds, a big glowing sun, far-away hills, and temple ruins
// (rubble, hanging vines, cobwebs, broken statues).
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { surface } from './textures.js';

// ---------- Wind: leaves and grass sway a little ----------
export const wind = { uTime: { value: 0 } };

// k = how far it sways, base = the height where swaying starts (the bottom stays still)
function addSway(mat, k, base) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uSwayT = wind.uTime;
    sh.vertexShader = 'uniform float uSwayT;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        vec2 ip = (modelMatrix * instanceMatrix[3]).xz;
      #else
        vec2 ip = modelMatrix[3].xz;
      #endif
      float hk = max(0.0, position.y - ${base.toFixed(2)});
      float ph = uSwayT * 1.7 + ip.x * 0.37 + ip.y * 0.29;
      transformed.x += (sin(ph) + 0.35 * sin(ph * 2.7)) * hk * ${k.toFixed(3)};
      transformed.z += cos(ph * 0.83) * hk * ${(k * 0.6).toFixed(3)};`);
  };
  mat.customProgramCacheKey = () => 'sway' + k + base;
  return mat;
}

// Join shapes into one (faster to draw). keepUV: keep texture coordinates (for the bark)
function merge(list, keepUV = true) {
  const parts = list.map((g) => {
    const n = g.index ? g.toNonIndexed() : g;
    if (!keepUV) n.deleteAttribute('uv');
    return n;
  });
  return mergeGeometries(parts);
}

// Lumpy blob: an icosahedron pushed in and out so it looks like a clump of leaves
function lump(r, x, y, z, flat = 0.85, seed = 0) {
  const g = new THREE.IcosahedronGeometry(r, 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const vx = p.getX(i), vy = p.getY(i), vz = p.getZ(i);
    const k = 0.84 + 0.22 * Math.abs(Math.sin(vx * 7 + vy * 5 + vz * 6 + seed)) + 0.08 * Math.sin(vx * 13 - vz * 11 + seed);
    p.setXYZ(i, vx * k + x, vy * k * flat + y, vz * k + z);
  }
  return g;
}

// Leafy blobs, smoothed, darker underneath and inside (like real shade under a tree)
function canopy(blobs, seed = 0) {
  let g = merge(blobs.map(([x, y, z, r], i) => lump(r, x, y, z, 0.85, seed + i * 1.7)), false);
  g.deleteAttribute('normal');
  g = mergeVertices(g);
  g.computeVertexNormals();
  g.computeBoundingBox();
  const { min, max } = g.boundingBox;
  const p = g.attributes.position, col = new Float32Array(p.count * 3);
  const cx = (min.x + max.x) / 2, cz = (min.z + max.z) / 2, rr = Math.max(max.x - min.x, max.z - min.z) / 2;
  for (let i = 0; i < p.count; i++) {
    const up = (p.getY(i) - min.y) / (max.y - min.y);                         // 0 bottom … 1 top
    const out = Math.min(1, Math.hypot(p.getX(i) - cx, p.getZ(i) - cz) / rr); // 0 middle … 1 edge
    const k = 0.45 + 0.4 * up + 0.2 * out + 0.06 * Math.sin(i * 12.9898);
    col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = Math.min(1.1, k);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(p.count * 2), 2));
  return g;
}

// ---------- Shapes (built once, shared by every tree) ----------
// A crooked trunk with two branches reaching into the leaves (about 2.6 units tall at size 1)
function makeTrunk(bend) {
  const t = new THREE.CylinderGeometry(0.11, 0.2, 1.9, 9, 8);
  t.translate(0, 0.95, 0);
  const p = t.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i), k = y / 1.9;
    p.setX(i, p.getX(i) + Math.sin(k * 2.6) * bend);
    p.setZ(i, p.getZ(i) + Math.sin(k * 3.4 + 1) * bend * 0.5);
  }
  t.computeVertexNormals();
  const roots = [0, 2.1, 4.2].map((a) => new THREE.CylinderGeometry(0.03, 0.12, 0.5, 5).rotateZ(1.1).rotateY(a).translate(Math.cos(a) * 0.14, 0.1, -Math.sin(a) * 0.14));
  const b1 = new THREE.CylinderGeometry(0.04, 0.08, 0.9, 6).translate(0, 0.45, 0).rotateZ(0.8).translate(bend * 0.5, 1.2, 0);
  const b2 = new THREE.CylinderGeometry(0.04, 0.07, 0.8, 6).translate(0, 0.4, 0).rotateZ(-0.7).rotateY(2).translate(bend * 0.5, 1.35, 0.05);
  return merge([t, ...roots, b1, b2]);
}

const SHAPES = {
  trunks: [makeTrunk(0.12), makeTrunk(-0.1), makeTrunk(0.05)],
  canopies: [
    canopy([[0, 2.15, 0, 0.85], [0.6, 1.85, 0.3, 0.6], [-0.6, 1.9, -0.2, 0.62], [0.15, 1.8, -0.65, 0.55], [-0.2, 1.75, 0.6, 0.55], [0.2, 2.65, 0.1, 0.55], [-0.35, 2.45, 0.3, 0.45]], 1),
    canopy([[0, 2.2, 0, 0.8], [0.7, 1.95, -0.2, 0.55], [-0.55, 1.95, 0.4, 0.6], [0.3, 1.75, 0.6, 0.5], [-0.3, 2.6, -0.3, 0.55], [0.4, 2.55, 0.3, 0.45]], 5),
    canopy([[0, 2.05, 0, 0.9], [0.55, 2.3, 0.45, 0.55], [-0.6, 1.8, -0.35, 0.6], [0.5, 1.75, -0.55, 0.5], [-0.25, 2.7, 0, 0.5]], 9),
  ],
  bush: canopy([[0, 0.35, 0, 0.5], [0.42, 0.28, 0.12, 0.38], [-0.4, 0.3, -0.12, 0.42], [0.05, 0.3, -0.4, 0.35], [-0.1, 0.55, 0.15, 0.32]], 3),
};
// bushes sit a little lower
SHAPES.bush.translate(0, -0.05, 0);

const leafTex = surface('grass');
function leafMat(color) {
  return addSway(new THREE.MeshStandardMaterial({
    color, roughness: 0.85, vertexColors: true, map: leafTex.map, bumpMap: leafTex.bump, bumpScale: 1.5,
    userData: { texScale: 0.9 },
  }), 0.025, 1.7);
}
export const natureMats = {
  leaves: [leafMat(0x4f8f34), leafMat(0x5d9a3a), leafMat(0x3f7a2e), leafMat(0x6a9a3c)],
  bush: addSway(new THREE.MeshStandardMaterial({
    color: 0x4a8a30, roughness: 0.9, vertexColors: true, map: leafTex.map, bumpMap: leafTex.bump, bumpScale: 1.5,
    userData: { texScale: 0.7 },
  }), 0.04, 0.2),
};

// ---------- Trees and bushes ----------
// seed picks which trunk/canopy shape and leaf color, so trees don't all look the same
export function makeTree(trunkMat, seed) {
  const g = new THREE.Group();
  const s = Math.abs(Math.floor(seed * 9301)) ;
  const trunk = new THREE.Mesh(SHAPES.trunks[s % 3], trunkMat);
  const crown = new THREE.Mesh(SHAPES.canopies[(s >> 2) % 3], natureMats.leaves[(s >> 4) % 4]);
  g.add(trunk, crown);
  return g;
}

export function makeBush(seed) {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(SHAPES.bush, natureMats.bush));
  g.rotation.y = seed * 6.28;
  return g;
}

// ---------- Grass tufts and flowers on the grassy islands ----------
const bladeTex = (() => {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  for (let k = 0; k < 16; k++) {
    const x = 4 + Math.random() * 56, h = 28 + Math.random() * 34, lean = (Math.random() - 0.5) * 16;
    g.fillStyle = `hsl(${85 + Math.random() * 20},${50 + Math.random() * 20}%,${36 + Math.random() * 18}%)`;
    g.beginPath();
    g.moveTo(x - 2.5, 64);
    g.quadraticCurveTo(x + lean * 0.4, 64 - h * 0.6, x + lean, 64 - h);
    g.quadraticCurveTo(x + lean * 0.4 + 1, 64 - h * 0.6, x + 2.5, 64);
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
})();
// three crossed blades, all pointing up (so they're lit like the ground under them)
const tuftGeo = (() => {
  const parts = [0, 1, 2].map((k) => new THREE.PlaneGeometry(0.55, 0.32).translate(0, 0.15, 0).rotateY((k / 3) * Math.PI));
  const g = merge(parts);
  const n = g.attributes.normal;
  for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0);
  return g;
})();
const tuftMat = addSway(new THREE.MeshStandardMaterial({ map: bladeTex, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.9 }), 0.35, 0.02);
const flowerGeo = new THREE.IcosahedronGeometry(1, 0);
const flowerMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6, emissive: 0x181818 });

// tops = list of { w, d, island } grassy surfaces. The grass is added to each island's own group,
// so it moves along with islands that move. dense = tufts per square unit.
export function grassAndFlowers(tops, rand, dense = 2.2) {
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(), col = new THREE.Color();
  for (const t of tops) {
    const tufts = [], flowers = [];
    const n = Math.min(300, Math.round(t.w * t.d * dense));
    for (let i = 0; i < n; i++) {
      // more grass near the edges, like real grass growing where nobody walks
      let u = rand() - 0.5, v = rand() - 0.5;
      if (rand() < 0.5) { if (rand() < 0.5) u = Math.sign(u) * (0.38 + rand() * 0.12); else v = Math.sign(v) * (0.38 + rand() * 0.12); }
      tufts.push([u * (t.w - 0.1), 0, v * (t.d - 0.1), rand() * 6.28, 0.7 + rand() * 0.8]);
    }
    const clumps = Math.round((t.w * t.d) / 14 * (dense / 2.2));
    for (let c = 0; c < clumps; c++) {
      const cx = (rand() - 0.5) * (t.w - 0.6), cz = (rand() - 0.5) * (t.d - 0.6);
      const hue = [0xff4f6a, 0xffd23f, 0xffffff, 0xff8ad8, 0xb48aff][Math.floor(rand() * 5)];
      for (let j = 0; j < 4; j++) flowers.push([cx + (rand() - 0.5) * 0.6, 0.16 + rand() * 0.08, cz + (rand() - 0.5) * 0.6, 0.045 + rand() * 0.03, hue]);
    }
    if (tufts.length) {
      const im = new THREE.InstancedMesh(tuftGeo, tuftMat, tufts.length);
      tufts.forEach(([x, y, z, a, k], i) => im.setMatrixAt(i, m4.compose(p.set(x, y, z), q.setFromEuler(e.set(0, a, 0)), s.set(k, k, k))));
      im.receiveShadow = true;
      im.computeBoundingSphere();
      t.island.add(im);
    }
    if (flowers.length) {
      const im = new THREE.InstancedMesh(flowerGeo, flowerMat, flowers.length);
      flowers.forEach(([x, y, z, k, hue], i) => {
        im.setMatrixAt(i, m4.compose(p.set(x, y, z), q.identity(), s.set(k, k * 0.6, k)));
        im.setColorAt(i, col.setHex(hue));
      });
      im.computeBoundingSphere();
      t.island.add(im);
    }
  }
}

// ---------- Rocks and pebbles ----------
const rockGeo = (() => {
  const g = new THREE.IcosahedronGeometry(1, 1);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const k = 0.75 + 0.3 * Math.abs(Math.sin(p.getX(i) * 5.3 + p.getY(i) * 3.1 + p.getZ(i) * 4.7));
    p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.6, p.getZ(i) * k);
  }
  g.computeVertexNormals();
  return g;
})();
export function rocks(root, mat, list) {
  // list = [x, y, z, size]
  if (!list.length) return;
  const im = new THREE.InstancedMesh(rockGeo, mat, list.length);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3();
  list.forEach(([x, y, z, k], i) => {
    im.setMatrixAt(i, m4.compose(p.set(x, y + k * 0.25, z), q.setFromEuler(e.set(k * 3, k * 17, k * 5)), s.set(k, k, k * 0.9)));
  });
  im.castShadow = true;
  im.receiveShadow = true;
  root.add(im);
}

// ---------- Birds circling high in the sky ----------
export function birds(root, world, rand, count = 18, center = new THREE.Vector3(0, 0, -50)) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([
    0, 0, 0.25, -0.55, 0.12, -0.05, 0, 0, -0.15,
    0, 0, 0.25, 0, 0, -0.15, 0.55, 0.12, -0.05,
  ], 3));
  const im = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ color: 0x1c1c22, side: THREE.DoubleSide }), count);
  im.frustumCulled = false;
  root.add(im);
  const flock = [];
  for (let i = 0; i < count; i++) {
    const f = i % 3;
    flock.push({
      cx: center.x + [-30, 25, 5][f], cz: center.z + [10, -30, -70][f], r: 12 + rand() * 10,
      h: 32 + f * 6 + rand() * 5, a: rand() * 6.28, w: (0.25 + rand() * 0.1) * (f % 2 ? 1 : -1), ph: rand() * 6.28,
    });
  }
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3();
  world.animated.push((dt, t) => {
    flock.forEach((b, i) => {
      b.a += b.w * dt;
      const glide = Math.sin(t * 0.6 + b.ph) > 0.3;
      const flap = glide ? 0.3 : Math.sin(t * 9 + b.ph);
      p.set(b.cx + Math.cos(b.a) * b.r, b.h + Math.sin(t * 0.8 + b.ph) * 2, b.cz + Math.sin(b.a) * b.r);
      q.setFromEuler(e.set(0, Math.atan2(-Math.sin(b.a) * b.w, Math.cos(b.a) * b.w), -b.w * 0.8));
      im.setMatrixAt(i, m4.compose(p, q, s.set(1.2, 1.2 * flap + 0.05, 1.2)));
    });
    im.instanceMatrix.needsUpdate = true;
  });
}

// ---------- Far-away hills on the horizon (outdoor levels) ----------
// They aren't fogged: their color is already mixed with the sky so they look hazy and far away.
export function horizonHills(root, skyColor, hillColor = 0x4f7a3a, center = new THREE.Vector3(0, 0, -50)) {
  const col = new THREE.Color(hillColor).lerp(new THREE.Color(skyColor), 0.55);
  const far = new THREE.Color(hillColor).lerp(new THREE.Color(skyColor), 0.75);
  const make = (radius, height, c, seed) => {
    const N = 160, pos = [];
    const h = (a) => height * (0.55 + 0.3 * Math.sin(a * 3 + seed) + 0.18 * Math.sin(a * 7.3 + seed * 2) + 0.08 * Math.sin(a * 17 + seed));
    for (let i = 0; i < N; i++) {
      const a0 = (i / N) * Math.PI * 2, a1 = ((i + 1) / N) * Math.PI * 2;
      const p0 = [Math.cos(a0) * radius, -20, Math.sin(a0) * radius], p1 = [Math.cos(a1) * radius, -20, Math.sin(a1) * radius];
      const t0 = [p0[0], h(a0), p0[2]], t1 = [p1[0], h(a1), p1[2]];
      pos.push(...p0, ...p1, ...t1, ...p0, ...t1, ...t0);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: c, fog: false, side: THREE.DoubleSide }));
    m.position.copy(center);
    m.renderOrder = -0.5;
    root.add(m);
  };
  make(300, 38, far, 1.3);
  make(240, 26, col, 4.1);
}

// ---------- Big glowing sun in the sky ----------
export function sunGlow(root, world, dir = new THREE.Vector3(-0.5, 0.45, -0.75)) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255,255,240,1)');
  grad.addColorStop(0.12, 'rgba(255,250,215,1)');
  grad.addColorStop(0.22, 'rgba(255,225,160,0.55)');
  grad.addColorStop(0.5, 'rgba(255,200,130,0.15)');
  grad.addColorStop(1, 'rgba(255,190,120,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({
    map: tex, color: new THREE.Color(2.2, 2.1, 1.9), transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending,
  }));
  sp.scale.setScalar(120);
  sp.position.copy(dir).normalize().multiplyScalar(250);
  sp.renderOrder = -0.8;
  root.add(sp);
  dir = dir.clone().normalize();
  // keep the sun far away in the same direction, wherever the camera goes
  world.sunSprite = { sprite: sp, dir };
}

// ======================================================================
// Temple ruins
// ======================================================================
const webTex = (() => {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.strokeStyle = 'rgba(235,235,225,0.75)';
  g.lineWidth = 1;
  // a corner web: threads fanning out from the corner, joined by sagging rings
  const N = 7;
  for (let i = 0; i <= N; i++) {
    const a = (i / N) * Math.PI / 2;
    g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * 128, Math.sin(a) * 128); g.stroke();
  }
  for (let r = 14; r < 128; r += 12 + r * 0.12) {
    g.beginPath();
    for (let i = 0; i <= N; i++) {
      const a = (i / N) * Math.PI / 2, a2 = ((i + 0.5) / N) * Math.PI / 2;
      const x = Math.cos(a) * r, y = Math.sin(a) * r;
      if (i === 0) g.moveTo(x, y);
      else g.quadraticCurveTo(Math.cos(a2 - 0.11) * r * 0.86, Math.sin(a2 - 0.11) * r * 0.86, x, y);
    }
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
})();
const webMat = new THREE.MeshBasicMaterial({ map: webTex, transparent: true, opacity: 0.6, depthWrite: false, side: THREE.DoubleSide });

// A cobweb in an inside corner: `corner` is the corner point, e1 and e2 point along the two walls
// (tilted down a little so the web sags).
export function cobweb(root, corner, e1, e2, size = 1.4) {
  const g = new THREE.PlaneGeometry(size, size).translate(size / 2, -size / 2, 0);  // the web's corner sits at (0, 0)
  const m = new THREE.Mesh(g, webMat);
  const x = e1.clone().normalize(), y = e2.clone().normalize().negate();
  const z = new THREE.Vector3().crossVectors(x, y).normalize();
  m.matrixAutoUpdate = false;
  m.matrix.makeBasis(x, y, z).setPosition(corner);
  root.add(m);
}

// Hanging vines: leafy strands dangling down a wall from (x, yTop, z), pushed out from the wall by `out`.
const vineLeafGeo = new THREE.IcosahedronGeometry(1, 0);
const vineMats = {
  stem: new THREE.MeshStandardMaterial({ color: 0x3b4a22, roughness: 1 }),
  leaf: new THREE.MeshStandardMaterial({ color: 0x4f7f2a, roughness: 0.85, flatShading: true }),
  leaf2: new THREE.MeshStandardMaterial({ color: 0x3a6a24, roughness: 0.85, flatShading: true }),
};
export function vines(root, world, rand, x, yTop, z, out, strands = 3, len = 3) {
  // every stem and leaf is joined into just 2 shapes (much faster to draw than hundreds of little ones)
  const stems = [], leaves = [];
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), sc = new THREE.Vector3();
  for (let s = 0; s < strands; s++) {
    const ox = (s - (strands - 1) / 2) * 0.35 + (rand() - 0.5) * 0.2;
    const L = len * (0.5 + rand() * 0.6);
    const pts = [];
    for (let i = 0; i <= 6; i++) {
      const k = i / 6;
      // offsets sideways along the wall, and a little out from it
      const side = new THREE.Vector3(-out.z, 0, out.x).multiplyScalar(ox + Math.sin(k * 5 + s) * 0.08);
      pts.push(side.add(new THREE.Vector3(out.x * (0.06 + k * 0.08), -k * L, out.z * (0.06 + k * 0.08))));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    stems.push(new THREE.TubeGeometry(curve, 10, 0.025, 4));
    const n = Math.round(L * 5);
    for (let i = 0; i < n; i++) {
      const c = curve.getPoint(rand());
      const leaf = vineLeafGeo.clone();
      leaf.applyMatrix4(m4.compose(
        p.set(c.x + (rand() - 0.5) * 0.18, c.y, c.z + (rand() - 0.5) * 0.18),
        q.setFromEuler(e.set(rand() * 2, rand() * 6, rand() * 2)),
        sc.set(0.09 + rand() * 0.06, 0.05, 0.12 + rand() * 0.06)));
      leaves.push(leaf);
    }
  }
  const g = new THREE.Group();
  g.position.set(x, yTop, z);
  const stem = new THREE.Mesh(merge(stems), vineMats.stem);
  const leaf = new THREE.Mesh(merge(leaves), vineMats.leaf);
  stem.castShadow = leaf.castShadow = true;
  g.add(stem, leaf);
  root.add(g);
  const ph = rand() * 6.28;
  world.animated.push((dt, t) => { g.rotation.x = Math.sin(t * 0.9 + ph) * 0.02 * out.z; g.rotation.z = -Math.sin(t * 0.9 + ph) * 0.02 * out.x; });
}

// A broken statue: a cracked pedestal, half a body, and the fallen head lying next to it
export function brokenStatue(root, mat, x, y, z, rotY = 0) {
  const g = new THREE.Group();
  const add = (geo, px, py, pz, rx = 0, ry = 0, rz = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(px, py, pz);
    m.rotation.set(rx, ry, rz);
    m.castShadow = m.receiveShadow = true;
    g.add(m);
    return m;
  };
  add(new THREE.BoxGeometry(1, 0.5, 1), 0, 0.25, 0);                                    // pedestal
  add(new THREE.BoxGeometry(0.85, 0.12, 0.85), 0, 0.56, 0);
  add(new THREE.CylinderGeometry(0.28, 0.34, 0.9, 10), 0, 1.07, 0, 0.05, 0, 0.08);      // legs / robe
  add(new THREE.CylinderGeometry(0.34, 0.28, 0.55, 10), 0.02, 1.75, 0, 0.1, 0, 0.12);   // body, broken off at the top
  add(new THREE.CylinderGeometry(0.13, 0.13, 0.5, 8), 0.4, 1.8, 0, 0, 0, 0.5);          // stump of an arm
  add(new THREE.SphereGeometry(0.26, 12, 10), 0.75, 0.24, 0.45, 0.4, 0.8, 1.6);         // fallen head
  add(new THREE.BoxGeometry(0.22, 0.12, 0.14), 0.92, 0.22, 0.55, 0, 0.8, 1.6);          // its nose
  add(new THREE.CylinderGeometry(0.13, 0.12, 0.45, 8), -0.6, 0.12, 0.4, 0, 0.6, Math.PI / 2); // fallen arm
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  root.add(g);
}
