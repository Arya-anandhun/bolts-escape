// People (Lina and Grandpa): a real little skeleton (hips, knees, ankles, shoulders, elbows, neck)
// so they truly walk instead of sliding, plus faces that blink, look around, smile, talk and cry.
//
//   const p = makePerson({...})
//   p.animate(t, mode, dt, speed)   mode: idle | walk | run | wave | point | talk | hug | cheer | cry
//   p.setFace(face)                 face: smile | happy | sad | surprised | talk | cry | neutral
//   p.lookAt(worldPos or null)      turn the head toward something (like Bolt)
import * as THREE from 'three';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const lerp = (a, b, k) => a + (b - a) * k;
const mat = (c, r = 0.7, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, ...o });

// what each face looks like: brow = how high the eyebrows are, browTilt (+ = worried/sad),
// mouth = smile (+) or frown (-), open = how open the mouth is, squint = lower lids up (happy eyes)
const FACES = {
  neutral: { brow: 0, browTilt: 0, mouth: 0.2, open: 0, squint: 0 },
  smile: { brow: 0.005, browTilt: 0, mouth: 0.8, open: 0.05, squint: 0.25 },
  happy: { brow: 0.012, browTilt: 0, mouth: 1, open: 0.45, squint: 0.55 },
  sad: { brow: 0.004, browTilt: 0.45, mouth: -0.7, open: 0, squint: 0.1 },
  surprised: { brow: 0.03, browTilt: -0.1, mouth: 0, open: 0.9, squint: 0 },
  talk: { brow: 0.006, browTilt: 0, mouth: 0.5, open: 0.3, squint: 0.15 },
  cry: { brow: 0.008, browTilt: 0.5, mouth: 0.7, open: 0.35, squint: 0.6 },   // happy tears
};

export function makePerson(o) {
  const H = o.height ?? 1.5;            // how tall
  const k = H / 1.5;
  const g = new THREE.Group();          // stands at the feet
  const rig = new THREE.Group();        // bobs and leans as they walk
  g.add(rig);
  const add = (geo, m, x, y, z, parent) => {
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };
  const skin = mat(o.skin, 0.55);
  const legLen = 0.68 * k;              // hip to sole

  // ---- Legs: hip → thigh → knee → shin → ankle → shoe ----
  const pelvis = new THREE.Group();
  pelvis.position.y = legLen;
  rig.add(pelvis);
  add(new THREE.SphereGeometry(0.14 * k * (o.wide ?? 1), 14, 10), o.pantsMat, 0, 0, 0, pelvis).scale.set(1.15, 0.7, 0.85);
  const legs = [-1, 1].map((s) => {
    const hip = new THREE.Group();
    hip.position.set(s * 0.085 * k * (o.wide ?? 1), 0, 0);
    pelvis.add(hip);
    const thighL = 0.33 * k, shinL = 0.3 * k;
    add(new THREE.CylinderGeometry(0.068 * k, 0.058 * k, thighL, 10), o.pantsMat, 0, -thighL / 2, 0, hip);
    const knee = new THREE.Group();
    knee.position.y = -thighL;
    hip.add(knee);
    add(new THREE.SphereGeometry(0.058 * k, 10, 8), o.pantsMat, 0, 0, 0, knee);
    add(new THREE.CylinderGeometry(0.056 * k, 0.045 * k, shinL, 10), o.shinMat ?? o.pantsMat, 0, -shinL / 2, 0, knee);
    const ankle = new THREE.Group();
    ankle.position.y = -shinL;
    knee.add(ankle);
    const shoe = add(new THREE.BoxGeometry(0.11 * k, 0.07 * k, 0.21 * k), o.shoeMat, 0, -0.02 * k, 0.04 * k, ankle);
    shoe.geometry.translate(0, 0, 0);
    add(new THREE.BoxGeometry(0.115 * k, 0.02 * k, 0.22 * k), mat(0x1a1410, 0.9), 0, -0.055 * k, 0.04 * k, ankle);   // sole
    return { hip, knee, ankle, s };
  });

  // ---- Body ----
  const spine = new THREE.Group();
  spine.position.y = legLen;
  rig.add(spine);
  const torsoH = 0.5 * k;
  const torso = add(new THREE.CylinderGeometry(0.17 * k * (o.wide ?? 1), 0.15 * k * (o.wide ?? 1), torsoH, 14), o.shirtMat, 0, torsoH / 2, 0, spine);
  torso.scale.z = 0.8;
  if (o.outfit) o.outfit(spine, add, k, torsoH);
  const chest = new THREE.Group();       // breathing moves this
  chest.position.y = torsoH;
  spine.add(chest);

  // ---- Arms: shoulder → upper arm → elbow → forearm → hand ----
  const arms = [-1, 1].map((s) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(s * 0.19 * k * (o.wide ?? 1), -0.04 * k, 0);
    chest.add(shoulder);
    add(new THREE.SphereGeometry(0.06 * k, 10, 8), o.sleeveMat ?? o.shirtMat, 0, 0, 0, shoulder);
    const upL = 0.24 * k, foreL = 0.22 * k;
    add(new THREE.CylinderGeometry(0.05 * k, 0.045 * k, upL, 8), o.sleeveMat ?? o.shirtMat, 0, -upL / 2, 0, shoulder);
    const elbow = new THREE.Group();
    elbow.position.y = -upL;
    shoulder.add(elbow);
    add(new THREE.SphereGeometry(0.045 * k, 8, 6), o.sleeveMat ?? o.shirtMat, 0, 0, 0, elbow);
    add(new THREE.CylinderGeometry(0.043 * k, 0.036 * k, foreL, 8), o.forearmMat ?? skin, 0, -foreL / 2, 0, elbow);
    const hand = new THREE.Group();
    hand.position.y = -foreL;
    elbow.add(hand);
    add(new THREE.SphereGeometry(0.05 * k, 10, 8), skin, 0, -0.03 * k, 0, hand).scale.set(0.9, 1.1, 0.7);
    add(new THREE.SphereGeometry(0.02 * k, 6, 5), skin, s * -0.04 * k, -0.02 * k, 0.02 * k, hand);   // thumb
    shoulder.rotation.z = s * 0.08;
    return { shoulder, elbow, hand, s };
  });

  // ---- Head and face ----
  const neck = new THREE.Group();
  neck.position.y = 0.02 * k;
  chest.add(neck);
  add(new THREE.CylinderGeometry(0.05 * k, 0.055 * k, 0.09 * k, 10), skin, 0, 0.04 * k, 0, neck);
  const head = new THREE.Group();
  head.position.y = 0.2 * k;
  neck.add(head);
  const R = 0.17 * k * (o.headScale ?? 1);            // head size
  const skull = add(new THREE.SphereGeometry(R, 28, 22), skin, 0, 0, 0, head);
  skull.scale.set(0.92, 1.05, 0.98);
  add(new THREE.SphereGeometry(R * 0.55, 16, 12), skin, 0, -R * 0.5, R * 0.28, head).scale.set(1, 0.8, 0.9);   // jaw and chin
  for (const s of [-1, 1]) add(new THREE.SphereGeometry(R * 0.2, 10, 8), skin, s * R * 0.9, 0, 0, head).scale.set(0.5, 1, 0.8);  // ears
  const nose = add(new THREE.SphereGeometry(R * (o.noseSize ?? 0.14), 10, 8), skin, 0, -R * 0.12, R * 0.97, head);
  nose.scale.set(0.85, 1, 1.2);

  // eyes: white, colored iris, black pupil, a tiny shine, and skin eyelids that blink
  const eyeY = R * 0.12, eyeX = R * 0.36, eyeZ = R * 0.83;
  const white = mat(0xf8f6f0, 0.25), irisM = mat(o.eyeColor ?? 0x5a3a20, 0.3), pupilM = mat(0x050505, 0.2);
  const shine = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const eyes = [-1, 1].map((s) => {
    const eye = new THREE.Group();
    eye.position.set(s * eyeX, eyeY, eyeZ);
    head.add(eye);
    const ball = add(new THREE.SphereGeometry(R * 0.17, 14, 12), white, 0, 0, 0, eye);
    ball.scale.set(1, 0.95, 0.55);
    const iris = add(new THREE.CircleGeometry(R * 0.1, 18), irisM, 0, 0, R * 0.095, eye);
    add(new THREE.CircleGeometry(R * 0.05, 14), pupilM, 0, 0, R * 0.097, eye);
    add(new THREE.CircleGeometry(R * 0.022, 8), shine, R * 0.03, R * 0.035, R * 0.099, eye);
    void iris;
    const lidMat = o.lidMat ?? skin;
    const upper = add(new THREE.SphereGeometry(R * 0.19, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), lidMat, 0, 0, 0, eye);
    upper.scale.set(1, 1, 0.62);
    const lower = add(new THREE.SphereGeometry(R * 0.19, 14, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), lidMat, 0, 0, 0, eye);
    lower.scale.set(1, 1, 0.62);
    return { eye, upper, lower, s };
  });
  // eyebrows
  const browM = o.browMat ?? mat(0x3a2414, 0.9);
  const brows = [-1, 1].map((s) => {
    const b = add(new THREE.BoxGeometry(R * 0.34, R * (o.browThick ?? 0.07), R * 0.07), browM, s * eyeX, eyeY + R * 0.27, eyeZ + R * 0.04, head);
    return { b, s, y: eyeY + R * 0.27 };
  });
  // mouth: a dark opening that grows when talking, and lips that curve into a smile or frown
  const mouth = new THREE.Group();
  mouth.position.set(0, -R * 0.42, R * 0.86);
  head.add(mouth);
  const lipM = o.lipMat ?? mat(0xb86a60, 0.5);
  const inside = add(new THREE.SphereGeometry(R * 0.15, 14, 10), mat(0x3a1414, 0.9), 0, 0, -R * 0.02, mouth);
  inside.scale.set(1, 0.05, 0.4);
  const lipCurve = (bend) => {
    const pts = [];
    for (let i = 0; i <= 8; i++) { const x = (i / 8 - 0.5) * R * 0.42; pts.push(V(x, bend * (x * x) / (R * 0.21), 0)); }
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 10, R * 0.022, 5);
  };
  const smiles = [-1, -0.5, 0, 0.5, 1].map((b) => {
    const m = add(lipCurve(b * 0.9), lipM, 0, 0, 0, mouth);
    m.visible = false;
    return { m, b };
  });
  // happy tears (only show when crying)
  const tearM = new THREE.MeshStandardMaterial({ color: 0xbfe8ff, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.85, emissive: 0x2a6a9a, emissiveIntensity: 0.4 });
  const tears = [];
  for (let i = 0; i < 4; i++) {
    const s = i % 2 ? 1 : -1;
    const tr = add(new THREE.SphereGeometry(R * 0.045, 8, 6), tearM, s * eyeX, eyeY - R * 0.16, eyeZ + R * 0.06, head);
    tr.scale.y = 1.4;
    tr.visible = false;
    tears.push({ m: tr, s, life: i * 0.45 });
  }
  if (o.hair) o.hair(head, add, R);
  if (o.extras) o.extras({ head, arms, legs, spine, chest, add, R, k });

  // ---- State ----
  const f = { ...FACES.smile };
  let face = o.face ?? 'smile', blink = 1.5 + Math.random() * 2, blinkT = 0, phase = 0, lastT = 0;
  let lookTarget = null, headYaw = 0, headPitch = 0, talkT = 0;
  const wp = new THREE.Vector3(), q = new THREE.Quaternion();

  const p = {
    group: g, head, arms: arms.map((a) => a.shoulder), legs: legs.map((l) => l.hip), rig, spine, chest,
    joints: { arms, legs },
    setFace(name) { if (FACES[name]) face = name; },
    get face() { return face; },
    lookAt(pos) { lookTarget = pos ? pos.clone() : null; },

    animate(t, mode = 'idle', dt, speed) {
      if (dt === undefined) { dt = Math.min(0.1, Math.max(0, t - lastT)); }
      lastT = t;
      const walking = mode === 'walk' || mode === 'run';
      // ---- legs: a proper walk cycle (the faster they go, the quicker the steps) ----
      const sp = speed ?? (mode === 'run' ? 4.5 : mode === 'walk' ? 1.6 : 0);
      if (walking) phase += dt * (mode === 'run' ? 5.5 : 4.6) * Math.max(0.6, Math.min(2.6, sp / (o.stride ?? 1.2)));
      const swing = walking ? (mode === 'run' ? 0.85 : 0.5) * (o.stepScale ?? 1) : 0;
      legs.forEach((l, i) => {
        const ph = phase + (i ? Math.PI : 0);
        const target = Math.sin(ph) * swing;
        l.hip.rotation.x = lerp(l.hip.rotation.x, -target, Math.min(1, dt * 14));
        // the knee bends while that leg swings forward, then straightens to land
        const bend = walking ? Math.max(0, Math.cos(ph)) * (mode === 'run' ? 1.4 : 0.85) * (o.stepScale ?? 1) : (o.kneeBend ?? 0);
        l.knee.rotation.x = lerp(l.knee.rotation.x, bend, Math.min(1, dt * 14));
        l.ankle.rotation.x = -l.hip.rotation.x * 0.5 - l.knee.rotation.x * 0.4;
      });
      // body bobs up and down with each step, and leans forward when running
      const bob = walking ? Math.abs(Math.sin(phase)) * (mode === 'run' ? 0.06 : 0.03) * k : 0;
      const breathe = Math.sin(t * 1.6) * 0.006;
      rig.position.y = lerp(rig.position.y, bob - (walking ? 0.02 * k : 0), Math.min(1, dt * 12));
      spine.rotation.x = lerp(spine.rotation.x, (o.stoop ?? 0) + (mode === 'run' ? 0.2 : walking ? 0.05 : 0) + (mode === 'hug' ? 0.15 : 0), Math.min(1, dt * 6));
      spine.rotation.z = walking ? Math.sin(phase) * 0.03 : Math.sin(t * 0.5) * 0.012;   // shift weight from foot to foot
      chest.scale.set(1 + breathe, 1 + breathe * 1.5, 1 + breathe);
      if (mode === 'cheer' || mode === 'jump') rig.position.y += Math.max(0, Math.sin(t * 7)) * 0.16 * k;
      if (mode === 'cry') spine.rotation.x += Math.sin(t * 9) * 0.015;               // shoulders shake a little

      // ---- arms ----
      const armK = Math.min(1, dt * 9);
      arms.forEach((a, i) => {
        let x = 0, z = a.s * 0.08, ex = -0.15;
        if (walking) { x = Math.sin(phase + (i ? 0 : Math.PI)) * (mode === 'run' ? 0.9 : 0.45); ex = mode === 'run' ? -1.3 : -0.35; }
        else { x = Math.sin(t * 1.1 + i) * 0.03; }
        if (mode === 'wave' && i === 1) { x = -0.3; z = 2.5 + Math.sin(t * 8) * 0.12; ex = -0.4 + Math.sin(t * 8) * 0.35; }
        if (mode === 'point' && i === 0) { x = -1.45; z = -0.15; ex = 0; }
        if (mode === 'talk') { if (i === 1) { x = -0.6 + Math.sin(t * 2.3) * 0.15; ex = -1.1 + Math.sin(t * 3.1) * 0.2; } }
        if (mode === 'hug') { x = -1.25; z = a.s * -0.35; ex = -0.9; }
        if (mode === 'cheer') { x = -0.3; z = a.s * 2.7 + Math.sin(t * 7 + i) * 0.1; ex = -0.2; }
        if (mode === 'cry' && i === 1) { x = -1.6; z = 0.5; ex = -2.0; }                 // wiping a happy tear
        if (o.holdStick && i === 1 && mode !== 'wave' && mode !== 'cheer') { x = walking ? -0.25 + Math.sin(phase) * 0.18 : -0.25; z = 0.12; ex = -0.4; }
        a.shoulder.rotation.x = lerp(a.shoulder.rotation.x, x, armK);
        a.shoulder.rotation.z = lerp(a.shoulder.rotation.z, z, armK);
        a.elbow.rotation.x = lerp(a.elbow.rotation.x, ex, armK);
      });

      // ---- face ----
      const want = FACES[mode === 'talk' ? 'talk' : mode === 'cry' ? 'cry' : face] ?? FACES.smile;
      const fk = Math.min(1, dt * 8);
      for (const key in want) f[key] = lerp(f[key], want[key], fk);
      let open = f.open;
      if (mode === 'talk' || face === 'talk') { talkT += dt; open = 0.15 + Math.abs(Math.sin(talkT * 11) * Math.sin(talkT * 4.3)) * 0.55; }
      inside.scale.y = 0.05 + open * 0.75;
      inside.visible = open > 0.06;
      // pick the lip curve closest to the smile amount
      let best = smiles[0];
      for (const sm of smiles) if (Math.abs(sm.b - f.mouth) < Math.abs(best.b - f.mouth)) best = sm;
      for (const sm of smiles) sm.m.visible = sm === best;
      best.m.position.y = open > 0.06 ? R * 0.02 + open * R * 0.04 : 0;
      for (const b of brows) {
        b.b.position.y = b.y + f.brow * k;
        b.b.rotation.z = b.s * -f.browTilt * 0.6;
      }
      // blinking: every few seconds, both eyes, quickly
      blink -= dt;
      if (blink < 0) { blinkT = 0.13; blink = 2 + Math.random() * 3.5; }
      blinkT = Math.max(0, blinkT - dt);
      const shut = blinkT > 0 ? Math.sin((blinkT / 0.13) * Math.PI) : 0;
      for (const e of eyes) {
        // the top lid comes down to blink (and a bit when sad); the bottom lid comes up when smiling
        e.upper.rotation.x = lerp(-1.2, 0.15, Math.max(shut, f.browTilt * 0.35 + (o.sleepyLids ?? 0)));
        e.lower.rotation.x = lerp(1.1, -0.1, Math.max(shut * 0.3, f.squint * 0.55));
      }
      // tears roll down the cheeks when crying (happy tears!)
      const crying = mode === 'cry' || face === 'cry';
      for (const tr of tears) {
        tr.m.visible = crying;
        if (!crying) continue;
        tr.life = (tr.life + dt * 0.55) % 1;
        tr.m.position.y = eyeY - R * 0.16 - tr.life * R * 0.6;
        tr.m.position.z = eyeZ + R * 0.06 - tr.life * R * 0.08;
        tr.m.scale.setScalar(R ? 1 - tr.life * 0.4 : 1);
      }

      // ---- head: looks at a target (or glances around), nods while talking ----
      let wantYaw = Math.sin(t * 0.45) * 0.18, wantPitch = Math.sin(t * 0.7) * 0.04;
      if (lookTarget) {
        head.getWorldPosition(wp);
        g.getWorldQuaternion(q);
        const d = lookTarget.clone().sub(wp).applyQuaternion(q.invert());
        wantYaw = Math.max(-1.1, Math.min(1.1, Math.atan2(d.x, d.z)));
        wantPitch = Math.max(-0.5, Math.min(0.5, -Math.atan2(d.y, Math.hypot(d.x, d.z))));
      }
      if (mode === 'talk') wantPitch += Math.sin(t * 5) * 0.05;
      if (mode === 'cry') wantPitch += 0.15;
      if (face === 'sad') wantPitch += 0.2;
      headYaw = lerp(headYaw, wantYaw, Math.min(1, dt * 4));
      headPitch = lerp(headPitch, wantPitch, Math.min(1, dt * 4));
      head.rotation.set(headPitch, headYaw, Math.sin(t * 1.2) * 0.03);
      // eyes look the same way a little more (people move their eyes before their heads)
      for (const e of eyes) { e.eye.rotation.y = (wantYaw - headYaw) * 0.6; e.eye.rotation.x = (wantPitch - headPitch) * 0.5; }

      o.onAnimate?.({ t, mode, phase, walking, dt });
    },
  };
  return p;
}
