// Particles: dust clouds, sparks, sparkles, splashes, embers and floating motes.
// Thousands of tiny dots drawn in just 2 batches (soft ones and glowing ones), so it stays fast.
import * as THREE from 'three';

const MAX = 1600;

function makeLayer(scene, additive) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(MAX * 3), col = new Float32Array(MAX * 3), size = new Float32Array(MAX), alpha = new Float32Array(MAX);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('aColor', new THREE.BufferAttribute(col, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('aAlpha', new THREE.BufferAttribute(alpha, 1).setUsage(THREE.DynamicDrawUsage));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uScale: { value: 500 }, fogColor: { value: new THREE.Color() }, fogNear: { value: 1 }, fogFar: { value: 1000 } },
    vertexShader: `
      attribute vec3 aColor; attribute float aSize; attribute float aAlpha;
      uniform float uScale; varying vec3 vColor; varying float vAlpha; varying float vDepth;
      void main(){
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vColor = aColor; vAlpha = aAlpha; vDepth = -mv.z;
        gl_PointSize = aSize * uScale / max(0.1, -mv.z);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform vec3 fogColor; uniform float fogNear, fogFar;
      varying vec3 vColor; varying float vAlpha; varying float vDepth;
      void main(){
        float d = length(gl_PointCoord - 0.5);
        float a = vAlpha * (1.0 - smoothstep(${additive ? '0.05' : '0.15'}, 0.5, d));
        if (a < 0.01) discard;
        float fog = smoothstep(fogNear, fogFar, vDepth);
        ${additive
          ? 'gl_FragColor = vec4(vColor * a * (1.0 - fog), 1.0);'
          : 'gl_FragColor = vec4(mix(vColor, fogColor, fog), a);'}
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent: true,
    depthWrite: false,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  points.renderOrder = additive ? 3 : 2;
  scene.add(points);
  // the simulation side of each particle
  const sim = {
    vel: new Float32Array(MAX * 3), life: new Float32Array(MAX), max: new Float32Array(MAX),
    s0: new Float32Array(MAX), s1: new Float32Array(MAX), a0: new Float32Array(MAX),
    grav: new Float32Array(MAX), drag: new Float32Array(MAX), wob: new Float32Array(MAX),
  };
  return { geo, mat, pos, col, size, alpha, sim, next: 0 };
}

export function createParticles(scene) {
  const soft = makeLayer(scene, false);
  const glow = makeLayer(scene, true);
  const c = new THREE.Color();

  // add one particle
  function spawn(layer, x, y, z, vx, vy, vz, o) {
    const i = layer.next;
    layer.next = (layer.next + 1) % MAX;   // when full, the oldest particle gets reused
    const s = layer.sim;
    layer.pos[i * 3] = x; layer.pos[i * 3 + 1] = y; layer.pos[i * 3 + 2] = z;
    s.vel[i * 3] = vx; s.vel[i * 3 + 1] = vy; s.vel[i * 3 + 2] = vz;
    s.life[i] = s.max[i] = o.life * (0.75 + Math.random() * 0.5);
    s.s0[i] = o.size; s.s1[i] = o.grow ?? o.size;
    s.a0[i] = o.alpha ?? 1;
    s.grav[i] = o.gravity ?? 0; s.drag[i] = o.drag ?? 0; s.wob[i] = o.wobble ?? 0;
    c.set(o.color);
    if (o.vary) c.offsetHSL(0, 0, (Math.random() - 0.5) * o.vary);
    layer.col[i * 3] = c.r; layer.col[i * 3 + 1] = c.g; layer.col[i * 3 + 2] = c.b;
  }
  const rnd = (a) => (Math.random() - 0.5) * 2 * a;

  // ---------- Ready-made effects ----------
  const fx = {
    // dust kicked up from the ground: n puffs, spreading out by `spread`
    dust(p, n = 6, color = 0xd8ccb4, spread = 2, size = 0.35) {
      for (let k = 0; k < n; k++) {
        const a = Math.random() * Math.PI * 2, sp = spread * (0.4 + Math.random() * 0.6);
        spawn(soft, p.x + Math.cos(a) * 0.25, p.y + 0.08, p.z + Math.sin(a) * 0.25, Math.cos(a) * sp, 0.4 + Math.random() * 0.8, Math.sin(a) * sp,
          { life: 0.7, size: size * 0.6, grow: size * 2.2, alpha: 0.5, gravity: -0.4, drag: 3.5, color, vary: 0.08 });
      }
    },
    // a ring of dust flying outward (big landings, ground pound)
    dustRing(p, n = 24, color = 0xd8ccb4, speed = 6, size = 0.5) {
      for (let k = 0; k < n; k++) {
        const a = (k / n) * Math.PI * 2 + Math.random() * 0.2;
        spawn(soft, p.x + Math.cos(a) * 0.4, p.y + 0.1, p.z + Math.sin(a) * 0.4, Math.cos(a) * speed, 0.6 + Math.random(), Math.sin(a) * speed,
          { life: 0.9, size: size * 0.6, grow: size * 2.5, alpha: 0.55, gravity: -0.3, drag: 3, color, vary: 0.1 });
      }
    },
    // hot metal sparks that bounce out and fall
    sparks(p, n = 12, speed = 5, color = 0xffb048) {
      for (let k = 0; k < n; k++) {
        spawn(glow, p.x, p.y, p.z, rnd(speed), Math.random() * speed * 0.9 + 1, rnd(speed),
          { life: 0.45, size: 0.09, grow: 0.03, alpha: 2.2, gravity: 16, drag: 1.2, color, vary: 0.15 });
      }
    },
    // twinkly sparkles that float up (gears, chips, checkpoints)
    sparkle(p, n = 14, color = 0xffd35a, radius = 0.5) {
      for (let k = 0; k < n; k++) {
        const a = Math.random() * Math.PI * 2;
        spawn(glow, p.x + Math.cos(a) * radius * Math.random(), p.y + rnd(0.3), p.z + Math.sin(a) * radius * Math.random(),
          Math.cos(a) * 1.6, 1.5 + Math.random() * 2, Math.sin(a) * 1.6,
          { life: 0.7, size: 0.2, grow: 0, alpha: 1.8, gravity: -0.5, drag: 2.5, color, vary: 0.1 });
      }
    },
    // water splash: drops thrown up that fall back, plus white foam
    splash(p, n = 30) {
      for (let k = 0; k < n; k++) {
        const a = Math.random() * Math.PI * 2, sp = 1 + Math.random() * 3;
        spawn(soft, p.x, p.y, p.z, Math.cos(a) * sp, 4 + Math.random() * 5, Math.sin(a) * sp,
          { life: 0.9, size: 0.14, grow: 0.08, alpha: 0.85, gravity: 16, drag: 0.5, color: 0xdff6ff, vary: 0.05 });
      }
      for (let k = 0; k < 14; k++) {
        const a = Math.random() * Math.PI * 2;
        spawn(soft, p.x + Math.cos(a) * 0.4, p.y + 0.05, p.z + Math.sin(a) * 0.4, Math.cos(a) * 2, 0.2, Math.sin(a) * 2,
          { life: 1.2, size: 0.4, grow: 1.4, alpha: 0.6, drag: 3, color: 0xffffff });
      }
    },
    // a little glowing ember rising from a fire
    ember(p) {
      spawn(glow, p.x + rnd(0.1), p.y, p.z + rnd(0.1), rnd(0.25), 0.8 + Math.random() * 0.8, rnd(0.25),
        { life: 1.6, size: 0.06, grow: 0.02, alpha: 2, gravity: -0.2, drag: 0.6, wobble: 2.5, color: 0xff8a2a, vary: 0.1 });
    },
    // grey smoke (when Bolt gets hurt)
    smoke(p, n = 6, color = 0x55504a) {
      for (let k = 0; k < n; k++) {
        spawn(soft, p.x + rnd(0.2), p.y + rnd(0.2), p.z + rnd(0.2), rnd(0.4), 1 + Math.random(), rnd(0.4),
          { life: 1.1, size: 0.3, grow: 1.1, alpha: 0.45, gravity: -0.3, drag: 1.5, color, vary: 0.05 });
      }
    },
    // a glowing streak behind Bolt (dash)
    trail(p, color = 0xffc070) {
      spawn(glow, p.x + rnd(0.15), p.y + rnd(0.15), p.z + rnd(0.15), 0, 0, 0,
        { life: 0.3, size: 0.32, grow: 0.05, alpha: 0.7, color });
    },
    // shop trails behind Bolt while he runs. t = time (for the rainbow colors)
    shopTrail(p, kind, t) {
      if (kind === 'sparkle') {
        spawn(glow, p.x + rnd(0.3), p.y + rnd(0.3), p.z + rnd(0.3), rnd(0.3), 0.5, rnd(0.3),
          { life: 0.6, size: 0.12, grow: 0, alpha: 1.6, gravity: -0.3, drag: 1, color: 0xffd35a, vary: 0.15 });
      } else if (kind === 'leaves') {
        spawn(soft, p.x + rnd(0.3), p.y + 0.3 + rnd(0.3), p.z + rnd(0.3), rnd(0.6), 0.6, rnd(0.6),
          { life: 1.4, size: 0.13, grow: 0.1, alpha: 0.95, gravity: 1.2, drag: 2, wobble: 3, color: [0x5aa83a, 0x8ac040, 0xd8a030][Math.floor(Math.random() * 3)], vary: 0.1 });
      } else if (kind === 'bubbles') {
        spawn(soft, p.x + rnd(0.3), p.y + rnd(0.3), p.z + rnd(0.3), rnd(0.2), 0.9, rnd(0.2),
          { life: 1.3, size: 0.12, grow: 0.22, alpha: 0.45, gravity: -0.4, drag: 1.5, wobble: 1.5, color: 0xcff6ff });
      } else if (kind === 'fire') {
        spawn(glow, p.x + rnd(0.2), p.y - 0.2 + rnd(0.2), p.z + rnd(0.2), rnd(0.3), 1.4, rnd(0.3),
          { life: 0.5, size: 0.3, grow: 0.05, alpha: 1.3, gravity: -1, drag: 2, color: Math.random() < 0.5 ? 0xff7a1a : 0xffc040, vary: 0.1 });
      } else if (kind === 'snow') {
        spawn(soft, p.x + rnd(0.4), p.y + 0.2 + rnd(0.3), p.z + rnd(0.4), rnd(0.3), 0.3, rnd(0.3),
          { life: 1.5, size: 0.08, grow: 0.02, alpha: 0.95, gravity: 0.6, drag: 2, wobble: 2, color: 0xffffff });
      } else if (kind === 'confetti') {
        spawn(soft, p.x + rnd(0.3), p.y + 0.2 + rnd(0.3), p.z + rnd(0.3), rnd(1.5), 1.5, rnd(1.5),
          { life: 1.2, size: 0.08, grow: 0, alpha: 1, gravity: 3, drag: 2.5, wobble: 2.5, color: [0xff4a6a, 0x4ab0ff, 0xffd34d, 0x5ae07a, 0xc070ff][Math.floor(Math.random() * 5)] });
      } else if (kind === 'stars') {
        spawn(glow, p.x + rnd(0.5), p.y + rnd(0.5), p.z + rnd(0.5), rnd(0.2), 0.2, rnd(0.2),
          { life: 0.9, size: 0.14, grow: 0, alpha: 1.6, drag: 1, color: [0xfff3a0, 0xa0e8ff, 0xffc0f0][Math.floor(Math.random() * 3)] });
      } else if (kind === 'lightning') {
        spawn(glow, p.x + rnd(0.35), p.y + rnd(0.5), p.z + rnd(0.35), rnd(3), rnd(3), rnd(3),
          { life: 0.22, size: 0.1, grow: 0, alpha: 2, drag: 6, color: Math.random() < 0.6 ? 0x9fe4ff : 0xffffff });
      } else if (kind === 'rainbow') {
        c.setHSL((t * 0.6) % 1, 0.9, 0.55);
        spawn(glow, p.x + rnd(0.12), p.y + rnd(0.12), p.z + rnd(0.12), 0, 0, 0,
          { life: 0.8, size: 0.34, grow: 0.15, alpha: 1.0, color: c.getHex() });
      }
    },
    // a fast white streak of wind blowing in direction dir
    gust(p, dir, strong) {
      spawn(soft, p.x, p.y, p.z, dir.x * (strong ? 12 : 6), 0, dir.z * (strong ? 12 : 6),
        { life: 0.6, size: 0.1, grow: 0.06, alpha: strong ? 0.6 : 0.35, drag: 0.3, wobble: 1, color: 0xffffff });
    },
    // a tiny speck floating in the air (dust in torchlight, pollen in the sun)
    mote(p, color, glows = false) {
      spawn(glows ? glow : soft, p.x, p.y, p.z, rnd(0.15), rnd(0.08), rnd(0.15),
        { life: 5, size: 0.045, grow: 0.045, alpha: glows ? 0.9 : 0.55, wobble: 0.6, color });
    },
  };

  // ---------- Move every particle each frame ----------
  let time = 0;
  fx.update = (dt, camera, renderer, fog) => {
    time += dt;
    const h = renderer.getDrawingBufferSize(new THREE.Vector2()).y;
    const scale = h / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2));
    for (const layer of [soft, glow]) {
      const s = layer.sim;
      layer.mat.uniforms.uScale.value = scale;
      if (fog) {
        layer.mat.uniforms.fogColor.value.copy(fog.color);
        layer.mat.uniforms.fogNear.value = fog.near;
        layer.mat.uniforms.fogFar.value = fog.far;
      }
      for (let i = 0; i < MAX; i++) {
        if (s.life[i] <= 0) { if (layer.alpha[i] !== 0) { layer.alpha[i] = 0; layer.size[i] = 0; } continue; }
        s.life[i] -= dt;
        const k = 1 - Math.max(0, s.life[i]) / s.max[i];     // 0 = just born … 1 = gone
        const dr = Math.exp(-s.drag[i] * dt);
        s.vel[i * 3] *= dr; s.vel[i * 3 + 2] *= dr;
        s.vel[i * 3 + 1] = s.vel[i * 3 + 1] * dr - s.grav[i] * dt;
        let wx = 0, wz = 0;
        if (s.wob[i]) { wx = Math.sin(time * 2.3 + i) * s.wob[i] * dt * 0.3; wz = Math.cos(time * 1.9 + i * 1.3) * s.wob[i] * dt * 0.3; }
        layer.pos[i * 3] += s.vel[i * 3] * dt + wx;
        layer.pos[i * 3 + 1] += s.vel[i * 3 + 1] * dt;
        layer.pos[i * 3 + 2] += s.vel[i * 3 + 2] * dt + wz;
        layer.size[i] = s.s0[i] + (s.s1[i] - s.s0[i]) * k;
        // fade in quickly, fade out slowly
        layer.alpha[i] = s.a0[i] * Math.min(1, k * 8) * (1 - k * k);
      }
      layer.geo.attributes.position.needsUpdate = true;
      layer.geo.attributes.aColor.needsUpdate = true;
      layer.geo.attributes.aSize.needsUpdate = true;
      layer.geo.attributes.aAlpha.needsUpdate = true;
    }
  };
  fx.clear = () => { for (const layer of [soft, glow]) layer.sim.life.fill(0); };
  return fx;
}
