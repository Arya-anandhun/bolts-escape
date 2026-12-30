// Bolt's Escape — the main game: sets up the 3D scene, runs the game loop, camera, effects and menus.
import * as THREE from 'three';
import { Input } from './input.js';
import { Bolt } from './bolt.js';
import { Player } from './player.js';
import { LEVELS } from './levels/index.js';
import * as sfx from './sound.js';
import { setupGraphics, detectQuality } from './graphics.js';
import { fixUVs } from './textures.js';
import { wind, grassAndFlowers, horizonHills, sunGlow, birds } from './nature.js';
import { seeded, growPlatforms } from './levels/common.js';
import { createParticles } from './particles.js';
import { createShop, item, prepareSave } from './shop.js';
import { Pet } from './pets.js';
import { createBadges } from './badges.js';
import { createPhoto } from './photo.js';
import { createTravel } from './travel.js';
import { createReactions } from './reactions.js';
import { createLightPool } from './lightpool.js';
import { fixFlicker } from './antiflicker.js';
import * as trials from './trial.js';

window.__boltStarted = true;

// ---------- 3D setup ----------
const canvas = document.getElementById('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.85;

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
// the sun shines from ahead and to the left, so shadows fall toward you (like Road Riot)
const SUN_OFFSET = new THREE.Vector3(-10, 20, -8);
const SUN_SKY_DIR = new THREE.Vector3(-0.78, 0.24, -0.6);   // where the glowing sun sits in the sky
const gfx = setupGraphics(renderer, scene, camera, sun);

// A big sky dome: fades from the horizon color up to a deeper blue overhead (outdoor levels only)
const skyMat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false });
const skyGeo = new THREE.SphereGeometry(350, 32, 16);
skyGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(skyGeo.attributes.position.count * 3), 3));
const skyDome = new THREE.Mesh(skyGeo, skyMat);
skyDome.renderOrder = -1;
scene.add(skyDome);
const skyHills = new THREE.Group(), skySun = new THREE.Group();   // far hills + the sun follow the camera
scene.add(skyHills, skySun);
function paintSky(horizon, top) {
  const a = new THREE.Color(horizon), b = new THREE.Color(top), c = new THREE.Color();
  const pos = skyGeo.attributes.position, col = skyGeo.attributes.color;
  for (let i = 0; i < pos.count; i++) {
    const k = Math.pow(Math.max(0, pos.getY(i) / 350), 0.6);
    c.copy(a).lerp(b, k);
    col.setXYZ(i, c.r, c.g, c.b);
  }
  col.needsUpdate = true;
}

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
  try { return Object.assign({ unlocked: 0, records: {}, moves: {} }, JSON.parse(localStorage.getItem(SAVE_KEY))); }
  catch { return { unlocked: 0, records: {}, moves: {} }; }
})();
save.unlocked = Math.min(save.unlocked, LEVELS.length - 1);
// A new level was added after you already beat the old last one: unlock it now
while (save.unlocked < LEVELS.length - 1 && save.records?.[save.unlocked]) save.unlocked++;
function writeSave() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch { /* private mode etc. */ }
}
prepareSave(save);   // wallet, owned items, what Bolt is wearing, upgrades
const badges = createBadges({ save, writeSave, sfx, cheating: () => cheatsOn() });

// ---------- New moves Bolt can learn ----------
const MOVES = {
  dash: { name: 'Dash', how: 'Press Shift to zoom forward. Works in the air too, and you can dash again after a moment.', touch: 'Tap DASH to zoom forward — even in the air.' },
  pound: { name: 'Ground Pound', how: 'In the air, press Ctrl or X to SLAM down. It smashes enemies, cracks stone floors and sends out a shockwave. Jump right after landing for a huge bounce!', touch: 'In the air, tap ⬇ to SLAM down. Jump right after for a huge bounce!' },
  wall: { name: 'Wall Jump', how: 'Jump into a wall, then press Space again while touching it to spring off. Hold toward the wall to slide down slowly.', touch: 'Jump into a wall, then tap JUMP again to spring off it.' },
  slide: { name: 'Slide', how: 'While running, press Ctrl or X to slide on your belly under low traps. Jump out of a slide for a long jump!', touch: 'While running, tap ⬇ to slide under low traps.' },
};
// moves learned from chips in the levels, plus the ones bought in the shop (Glide, Magnet Hand, Charge Jump)
const SHOP_MOVES = ['glide', 'grab', 'charge'];
player.moves = new Proxy(save.moves, { get: (o, k) => SHOP_MOVES.includes(k) ? !!save.upgrades?.[k] : o[k] });

function refreshMoveButtons() {
  document.body.classList.toggle('has-dash', !!save.moves.dash);
  document.body.classList.toggle('has-action', !!(save.moves.pound || save.moves.slide || save.upgrades?.charge));
}
refreshMoveButtons();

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

// 3 hearts, or 4 with the Extra Heart upgrade from the shop
function maxHearts() { return (save.upgrades?.heart ? 4 : 3) + (save.easy ? 2 : 0); }   // Easy mode: +2 hearts

// ---------- Easy mode: more hearts, a gentler boss, Space again in the air = ground pound ----------
function applyEasy() {
  player.easyPound = !!save.easy;
  for (const e of world?.enemies ?? []) e.easy = !!save.easy;
  for (const b of document.querySelectorAll('.easyBtn')) b.textContent = `🙂 Easy mode: ${save.easy ? 'ON' : 'OFF'}`;
}
for (const b of document.querySelectorAll('.easyBtn')) {
  b.addEventListener('click', () => {
    save.easy = !save.easy;
    writeSave();
    applyEasy();
    if (save.easy) usedEasy = true;
    hearts = save.easy ? hearts + 2 : hearts - 2;   // the 2 extra Easy hearts come and go (no free healing)
    hearts = Math.max(1, Math.min(hearts, maxHearts()));
    updateHud();
  });
}
let state = 'title';   // title | playing | memory | complete | admin | paused
let camYaw = 0;        // which way the camera looks around Bolt
let moveYaw = 0;       // the direction the keys are based on (stays put while you hold a key)
let camTilt = 0;       // extra up/down tilt from swipe/drag
let camZoom = 1;       // pinch zoom
let fpLook = -0.15;    // first person: looking up/down
let manualCam = 0;     // seconds since you last moved the camera yourself
let elapsed = 0;
let gearsGot = 0;
let hurtThisRun = false;   // for the Untouchable badge
const bossWatch = { woke: false, hurt: false, done: false };   // for the Guardian Tamer badge
let chipsGot = 0;
let hearts = maxHearts();
let invuln = 0;
let respawnPoint = new THREE.Vector3();
let hintIndex = -1;
let snapCamera = true;
let toastTimer = 0;
let memoryTimer = 0;
let introTimeout = null;
let t = 0;
let camShake = 0;
let camDip = 0;   // the camera dips a little when Bolt lands hard
let trial = null;      // during a Time Trial: { level, rec (this run), ghost (your best run) }
let countdown = 0;     // Time Trial: seconds left of the 3-2-1-GO before the race starts

// Admin cheats (from the secret panel)
const cheats = { god: false, fly: false };
const cardQueue = [];     // cards waiting to show (see queueCard)
let usedEasy = false;     // Easy mode was on at some point in this run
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
  for (let i = 0; i < maxHearts(); i++) {
    const h = document.createElement('span');
    h.textContent = '♥';
    if (i >= hearts) h.className = 'empty';
    ui.hearts.appendChild(h);
  }
}

// ---------- Levels ----------
function loadLevel(i) {
  reactions.clear();
  if (levelRoot) {
    scene.remove(levelRoot);
    levelRoot.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
  }
  levelRoot = new THREE.Group();
  scene.add(levelRoot);
  levelIndex = i;
  world = LEVELS[i].build(levelRoot);
  growPlatforms(world);   // roomier platforms everywhere
  applyEasy();
  applyWorldLook();
  fixUVs(levelRoot);
  world.flickerFixed = fixFlicker(levelRoot);
  showBankedGears();   // no shimmering where two surfaces overlap
  lightPool.take(levelRoot);
  gfx.setEnvironment(world.envLight ?? 0.5);

  // Grass tufts and flowers (fewer on Low graphics), and outdoors: far hills, a glowing sun and birds
  sfx.setReverb(...(world.reverb ?? [0.08, 1.2]));
  sfx.setAmbience(world.ambience ?? 'meadow');
  fx.clear();
  grassAndFlowers(world.grassTops, seeded(i * 97 + 5), gfx.quality === 'high' ? 2.4 : 0.8);
  for (const g of [skyHills, skySun]) {
    g.traverse((o) => { o.geometry?.dispose(); o.material?.map?.dispose(); o.material?.dispose?.(); });
    g.clear();
  }
  if (world.skyTop) {
    horizonHills(skyHills, world.sky, world.hillColor ?? 0x4f7a3a, new THREE.Vector3());
    sunGlow(skySun, world, SUN_SKY_DIR);
    birds(levelRoot, world, seeded(i * 31 + 7), 18, new THREE.Vector3(0, 0, -50));
  }
  ui.gearTotal.textContent = world.gears.length;
  ui.chipTotal.textContent = world.chips.length;
  ui.chipPill.classList.toggle('hidden', world.chips.length === 0);
  resetLevel();
}

// sky color, fog and light brightness for the current level
function applyWorldLook() {
  scene.background.set(world.sky);
  scene.fog.color.set(world.sky);
  scene.fog.near = world.fogNear;
  scene.fog.far = world.fogFar;
  hemi.intensity = world.hemi;
  sun.intensity = world.sun;
  skyDome.visible = !!world.skyTop;
  if (world.skyTop) paintSky(world.sky, world.skyTop);
}

// ---------- Caves: Bolt's head lamp, and dark parts where the light fades away ----------
const lamp = new THREE.PointLight(0xffe2b0, 0, 11, 1.3);
lamp.visible = false;
scene.add(lamp);
let darkK = 0;
function updateCaveLight(dt) {
  lamp.visible = !!world.lamp && state !== 'travel';
  if (!lamp.visible) { darkK = 0; return; }
  const z = player.pos.z;
  let k = 0;
  for (const d of world.darkZones ?? []) {
    // fades in over 4 metres at each end (zones run from z = from down to z = to)
    k = Math.max(k, clamp((d.from - z) / 4, 0, 1) * clamp((z - d.to) / 4, 0, 1));
  }
  darkK += (k - darkK) * Math.min(1, dt * 2);
  hemi.intensity = world.hemi * (1 - 0.82 * darkK);
  sun.intensity = world.sun * (1 - 0.9 * darkK);
  scene.fog.near = world.fogNear + (2 - world.fogNear) * darkK;
  scene.fog.far = world.fogFar + ((world.darkFog ?? 15) - world.fogFar) * darkK;
  lamp.intensity = world.lamp * (1 + 0.6 * darkK);
  lamp.position.set(player.pos.x + Math.sin(player.facing) * 0.5, player.pos.y + 1.4, player.pos.z + Math.cos(player.facing) * 0.5);
}

// ---------- The travel movie to the next level (see travel.js) ----------
const fogA = new THREE.Color(), fogB = new THREE.Color();
const travel = createTravel({
  scene, camera, bolt, sun, sunOffset: SUN_OFFSET, sfx,
  fx: { sparkle: (...a) => fx.sparkle(...a), dust: (...a) => fx.dust(...a), splash: (...a) => fx.splash(...a), clear: () => fx.clear() },   // (fx is made further down)
  look: {
    light(h, s) { hemi.intensity = h; sun.intensity = s; },
    sky(h, top) {
      scene.background.set(h);
      scene.fog.color.set(h);
      skyDome.visible = top !== null;
      if (top !== null) paintSky(h, top);
    },
    fog(color, near, far) { scene.fog.color.set(color); scene.background.set(color); scene.fog.near = near; scene.fog.far = far; },
    fogMix(dark, light, k, near, far) {
      fogA.set(dark).lerp(fogB.set(light), k);
      scene.fog.color.copy(fogA); scene.background.copy(fogA);
      scene.fog.near = near; scene.fog.far = far;
    },
  },
  hideLevel(hidden) {
    levelRoot.visible = !hidden;
    skyHills.visible = skySun.visible = !hidden;
    landShadow.visible = landRing.visible = false;
  },
  restore: applyWorldLook,
});

function startTravel() {
  state = 'travel';
  player.vel.set(0, 0, 0);
  ui.hint.classList.remove('show');
  document.body.classList.add('cinematic');
  travel.start(levelIndex, player.pos, world.goal.pos, () => {
    document.body.classList.remove('cinematic');
    player.pos.copy(world.goal.pos);
    input.consumeJump();
    finishLevel();
  });
}

function resetLevel() {
  for (const g of world.gears) if (g.home) { g.pos.copy(g.home); g.mesh.position.x = g.pos.x; g.mesh.position.z = g.pos.z; }
  shieldReady = !!save.upgrades.shield;
  world.reset();
  for (const n of world.npcs ?? []) n.talked = false;
  showBankedGears();
  for (const u of world.upgrades) {
    u.taken = !!save.moves[u.move];
    u.pop = 0;
    u.mesh.visible = !u.taken;
  }
  player.reset(world.spawn);
  respawnPoint = world.spawn.clone();
  hurtThisRun = false;
  Object.assign(bossWatch, { woke: false, hurt: false, done: false });
  pet.snap(player);
  gearsGot = 0;
  chipsGot = 0;
  hearts = maxHearts();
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
  usedEasy = !!save.easy;
  cardQueue.length = 0;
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
  $('pause').classList.add('hidden');
  ui.records.classList.add('hidden');
  $('trialPick').classList.add('hidden');
  badges.close();
  input.consumeJump();
  input.consumeDash();
  input.consumeAction();
  if (trial) { beginTrialRun(); return; }
  showLevelName();
  clearTimeout(introTimeout);
  if (world.introToast) {
    introTimeout = setTimeout(() => { if (state === 'playing') showToast(world.introToast, 2.6); }, 4000);
  }
}

function showTitle() {
  endTrial();
  updateBadgesButton();
  state = 'title';
  updateShopButton();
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

// The credits roll (after the last level). Any key or click skips it.
function rollCredits(done) {
  const el = document.getElementById('credits');
  const roll = document.getElementById('creditsRoll');
  el.classList.remove('hidden');
  roll.style.animation = 'none';
  void roll.offsetWidth;            // restart the scroll
  roll.style.animation = '';
  sfx.play('win');
  let over = false;
  const end = () => {
    if (over) return;
    over = true;
    el.classList.add('hidden');
    removeEventListener('keydown', skip);
    removeEventListener('pointerdown', skip);
    roll.removeEventListener('animationend', end);
    done();
  };
  const started = performance.now();
  const skip = () => { if (performance.now() - started > 800) end(); };
  roll.addEventListener('animationend', end);
  addEventListener('keydown', skip);
  addEventListener('pointerdown', skip);
}

function finishLevel() {
  state = 'complete';
  bolt.happy = true;
  bolt.setMood('love', 4);
  player.vel.set(0, 0, 0);
  sfx.play('win');
  ui.hint.classList.remove('show');
  const hasNext = levelIndex + 1 < LEVELS.length;
  if (hasNext && save.unlocked < levelIndex + 1) {
    save.unlocked = levelIndex + 1;
    writeSave();
  }
  ui.completeTitle.textContent = world.completeTitle;
  if (!usedCheats) levelBadges();
  let stats = `⚙ ${gearsGot} / ${world.gears.length} gears`;
  if (world.chips.length) stats += `   ·   💾 ${chipsGot} / ${world.chips.length} memories`;
  stats += `   ·   ⏱ ${formatTime(elapsed)}`;
  ui.completeStats.textContent = stats;
  ui.completeText.textContent = world.completeText;
  // Bonus gears for finishing (more for a fast time). Not with cheats on.
  if (!usedCheats) {
    const par = world.parTime ?? 120;
    const bonus = 10 + Math.round(15 * clamp((2 * par - elapsed) / par, 0, 1));
    save.wallet += bonus;
    writeSave();
    const line = document.createElement('div');
    line.id = 'bonusLine';
    line.textContent = `⚙ +${bonus} bonus gears for finishing${elapsed <= par ? ' fast' : ''}! You have ⚙${save.wallet} to spend in the shop.`;
    ui.completeStats.appendChild(line);
  }
  const note = document.createElement('div');
  if (usedCheats) {
    note.textContent = '🛠 Cheats on, not recorded';
  } else {
    const news = saveRecord();
    if (news.length) { note.className = 'newBest'; note.textContent = '🏆 New best: ' + news.join(', ') + '!'; }
  }
  if (note.textContent) ui.completeStats.appendChild(note);
  ui.nextBtn.classList.toggle('hidden', !hasNext);
  if (hasNext) {
    // Straight on to the next level (the travel movie already showed the way there)
    const done = `${world.completeTitle}  ⚙ ${gearsGot}/${world.gears.length}` + (note.textContent ? `  ${note.textContent}` : '');
    loadLevel(levelIndex + 1);
    startGame();
    showToast(done, 3);
    return;
  }
  // The very last level: roll the credits first, then show the score
  rollCredits(() => ui.complete.classList.remove('hidden'));
}

function levelBadges() {
  const done = { 0: 'training', 1: 'jungle', 4: 'halfway', 7: 'theEnd' }[levelIndex];
  if (done) badges.unlock(done);
  if (levelIndex === LEVELS.length - 1 && !save.easy && !usedEasy) badges.unlock('realHero');
  if (levelIndex > 0 && !hurtThisRun) badges.unlock('untouchable');
  if (elapsed <= (world.parTime ?? 120)) badges.unlock('speedy');
  if (world.gears.length && gearsGot === world.gears.length) badges.unlock('sweep');
  if (world.chips.length && chipsGot === world.chips.length) badges.unlock('memories');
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

// ---------- Time Trial ----------
// Race only: no gears, memories or people to meet. Just Bolt, the clock and a ghost of your best run.
function openTrialPick() {
  const body = $('trialBody');
  body.innerHTML = '';
  let count = 0;
  LEVELS.forEach((lv, i) => {
    if (!save.records[i]) return;   // finish a level in the story first
    count++;
    const b = trials.best(i);
    const m = b ? trials.medalFor(b.time, lv.par) : null;
    const tr = document.createElement('tr');
    const cell = (text, cls) => { const td = document.createElement('td'); td.textContent = text; if (cls) td.className = cls; tr.appendChild(td); return td; };
    cell(lv.label);
    cell(b ? formatTrial(b.time) : '—', b ? '' : 'none');
    cell(m ? `${m.icon} ${m.name}` : '—', m ? '' : 'none');
    cell(trials.medalTimes(lv.par).map((x) => formatTime(x.time)).join(' / '), 'goals');
    const go = document.createElement('button');
    go.className = 'go';
    go.textContent = 'Race!';
    go.addEventListener('click', () => startTrial(i));
    tr.appendChild(document.createElement('td')).appendChild(go);
    body.appendChild(tr);
  });
  $('trialNone').textContent = count ? '' : 'Finish the Training Ground first, then you can race it here!';
  $('trialPick').classList.remove('hidden');
}
$('trialBtn').addEventListener('click', () => openTrialPick());
$('trialClose').addEventListener('click', () => $('trialPick').classList.add('hidden'));

function startTrial(i) {
  sfx.init();
  if (trial?.ghostObj) scene.remove(trial.ghostObj.group);
  ui.complete.classList.add('hidden');
  if (i !== levelIndex) loadLevel(i);
  resetLevel();
  trial = { level: i, rec: new trials.Recorder(), best: trials.best(i) };
  // nothing to collect in a race
  for (const g of world.gears) { g.taken = true; g.pop = 0; g.mesh.visible = false; }
  for (const c of world.chips) { c.taken = true; c.pop = 0; c.mesh.visible = false; }
  for (const n of world.npcs ?? []) n.talked = true;
  ui.gearCount.parentElement.classList.add('hidden');
  ui.chipPill.classList.add('hidden');
  ui.timer.classList.add('hidden');
  // the ghost: a see-through Bolt running your best run (made fresh so it wears your hat)
  if (trial.best?.ghost?.length) {
    trial.ghostObj = new trials.Ghost(bolt, scene);
    trial.ghostObj.start(trial.best.ghost);
    trial.ghost = trial.ghostObj;
  }
  startGame();
}

function beginTrialRun() {
  countdown = 3.999;
  lastCount = 0;
  $('trialClock').classList.remove('hidden');
  updateTrialClock();
  ui.levelName.querySelector('h2').textContent = '⏱ ' + LEVELS[trial.level].label;
  const b = trial.best;
  const m = b ? trials.medalFor(b.time, LEVELS[trial.level].par) : null;
  ui.levelName.querySelector('p').textContent = b ? `Your best: ${formatTrial(b.time)}${m ? '  ' + m.icon : ''}  ·  Beat the ghost!` : 'Reach the exit as fast as you can!';
  ui.levelName.classList.add('show');
  setTimeout(() => ui.levelName.classList.remove('show'), 3200);
}

let lastCount = 0;
function updateCountdown(dt) {
  countdown -= dt;
  input.consumeJump(); input.consumeDash(); input.consumeAction();   // no moving before GO
  player.vel.set(0, 0, 0);
  const el = $('countdown');
  const n = Math.ceil(countdown - 1);   // 3, 2, 1, then 0 = GO
  if (n !== lastCount) {
    lastCount = n;
    el.textContent = n > 0 ? n : 'GO!';
    el.classList.remove('hidden', 'pop');
    void el.offsetWidth;
    el.classList.add('pop');
    sfx.play(n > 0 ? 'checkpoint' : 'upgrade');
  }
  if (countdown <= 1) {      // GO! The race is on (GO! stays on screen for a moment)
    countdown = 0;
    setTimeout(() => $('countdown').classList.add('hidden'), 700);
  }
  trial.ghost?.update(0);
}

function updateTrialClock() {
  const b = trial.best;
  let html = formatTrial(elapsed);
  if (b) {
    html += `<small>Best ${formatTrial(b.time)}</small>`;
  }
  $('trialClock').innerHTML = html;
}

function formatTrial(s) {
  const m = Math.floor(s / 60);
  const sec = s - m * 60;
  return `${m}:${sec.toFixed(2).padStart(5, '0')}`;
}

function finishTrial() {
  state = 'complete';
  bolt.happy = true;
  bolt.setMood('love', 4);
  player.vel.set(0, 0, 0);
  sfx.play('win');
  ui.hint.classList.remove('show');
  const lv = LEVELS[trial.level];
  const time = elapsed;
  const old = trial.best;
  const medal = trials.medalFor(time, lv.par);
  let note = '';
  if (usedCheats) note = '🛠 Cheats on, not recorded';
  else if (!old || time < old.time) {
    trials.saveBest(trial.level, time, trial.rec.samples);
    note = old ? `🏆 New best! ${(old.time - time).toFixed(2)}s faster than before` : '🏆 Your first race on this level!';
  } else note = `Your best is still ${formatTrial(old.time)} (${(time - old.time).toFixed(2)}s slower)`;
  if (!usedCheats && medal) {
    badges.unlock('racer');
    if (medal.id === 'gold') badges.unlock('goldRacer');
  }
  ui.completeTitle.textContent = '⏱ ' + formatTrial(time);
  const goals = trials.medalTimes(lv.par).map((x) => `${x.icon} ${formatTime(x.time)}`).join('   ');
  ui.completeStats.innerHTML = '';
  const big = document.createElement('div');
  big.className = 'trialMedal';
  big.textContent = medal ? `${medal.icon} ${medal.name} medal!` : 'No medal yet. Keep trying!';
  ui.completeStats.appendChild(big);
  const g = document.createElement('div');
  g.textContent = goals;
  ui.completeStats.appendChild(g);
  const n = document.createElement('div');
  n.className = note.startsWith('🏆') ? 'newBest' : '';
  n.textContent = note;
  ui.completeStats.appendChild(n);
  ui.completeText.textContent = lv.label + ' · Time Trial';
  ui.nextBtn.classList.add('hidden');
  $('againBtn').textContent = '↺ Race again';
  $('trialClock').classList.add('hidden');
  ui.complete.classList.remove('hidden');
}

// Leaves Time Trial mode (back to the normal story game)
function endTrial() {
  countdown = 0;
  $('countdown').classList.add('hidden');
  $('trialClock').classList.add('hidden');
  $('againBtn').textContent = 'Play again';
  if (!trial) return;
  if (trial.ghostObj) scene.remove(trial.ghostObj.group);
  trial = null;
  ui.gearCount.parentElement.classList.remove('hidden');
  ui.chipPill.classList.toggle('hidden', world.chips.length === 0);
  ui.timer.classList.remove('hidden');
  resetLevel();
}

// ---------- Memory chips ----------
function showMemory() {
  const m = world.memories[chipsGot - 1];
  if (!m) return;
  showCard(`💾 Memory ${chipsGot} of ${world.chips.length}`, m.title, m.text, false);
}

// The glowing pop-up card (used for memory chips and for learning new moves)
// Memory chips and new moves show their card a moment after you grab them, but only while you're
// really playing (not paused, not in a movie), one at a time.
function queueCard(fn) { cardQueue.push({ fn, wait: 0.45 }); }
function updateCards(dt) {
  const c = cardQueue[0];
  if (!c) return;
  c.wait -= dt;
  if (c.wait <= 0) { cardQueue.shift(); c.fn(); }
}

function showCard(top, title, text, isUpgrade) {
  state = 'memory';
  memoryTimer = 0;
  ui.memoryNum.textContent = top;
  ui.memoryTitle.textContent = title;
  ui.memoryText.textContent = text;
  ui.memory.classList.toggle('upgrade', isUpgrade);
  ui.memory.classList.remove('hidden');
  ui.hint.classList.remove('show');
}

function learnMove(move) {
  save.moves[move] = true;
  writeSave();
  refreshMoveButtons();
  const m = MOVES[move];
  showCard('⚡ New move!', m.name, isTouch() ? m.touch : m.how, true);
}

function closeMemory() {
  ui.memory.classList.add('hidden');
  state = 'playing';
  input.consumeJump();
  if (hintIndex >= 0) ui.hint.classList.add('show');
}

$('startBtn').addEventListener('click', () => startGame());
$('againBtn').addEventListener('click', () => { if (trial) { startTrial(trial.level); return; } resetLevel(); startGame(); });
$('nextBtn').addEventListener('click', () => { loadLevel(levelIndex + 1); startGame(); });
$('menuBtn').addEventListener('click', () => { resetLevel(); showTitle(); });
$('memoryBtn').addEventListener('click', () => closeMemory());
$('recordsBtn').addEventListener('click', () => showRecords());

// ---------- Graphics quality (High = realistic, Low = smooth on phones) ----------
function setQuality(q) {
  gfx.setQuality(q);
  save.quality = q;
  writeSave();
  for (const b of document.querySelectorAll('.qualityBtn')) b.textContent = `✨ Graphics: ${q === 'high' ? 'High' : 'Low'}`;
}
for (const b of document.querySelectorAll('.qualityBtn')) {
  b.addEventListener('click', () => setQuality(gfx.quality === 'high' ? 'low' : 'high'));
}

// ---------- Pause ----------
function pauseGame() {
  if (state !== 'playing') return;
  state = 'paused';
  $('pause').classList.remove('hidden');
}
function resumeGame() {
  if (state !== 'paused') return;
  $('pause').classList.add('hidden');
  state = 'playing';
  input.consumeJump();
  input.consumeDash();
  input.consumeAction();
  clock.getDelta();   // don't count the paused time
}
$('pauseBtn').addEventListener('click', (e) => { e.currentTarget.blur(); pauseGame(); });
$('resumeBtn').addEventListener('click', () => resumeGame());
$('restartBtn').addEventListener('click', () => { $('pause').classList.add('hidden'); if (trial) { startTrial(trial.level); return; } resetLevel(); startGame(); });
$('pauseMenuBtn').addEventListener('click', () => { $('pause').classList.add('hidden'); resetLevel(); showTitle(); });
// Switching to another app or tab pauses the game automatically
// (window.noAutoPause is only for testing)
document.addEventListener('visibilitychange', () => { if (document.hidden && !window.noAutoPause) pauseGame(); });

// ---------- "Turn your phone sideways" tip ----------
function updateRotateTip() {
  const upright = innerHeight > innerWidth * 1.1;
  $('rotateTip').classList.toggle('hidden', !(isTouch() && upright && state === 'playing'));
  $('pauseBtn').classList.toggle('hidden', state !== 'playing');
  $('photoBtn').classList.toggle('hidden', state !== 'playing');
}
addEventListener('resize', updateRotateTip);
$('recordsClose').addEventListener('click', () => ui.records.classList.add('hidden'));
input.onKey = (code) => {
  if (code === 'KeyM' && state !== 'admin') showToast(sfx.toggleMute() ? '🔇 Sound off' : '🔊 Sound on', 1);
  if (code === 'KeyC' && state === 'playing') nextCamMode();
  if (code === 'KeyO' && state === 'playing') openPhoto();
  if (code === 'Escape' || code === 'KeyP') {
    if (state === 'playing') pauseGame();
    else if (state === 'paused') resumeGame();
  }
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
  if (!confirm('Reset your save? This locks all levels again and deletes your records, gears and everything from the shop. It can\'t be undone.')) return;
  save.unlocked = 0;
  save.records = {};
  trials.clearAll();
  save.wallet = 0; save.owned = {}; save.equip = null; save.upgrades = {};
  save.badges = {}; save.stats = {}; save.gearsBanked = {};
  showBankedGears();
  prepareSave(save);
  applyLook(save.equip);
  applyUpgrades();
  for (const k of Object.keys(save.moves)) delete save.moves[k];
  refreshMoveButtons();
  writeSave();
  showToast('🗑 Save reset', 1.6);
});
$('gearsBtn').addEventListener('click', () => {
  save.wallet += 100;
  writeSave();
  showToast(`⚙ +100 gears (you have ${save.wallet})`, 1.6);
});
$('learnBtn').addEventListener('click', () => {
  for (const k of Object.keys(MOVES)) save.moves[k] = true;
  writeSave();
  refreshMoveButtons();
  for (const u of world.upgrades) { u.taken = true; u.mesh.visible = false; }
  showToast('⚡ All moves learned', 1.6);
});
$('adminClose').addEventListener('click', () => closeAdmin());

// ---------- Effects: dust puffs and double-jump rings ----------
const effects = [];
const dustGeo = new THREE.SphereGeometry(0.12, 6, 5);
const ringGeo = new THREE.TorusGeometry(0.4, 0.05, 8, 28).rotateX(Math.PI / 2);

// ---------- Particles (dust, sparks, sparkles, splashes, embers, motes) ----------
const fx = createParticles(scene);
const reactions = createReactions(scene);
const lightPool = createLightPool(scene, 6);   // only the 6 lamps nearest Bolt are real lights (much faster)
const fxPos = new THREE.Vector3();

// What is Bolt standing on? ('grass', 'jungle', 'stone', 'temple', 'raft')
function surfaceUnder() {
  return player.ground?.surface ?? world.surface ?? 'grass';
}
// dust color for each kind of ground (darker in the dim temple, so it doesn't glow)
const DUST = { grass: 0xcdbf98, jungle: 0xb3a275, stone: 0xc9c0ad, temple: 0xb8a588, raft: 0xc9b38a };
function dustColor() {
  const c = new THREE.Color(DUST[surfaceUnder()] ?? DUST.grass);
  return c.multiplyScalar(world.dustLight ?? 1).getHex();
}
function isHard(surface) { return surface === 'stone' || surface === 'temple'; }

function spawnDust(count, color = null) {
  fx.dust(player.pos, count, color ?? dustColor(), 2, 0.32);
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
    if (e.gravity) e.vel.y -= 25 * dt;
    if (e.spin) { e.mesh.rotation.x += e.spin * dt; e.mesh.rotation.z += e.spin * 0.7 * dt; }
    e.mesh.position.addScaledVector(e.vel, dt);
    if (e.grow) e.mesh.scale.setScalar(1 + k * e.grow);
    e.mesh.material.opacity = (1 - k) * 0.9;
  }
}

// ---------- Ground pound: shockwave, smash enemies, break cracked floors ----------
const rockGeo = new THREE.BoxGeometry(0.28, 0.2, 0.24);
const POUND_RADIUS = 3;

function shockwave() {
  for (let i = 0; i < 2; i++) {
    const m = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: i ? 0xffd34d : 0xffffff, transparent: true, opacity: 0.9 }));
    m.position.set(player.pos.x, player.pos.y + 0.1, player.pos.z);
    scene.add(m);
    effects.push({ mesh: m, life: 0.4 + i * 0.1, max: 0.4 + i * 0.1, vel: new THREE.Vector3(), grow: 13 + i * 3 });
  }
  camShake = 0.3;
  for (const e of world.enemies) {
    const dx = e.pos.x - player.pos.x, dz = e.pos.z - player.pos.z;
    if (Math.hypot(dx, dz) < (e.poundReach ?? POUND_RADIUS) && Math.abs(e.pos.y - player.pos.y) < (e.poundHeight ?? 1.5) && e.knockOut?.()) {
      spawnRing(0xffc93c);
    }
  }
}

function groundPound() {
  sfx.play('pound');
  badges.event('pound');
  bolt.squash(0.5);
  fx.dustRing(player.pos, 28, dustColor(), 7, 0.55);
  if (isHard(surfaceUnder())) fx.sparks(fxPos.copy(player.pos).setY(player.pos.y + 0.1), 20, 6);
  shockwave();
  // Landed on a cracked floor? Smash it!
  const floor = world.breakables.find((b) => !b.broken &&
    player.pos.x > b.min.x - 0.3 && player.pos.x < b.max.x + 0.3 &&
    player.pos.z > b.min.z - 0.3 && player.pos.z < b.max.z + 0.3 &&
    Math.abs(player.pos.y - b.max.y) < 0.05);
  if (floor) breakFloor(floor);
}

function breakFloor(floor) {
  world.breakFloor(floor);
  sfx.play('break');
  fx.dustRing(fxPos.set((floor.min.x + floor.max.x) / 2, floor.max.y, (floor.min.z + floor.max.z) / 2), 36, dustColor(), 5, 0.8);
  fx.dust(fxPos, 20, dustColor(), 3, 0.7);
  player.onGround = false;
  player.poundBounce = 0;
  const mat = new THREE.MeshStandardMaterial({ color: 0xa39a86, transparent: true, flatShading: true });
  for (let i = 0; i < 18; i++) {
    const m = new THREE.Mesh(rockGeo, mat.clone());
    m.position.set(
      floor.min.x + Math.random() * (floor.max.x - floor.min.x),
      floor.max.y - Math.random() * 0.3,
      floor.min.z + Math.random() * (floor.max.z - floor.min.z),
    );
    scene.add(m);
    const life = 0.8 + Math.random() * 0.4;
    effects.push({
      mesh: m, life, max: life, gravity: true, spin: 6 + Math.random() * 6, grow: 0,
      vel: new THREE.Vector3((Math.random() - 0.5) * 4, 2 + Math.random() * 3, (Math.random() - 0.5) * 4),
    });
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
  shieldReady = !!save.upgrades.shield;
  player.reset(respawnPoint);
  pet.snap(player);
  bolt.setMood('sad', 2);
  hurtThisRun = true;
  if (bossWatch.woke) bossWatch.hurt = true;
  hearts = maxHearts();
  invuln = 1;
  snapCamera = true;
  updateHud();
  showToast(message);
}

function hurt(fromX, fromZ) {
  if (invuln > 0) return;
  if (cheats.god) return;   // admin cheat: nothing can hurt Bolt
  if (shieldReady) {         // Shield upgrade: the bubble pops instead of losing a heart
    shieldReady = false;
    invuln = 1;
    sfx.play('bonk');
    fx.sparkle(fxPos.set(player.pos.x, player.pos.y + 0.6, player.pos.z), 30, 0x6ff3ff, 0.8);
    player.knockback(fromX, fromZ);
    showToast('🛡️ Your shield blocked the hit!', 1.4);
    return;
  }
  hearts--;
  hurtThisRun = true;
  if (bossWatch.woke) bossWatch.hurt = true;
  updateHud();
  sfx.play('hurt');
  bolt.squash(0.75);
  bolt.flinch = 0.45;                // ouch! leans back, arms up
  bolt.setMood('scared', 1.2);
  // sparks fly from Bolt's shell and a puff of smoke
  fxPos.set(player.pos.x, player.pos.y + 0.6, player.pos.z);
  fx.sparks(fxPos, 16, 4, 0xffd080);
  fx.smoke(fxPos, 5);
  if (hearts <= 0) {
    respawn('Out of hearts! Back to the checkpoint');
    return;
  }
  player.knockback(fromX, fromZ);
  invuln = save.easy ? 2.2 : 1.4;
}

// Each gear pays out only once: after that it's 'banked' and comes back as a see-through ghost gear
// (you can still pick it up to find all the gears in a run, but it doesn't add to your wallet again).
const ghostGearMat = new THREE.MeshStandardMaterial({ color: 0xcfe6ff, transparent: true, opacity: 0.35, metalness: 0.2, roughness: 0.4, depthWrite: false });
function gearKey(g) { return `${levelIndex}:${g.pos.x.toFixed(1)},${g.pos.y.toFixed(1)},${g.pos.z.toFixed(1)}`; }
function showBankedGears() {
  for (const g of world?.gears ?? []) {
    g.key ??= gearKey(g);
    const banked = !!save.gearsBanked[g.key];
    g.mesh.traverse((m) => {
      if (!m.isMesh) return;
      m.userData.realMat ??= m.material;
      m.material = banked ? ghostGearMat : m.userData.realMat;
      m.castShadow = !banked;
    });
  }
}

function collectGear(g) {
  g.taken = true;
  g.pop = 0.3;
  gearsGot++;
  g.key ??= gearKey(g);
  const isNew = !save.gearsBanked[g.key];
  if (isNew && !cheatsOn()) { save.gearsBanked[g.key] = 1; save.wallet++; writeSave(); }
  updateHud();
  sfx.play('gear');
  if (!(bolt.moodTimer > 0)) bolt.setMood('happy', 0.6);
  fx.sparkle(g.mesh.position, 16, 0xffd35a, 0.4);
  if (gearsGot === world.gears.length) showToast('⚙ All gears found!', 2);
  if (isNew) badges.event('gear');
}

// ---------- Gameplay each frame ----------
const playerCenter = new THREE.Vector3();

function updatePlaying(dt) {
  updateCards(dt);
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
  if (player.ground) player.carry(player.ground.delta, world.solids);

  if (cheatsOn()) usedCheats = true;
  if (cheats.fly) player.canDouble = true;
  const fallSpeed = -player.vel.y;   // how fast Bolt was falling (for how hard he lands)
  const events = player.update(dt, input, moveYaw, world.solids);

  // Boss fight: the camera turns by itself to keep the boss (or the stuck fist) in view
  const focus = mode.follow && manualCam > 0.6 ? world.enemies.find((e) => e.camFocus)?.camFocus() : null;
  if (focus) {
    const want = Math.atan2(player.pos.x - focus.x, player.pos.z - focus.z);
    camYaw += angleDiff(camYaw, want) * Math.min(1, dt * 2.5);
  }
  // Camera gently swings round behind Bolt while you run forward (not when you're steering it)
  else if (mode.follow && hasInput && mv.y > 0.3 && manualCam > 0.8 && player.stun <= 0) {
    camYaw += angleDiff(camYaw, player.facing + Math.PI) * Math.min(1, dt * 1.6 * mv.y);
  }
  for (const e of events) {
    if (e === 'jump') { sfx.play('jump'); bolt.stretch(1.3); spawnDust(5); }
    if (e === 'double') { sfx.play('double'); bolt.stretch(1.4); spawnRing(); }
    if (e === 'land') {
      // the harder the landing, the bigger the squash, the dust and the thump
      const hard = clamp((fallSpeed - 3) / 15, 0, 1);
      sfx.landOn(surfaceUnder(), hard);
      bolt.squash(0.85 - hard * 0.3);
      spawnDust(4 + Math.round(hard * 10));
      if (hard > 0.5) fx.dustRing(player.pos, 14, dustColor(), 3.5, 0.35);
      camDip = Math.max(camDip, hard * 0.35);
    }
    if (e === 'dash') { sfx.play('dash'); bolt.stretch(1.25); spawnRing(0xffb15a); }
    if (e === 'slide') { sfx.play('slide'); spawnDust(8); }
    if (e === 'wallJump') { sfx.play('wallJump'); bolt.stretch(1.35); spawnDust(5); }
    if (e === 'glideStart') { sfx.play('glide'); badges.event('glide'); }
    if (e === 'chargeStart') sfx.play('charge');
    if (e === 'chargeJump') { sfx.play('bigJump'); bolt.stretch(1.6); spawnRing(0x6ff3ff); spawnRing(0xffd34d); spawnDust(10); }
    if (e === 'grab') { sfx.play('grab'); bolt.stretch(1.2); badges.event('grab'); }
    if (e === 'climbed') spawnDust(4);
    if (e === 'bigJump') { sfx.play('bigJump'); bolt.stretch(1.5); spawnRing(0xffd34d); spawnRing(0xffb15a); }
    if (e === 'poundStart') sfx.play('poundStart');
    if (e === 'pound') groundPound();
  }
  // dash: a glowing streak behind Bolt. Slide: dust (and metal sparks on stone floors)
  if (player.dashTime > 0) { fx.trail(fxPos.set(player.pos.x, player.pos.y + 0.55, player.pos.z)); fx.trail(fxPos); }
  if (player.slideTime > 0 && player.onGround) {
    if (Math.random() < 0.6) fx.dust(player.pos, 1, dustColor(), 1, 0.3);
    if (isHard(surfaceUnder()) && Math.random() < 0.5) fx.sparks(fxPos.set(player.pos.x, player.pos.y + 0.05, player.pos.z), 2, 2.5);
  }
  // sliding down a wall: sparks scrape off where Bolt touches it
  if (player.moves?.wall && !player.onGround && player.wallTimer > 0 && player.vel.y < -1 && Math.random() < 0.5) {
    fx.sparks(fxPos.set(player.pos.x - player.wallNormal.x * 0.45, player.pos.y + 0.5, player.pos.z - player.wallNormal.z * 0.45), 2, 1.5);
  }

  updateShopStuff(dt);

  // Fell off the world / into the river
  if (player.pos.y < world.killY) {
    if (world.water !== undefined) {   // fell in the river: a big splash where he went in
      fx.splash(fxPos.set(player.pos.x, world.water, player.pos.z));
      sfx.splash();
    }
    if (world.lava) {                   // fell in the lava: a burst of sparks and smoke
      fxPos.set(player.pos.x, world.killY + 0.2, player.pos.z);
      fx.sparks(fxPos, 24, 6, 0xffa040);
      fx.smoke(fxPos, 8);
    }
    respawn(world.lava ? 'Too hot! Try again' : world.water !== undefined ? 'Splash! Try again' : 'Whoops! Try again');
    badges.unlock('oops');
  }

  // Guardian Tamer badge: beat the boss without getting hurt
  const boss = world.enemies.find((e) => e.camFocus);
  if (boss && !bossWatch.done) {
    if (boss.phase > 0 && !boss.defeated && !bossWatch.woke) bolt.setMood('determined', 3);   // here we go!
    if (boss.phase > 0 && !boss.defeated) bossWatch.woke = true;
    if (boss.defeated && bossWatch.woke) {
      bossWatch.done = true;
      if (!bossWatch.hurt && !usedCheats) badges.unlock('guardian');
    }
  }

  // Enemies
  if (invuln > 0) {
    invuln -= dt;
    bolt.group.visible = invuln <= 0 || Math.floor(invuln * 12) % 2 === 0;
  }
  for (const e of world.enemies) {
    const r = e.check(player);
    if (r === 'bonk') {   // Stone Beetle: too hard to squash, Bolt just bounces off
      player.bounce(); sfx.play('bonk'); bolt.squash(0.8); spawnRing(0xb7ae9a);
      fx.sparks(fxPos.copy(player.pos), 10, 3.5, 0xfff0c0);   // metal on stone
    } else if (r === 'stomp') {
      const wasPounding = player.pound === 'fall';
      player.bounce(); sfx.play('stomp'); bolt.stretch(1.3); spawnRing(0xffc93c);
      bolt.setMood('happy', 0.8);
      badges.event('stomp');
      fx.dust(fxPos.copy(e.pos), 8, dustColor(), 2.5, 0.4);
      fx.sparkle(fxPos.setY(e.pos.y + 0.4), 8, 0xffe08a, 0.4);
      if (wasPounding) shockwave();
    }
    else if (r === 'launch') {   // bouncy mushroom: BOING, way up into the air
      player.vel.y = e.power * player.jumpMul;
      player.onGround = false;
      player.coyote = 0;
      player.cut = true;          // letting go of jump doesn't cut this bounce short
      player.canDouble = true;
      player.pound = null;
      bolt.stretch(1.4);
      fx.sparkle(fxPos.set(e.pos.x, e.pos.y + 0.2, e.pos.z), 14, 0xffe0f0, 0.5);
    }
    else if (r === 'hurt') hurt(e.pos.x, e.pos.z);
    if (e.sound) {
      const sp = e.soundPos ?? e.pos;   // (the Stone Guardian is heard from anywhere in its arena)
      const near = Math.hypot(sp.x - player.pos.x, sp.z - player.pos.z);
      if (near < 9) sfx.play(e.sound);
      if (e.sound === 'thud' && near < 7) { camShake = 0.25; }
      e.sound = null;
    }
    if (e.toast) { showToast(e.toast, 3); e.toast = null; }   // a danger (or the Heart Gear) can show a message
    if (e.justSnapped) {
      e.justSnapped = false;
      if (e.pos.distanceTo(player.pos) < 10) sfx.play('snap');
    }
  }

  // Time Trial: remember this run for the ghost, move the ghost, and update the race clock
  if (trial) {
    trial.rec.add(dt, player.pos, player.facing);
    trial.ghost?.update(elapsed);
    updateTrialClock();
  }

  // Gears
  playerCenter.set(player.pos.x, player.pos.y + 0.55, player.pos.z);
  if (!trial) for (const g of world.gears) {
    if (!g.taken && g.mesh.position.distanceTo(playerCenter) < 1.0) collectGear(g);
  }
  // your pet fetches gears too
  const fetched = pet.update(dt, t, player, trial ? null : world.gears, true);
  if (fetched && !fetched.taken) collectGear(fetched);

  // Memory chips
  if (!trial) for (const c of world.chips) {
    if (!c.taken && c.pos.distanceTo(playerCenter) < 1.2) {
      c.taken = true;
      c.pop = 0.4;
      chipsGot++;
      updateHud();
      sfx.play('chip');
      fx.sparkle(c.pos, 30, 0x6ff3ff, 0.6);
      queueCard(showMemory);
    }
  }

  // Upgrade chips (new moves)
  for (const u of world.upgrades) {
    if (!u.taken && u.pos.distanceTo(playerCenter) < 1.3) {
      u.taken = true;
      u.pop = 0.4;
      sfx.play('upgrade');
      fx.sparkle(u.pos, 36, 0xffa040, 0.7);
      queueCard(() => learnMove(u.move));
    }
  }

  // People to meet: walk up to them and they talk to you (once)
  if (!trial) for (const n of world.npcs ?? []) {
    if (!n.talked && Math.hypot(player.pos.x - n.pos.x, player.pos.z - n.pos.z) < 2.8 && Math.abs(player.pos.y - n.pos.y) < 1.5) {
      n.talked = true;
      sfx.play('talk');
      player.vel.set(0, player.vel.y, 0);
      showCard(`🤖 You met someone new!`, n.title, n.text, false);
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
      shieldReady = !!save.upgrades.shield;
      sfx.play('checkpoint');
      bolt.setMood('happy', 1.5);
      fx.sparkle(fxPos.set(c.pos.x, c.pos.y + 1, c.pos.z), 30, 0x7dff9a, 1.2);
      showToast('✔ Checkpoint!');
    }
  }

  // Tutorial hints
  if (!trial) for (let i = hintIndex + 1; i < world.hints.length; i++) {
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
    if (trial) finishTrial(); else startTravel();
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
const camRay = new THREE.Raycaster();
const camDir = new THREE.Vector3();
const tmp = new THREE.Vector3();

// How far a ray goes before it hits a box (Infinity if it misses). Used so the camera never goes inside a block.
function rayHitsBox(o, dir, s, far) {
  let t0 = 0, t1 = far;
  for (const ax of ['x', 'y', 'z']) {
    const inv = 1 / (dir[ax] || 1e-9);
    let a = (s.min[ax] - o[ax]) * inv, b = (s.max[ax] - o[ax]) * inv;
    if (a > b) [a, b] = [b, a];
    t0 = Math.max(t0, a); t1 = Math.min(t1, b);
    if (t0 > t1) return Infinity;
  }
  return t0 > 0 ? t0 : Infinity;   // (starting inside a box doesn't count)
}
function cameraRoom(origin, dir, far) {
  let best = far;
  for (const s of world.solids) {
    // tiny things (posts, gears, steps) don't push the camera in: it would jump around too much
    if ((s.max.x - s.min.x) * (s.max.z - s.min.z) < 0.5 && s.max.y - s.min.y < 1.5) continue;
    const d = rayHitsBox(origin, dir, s, best);
    if (d < best) best = d;
  }
  return best;
}

function updateCamera(dt) {
  let mode = CAM_MODES[camMode];
  let yaw = camYaw;
  if (state === 'title') yaw = t * 0.25;
  if (state === 'complete') yaw = camYaw + Math.sin(t * 0.5) * 0.4;
  if (state === 'title' || state === 'complete') mode = CAM_MODES[0];
  if (state === 'shop') { shopCamera(dt); return; }
  if (state === 'photo') { photo.update(dt); return; }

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
    let d = dist;
    // If a wall or platform is between Bolt and the camera, move the camera in front of it
    camDir.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
    tmp.set(player.pos.x, player.pos.y + 1.1, player.pos.z);
    const room = cameraRoom(tmp, camDir, dist + 0.4);
    if (room < dist + 0.4) d = Math.max(1.0, room - 0.4);
    if (world.camBlockers.length) {
      camRay.set(tmp, camDir);
      camRay.far = dist;
      const hit = camRay.intersectObjects(world.camBlockers, false)[0];
      if (hit) d = Math.min(d, Math.max(1.2, hit.distance - 0.4));
    }
    const h = Math.cos(pitch) * d;
    tmp.set(player.pos.x + Math.sin(yaw) * h, player.pos.y + 1.1 + Math.sin(pitch) * d, player.pos.z + Math.cos(yaw) * h);
    const k = snapCamera ? 1 : 1 - Math.exp(-5 * dt);
    camera.position.lerp(tmp, k);
    if (d < dist) camera.position.copy(tmp);   // never let the camera slide through a wall
    tmp.set(player.pos.x, player.pos.y + 1.1, player.pos.z);
    camLook.lerp(tmp, snapCamera ? 1 : 1 - Math.exp(-10 * dt));
    camera.lookAt(camLook);
  }
  if (camDip > 0.001) {
    camera.position.y -= camDip;
    camDip *= Math.exp(-dt * 7);
  }
  if (camShake > 0) {
    camShake -= dt;
    const a = camShake * 0.6;
    camera.position.x += (Math.random() - 0.5) * a;
    camera.position.y += (Math.random() - 0.5) * a;
  }
  snapCamera = false;

  sun.position.copy(player.pos).add(SUN_OFFSET);
  sun.target.position.copy(player.pos);
}

// ---------- Gear Shop ----------
let trail = 'none';
const pet = new Pet(scene);
let shieldReady = false;
let shopFrom = null;     // where the shop was opened from ('title' or 'playing')
let shopLock = false;    // after leaving the shopkeeper, walk away before he opens the shop again

// Show a color / hat / trail on Bolt
function applyLook(look) {
  bolt.setColor(item('colors', look.color) ?? item('colors', 'white'));
  bolt.setHat(look.hat);
  trail = look.trail;
  pet.set(look.pet ?? 'none', player);
}
// Turn on the upgrades you bought
function applyUpgrades() {
  const u = save.upgrades;
  player.speedMul = u.speed ? 1.12 : 1;
  player.dashMul = u.dash ? 1.3 : 1;
  player.jumpMul = u.jump ? 1.08 : 1;
  updateShopButton();
  refreshMoveButtons();
}
function updateShopButton() { $('shopBtn').textContent = `🛒 Shop (⚙${save.wallet})`; }

const shop = createShop({
  save, writeSave, sfx,
  apply: applyLook,
  onBuy: (tab) => {
    badges.unlock('shopper');
    if (tab === 'pets') badges.unlock('pet');
    if (Object.keys(save.owned).filter((k) => k.startsWith('hats:') && k !== 'hats:none').length >= 5) badges.unlock('fashion');
  },
  onUpgrade: (id) => {
    applyUpgrades();
    if (id === 'heart' && shopFrom !== 'playing') hearts = maxHearts();   // bought on the title screen: start full
    if (shopFrom !== 'playing') return;
    if (id === 'shield') shieldReady = true;          // works right away
    if (id === 'heart') { hearts++; updateHud(); }    // the new heart comes full
  },
  onClose: closeShop,
});
function openShop() {
  if (state !== 'title' && state !== 'playing') return;
  shopFrom = state;
  state = 'shop';
  ui.title.classList.add('hidden');
  ui.hint.classList.remove('show');
  shopCamT = 0;
  shop.open();
}
function closeShop() {
  updateShopButton();
  for (const g of world.gears) if (!g.taken) g.mesh.visible = true;
  if (shopFrom === 'title') showTitle();
  else { state = 'playing'; shopLock = true; input.consumeJump(); }
}
$('shopBtn').addEventListener('click', openShop);

// ---------- Photo mode (O) ----------
const photo = createPhoto({
  camera, canvas, input, bolt, player, sfx,
  onSnap: () => badges.unlock('photo'),
  onExit: () => { state = 'playing'; snapCamera = true; input.consumeJump(); input.consumeAction(); },
});
function openPhoto() {
  if (state === 'paused') $('pause').classList.add('hidden');
  else if (state !== 'playing') return;
  state = 'photo';
  ui.hint.classList.remove('show');
  photo.open(camYaw);
}
$('photoBtn').addEventListener('click', (e) => { e.currentTarget.blur(); openPhoto(); });
$('pausePhotoBtn').addEventListener('click', openPhoto);
$('badgesBtn').addEventListener('click', () => badges.open());
function updateBadgesButton() { $('badgesBtn').textContent = `🏅 Badges (${badges.count()})`; }
addEventListener('keydown', (e) => { if (e.key === 'Escape' && state === 'shop') shop.close(); });
applyLook(save.equip);
applyUpgrades();

// In the shop the camera looks at Bolt from the front, with Bolt on the left (the shop is on the right)
let shopCamT = 0;
function shopCamera(dt) {
  shopCamT += dt;
  const wide = innerWidth > 700 && innerWidth > innerHeight;
  const f = player.facing + Math.sin(shopCamT * 0.4) * 0.45;    // slowly swing round to show him from all sides
  const fx_ = Math.sin(f), fz_ = Math.cos(f);
  tmp.set(player.pos.x + fx_ * 3.4, player.pos.y + 1.3, player.pos.z + fz_ * 3.4);
  camera.position.lerp(tmp, 1 - Math.exp(-6 * dt));
  // look a bit to Bolt's side so he shows up on the left (or higher up on phones, where the shop is at the bottom)
  tmp.set(player.pos.x, player.pos.y + (wide ? 0.6 : -0.4), player.pos.z);
  if (wide) tmp.add(new THREE.Vector3(fz_, 0, -fx_).multiplyScalar(1.2));
  camLook.lerp(tmp, 1 - Math.exp(-6 * dt));
  camera.lookAt(camLook);
  sun.position.copy(player.pos).add(SUN_OFFSET);
  sun.target.position.copy(player.pos);
  // hide gears that would block the view of Bolt (they come back when the shop closes)
  for (const g of world.gears) if (!g.taken) g.mesh.visible = g.mesh.position.distanceTo(camera.position) > 2.6;
}

// Each frame while playing: trails, gear magnet, shield bubble, shopkeepers
function updateShopStuff(dt) {
  const speed = Math.hypot(player.vel.x, player.vel.z);
  if (trail !== 'none' && (speed > 1.5 || !player.onGround)) {
    const n = trail === 'rainbow' ? 2 : Math.random() < 0.55 ? 1 : 0;
    for (let i = 0; i < n; i++) fx.shopTrail(fxPos.set(player.pos.x, player.pos.y + 0.5, player.pos.z), trail, t);
  }
  if (save.upgrades.magnet || save.upgrades.grab) {
    for (const g of world.gears) {
      if (g.taken) continue;
      const d = g.mesh.position.distanceTo(playerCenter);
      if (d < (save.upgrades.grab ? 6 : 3.5)) {
        g.home ??= g.pos.clone();
        g.pos.lerp(playerCenter, Math.min(1, dt * (10 / Math.max(d, 0.5))));
        g.mesh.position.x = g.pos.x;
        g.mesh.position.z = g.pos.z;
      }
    }
  }
  bolt.shield.visible = shieldReady && state === 'playing';
  for (const s of world.shops ?? []) {
    const d = Math.hypot(player.pos.x - s.pos.x, player.pos.z - s.pos.z);
    if (d > 3) shopLock = false;
    else if (d < 1.1 && Math.abs(player.pos.y - s.pos.y) < 1 && !shopLock && player.onGround) openShop();
  }
}

// ---------- Footsteps and world effects ----------
// Each time one of Bolt's feet touches down: a footstep sound and a little puff of dust
function stepFx() {
  const speed = Math.min(1, Math.hypot(player.vel.x, player.vel.z) / 5.5);
  sfx.footstep(surfaceUnder(), speed);
  if (speed > 0.6 && Math.random() < 0.6) fx.dust(player.pos, 1, dustColor(), 0.8, 0.25);
}

// Embers rising from fires, and tiny specks floating in the air around Bolt
let moteTimer = 0;
function worldFx(dt) {
  // wind gusts: white streaks (a few as a warning, lots while it blows); crumbling slabs: dust
  for (const e of world.enemies) {
    if (e.isWind && (e.warning || e.power > 0.1) && Math.random() < (e.power > 0.1 ? 0.9 : 0.35)) {
      for (let k = 0; k < (e.power > 0.1 ? 2 : 1); k++) {
        fxPos.set(e.min.x + Math.random() * (e.max.x - e.min.x), e.min.y + Math.random() * (e.max.y - e.min.y), e.min.z + Math.random() * (e.max.z - e.min.z));
        fx.gust(fxPos, e.dir, e.power > 0.1);
      }
    }
    if (e.fell) { e.fell = false; fx.dust(e.pos, 10, dustColor(), 2, 0.5); }
  }
  for (const f of world.fires ?? []) {
    if (Math.abs(f.x - player.pos.x) > 25 || Math.abs(f.z - player.pos.z) > 25) continue;
    f.t = (f.t ?? Math.random()) - dt;
    if (f.t < 0) { f.t = 0.15 + Math.random() * 0.4; fx.ember(f); }
  }
  const m = world.motes;
  if (m) {
    moteTimer -= dt * m.rate;
    while (moteTimer < 0) {
      moteTimer += 1;
      fx.mote(fxPos.set(player.pos.x + (Math.random() - 0.5) * 14, player.pos.y + Math.random() * 4, player.pos.z + (Math.random() - 0.5) * 14), m.color, m.glow);
    }
  }
}

// ---------- Main loop ----------
function resize() {
  const w = innerWidth, h = innerHeight;
  gfx.resize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();
setQuality(save.quality ?? detectQuality());

loadLevel(save.unlocked);
showTitle();

// ---------- FPS monitor (press F to show/hide) ----------
const fpsEl = $('fps');
let fpsFrames = 0, fpsTime = performance.now(), fpsLast = fpsTime, fpsGap = 0;
fpsEl.classList.toggle('hidden', save.showFps === false);
function updateFps() {
  fpsFrames++;
  const now = performance.now();
  fpsGap = Math.max(fpsGap, now - fpsLast);       // longest wait between two frames
  fpsLast = now;
  if (now - fpsTime >= 500) {                     // update the number twice a second
    const fps = Math.round(fpsFrames * 1000 / (now - fpsTime));
    fpsEl.textContent = `${fps} FPS · ${gfx.quality === 'high' ? 'High' : 'Low'}`;
    fpsEl.className = fpsEl.classList.contains('hidden') ? 'hidden' : fps >= 50 ? '' : fps >= 30 ? 'ok' : 'bad';
    fpsFrames = 0; fpsTime = now;
    // A wait of over 0.4 s means the browser paused the game (hidden tab, loading) — not a slow computer
    if (!document.hidden && fpsGap < 400) gfx.tune(fps);
    fpsGap = 0;
  }
}
addEventListener('keydown', (e) => {
  if ((e.key === 'f' || e.key === 'F') && !e.repeat && state !== 'photo') {
    const hide = !fpsEl.classList.contains('hidden');
    fpsEl.classList.toggle('hidden', hide);
    save.showFps = !hide;
    writeSave();
  }
});

const clock = new THREE.Clock();
function frame() {
  requestAnimationFrame(frame);
  updateFps();
  const dt = Math.min(clock.getDelta(), 1 / 20);
  t += dt;

  // Everything freezes while paused or in the admin panel
  player.wind.x = player.wind.z = 0;   // wind gusts set this again if Bolt is in one
  const frozen = state === 'paused' || state === 'admin' || state === 'shop' || state === 'photo';
  if (!frozen) world.update(dt, t, player);
  updateRotateTip();

  if (state === 'playing' && countdown > 0) updateCountdown(dt);
  else if (state === 'playing') updatePlaying(dt);
  else if (state === 'travel') travel.update(dt);
  else if (state === 'title') { if (input.consumeJump() && $('trialPick').classList.contains('hidden')) startGame(); }
  else if (state === 'memory') {
    memoryTimer += dt;
    if (input.consumeJump() && memoryTimer > 0.6) closeMemory();
  }

  updateCaveLight(dt);

  if (toastTimer > 0) {
    toastTimer -= dt;
    if (toastTimer <= 0) ui.toast.classList.remove('show');
  }

  reactions.update(dt, t, { player, bolt, world, state, people: world.people, lowHearts: hearts === 1 && maxHearts() > 1 });
  bolt.animate(dt, state === 'travel' ? travel.actor : player);
  pet.visible = state !== 'travel';
  if (state !== 'playing' && state !== 'travel' && !frozen) pet.update(dt, t, player, null, false);
  else if (state === 'shop') pet.update(dt, t, player, null, false);
  if (bolt.stepped && state === 'playing') stepFx();
  if (state !== 'travel') updateLandShadow();
  updateEffects(dt);
  if (!frozen) {
    worldFx(dt);
    fx.update(dt, camera, renderer, scene.fog);
  }
  sfx.updateAmbience(dt);
  if (state !== 'travel') updateCamera(dt);   // the travel movie moves the camera itself
  skyDome.position.copy(camera.position);
  skySun.position.copy(camera.position);
  skyHills.position.set(camera.position.x, 0, camera.position.z);
  wind.uTime.value = t;
  lightPool.update(dt, player.pos, levelRoot);
  gfx.render();
  photo.afterRender();
}
frame();

// Handy for testing in the browser console
window.game = { reactions,
  player, loadLevel, startGame,
  get world() { return world; },
  get state() { return state; },
  get hearts() { return hearts; },
  cheats, save, finishLevel, startTravel, travel, openAdmin, setCamMode, learnMove, input, setQuality, gfx, scene, renderer, fx, sfx, bolt, camera,
  get camYaw() { return camYaw; },
  get countdown() { return countdown; },
  get trial() { return trial; },
};
