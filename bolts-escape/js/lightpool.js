// Lamps are expensive: every real light makes EVERY surface slower to draw.
// Some levels have 40+ torches and crystals with lights, which made the game laggy.
// So the level's lights are kept only as "spots" (hidden), and a small set of real lights
// (always the same number, so nothing has to be rebuilt) jumps to the lamps closest to Bolt each frame.
// Far-away lamps barely light anything you can see, so the picture looks almost the same.
import * as THREE from 'three';

export function createLightPool(scene, count = 6) {
  const pool = [];
  for (let i = 0; i < count; i++) {
    const l = new THREE.PointLight(0xffffff, 0, 10, 2);
    scene.add(l);
    pool.push(l);
  }
  let spots = [];
  const wp = new THREE.Vector3();

  // collect the lights inside a level (call after building it)
  function take(root) {
    spots = [];
    root.traverse((o) => {
      if (o.isPointLight && !o.userData.keepReal) {
        o.visible = false;          // hidden lights are skipped by the renderer, so they cost nothing
        spots.push({ light: o, d: 0, fade: 0 });
      }
    });
  }

  // is the lamp (or anything it hangs on) switched off?
  function hidden(o, root) {
    for (let p = o.parent; p && p !== root; p = p.parent) if (!p.visible) return true;
    return false;
  }

  function update(dt, focus, root) {
    if (!spots.length || !root?.visible) { for (const l of pool) l.intensity = 0; return; }
    for (const s of spots) {
      s.light.getWorldPosition(wp);
      s.d = wp.distanceTo(focus);
      s.on = s.light.intensity > 0 && !hidden(s.light, root);
    }
    const near = spots.filter((s) => s.on).sort((a, b) => a.d - b.d).slice(0, count);
    pool.forEach((l, i) => {
      const s = near[i];
      if (!s) { l.intensity = 0; return; }
      const src = s.light;
      src.getWorldPosition(l.position);
      l.color.copy(src.color);
      l.distance = src.distance;
      l.decay = src.decay;
      // the last lamp in the list fades in/out gently, so lamps don't pop on and off
      const edge = i === count - 1 && near.length >= count ? 0.5 : 1;
      l.intensity = src.intensity * edge;
    });
  }

  return { take, update, get spots() { return spots.length; } };
}
