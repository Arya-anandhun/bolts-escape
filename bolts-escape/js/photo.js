// Photo mode: freeze the game, fly the camera anywhere, pick a filter and a pose, and save a picture.
import * as THREE from 'three';

const FILTERS = [
  { name: 'None', css: '' },
  { name: 'Old Photo', css: 'sepia(0.75) contrast(1.05) brightness(1.05)' },
  { name: 'Black & White', css: 'grayscale(1) contrast(1.15)' },
  { name: 'Super Colors', css: 'saturate(1.7) contrast(1.1)' },
  { name: 'Dreamy', css: 'brightness(1.12) saturate(1.25) blur(0.6px)' },
  { name: 'Night', css: 'brightness(0.7) contrast(1.2) hue-rotate(190deg) saturate(0.8)' },
];
const POSES = ['Normal', 'Wave', 'Happy', 'Hide Bolt'];

export function createPhoto({ camera, canvas, input, bolt, player, sfx, onSnap, onExit }) {
  const bar = document.createElement('div');
  bar.id = 'photoBar';
  bar.className = 'hidden';
  bar.innerHTML = `
    <div class="photoTop">📷 <b>Photo mode</b> · Drag or Q/E: turn · W A S D: move · R/F: up/down · Scroll/pinch: zoom</div>
    <div class="photoBtns">
      <button class="photoSnap">📸 Take picture <small>(Enter)</small></button>
      <button class="small photoFilter">🎨 Filter: None <small>(G)</small></button>
      <button class="small photoPose">🤖 Pose: Normal <small>(B)</small></button>
      <button class="small photoExit">✖ Done <small>(Esc)</small></button>
    </div>
    <div class="photoSaved"></div>`;
  document.body.appendChild(bar);
  const flash = document.createElement('div');
  flash.id = 'photoFlash';
  document.body.appendChild(flash);

  let on = false, filter = 0, pose = 0, wantSnap = false, shots = 0;
  const target = new THREE.Vector3(), home = new THREE.Vector3();
  let yaw = 0, pitch = 0.25, dist = 5;

  let openedAt = 0;
  function open(camYaw) {
    on = true;
    openedAt = performance.now();
    home.set(player.pos.x, player.pos.y + 0.7, player.pos.z);
    target.copy(home);
    yaw = camYaw; pitch = 0.25; dist = 5;
    filter = 0; pose = 0;
    applyFilter(); applyPose();
    input.takeCamDelta(); input.takePitchDelta(); input.takeZoomDelta();
    bar.querySelector('.photoSaved').textContent = '';
    bar.classList.remove('hidden');
    document.body.classList.add('photoOn');
  }
  function close() {
    if (!on) return;
    on = false;
    filter = 0; pose = 0;
    applyFilter(); applyPose();
    bar.classList.add('hidden');
    document.body.classList.remove('photoOn');
    onExit();
  }

  function applyFilter() {
    canvas.style.filter = FILTERS[filter].css;
    bar.querySelector('.photoFilter').innerHTML = `🎨 Filter: ${FILTERS[filter].name} <small>(G)</small>`;
  }
  function applyPose() {
    const p = POSES[pose];
    player.waving = p === 'Wave';
    bolt.happy = p === 'Happy';
    bolt.group.visible = p !== 'Hide Bolt';
    bar.querySelector('.photoPose').innerHTML = `🤖 Pose: ${p} <small>(B)</small>`;
  }
  const nextFilter = () => { filter = (filter + 1) % FILTERS.length; applyFilter(); sfx.play('blip'); };
  const nextPose = () => { pose = (pose + 1) % POSES.length; applyPose(); sfx.play('blip'); };

  bar.querySelector('.photoSnap').addEventListener('click', () => { wantSnap = true; });
  bar.querySelector('.photoFilter').addEventListener('click', nextFilter);
  bar.querySelector('.photoPose').addEventListener('click', nextPose);
  bar.querySelector('.photoExit').addEventListener('click', close);
  addEventListener('keydown', (e) => {
    if (!on || e.repeat) return;
    if (e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); wantSnap = true; }
    if (e.code === 'KeyG') nextFilter();
    if (e.code === 'KeyB') nextPose();
    // (the same O press that opened photo mode must not close it straight away)
    if (e.code === 'Escape' || (e.code === 'KeyO' && performance.now() - openedAt > 250)) close();
  });

  const fwd = new THREE.Vector3(), right = new THREE.Vector3();
  function update(dt) {
    if (!on) return;
    // turn, tilt and zoom (keys, drag, trackpad)
    let turn = input.takeCamDelta();
    if (input.down.has('KeyQ')) turn += dt * 1.6;
    if (input.down.has('KeyE')) turn -= dt * 1.6;
    yaw += turn;
    pitch = Math.max(-0.6, Math.min(1.45, pitch + input.takePitchDelta()));
    dist = Math.max(1.2, Math.min(18, dist * (1 + input.takeZoomDelta())));
    // move the point the camera looks at
    fwd.set(-Math.sin(yaw), 0, -Math.cos(yaw));
    right.set(-fwd.z, 0, fwd.x);
    const sp = 5 * dt;
    const d = input.down;
    if (d.has('KeyW') || d.has('ArrowUp')) target.addScaledVector(fwd, sp);
    if (d.has('KeyS') || d.has('ArrowDown')) target.addScaledVector(fwd, -sp);
    if (d.has('KeyD') || d.has('ArrowRight')) target.addScaledVector(right, sp);
    if (d.has('KeyA') || d.has('ArrowLeft')) target.addScaledVector(right, -sp);
    if (d.has('KeyR')) target.y += sp;
    if (d.has('KeyF')) target.y -= sp;
    // stay near Bolt (so you can't fly off and get lost)
    const off = target.clone().sub(home);
    if (off.length() > 15) target.copy(home).add(off.setLength(15));
    const h = Math.cos(pitch) * dist;
    camera.position.set(target.x + Math.sin(yaw) * h, target.y + Math.sin(pitch) * dist, target.z + Math.cos(yaw) * h);
    camera.lookAt(target);
  }

  // called right after the frame is drawn, so the picture has the newest image in it
  function afterRender() {
    if (!on || !wantSnap) return;
    wantSnap = false;
    const c = document.createElement('canvas');
    c.width = canvas.width; c.height = canvas.height;
    const ctx = c.getContext('2d');
    ctx.filter = FILTERS[filter].css || 'none';
    ctx.drawImage(canvas, 0, 0);
    ctx.filter = 'none';
    // a little label in the corner
    const fs = Math.round(c.height * 0.028);
    ctx.font = `800 ${fs}px system-ui, sans-serif`;
    ctx.fillStyle = 'rgba(255,255,255,.85)';
    ctx.shadowColor = 'rgba(0,0,0,.6)';
    ctx.shadowBlur = fs * 0.3;
    ctx.fillText("⚙ Bolt's Escape", fs, c.height - fs);
    shots++;
    c.toBlob((blob) => {
      if (!blob) return;
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `bolts-escape-photo-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    }, 'image/png');
    flash.classList.remove('go');
    void flash.offsetWidth;
    flash.classList.add('go');
    sfx.play('snap2');
    bar.querySelector('.photoSaved').textContent = `✔ Picture ${shots} saved to your Downloads folder!`;
    onSnap();
  }

  return { open, close, update, afterRender, get on() { return on; } };
}
