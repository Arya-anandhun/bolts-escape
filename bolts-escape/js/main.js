// Bolt's Escape — the main game: sets up the 3D scene, runs the game loop, camera, effects and menus.
import * as THREE from 'three';
import { Input } from './input.js';
import { Bolt } from './bolt.js';
import { Player } from './player.js';
import { LEVELS } from './levels/index.js';
import * as sfx from './sound.js';

window.__boltStarted = true;

// ---------- 3D setup ----------
const canvas = document.getElementById('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xa8e0f0);
scene.fog = new THREE.Fog(0xa8e0f0, 45, 170);

const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 400);

const hemi = new THREE.HemisphereLight(0xe8f6ff, 0x55703a, 1.4);
const sun = new THREE.DirectionalLight(0xfff0d0, 2.6);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -18, right: 18, top: 18, bottom: -18, near: 1, far: 80 });
sun.shadow.bias = -0.0005;
sun.shadow.normalBias = 0.02;
scene.add(hemi, sun, sun.target);
const SUN_OFFSET = new THREE.Vector3(6, 25, 5);

// ---------- Game objects ----------
const bolt = new Bolt();
scene.add(bolt.group);
const player = new Player(new THREE.Vector3());
const input = new Input(canvas);
let world = null;
let levelRoot = null;
let levelIndex = 0;

// ---------- Saving progress ----------
const SAVE_KEY = 'boltsEscape.save';
const save = (() => {
  try { return Object.assign({ unlocked: 0, records: {} }, JSON.parse(localStorage.getItem(SAVE_KEY))); }
  catch { return { unlocked: 0, records: {} }; }
})();
save.unlocked = Math.min(save.unlocked, LEVELS.length - 1);
function writeSave() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch { /* private mode etc. */ }
}

// ---------- Screen bits ----------
const $ = (id) => document.getElementById(id);
const ui = {
  gearCount: $('gearCount'), gearTotal: $('gearTotal'),
  chipPill: $('chipPill'), chipCount: $('chipCount'), chipTotal: $('chipTotal'),
  hearts: $('hearts'), timer: $('timer'),
  levelName: $('levelName'), toast: $('toast'), hint: $('hint'),
  title: $('title'), levelButtons: $('levelButtons'),
  complete: $('complete'), completeTitle: $('completeTitle'), completeStats: $('completeStats'),
  completeText: $('completeText'), nextBtn: $('nextBtn'),
  memory: $('memory'), memoryNum: $('memoryNum'), memoryTitle: $('memoryTitle'), memoryText: $('memoryText'),
  records: $('records'), recordsBody: $('recordsBody'),
  admin: $('admin'), adminLevels: $('adminLevels'), godBtn: $('godBtn'), flyBtn: $('flyBtn'),
  cheatBadge: $('cheatBadge'), camBtn: $('camBtn'),
};

const MAX_HEARTS = 3;
let state = 'title';   // title | playing | memory | complete | admin
let camYaw = 0;        // which way the camera looks around Bolt
let moveYaw = 0;       // the direction the keys are based on (stays put while you hold a key)
let camTilt = 0;       // extra up/down tilt from swipe/drag
let camZoom = 1;       // pinch zoom
let fpLook = -0.15;    // first person: looking up/down
let manualCam = 0;     // seconds since you last moved the camera yourself
let elapsed = 0;
let gearsGot = 0;
let chipsGot = 0;
let hearts = MAX_HEARTS;
let invuln = 0;
let respawnPoint = new THREE.Vector3();
let hintIndex = -1;
let snapCamera = true;
let toastTimer = 0;
let memoryTimer = 0;
let introTimeout = null;
let t = 0;

// Admin cheats (from the secret panel)
const cheats = { god: false, fly: false };
let usedCheats = false;   // true if a cheat was on at any point in this run, so it won't count as a record
const cheatsOn = () => cheats.god || cheats.fly;

const isTouch = () => document.body.classList.contains('is-touch');

function showToast(text, seconds = 1.6) {
  ui.toast.textContent = text;
  ui.toast.classList.add('show');
  toastTimer = seconds;
}

function updateHud() {
  ui.gearCount.textContent = gearsGot;
  ui.chipCount.textContent = chipsGot;
  ui.hearts.innerHTML = '';
  for (let i = 0; i < MAX_HEARTS; i++) {
    const h = document.createElement('span');
    h.textContent = '♥';
    if (i >= hearts) h.className = 'empty';
    ui.hearts.appendChild(h);
  }
}

// ---------- Levels ----------
function loadLevel(i) {
  if (levelRoot) {
    scene.remove(levelRoot);
    levelRoot.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
  }
  levelRoot = new THREE.Group();
  scene.add(levelRoot);
  levelIndex = i;
  world = LEVELS[i].build(levelRoot);
  scene.background.set(world.sky);
  scene.fog.color.set(world.sky);
  scene.fog.near = world.fogNear;
  scene.fog.far = world.fogFar;
  ui.gearTotal.textContent = world.gears.length;
  ui.chipTotal.textContent = world.chips.length;
  ui.chipPill.classList.toggle('hidden', world.chips.length === 0);
  resetLevel();
}

function resetLevel() {
  world.reset();
  player.reset(world.spawn);
  respawnPoint = world.spawn.clone();
  gearsGot = 0;
  chipsGot = 0;
  hearts = MAX_HEARTS;
  invuln = 0;
  elapsed = 0;
  hintIndex = -1;
  camYaw = 0;
  moveYaw = 0;
  camTilt = 0;
  fpLook = -0.15;
  snapCamera = true;
  bolt.happy = false;
  bolt.group.visible = true;
  usedCheats = cheatsOn();
  ui.hint.classList.remove('show');
  updateHud();
}

function showLevelName() {
  ui.levelName.querySelector('h2').textContent = world.name;
  ui.levelName.querySelector('p').textContent = world.subtitle;
  ui.levelName.classList.add('show');
  setTimeout(() => ui.levelName.classList.remove('show'), 3200);
}

function startGame() {
  sfx.init();
  state = 'playing';
  ui.title.classList.add('hidden');
  ui.complete.classList.add('hidden');
  input.consumeJump();
  showLevelName();
  clearTimeout(introTimeout);
  if (world.introToast) {
    introTimeout = setTimeout(() => { if (state === 'playing') showToast(world.introToast, 2.6); }, 4000);
  }
}

function showTitle() {
  state = 'title';
  ui.complete.classList.add('hidden');
  ui.hint.classList.remove('show');
  ui.levelButtons.innerHTML = '';
  if (save.unlocked > 0) {
    for (let i = 0; i <= save.unlocked; i++) {
      const b = document.createElement('button');
      b.className = 'small' + (i === levelIndex ? ' current' : '');
      b.textContent = LEVELS[i].label;
      b.addEventListener('click', () => {
        if (i !== levelIndex) loadLevel(i);
        startGame();
      });
      ui.levelButtons.appendChild(b);
    }
  }
  ui.title.classList.remove('hidden');
}

function finishLevel() {
  state = 'complete';
  bolt.happy = true;
  player.vel.set(0, 0, 0);
  sfx.play('win');
  ui.hint.classList.remove('show');
  const hasNext = levelIndex + 1 < LEVELS.length;
  if (hasNext && save.unlocked < levelIndex + 1) {
    save.unlocked = levelIndex + 1;
    writeSave();
  }
  ui.completeTitle.textContent = world.completeTitle;
  let stats = `⚙ ${gearsGot} / ${world.gears.length} gears`;
  if (world.chips.length) stats += `   ·   💾 ${chipsGot} / ${world.chips.length} memories`;
  stats += `   ·   ⏱ ${formatTime(elapsed)}`;
  ui.completeStats.textContent = stats;
  ui.completeText.textContent = world.completeText;
  const note = document.createElement('div');
  if (usedCheats) {
    note.textContent = '🛠 Cheats on, not recorded';
  } else {
    const news = saveRecord();
    if (news.length) { note.className = 'newBest'; note.textContent = '🏆 New best: ' + news.join(', ') + '!'; }
  }
  if (note.textContent) ui.completeStats.appendChild(note);
  ui.nextBtn.classList.toggle('hidden', !hasNext);
  setTimeout(() => ui.complete.classList.remove('hidden'), 900);
}

// ---------- Records (best per level) ----------
function saveRecord() {
  const old = save.records[levelIndex];
  const news = [];
  const rec = old ? { ...old } : { time: Infinity, gears: -1, chips: -1 };
  if (elapsed < rec.time) { rec.time = elapsed; news.push('time'); }
  if (gearsGot > rec.gears) { rec.gears = gearsGot; news.push('gears'); }
  if (world.chips.length && chipsGot > rec.chips) { rec.chips = chipsGot; news.push('memories'); }
  rec.chips = Math.max(rec.chips, 0);
  rec.gearTotal = world.gears.length;
  rec.chipTotal = world.chips.length;
  save.records[levelIndex] = rec;
  writeSave();
  return old ? news : ['first finish'];
}

function showRecords() {
  ui.recordsBody.innerHTML = '';
  LEVELS.forEach((lv, i) => {
    const r = save.records[i];
    const tr = document.createElement('tr');
    const cell = (text, none) => {
      const td = document.createElement('td');
      td.textContent = text;
      if (none) td.className = 'none';
      tr.appendChild(td);
    };
    cell(lv.label);
    if (!r) { cell('—', true); cell('—', true); cell('—', true); }
    else {
      cell(formatTime(r.time));
      cell(`${r.gears} / ${r.gearTotal ?? '?'}`);
      cell(r.chipTotal ? `${r.chips} / ${r.chipTotal}` : '—', !r.chipTotal);
    }
    ui.recordsBody.appendChild(tr);
  });
  ui.records.classList.remove('hidden');
}

function formatTime(s) {
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return `${m}:${String(sec).padStart(2, '0')}`;
}

// ---------- Memory chips ----------
function showMemory() {
  const m = world.memories[chipsGot - 1];
  if (!m) return;
  state = 'memory';
  memoryTimer = 0;
  ui.memoryNum.textContent = `💾 Memory ${chipsGot} of ${world.chips.length}`;
  ui.memoryTitle.textContent = m.title;
  ui.memoryText.textContent = m.text;
  ui.memory.classList.remove('hidden');
  ui.hint.classList.remove('show');
}

function closeMemory() {
  ui.memory.classList.add('hidden');
  state = 'playing';
  input.consumeJump();
  if (hintIndex >= 0) ui.hint.classList.add('show');
}

$('startBtn').addEventListener('click', () => startGame());
$('againBtn').addEventListener('click', () => { resetLevel(); startGame(); });
$('nextBtn').addEventListener('click', () => { loadLevel(levelIndex + 1); startGame(); });
$('menuBtn').addEventListener('click', () => { resetLevel(); showTitle(); });
$('memoryBtn').addEventListener('click', () => closeMemory());
$('recordsBtn').addEventListener('click', () => showRecords());
$('recordsClose').addEventListener('click', () => ui.records.classList.add('hidden'));
input.onKey = (code) => {
  if (code === 'KeyM' && state !== 'admin') showToast(sfx.toggleMute() ? '🔇 Sound off' : '🔊 Sound on', 1);
  if (code === 'KeyC' && state === 'playing') nextCamMode();
};

// ---------- Secret admin panel ----------
const ADMIN_PASSWORD = 'paul_911';
let typed = '';
let stateBeforeAdmin = 'title';

addEventListener('keydown', (e) => {
  if (e.key.length !== 1) return;            // only letters, numbers and symbols
  typed = (typed + e.key.toLowerCase()).slice(-ADMIN_PASSWORD.length);
  if (typed === ADMIN_PASSWORD && state !== 'admin') { typed = ''; openAdmin(); }
});

// On phones there's no keyboard: tap the big title 5 times quickly to type the password
let titleTaps = 0, titleTapTimer = null;
document.querySelector('#title h1').addEventListener('click', () => {
  titleTaps++;
  clearTimeout(titleTapTimer);
  titleTapTimer = setTimeout(() => { titleTaps = 0; }, 1500);
  if (titleTaps >= 5) {
    titleTaps = 0;
    const word = prompt('Password?');
    if (word && word.trim().toLowerCase() === ADMIN_PASSWORD) openAdmin();
  }
});

function openAdmin() {
  stateBeforeAdmin = state;
  state = 'admin';
  ui.adminLevels.innerHTML = '';
  LEVELS.forEach((lv, i) => {
    const b = document.createElement('button');
    b.className = 'small' + (i === levelIndex ? ' current' : '');
    b.textContent = lv.label;
    b.addEventListener('click', () => {
      ui.admin.classList.add('hidden');
      ui.memory.classList.add('hidden');
      loadLevel(i);
      startGame();
    });
    ui.adminLevels.appendChild(b);
  });
  refreshAdmin();
  ui.admin.classList.remove('hidden');
}

function closeAdmin() {
  ui.admin.classList.add('hidden');
  state = stateBeforeAdmin;
  input.consumeJump();
  clock.getDelta();   // don't count the paused time
  if (state === 'title') showTitle();
}

function refreshAdmin() {
  ui.godBtn.textContent = `❤️ Never lose hearts: ${cheats.god ? 'ON' : 'OFF'}`;
  ui.flyBtn.textContent = `🚀 Fly (endless jumps): ${cheats.fly ? 'ON' : 'OFF'}`;
  ui.godBtn.classList.toggle('on', cheats.god);
  ui.flyBtn.classList.toggle('on', cheats.fly);
  ui.cheatBadge.classList.toggle('hidden', !cheatsOn());
}

$('godBtn').addEventListener('click', () => { cheats.god = !cheats.god; refreshAdmin(); });
$('flyBtn').addEventListener('click', () => { cheats.fly = !cheats.fly; refreshAdmin(); });
$('unlockBtn').addEventListener('click', () => {
  save.unlocked = LEVELS.length - 1;
  writeSave();
  showToast('🔓 All levels unlocked', 1.6);
});
$('resetSaveBtn').addEventListener('click', () => {
  if (!confirm('Reset your save? This locks all levels again and deletes your records. It can\'t be undone.')) return;
  save.unlocked = 0;
  save.records = {};
  writeSave();
  showToast('🗑 Save reset', 1.6);
});
$('adminClose').addEventListener('click', () => closeAdmin());

// ---------- Effects: dust puffs and double-jump rings ----------
const effects = [];
const dustGeo = new THREE.SphereGeometry(0.12, 6, 5);
const ringGeo = new THREE.TorusGeometry(0.4, 0.05, 8, 28).rotateX(Math.PI / 2);

function spawnDust(count, color = 0xf3ead8) {
  for (let i = 0; i < count; i++) {
    const m = new THREE.Mesh(dustGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.8 }));
    const a = Math.random() * Math.PI * 2;
    m.position.set(player.pos.x + Math.cos(a) * 0.3, player.pos.y + 0.1, player.pos.z + Math.sin(a) * 0.3);
    scene.add(m);
    effects.push({ mesh: m, life: 0.4, max: 0.4, vel: new THREE.Vector3(Math.cos(a) * 2, 0.8, Math.sin(a) * 2), grow: 1.5 });
  }
}

function spawnRing(color = 0x6ff3ff) {
  const m = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9 }));
  m.position.copy(player.pos);
  scene.add(m);
  effects.push({ mesh: m, life: 0.35, max: 0.35, vel: new THREE.Vector3(0, -1, 0), grow: 5 });
}

function updateEffects(dt) {
  for (let i = effects.length - 1; i >= 0; i--) {
    const e = effects[i];
    e.life -= dt;
    if (e.life <= 0) {
      scene.remove(e.mesh);
      e.mesh.material.dispose();
      effects.splice(i, 1);
      continue;
    }
    const k = 1 - e.life / e.max;
    e.mesh.position.addScaledVector(e.vel, dt);
    e.mesh.scale.setScalar(1 + k * e.grow);
    e.mesh.material.opacity = (1 - k) * 0.9;
  }
}

// ---------- Landing shadow: a dark spot right under Bolt shows where he'll land ----------
const landShadow = new THREE.Mesh(
  new THREE.CircleGeometry(0.42, 28).rotateX(-Math.PI / 2),
  new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.4, depthWrite: false }),
);
const landRing = new THREE.Mesh(
  new THREE.RingGeometry(0.42, 0.52, 32).rotateX(-Math.PI / 2),
  new THREE.MeshBasicMaterial({ color: 0x6ff3ff, transparent: true, opacity: 0.8, depthWrite: false }),
);
landShadow.renderOrder = landRing.renderOrder = 2;
scene.add(landShadow, landRing);

function updateLandShadow() {
  // Find the highest platform top straight below Bolt
  let top = -Infinity;
  const p = player.pos;
  for (const s of world.solids) {
    if (p.x < s.min.x || p.x > s.max.x || p.z < s.min.z || p.z > s.max.z) continue;
    if (s.max.y <= p.y + 0.05 && s.max.y > top) top = s.max.y;
  }
  const show = top > -Infinity && state !== 'title';
  landShadow.visible = show;
  landRing.visible = show && !player.onGround;   // the ring only shows while you're in the air
  if (!show) return;
  const height = p.y - top;
  const k = clamp(1 - height / 14, 0.55, 1);
  landShadow.position.set(p.x, top + 0.03, p.z);
  landShadow.scale.setScalar(k);
  landShadow.material.opacity = 0.42 * k;
  landRing.position.copy(landShadow.position);
  landRing.scale.setScalar(k);
}

// ---------- Getting hurt and falling ----------
function respawn(message) {
  sfx.play('fall');
  player.reset(respawnPoint);
  hearts = MAX_HEARTS;
  invuln = 1;
  snapCamera = true;
  updateHud();
  showToast(message);
}

function hurt(fromX, fromZ) {
  if (invuln > 0) return;
  if (cheats.god) return;   // admin cheat: nothing can hurt Bolt
  hearts--;
  updateHud();
  sfx.play('hurt');
  bolt.squash(0.75);
  if (hearts <= 0) {
    respawn('Out of hearts! Back to the checkpoint');
    return;
  }
  player.knockback(fromX, fromZ);
  invuln = 1.4;
}

// ---------- Gameplay each frame ----------
const playerCenter = new THREE.Vector3();

function updatePlaying(dt) {
  elapsed += dt;
  const mode = CAM_MODES[camMode];

  // Camera turning, tilting and zooming by the player
  const turn = input.camTurn() * 2.2 * dt + input.takeCamDelta();
  const tilt = input.takePitchDelta();
  camYaw += turn;
  if (mode.firstPerson) fpLook = clamp(fpLook - tilt, -1.2, 1.1);
  else camTilt = clamp(camTilt + tilt, -0.5, 0.9);
  camZoom = clamp(camZoom * (1 + input.takeZoomDelta()), 0.55, 1.9);
  manualCam = turn !== 0 || tilt !== 0 ? 0 : manualCam + dt;

  // Keys keep the same direction while you hold them, even if the camera swings around.
  // When you let go (or turn the camera yourself) they line up with the camera again.
  const mv = input.move();
  const hasInput = mv.x !== 0 || mv.y !== 0;
  if (!hasInput || turn !== 0 || mode.firstPerson) moveYaw = camYaw;

  // Ride along with moving platforms
  if (player.ground) player.pos.add(player.ground.delta);

  if (cheatsOn()) usedCheats = true;
  if (cheats.fly) player.canDouble = true;
  const events = player.update(dt, input, moveYaw, world.solids);

  // Camera gently swings round behind Bolt while you run forward (not when you're steering it)
  if (mode.follow && hasInput && mv.y > 0.3 && manualCam > 0.8 && player.stun <= 0) {
    camYaw += angleDiff(camYaw, player.facing + Math.PI) * Math.min(1, dt * 1.6 * mv.y);
  }
  for (const e of events) {
    if (e === 'jump') { sfx.play('jump'); bolt.stretch(1.3); spawnDust(4); }
    if (e === 'double') { sfx.play('double'); bolt.stretch(1.4); spawnRing(); }
    if (e === 'land') { sfx.play('land'); bolt.squash(0.68); spawnDust(6); }
  }

  // Fell off the world / into the river
  if (player.pos.y < world.killY) {
    respawn(world.killY > -3 ? 'Splash! Try again' : 'Whoops! Try again');
    if (world.killY > -3) spawnDust(10, 0x9fe3ff);
  }

  // Enemies
  if (invuln > 0) {
    invuln -= dt;
    bolt.group.visible = invuln <= 0 || Math.floor(invuln * 12) % 2 === 0;
  }
  for (const e of world.enemies) {
    const r = e.check(player);
    if (r === 'stomp') { player.bounce(); sfx.play('stomp'); bolt.stretch(1.3); spawnRing(0xffc93c); }
    else if (r === 'hurt') hurt(e.pos.x, e.pos.z);
    if (e.justSnapped) {
      e.justSnapped = false;
      if (e.pos.distanceTo(player.pos) < 10) sfx.play('snap');
    }
  }

  // Gears
  playerCenter.set(player.pos.x, player.pos.y + 0.55, player.pos.z);
  for (const g of world.gears) {
    if (!g.taken && g.mesh.position.distanceTo(playerCenter) < 1.0) {
      g.taken = true;
      g.pop = 0.3;
      gearsGot++;
      updateHud();
      sfx.play('gear');
      if (gearsGot === world.gears.length) showToast('⚙ All gears found!', 2);
    }
  }

  // Memory chips
  for (const c of world.chips) {
    if (!c.taken && c.pos.distanceTo(playerCenter) < 1.2) {
      c.taken = true;
      c.pop = 0.4;
      chipsGot++;
      updateHud();
      sfx.play('chip');
      setTimeout(showMemory, 450);
    }
  }

  // Checkpoints
  for (const c of world.checkpoints) {
    if (c.active) continue;
    const dx = player.pos.x - c.pos.x, dz = player.pos.z - c.pos.z;
    if (Math.hypot(dx, dz) < 2.6 && Math.abs(player.pos.y - c.pos.y) < 0.6) {
      c.active = true;
      c.flagMat.color.set(0x3ddc6a);
      respawnPoint = c.pos.clone();
      sfx.play('checkpoint');
      showToast('✔ Checkpoint!');
    }
  }

  // Tutorial hints
  for (let i = hintIndex + 1; i < world.hints.length; i++) {
    if (player.pos.z < world.hints[i].z) {
      hintIndex = i;
      const h = world.hints[i];
      ui.hint.textContent = h.text ?? (isTouch() ? h.touch : h.desktop);
      ui.hint.classList.add('show');
    }
  }

  // Exit
  const goal = world.goal.pos;
  if (Math.hypot(player.pos.x - goal.x, player.pos.z - goal.z) < 1.3 && Math.abs(player.pos.y - goal.y) < 1.5) {
    bolt.group.visible = true;
    finishLevel();
  }

  ui.timer.textContent = formatTime(elapsed);
}

// ---------- Camera ----------
// pitch = how far above Bolt the camera looks down from; follow = swings behind Bolt as he runs
const CAM_MODES = [
  { name: 'Normal', dist: 9, pitch: 0.33, follow: true },
  { name: 'Close', dist: 5.5, pitch: 0.25, follow: true },
  { name: 'Far', dist: 16, pitch: 0.5, follow: true },
  { name: 'Top-down', dist: 17, pitch: 1.3, follow: false },
  { name: 'First person', firstPerson: true },
];
let camMode = Math.min(save.camMode ?? 0, CAM_MODES.length - 1);
let wasFirstPerson = false;

function setCamMode(i) {
  camMode = i;
  camTilt = 0;
  camZoom = 1;
  if (CAM_MODES[i].firstPerson) { fpLook = -0.15; camYaw = player.facing + Math.PI; }
  ui.camBtn.textContent = '🎥 ' + CAM_MODES[i].name;
  save.camMode = i;
  writeSave();
}
function nextCamMode() {
  setCamMode((camMode + 1) % CAM_MODES.length);
  showToast('🎥 ' + CAM_MODES[camMode].name, 1);
}
ui.camBtn.addEventListener('click', (e) => { e.currentTarget.blur(); if (state === 'playing') nextCamMode(); });
setCamMode(camMode);

function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function angleDiff(a, b) {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

const camLook = new THREE.Vector3();
const tmp = new THREE.Vector3();

function updateCamera(dt) {
  let mode = CAM_MODES[camMode];
  let yaw = camYaw;
  if (state === 'title') yaw = t * 0.25;
  if (state === 'complete') yaw = camYaw + Math.sin(t * 0.5) * 0.4;
  if (state === 'title' || state === 'complete') mode = CAM_MODES[0];

  const fp = mode.firstPerson;
  if (fp) {
    // First person: the camera sits in Bolt's head and looks where you point it
    tmp.set(player.pos.x, player.pos.y + 0.8, player.pos.z);
    camera.position.copy(tmp);
    const c = Math.cos(fpLook);
    camLook.set(tmp.x - Math.sin(yaw) * c, tmp.y + Math.sin(fpLook), tmp.z - Math.cos(yaw) * c);
    camera.lookAt(camLook);
    bolt.group.visible = false;   // hide Bolt so we don't see the inside of his head
    wasFirstPerson = true;
  } else {
    if (wasFirstPerson) { bolt.group.visible = true; wasFirstPerson = false; }
    const portrait = camera.aspect < 1;
    const dist = mode.dist * (portrait ? 1.35 : 1) * (state === 'playing' ? camZoom : 1);
    const pitch = clamp(mode.pitch + (state === 'playing' ? camTilt : 0), -0.2, 1.45);
    const h = Math.cos(pitch) * dist;
    tmp.set(player.pos.x + Math.sin(yaw) * h, player.pos.y + 1.1 + Math.sin(pitch) * dist, player.pos.z + Math.cos(yaw) * h);
    const k = snapCamera ? 1 : 1 - Math.exp(-5 * dt);
    camera.position.lerp(tmp, k);
    tmp.set(player.pos.x, player.pos.y + 1.1, player.pos.z);
    camLook.lerp(tmp, snapCamera ? 1 : 1 - Math.exp(-10 * dt));
    camera.lookAt(camLook);
  }
  snapCamera = false;

  sun.position.copy(player.pos).add(SUN_OFFSET);
  sun.target.position.copy(player.pos);
}

// ---------- Main loop ----------
function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

loadLevel(save.unlocked);
showTitle();

const clock = new THREE.Clock();
function frame() {
  requestAnimationFrame(frame);
  const dt = Math.min(clock.getDelta(), 1 / 20);
  t += dt;

  world.update(dt, t, player);

  if (state === 'playing') updatePlaying(dt);
  else if (state === 'title') { if (input.consumeJump()) startGame(); }
  else if (state === 'memory') {
    memoryTimer += dt;
    if (input.consumeJump() && memoryTimer > 0.6) closeMemory();
  }

  if (toastTimer > 0) {
    toastTimer -= dt;
    if (toastTimer <= 0) ui.toast.classList.remove('show');
  }

  bolt.animate(dt, player);
  updateLandShadow();
  updateEffects(dt);
  updateCamera(dt);
  renderer.render(scene, camera);
}
frame();

// Handy for testing in the browser console
window.game = {
  player, loadLevel, startGame,
  get world() { return world; },
  get state() { return state; },
  get hearts() { return hearts; },
  cheats, save, finishLevel, openAdmin, setCamMode,
  get camYaw() { return camYaw; },
};
