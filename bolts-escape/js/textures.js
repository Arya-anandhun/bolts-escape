// Realistic surface textures. Photo textures made with Higgsfield AI live in /textures/*.jpg.
// If a photo can't load, the code-drawn version below is used instead.
// Each texture is mostly light grey with darker detail, so it keeps the material's own color
// and just adds grain, cracks, pebbles and blades. The same picture is used as a bump map,
// so light catches the cracks and edges.
import * as THREE from 'three';

// ---------- Smooth random noise ----------
function makeNoise(seed) {
  const perm = new Uint8Array(512);
  let s = seed;
  const rand = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const p = [...Array(256).keys()];
  for (let i = 255; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; }
  for (let i = 0; i < 512; i++) perm[i] = p[i & 255];
  const grad = (h, x, y) => ((h & 1) ? x : -x) + ((h & 2) ? y : -y);
  const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
  // tiling noise: wraps every `period` units so textures repeat without seams
  return (x, y, period) => {
    const X = Math.floor(x), Y = Math.floor(y);
    const xf = x - X, yf = y - Y;
    const x0 = ((X % period) + period) % period, y0 = ((Y % period) + period) % period;
    const x1 = (x0 + 1) % period, y1 = (y0 + 1) % period;
    const u = fade(xf), v = fade(yf);
    const a = grad(perm[perm[x0] + y0], xf, yf), b = grad(perm[perm[x1] + y0], xf - 1, yf);
    const c = grad(perm[perm[x0] + y1], xf, yf - 1), d = grad(perm[perm[x1] + y1], xf - 1, yf - 1);
    return (a + (b - a) * u) + ((c + (d - c) * u) - (a + (b - a) * u)) * v; // about -1…1
  };
}

function fbm(noise, x, y, base, octaves = 5) {
  let sum = 0, amp = 0.5, f = 1;
  for (let i = 0; i < octaves; i++) {
    sum += noise(x * f, y * f, base * f) * amp;
    amp *= 0.5;
    f *= 2;
  }
  return sum;
}

const SIZE = 256;

// ---------- Photo textures (made with Higgsfield AI) ----------
const PHOTOS = ['grass', 'dirt', 'stone', 'tile', 'wood', 'bark', 'water'];
const PHOTO = 512;
function loadImage(name) {
  return new Promise((ok) => {
    const img = new Image();
    img.onload = () => ok(img);
    img.onerror = () => ok(null);
    img.src = `./textures/${name}.jpg`;
  });
}
// Wait for all photos before any level is built (so textures never pop in late).
const photos = {};
(await Promise.all(PHOTOS.map(loadImage))).forEach((img, i) => { if (img) photos[PHOTOS[i]] = img; });

// Read a photo as pixels and make its edges wrap perfectly: near each edge it fades
// into a copy shifted by half, so the left edge matches the right edge (and top/bottom).
function photoPixels(img) {
  const N = PHOTO;
  const c = document.createElement('canvas');
  c.width = c.height = N;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, N, N);
  const src = ctx.getImageData(0, 0, N, N).data;
  const out = new Float32Array(N * N * 3);
  const band = N * 0.12;
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const edge = Math.min(x, N - 1 - x, y, N - 1 - y);
      let w = Math.min(1, edge / band);
      w = w * w * (3 - 2 * w);
      const i = (y * N + x) * 4;
      const j = (((y + N / 2) % N) * N + ((x + N / 2) % N)) * 4;
      const o = (y * N + x) * 3;
      for (let k = 0; k < 3; k++) out[o + k] = (src[i + k] * w + src[j + k] * (1 - w)) / 255;
    }
  }
  return out;
}

// Turn a photo into a "detail" texture: mostly light, keeping the cracks, grain and blades,
// plus a little of the photo's own colour. The material colour still decides the main colour,
// so every level keeps its own look.
function photoSurface(img) {
  const N = PHOTO;
  const px = photoPixels(img);
  const lum = new Float32Array(N * N);
  let mean = 0;
  for (let i = 0; i < N * N; i++) {
    lum[i] = px[i * 3] * 0.299 + px[i * 3 + 1] * 0.587 + px[i * 3 + 2] * 0.114;
    mean += lum[i];
  }
  mean /= N * N;
  let sd = 0;
  for (let i = 0; i < N * N; i++) sd += (lum[i] - mean) ** 2;
  sd = Math.sqrt(sd / (N * N)) || 0.1;
  const gain = 0.14 / sd;              // same amount of detail for every photo
  const make = (colour) => {
    const c = document.createElement('canvas');
    c.width = c.height = N;
    const ctx = c.getContext('2d');
    const im = ctx.createImageData(N, N);
    for (let i = 0; i < N * N; i++) {
      const k = Math.max(0.25, Math.min(1.15, 0.86 + (lum[i] - mean) * gain));
      for (let ch = 0; ch < 3; ch++) {
        const tint = colour ? 1 + (px[i * 3 + ch] / Math.max(lum[i], 0.02) - 1) * 0.22 : 1;
        im.data[i * 4 + ch] = Math.max(0, Math.min(255, k * tint * 222));
      }
      im.data[i * 4 + 3] = 255;
    }
    ctx.putImageData(im, 0, 0);
    return c;
  };
  return { map: toTexture(make(true)), bump: toTexture(make(false), false) };
}

// Fill a canvas pixel by pixel. fn(u, v) returns brightness 0…1
function paint(fn) {
  const c = document.createElement('canvas');
  c.width = c.height = SIZE;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(SIZE, SIZE);
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const v = Math.max(0, Math.min(1, fn(x / SIZE, y / SIZE)));
      const i = (y * SIZE + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v * 255;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

function toTexture(canvas, color = true) {
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// ---------- The surfaces ----------
const n1 = makeNoise(11), n2 = makeNoise(23), n3 = makeNoise(37);

const recipes = {
  // Rough rock with dark cracks
  stone: (u, v) => {
    const base = fbm(n1, u * 6, v * 6, 6);
    const crack = Math.abs(fbm(n2, u * 4, v * 4, 4, 4));
    let k = 0.86 + base * 0.22;
    if (crack < 0.025) k -= 0.28 * (1 - crack / 0.025);
    return k;
  },
  // Big carved temple blocks with grooves between them
  tile: (u, v) => {
    const gx = (u * 2) % 1, gy = (v * 2 + (Math.floor(u * 2) % 2) * 0.5) % 1;
    const groove = Math.min(gx, 1 - gx, gy, 1 - gy);
    let k = 0.88 + fbm(n1, u * 8, v * 8, 8) * 0.2;
    if (groove < 0.025) k -= 0.4;
    else if (groove < 0.05) k -= 0.12;
    const crack = Math.abs(fbm(n3, u * 5, v * 5, 5, 4));
    if (crack < 0.012) k -= 0.15;
    return k;
  },
  // Grass: lots of tiny blades and patches
  grass: (u, v) => {
    const patches = fbm(n1, u * 4, v * 4, 4) * 0.25;
    const blades = n2(u * 96, v * 96, 96) * 0.18 + n3(u * 140, v * 140, 140) * 0.1;
    return 0.85 + patches + blades;
  },
  // Dirt with little pebbles
  dirt: (u, v) => {
    let k = 0.82 + fbm(n2, u * 7, v * 7, 7) * 0.3;
    const peb = n3(u * 40, v * 40, 40);
    if (peb > 0.45) k += 0.18;
    if (peb < -0.5) k -= 0.15;
    return k;
  },
  // Wood planks with grain lines
  wood: (u, v) => {
    const plank = (v * 4) % 1;
    const grain = Math.sin((u * 30 + fbm(n1, u * 3, v * 12, 3) * 6) * Math.PI) * 0.08;
    let k = 0.86 + grain + fbm(n2, u * 4, v * 16, 4) * 0.12;
    if (plank < 0.03 || plank > 0.97) k -= 0.35;
    return k;
  },
  // Tree bark: long vertical ridges
  bark: (u, v) => {
    const ridge = Math.abs(Math.sin((u * 14 + fbm(n1, u * 4, v * 4, 4) * 3) * Math.PI));
    return 0.7 + ridge * 0.3 + fbm(n3, u * 10, v * 10, 10) * 0.12;
  },
};

const cache = {};
export function surface(name) {
  if (!cache[name] && photos[name]) cache[name] = photoSurface(photos[name]);
  if (!cache[name]) {
    const canvas = paint(recipes[name]);
    cache[name] = { map: toTexture(canvas), bump: toTexture(canvas, false) };
  }
  return cache[name];
}

// Give a material a realistic surface. scale = how many world units one copy of the texture covers.
export function texturize(mat, name, scale = 4, bump = 1) {
  const s = surface(name);
  mat.map = s.map;
  mat.bumpMap = s.bump;
  mat.bumpScale = bump;
  mat.userData.texScale = scale;
  mat.needsUpdate = true;
}

// Ripples for water (a normal map that slowly drifts)
export function waterNormals() {
  if (cache.water) return cache.water;
  if (photos.water) return (cache.water = photoWaterNormals(photos.water));
  const h = (u, v) => fbm(n1, u * 8, v * 8, 8, 4) + fbm(n2, u * 16 + 3, v * 16, 16, 3) * 0.5;
  const c = document.createElement('canvas');
  c.width = c.height = SIZE;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(SIZE, SIZE);
  const e = 1 / SIZE;
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const u = x / SIZE, v = y / SIZE;
      const dx = (h(u + e, v) - h(u - e, v)) * 6, dy = (h(u, v + e) - h(u, v - e)) * 6;
      const len = Math.hypot(dx, dy, 1);
      const i = (y * SIZE + x) * 4;
      img.data[i] = (-dx / len * 0.5 + 0.5) * 255;
      img.data[i + 1] = (-dy / len * 0.5 + 0.5) * 255;
      img.data[i + 2] = (1 / len * 0.5 + 0.5) * 255;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  cache.water = toTexture(c, false);
  return cache.water;
}

// Ripples from the water photo: bright/dark = high/low, turned into a normal map
function photoWaterNormals(img) {
  const N = PHOTO;
  const px = photoPixels(img);
  const h = (x, y) => { const i = (((y + N) % N) * N + ((x + N) % N)) * 3; return px[i] + px[i + 1] + px[i + 2]; };
  const c = document.createElement('canvas');
  c.width = c.height = N;
  const ctx = c.getContext('2d');
  const im = ctx.createImageData(N, N);
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const dx = (h(x + 1, y) - h(x - 1, y)) * 2.5, dy = (h(x, y + 1) - h(x, y - 1)) * 2.5;
      const len = Math.hypot(dx, dy, 1);
      const i = (y * N + x) * 4;
      im.data[i] = (-dx / len * 0.5 + 0.5) * 255;
      im.data[i + 1] = (-dy / len * 0.5 + 0.5) * 255;
      im.data[i + 2] = (1 / len * 0.5 + 0.5) * 255;
      im.data[i + 3] = 255;
    }
  }
  ctx.putImageData(im, 0, 0);
  return toTexture(c, false);
}

// Boxes and planes stretch one copy of a texture over each whole face, which looks blurry on big platforms.
// This re-maps each face so the texture is the same size everywhere (scale = world units per copy).
export function fixUVs(root) {
  const uses = new Map();
  root.traverse((m) => { if (m.isMesh) uses.set(m.geometry, (uses.get(m.geometry) ?? 0) + 1); });
  root.updateMatrixWorld(true);
  const p = new THREE.Vector3(), n = new THREE.Vector3();
  const normalMatrix = new THREE.Matrix3();
  root.traverse((m) => {
    if (!m.isMesh || !m.material?.userData?.texScale) return;
    const g = m.geometry;
    if (g.userData.uvFixed || !g.attributes.normal || !g.attributes.uv) return;
    const shared = uses.get(g) > 1;          // shared shapes: use their own size, not world position
    const s = 1 / m.material.userData.texScale;
    normalMatrix.getNormalMatrix(m.matrixWorld);
    const pos = g.attributes.position, nor = g.attributes.normal, uv = g.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      p.fromBufferAttribute(pos, i);
      n.fromBufferAttribute(nor, i);
      if (!shared) { p.applyMatrix4(m.matrixWorld); n.applyMatrix3(normalMatrix); }
      const ax = Math.abs(n.x), ay = Math.abs(n.y), az = Math.abs(n.z);
      if (ay >= ax && ay >= az) uv.setXY(i, p.x * s, p.z * s);
      else if (ax >= az) uv.setXY(i, p.z * s, p.y * s);
      else uv.setXY(i, p.x * s, p.y * s);
    }
    uv.needsUpdate = true;
    g.userData.uvFixed = true;
  });
}
