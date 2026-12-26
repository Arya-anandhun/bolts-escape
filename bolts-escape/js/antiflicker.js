// Flickering ("z-fighting") happens when two surfaces sit in exactly the same place:
// the graphics card can't decide which one is in front, so they shimmer and fight.
// After a level is built, this finds boxes whose faces line up exactly and nudges the smaller
// one out by a few millimetres. You can't see the move, but the flicker is gone.
// (Bolt walks on the level's invisible "solids", not on these pictures, so the gameplay doesn't change.)
import * as THREE from 'three';

const NUDGE = 0.01;   // 1 cm (still too small to see, but enough to stay steady far from the camera)

export function fixFlicker(root) {
  // a few passes: where 3 or more surfaces stack up, each pass pulls them a little further apart
  let total = 0;
  for (let pass = 1; pass <= 7; pass++) {
    const n = onePass(root, NUDGE * pass);
    total += n;
    if (!n) break;
  }
  return total;
}

function onePass(root, nudge) {
  root.updateMatrixWorld(true);
  const boxes = [];
  root.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh) return;
    const t = o.geometry.type;
    if (t !== 'BoxGeometry' && t !== 'PlaneGeometry') return;
    o.geometry.computeBoundingBox();
    boxes.push({ o, b: o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld), moved: new THREE.Vector3() });
  });
  const eps = 0.004;
  let fixed = 0;
  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      const A = boxes[i].b, B = boxes[j].b;
      const ox = Math.min(A.max.x, B.max.x) - Math.max(A.min.x, B.min.x);
      const oy = Math.min(A.max.y, B.max.y) - Math.max(A.min.y, B.min.y);
      const oz = Math.min(A.max.z, B.max.z) - Math.max(A.min.z, B.min.z);
      if (ox < 0.02 || oz < 0.02 || oy < -0.01) continue;
      const area = (b) => (b.max.x - b.min.x) * (b.max.z - b.min.z);
      // the smaller box is the one that moves (a step on a big floor, a trim on a wall…)
      const small = area(A) < area(B) ? boxes[i] : boxes[j];
      const other = small === boxes[i] ? B : A;
      const s = small.b;
      const push = new THREE.Vector3();
      if (Math.abs(A.max.y - B.max.y) < eps) push.y = nudge;                        // same top
      else if (Math.abs(A.min.y - B.min.y) < eps && oy > 0.02) push.y = -nudge;     // same bottom
      if (oy > 0.02) {
        if (Math.abs(s.max.x - other.max.x) < eps) push.x = nudge;
        else if (Math.abs(s.min.x - other.min.x) < eps) push.x = -nudge;
        if (Math.abs(s.max.z - other.max.z) < eps) push.z = nudge;
        else if (Math.abs(s.min.z - other.min.z) < eps) push.z = -nudge;
      }
      if (!push.lengthSq()) continue;
      // don't move the same box twice in the same direction
      for (const ax of ['x', 'y', 'z']) if (small.moved[ax] && Math.sign(small.moved[ax]) === Math.sign(push[ax])) push[ax] = 0;
      if (!push.lengthSq()) continue;
      small.moved.add(push);
      const o = small.o;
      const wp = o.getWorldPosition(new THREE.Vector3()).add(push);
      o.position.copy(o.parent.worldToLocal(wp));
      o.updateMatrixWorld(true);
      s.translate(push);
      fixed++;
    }
  }
  return fixed;
}
