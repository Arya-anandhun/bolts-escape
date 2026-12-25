// The robot tester: a pretend player that tries jumps by itself, to check every jump in a level can be made.
// Use it in the browser console while a level is loaded:
//   const r = await import('/tests/robot.js');
//   r.jump([0, 4, -84], [0, 4, -88])                    → 'OK 12 ways…' or 'FAIL'
//   r.jump(from, to, { dbl: 0.3 })                       double jump 0.3 s after the jump
//   r.jump(from, to, { dash: 0.3 })                      dash 0.3 s after the jump
//   r.jump(from, to, { offsets: 10, period: 5.7 })       try 10 start times across a moving platform's loop
// It counts a jump as OK when Bolt lands on the platform at `to` without falling or getting hurt.
import * as THREE from 'three';
import { Player } from '../js/player.js';

const V = (a) => new THREE.Vector3(a[0], a[1], a[2]);

function solidAt(w, p) {
  const mv = w.movers.find((m) => Math.abs(m.base.x - p.x) < 0.3 && Math.abs(m.base.z - p.z) < 0.3 && Math.abs(m.base.y - p.y) < 0.3);
  if (mv) return mv.solid;
  return w.solids.find((s) => p.x >= s.min.x && p.x <= s.max.x && p.z >= s.min.z && p.z <= s.max.z && Math.abs(s.max.y - p.y) < 0.3);
}

export function jump(fromA, toA, o = {}) {
  const w = window.game.world;
  const from = V(fromA), to = V(toA);
  const dt = 1 / 60;
  const n = typeof o.offsets === 'number' ? o.offsets : 1;
  const offsets = Array.from({ length: n }, (_, i) => (i * (o.period ?? 0)) / n);
  const results = [];
  const startSolid0 = solidAt(w, from), target0 = solidAt(w, to);
  if (!target0) return 'no platform at ' + toA;
  if (!startSolid0) return 'no platform at ' + fromA;
  for (const t0 of offsets) {
    for (let jd = 0; jd <= (o.maxDelay ?? 1); jd += 0.05) {
      const p = new Player(from.clone());
      p.moves = { dash: true, pound: true, slide: true, wall: true };
      let t = t0;
      w.update(0, t, p);
      const start = startSolid0, target = target0;
      // on a moving platform, start in its middle (wherever it has moved to); otherwise start at `from`
      const moving = w.movers.some((m) => m.solid === start);
      if (moving) p.pos.set((start.min.x + start.max.x) / 2, start.max.y, (start.min.z + start.max.z) / 2);
      else p.pos.set(from.x, start.max.y, from.z);
      const jumps = [jd, ...(o.dbl != null ? [jd + o.dbl] : [])];
      let dashAt = o.dash != null ? jd + o.dash : -1, el = 0, ok = false, hurt = false;
      const input = {
        jumpHeld: true,
        move() {
          const cx = (target.min.x + target.max.x) / 2, cz = (target.min.z + target.max.z) / 2;
          const dx = cx - p.pos.x, dz = cz - p.pos.z, l = Math.hypot(dx, dz);
          return l < 0.25 ? { x: 0, y: 0 } : { x: dx / l, y: -dz / l };
        },
        consumeJump() { if (jumps.length && el >= jumps[0]) { jumps.shift(); return true; } return false; },
        consumeDash() { if (dashAt >= 0 && el >= dashAt) { dashAt = -1; return true; } return false; },
        consumeAction() { return false; },
      };
      for (let i = 0; i < (o.maxT ?? 4) / dt; i++) {
        t += dt; el += dt;
        p.wind.x = p.wind.z = 0;
        w.update(dt, t, p);
        if (p.ground) p.pos.add(p.ground.delta);
        p.update(dt, input, 0, w.solids);
        if (o.hurts) for (const e of w.enemies) if (e.check(p) === 'hurt') hurt = true;
        // bouncy mushrooms launch Bolt up, just like in the game
        for (const e of w.enemies) if (e.power && e.check(p) === 'launch') { p.vel.y = e.power * (p.jumpMul ?? 1); p.onGround = false; p.coyote = 0; p.cut = true; p.canDouble = true; }
        if (p.pos.y < w.killY || hurt) break;
        if (p.onGround && p.ground === target && el > jd) { ok = true; break; }
      }
      if (ok) results.push(`${t0.toFixed(2)}/${jd.toFixed(2)}`);
    }
  }
  return results.length ? `OK ${results.length} ways (e.g. ${results.slice(0, 3).join(' ')})` : 'FAIL';
}

// Walk (or run and jump when told) along a straight line, checking for hurts. Used for paths with
// timed dangers: tries many start times and reports how many get through without a hit.
export function cross(fromA, toA, { tries = 12, period = 4, jumpWhen = null, maxT = 12 } = {}) {
  const w = window.game.world;
  const from = V(fromA), to = V(toA);
  const dt = 1 / 60;
  let good = 0;
  for (let k = 0; k < tries; k++) {
    const p = new Player(from.clone());
    p.moves = { dash: true, pound: true, slide: true, wall: true };
    let t = (k * period) / tries, jumpNow = false, ok = false;
    w.update(0, t, p);
    const input = {
      jumpHeld: true,
      move() { const dx = to.x - p.pos.x, dz = to.z - p.pos.z, l = Math.hypot(dx, dz); return l < 0.3 ? { x: 0, y: 0 } : { x: dx / l, y: -dz / l }; },
      consumeJump() { if (jumpNow) { jumpNow = false; return true; } return false; },
      consumeDash() { return false; }, consumeAction() { return false; },
    };
    for (let i = 0; i < maxT / dt; i++) {
      t += dt;
      p.wind.x = p.wind.z = 0;
      w.update(dt, t, p);
      if (p.ground) p.pos.add(p.ground.delta);
      if (jumpWhen && p.onGround && jumpWhen(p, w, t)) jumpNow = true;
      p.update(dt, input, 0, w.solids);
      let hit = false;
      for (const e of w.enemies) if (e.check(p) === 'hurt') hit = true;
      if (hit || p.pos.y < w.killY) break;
      if (Math.hypot(to.x - p.pos.x, to.z - p.pos.z) < 0.4) { ok = true; break; }
    }
    if (ok) good++;
  }
  return `${good}/${tries} got through`;
}
