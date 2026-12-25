// The Gear Shop: spend the gears you collect on colors, hats, trails, pets, moves and upgrades.
// Everything you buy is saved. Tap an item to try it on; tap Buy to keep it.

export const CATALOG = {
  colors: [
    { id: 'white', name: 'Classic White', price: 0, color: 0xeeebe4 },
    { id: 'red', name: 'Racing Red', price: 15, color: 0xc8322c },
    { id: 'blue', name: 'Ocean Blue', price: 15, color: 0x2f6fd0 },
    { id: 'green', name: 'Jungle Green', price: 15, color: 0x3c9a4a },
    { id: 'yellow', name: 'Sunny Yellow', price: 20, color: 0xf2c230 },
    { id: 'purple', name: 'Royal Purple', price: 25, color: 0x7a3cc8 },
    { id: 'black', name: 'Midnight Black', price: 30, color: 0x1c1d22 },
    { id: 'chrome', name: 'Mirror Chrome', price: 60, color: 0xdfe3ea, metal: 1 },
    { id: 'orange', name: 'Tiger Orange', price: 15, color: 0xf07a22 },
    { id: 'pink', name: 'Bubblegum Pink', price: 20, color: 0xf07ab4 },
    { id: 'teal', name: 'Lagoon Teal', price: 20, color: 0x1fa8a0 },
    { id: 'lava', name: 'Lava Red', price: 40, color: 0x8a1a10, metal: 1 },
    { id: 'gold', name: 'Solid Gold', price: 120, color: 0xffc84a, metal: 1 },
    { id: 'diamond', name: 'Ice Diamond', price: 150, color: 0xbff4ff, metal: 1 },
  ],
  hats: [
    { id: 'none', name: 'No Hat', price: 0, icon: '🚫' },
    { id: 'headphones', name: 'Headphones', price: 30, icon: '🎧' },
    { id: 'helmet', name: 'Explorer Helmet', price: 45, icon: '⛑️', desc: 'Its lamp lights up dark places!' },
    { id: 'cowboy', name: 'Cowboy Hat', price: 35, icon: '🤠' },
    { id: 'tophat', name: 'Top Hat', price: 40, icon: '🎩' },
    { id: 'pirate', name: 'Pirate Hat', price: 50, icon: '🏴‍☠️' },
    { id: 'propeller', name: 'Propeller Cap', price: 60, icon: '🧢', desc: 'Spins when you jump!' },
    { id: 'party', name: 'Party Hat', price: 25, icon: '🥳' },
    { id: 'santa', name: 'Santa Hat', price: 40, icon: '🎅' },
    { id: 'wizard', name: 'Wizard Hat', price: 55, icon: '🧙', desc: 'Its stars twinkle!' },
    { id: 'viking', name: 'Viking Helmet', price: 65, icon: '⚔️' },
    { id: 'crown', name: 'Golden Crown', price: 90, icon: '👑' },
    { id: 'halo', name: 'Glowing Halo', price: 110, icon: '😇', desc: 'It floats and glows.' },
  ],
  trails: [
    { id: 'none', name: 'No Trail', price: 0, icon: '🚫' },
    { id: 'sparkle', name: 'Gold Sparkles', price: 30, icon: '✨' },
    { id: 'leaves', name: 'Falling Leaves', price: 30, icon: '🍃' },
    { id: 'bubbles', name: 'Bubbles', price: 35, icon: '🫧' },
    { id: 'fire', name: 'Fire', price: 45, icon: '🔥' },
    { id: 'snow', name: 'Snowflakes', price: 35, icon: '❄️' },
    { id: 'confetti', name: 'Confetti', price: 40, icon: '🎊' },
    { id: 'stars', name: 'Twinkling Stars', price: 50, icon: '⭐' },
    { id: 'lightning', name: 'Lightning', price: 60, icon: '⚡' },
    { id: 'rainbow', name: 'Rainbow', price: 90, icon: '🌈' },
  ],
  moves: [
    { id: 'glide', name: 'Glide Wings', price: 80, icon: '🪂', desc: 'After your double jump, HOLD jump to float down slowly.' },
    { id: 'grab', name: 'Magnet Hand', price: 90, icon: '🧲', desc: 'Grab ledges you just missed and climb up. Also pulls gears from farther away.' },
    { id: 'charge', name: 'Charge Jump', price: 75, icon: '🔋', desc: 'Stand still and HOLD Ctrl or X, then let go for a huge jump.' },
  ],
  pets: [
    { id: 'none', name: 'No Pet', price: 0, icon: '🚫' },
    { id: 'bird', name: 'Robot Bird', price: 60, icon: '🐦', desc: 'Flies next to you and grabs gears.' },
    { id: 'puppy', name: 'Robot Puppy', price: 70, icon: '🐶', desc: 'Runs after you and fetches gears.' },
    { id: 'drone', name: 'Tiny Drone', price: 80, icon: '🛸', desc: 'Floats over you with a light. Grabs gears.' },
  ],
  upgrades: [
    { id: 'heart', name: 'Extra Heart', price: 60, icon: '❤️', desc: 'Start every level with 4 hearts.' },
    { id: 'magnet', name: 'Gear Magnet', price: 50, icon: '🧲', desc: 'Gears fly to you when you get close.' },
    { id: 'speed', name: 'Faster Running', price: 70, icon: '👟', desc: 'Run 12% faster.' },
    { id: 'dash', name: 'Longer Dash', price: 55, icon: '💨', desc: 'Dash 30% farther and recharge sooner.' },
    { id: 'jump', name: 'Super Jump', price: 65, icon: '🦘', desc: 'Jump a little higher.' },
    { id: 'shield', name: 'Shield', price: 80, icon: '🛡️', desc: 'Blocks the first hit after each checkpoint.' },
  ],
};
const TABS = [['colors', '🎨 Colors'], ['hats', '🎩 Hats'], ['trails', '✨ Trails'], ['pets', '🐾 Pets'], ['moves', '🚀 Moves'], ['upgrades', '⚡ Upgrades']];
const SLOT = { colors: 'color', hats: 'hat', trails: 'trail', pets: 'pet' };
const isUpgrade = (tab) => tab === 'upgrades' || tab === 'moves';

export function item(tab, id) { return CATALOG[tab].find((i) => i.id === id); }

// Fill in anything missing in an old save
export function prepareSave(save) {
  save.wallet ??= 0;
  save.owned ??= {};
  for (const tab of ['colors', 'hats', 'trails', 'pets']) save.owned[`${tab}:${CATALOG[tab][0].id}`] = true;
  save.equip ??= { color: 'white', hat: 'none', trail: 'none' };
  save.equip.pet ??= 'none';
  save.upgrades ??= {};
  save.gearsBanked ??= {};   // gears already paid out: 'level:x,y,z' → 1
}

// apply(look) shows a color/hat/trail/pet on Bolt: look = { color, hat, trail, pet }
export function createShop({ save, writeSave, apply, onUpgrade, onBuy, sfx, onClose }) {
  prepareSave(save);
  const el = document.createElement('div');
  el.id = 'shop';
  el.className = 'hidden';
  el.innerHTML = `
    <div class="shopPanel">
      <div class="shopTop">
        <h2>⚙ Gear Shop</h2>
        <div class="wallet">⚙ <span id="walletCount">0</span></div>
      </div>
      <div class="shopTabs"></div>
      <div class="shopGrid"></div>
      <p class="shopMsg"></p>
      <button class="small shopClose">✔ Done</button>
    </div>`;
  document.body.appendChild(el);
  const grid = el.querySelector('.shopGrid'), tabsEl = el.querySelector('.shopTabs'), msg = el.querySelector('.shopMsg');
  let tab = 'colors';
  let preview = null;   // { tab, id } being tried on

  for (const [key, label] of TABS) {
    const b = document.createElement('button');
    b.textContent = label;
    b.dataset.tab = key;
    b.addEventListener('click', () => { tab = key; preview = null; showLook(); draw(); });
    tabsEl.appendChild(b);
  }

  const owned = (t, id) => isUpgrade(t) ? !!save.upgrades[id] : !!save.owned[`${t}:${id}`];
  const look = () => {
    const l = { ...save.equip };
    if (preview && SLOT[preview.tab]) l[SLOT[preview.tab]] = preview.id;
    return l;
  };
  const showLook = () => apply(look());

  function say(text, bad = false) {
    msg.textContent = text;
    msg.classList.toggle('bad', bad);
  }

  function draw() {
    el.querySelector('#walletCount').textContent = save.wallet;
    for (const b of tabsEl.children) b.classList.toggle('on', b.dataset.tab === tab);
    grid.innerHTML = '';
    for (const it of CATALOG[tab]) {
      const card = document.createElement('div');
      const has = owned(tab, it.id);
      const worn = SLOT[tab] && save.equip[SLOT[tab]] === it.id;
      const trying = preview && preview.tab === tab && preview.id === it.id;
      card.className = 'shopCard' + (worn ? ' worn' : '') + (trying ? ' trying' : '');
      const swatch = it.color !== undefined
        ? `<div class="swatch" style="background:#${it.color.toString(16).padStart(6, '0')}${it.metal ? ';box-shadow: inset 0 0 12px #fff' : ''}"></div>`
        : `<div class="icon">${it.icon}</div>`;
      let btn;
      if (isUpgrade(tab)) btn = has ? '<span class="tag">✔ Owned</span>' : `<button class="buy">Buy ⚙${it.price}</button>`;
      else if (worn) btn = '<span class="tag">✔ Wearing</span>';
      else if (has) btn = '<button class="wear">Wear</button>';
      else btn = `<button class="buy">Buy ⚙${it.price}</button>`;
      card.innerHTML = `${swatch}<div class="name">${it.name}</div>${it.desc ? `<div class="desc">${it.desc}</div>` : ''}${btn}`;
      // tap the card: try it on
      card.addEventListener('click', (e) => {
        if (e.target.tagName === 'BUTTON') return;
        if (SLOT[tab]) { preview = { tab, id: it.id }; showLook(); say(has ? `Tap Wear to put on ${it.name}.` : `Trying on ${it.name}. Like it? Buy it for ⚙${it.price}!`); draw(); }
        else say(it.desc ?? '');
      });
      card.querySelector('.wear')?.addEventListener('click', () => wear(it));
      card.querySelector('.buy')?.addEventListener('click', () => buy(it));
      grid.appendChild(card);
    }
  }

  function wear(it) {
    save.equip[SLOT[tab]] = it.id;
    preview = null;
    writeSave();
    showLook();
    sfx.play('gear');
    say(`Now wearing ${it.name}!`);
    draw();
  }

  function buy(it) {
    if (save.wallet < it.price) {
      sfx.play('bonk');
      say(`You need ⚙${it.price - save.wallet} more gears for that. Collect gears in the levels!`, true);
      return;
    }
    save.wallet -= it.price;
    if (isUpgrade(tab)) { save.upgrades[it.id] = true; onUpgrade(it.id); }
    else { save.owned[`${tab}:${it.id}`] = true; save.equip[SLOT[tab]] = it.id; preview = null; }
    writeSave();
    showLook();
    sfx.play('upgrade');
    say(`You got ${it.name}! 🎉`);
    onBuy?.(tab, it);
    draw();
  }

  function open() {
    preview = null;
    say('Tap something to try it on.');
    draw();
    showLook();
    el.classList.remove('hidden');
  }
  function close() {
    preview = null;
    showLook();
    el.classList.add('hidden');
    onClose();
  }
  el.querySelector('.shopClose').addEventListener('click', close);

  return { open, close, get isOpen() { return !el.classList.contains('hidden'); }, draw };
}
