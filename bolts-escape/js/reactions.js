// Little reactions that make the world feel alive while you play:
//  - enemies notice Bolt (a "!" pops up and they jump), and see stars when knocked out
//  - Bolt turns his head to watch the closest enemy, and gets a bit worried when it comes close
//  - Bolt wobbles and waves his arms when he stands right on the edge of a drop
//  - after a long time standing still Bolt gets sleepy, sits down and snores little "z"s
//  - people (Lina, Grandpa, Gizmo…) turn their heads to look at Bolt when he walks by
import * as THREE from 'three';

// a tiny picture drawn on a canvas, used as a sprite that always faces the camera
function iconTexture(draw) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  draw(c.getContext('2d'));
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
const BANG = iconTexture((g) => {
  g.fillStyle = '#ffd35a'; g.strokeStyle = '#3a2200'; g.lineWidth = 6;
  g.beginPath(); g.arc(32, 32, 26, 0, Math.PI * 2); g.fill(); g.stroke();
  g.fillStyle = '#3a2200'; g.font = 'bold 44px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('!', 32, 34);
});
const STAR = iconTexture((g) => {
  g.fillStyle = '#fff27a'; g.strokeStyle = '#a86a00'; g.lineWidth = 4;
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 12 : 28;
    g.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r);
  }
  g.closePath(); g.fill(); g.stroke();
});
const ZZZ = iconTexture((g) => {
  g.fillStyle = '#ffffff'; g.strokeStyle = '#2a3a60'; g.lineWidth = 5;
  g.font = 'bold 46px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.strokeText('z', 32, 34); g.fillText('z', 32, 34);
});
const sprite = (tex, size) => {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  s.scale.setScalar(size);
  return s;
};

const box = new THREE.Box3();
const tmpV = new THREE.Vector3(), tmpQ = new THREE.Quaternion(), tmpE = new THREE.Euler();

export function createReactions(scene) {
  const group = new THREE.Group();
  scene.add(group);
  let pops = [];       // "!" and "z" sprites flying up
  let dizzy = [];      // rings of stars spinning over knocked-out enemies
  let watched = new Map();   // enemy -> { seen, away, base, hop }
  let snore = 0;

  function clear() {
    for (const p of [...pops, ...dizzy]) group.remove(p.obj);
    pops = []; dizzy = [];
    watched = new Map();
  }

  function topOf(e) {
    box.setFromObject(e.mesh);
    if (box.isEmpty()) return null;
    return new THREE.Vector3((box.min.x + box.max.x) / 2, box.max.y, (box.min.z + box.max.z) / 2);
  }

  function popUp(tex, at, size, life, rise) {
    const s = sprite(tex, 0.01);
    s.position.copy(at);
    group.add(s);
    pops.push({ obj: s, t: 0, life, size, rise });
  }

  function starsOver(e, at) {
    const ring = new THREE.Group();
    for (let i = 0; i < 4; i++) {
      const s = sprite(STAR, 0.32);
      s.position.set(Math.cos((i / 4) * Math.PI * 2) * 0.45, 0, Math.sin((i / 4) * Math.PI * 2) * 0.45);
      ring.add(s);
    }
    ring.position.copy(at).y += 0.25;
    group.add(ring);
    dizzy.push({ obj: ring, t: 0, life: e.mesh.visible && e.down !== undefined ? 2.2 : 1.3 });
  }

  // is there floor under this spot (a little below Bolt's feet)?
  function floorAt(x, y, z, solids) {
    for (const s of solids) {
      if (x >= s.min.x && x <= s.max.x && z >= s.min.z && z <= s.max.z && s.max.y <= y + 0.1 && s.max.y > y - 1.2) return true;
    }
    return false;
  }

  function update(dt, t, { player, bolt, world, state, people = [], lowHearts = false }) {
    const playing = state === 'playing';
    let closest = null, closestD = 5.5;

    for (const e of world.enemies) {
      if (!e.mesh || e.alive === undefined || e.camFocus) continue;   // only creatures (not traps, not the boss)
      let w = watched.get(e);
      if (!w) { w = { seen: false, away: 99, alive: e.alive, hop: 0, base: e.mesh.scale.clone() }; watched.set(e, w); }
      // knocked out: stars spin round its head
      if (w.alive && !e.alive) {
        const at = topOf(e);
        if (at) starsOver(e, at);
        w.seen = false;
        if (w.hop > 0) { w.hop = 0; e.mesh.scale.copy(w.base); }
      }
      w.alive = e.alive;
      if (!e.alive || !e.mesh.visible) continue;
      const p = e.mesh.position;
      const d = Math.hypot(p.x - player.pos.x, p.z - player.pos.z);
      const dy = Math.abs(p.y - player.pos.y);
      if (d < closestD && dy < 3) { closestD = d; closest = e; }
      // it spots Bolt: "!" and a surprised little jump (squash and stretch)
      if (!w.seen && d < 6 && dy < 3 && playing) {
        w.seen = true;
        const at = topOf(e);
        if (at) popUp(BANG, at.add(new THREE.Vector3(0, 0.35, 0)), 0.55, 0.9, 0.5);
        w.base.copy(e.mesh.scale);
        w.hop = 0.45;
        if (closestD > 3) bolt.setMood('surprised', 0.6);
      }
      if (w.seen && d > 10) w.seen = false;   // forget Bolt when he's far away
      if (w.hop > 0) {
        w.hop -= dt;
        const k = Math.max(0, w.hop) / 0.45;
        const sq = 1 + Math.sin((1 - k) * Math.PI * 2) * 0.22 * k;   // stretch up, squash down, settle
        e.mesh.scale.set(w.base.x / Math.sqrt(sq), w.base.y * sq, w.base.z / Math.sqrt(sq));
        if (w.hop <= 0) e.mesh.scale.copy(w.base);
      }
    }

    // Bolt watches the closest enemy (head turns toward it), and looks worried when it's really close
    bolt.watch = null;
    if (closest && playing) {
      const p = closest.mesh.position;
      let a = Math.atan2(p.x - player.pos.x, p.z - player.pos.z) - player.facing;
      a = Math.atan2(Math.sin(a), Math.cos(a));
      if (Math.abs(a) < 1.9) bolt.watch = Math.max(-0.9, Math.min(0.9, a));
      if (closestD < 2.6 && bolt.mood === 'normal') bolt.setMood('scared', 0.5);
    }

    // Standing right on the edge of a drop: wobble!
    bolt.teeter = false;
    if (playing && player.onGround && Math.hypot(player.vel.x, player.vel.z) < 0.3 && !world.water) {
      const fx = Math.sin(player.facing), fz = Math.cos(player.facing);
      const under = floorAt(player.pos.x, player.pos.y, player.pos.z, world.solids);
      const ahead = floorAt(player.pos.x + fx * 0.5, player.pos.y, player.pos.z + fz * 0.5, world.solids);
      if (under && !ahead) bolt.teeter = true;
    }
    if (bolt.teeter && bolt.mood === 'normal') bolt.setMood('scared', 0.3);

    // Sleepy Bolt: after 14 s standing still his eyes get heavy, after 20 s he sits down and snores
    const idle = playing ? bolt.idle ?? 0 : 0;
    bolt.sleep = idle > 20 ? Math.min(1, (idle - 20) / 1.2) : 0;
    const wasSleepy = bolt.baseMood === 'sleepy';
    // only 1 heart left: Bolt looks worried until he's safe again
    bolt.baseMood = idle > 14 ? 'sleepy' : lowHearts ? 'sad' : null;
    if (wasSleepy && idle <= 14) bolt.setMood('surprised', 0.7);   // wakes up with a jump!
    if (bolt.sleep >= 1) {
      snore -= dt;
      if (snore <= 0) {
        snore = 1.1;
        popUp(ZZZ, new THREE.Vector3(player.pos.x + 0.25, player.pos.y + 1.2, player.pos.z), 0.35, 2.2, 1.0);
      }
    }

    // Helpers in the levels (Pip, Gran Willow…) turn their heads to watch Bolt
    for (const n of world.npcs ?? []) {
      if (!n.look?.parent) continue;
      const hp = n.look.getWorldPosition(tmpV);
      const d = Math.hypot(player.pos.x - hp.x, player.pos.z - hp.z);
      n.lookK = (n.lookK ?? 0) + ((d < 7 && playing ? 1 : 0) - (n.lookK ?? 0)) * Math.min(1, dt * 3);
      if (n.lookK < 0.01) continue;
      n.look.parent.getWorldQuaternion(tmpQ);
      const parentYaw = tmpE.setFromQuaternion(tmpQ, 'YXZ').y;
      let a = Math.atan2(player.pos.x - hp.x, player.pos.z - hp.z) - parentYaw;
      a = Math.atan2(Math.sin(a), Math.cos(a));
      a = Math.max(-1.2, Math.min(1.2, a));
      n.look.rotation.y += (a - n.look.rotation.y) * n.lookK;
    }

    // People turn to look at Bolt when he's near
    for (const person of people) {
      if (!person?.lookAt || !person.group?.visible) continue;
      const wp = person.group.getWorldPosition(new THREE.Vector3());
      const d = wp.distanceTo(player.pos);
      person.lookAt(d < 7 ? new THREE.Vector3(player.pos.x, player.pos.y + 0.7, player.pos.z) : null);
    }

    // animate the pop-ups and star rings
    pops = pops.filter((p) => {
      p.t += dt;
      const k = p.t / p.life;
      const grow = Math.min(1, p.t / 0.12);
      p.obj.scale.setScalar(p.size * (grow < 1 ? grow * 1.25 : 1 + Math.max(0, 0.25 - (p.t - 0.12) * 2)));
      p.obj.position.y += p.rise * dt;
      p.obj.material.opacity = k > 0.7 ? (1 - k) / 0.3 : 1;
      if (k >= 1) { group.remove(p.obj); p.obj.material.dispose(); return false; }
      return true;
    });
    dizzy = dizzy.filter((d) => {
      d.t += dt;
      d.obj.rotation.y = t * 6;
      d.obj.position.y += Math.sin(t * 5) * 0.003;
      for (const s of d.obj.children) s.material.opacity = Math.min(1, (d.life - d.t) * 3);
      if (d.t >= d.life) { group.remove(d.obj); return false; }
      return true;
    });
  }

  return { update, clear, get count() { return pops.length + dizzy.length; } };
}
