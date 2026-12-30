// Badges (achievements): little goals to aim for. Each one you unlock gives ⚙10 gears.
// The game calls badges.event('something') when things happen, and the badges count them up.

export const BADGES = [
  { id: 'training', icon: '👣', name: 'First Steps', desc: 'Finish the Training Ground.' },
  { id: 'jungle', icon: '🌴', name: 'Jungle Explorer', desc: 'Finish Level 1.' },
  { id: 'halfway', icon: '🗺️', name: 'Halfway Hero', desc: 'Finish Level 4.' },
  { id: 'theEnd', icon: '🏆', name: 'The End', desc: 'Finish Level 7 and bring the Heart Gear home.' },
  { id: 'realHero', icon: '💪', name: 'Real Hero', desc: 'Finish Level 7 with Easy mode OFF.' },
  { id: 'guardian', icon: '🗿', name: 'Guardian Tamer', desc: 'Beat the Stone Guardian without getting hurt.' },
  { id: 'untouchable', icon: '🛡️', name: 'Untouchable', desc: 'Finish a level without getting hurt once.' },
  { id: 'speedy', icon: '⚡', name: 'Speedy', desc: 'Finish a level faster than its target time.' },
  { id: 'sweep', icon: '✨', name: 'Clean Sweep', desc: 'Collect every gear in one level.' },
  { id: 'memories', icon: '💾', name: 'Memory Keeper', desc: 'Find every memory chip in one level.' },
  { id: 'gears100', icon: '⚙️', name: 'Gear Collector', desc: 'Collect 100 gears.', count: 'gear', goal: 100 },
  { id: 'gears1000', icon: '💰', name: 'Gear Hoarder', desc: 'Collect 1,000 gears.', count: 'gear', goal: 1000 },
  { id: 'stomper', icon: '🦶', name: 'Stomper', desc: 'Stomp 25 enemies.', count: 'stomp', goal: 25 },
  { id: 'pounder', icon: '💥', name: 'Pound Master', desc: 'Ground pound 50 times.', count: 'pound', goal: 50 },
  { id: 'glider', icon: '🪂', name: 'Sky Glider', desc: 'Glide 20 times (Glide Wings from the shop).', count: 'glide', goal: 20 },
  { id: 'cliff', icon: '🧲', name: 'Cliffhanger', desc: 'Grab 10 ledges (Magnet Hand from the shop).', count: 'grab', goal: 10 },
  { id: 'shopper', icon: '🛒', name: 'Shopper', desc: 'Buy something in the Gear Shop.' },
  { id: 'pet', icon: '🐾', name: 'Best Friend', desc: 'Get a pet from the shop.' },
  { id: 'fashion', icon: '🎩', name: 'Fashion Bot', desc: 'Own 5 hats.' },
  { id: 'photo', icon: '📸', name: 'Photographer', desc: 'Take a picture in Photo mode.' },
  { id: 'racer', icon: '⏱', name: 'Racer', desc: 'Win any medal in Time Trial.' },
  { id: 'goldRacer', icon: '🥇', name: 'Gold Racer', desc: 'Win a gold medal in Time Trial.' },
  { id: 'oops', icon: '😵', name: 'Oops!', desc: 'Fall off for the first time. It happens to everyone!' },
];
const REWARD = 10;

export function createBadges({ save, writeSave, sfx, cheating = () => false }) {
  save.badges ??= {};
  save.stats ??= {};

  // the pop-up that slides in when you unlock one
  const pop = document.createElement('div');
  pop.id = 'badgePop';
  document.body.appendChild(pop);
  const queue = [];
  let showing = false;
  function showNext() {
    if (showing || !queue.length) return;
    showing = true;
    const b = queue.shift();
    pop.innerHTML = `<span class="bIcon">${b.icon}</span><div><b>Badge unlocked!</b><br>${b.name} <span class="bReward">+⚙${REWARD}</span></div>`;
    pop.classList.add('show');
    sfx.play('badge');
    setTimeout(() => { pop.classList.remove('show'); setTimeout(() => { showing = false; showNext(); }, 400); }, 2800);
  }

  function unlock(id) {
    if (cheating()) return false;   // no badges (or their gear rewards) while a cheat is on
    if (save.badges[id]) return false;
    const b = BADGES.find((x) => x.id === id);
    if (!b) return false;
    save.badges[id] = Date.now();
    save.wallet = (save.wallet ?? 0) + REWARD;
    writeSave();
    queue.push(b);
    showNext();
    return true;
  }

  // something happened: count it, and unlock any badge it finishes
  function event(name, n = 1) {
    if (cheating()) return;
    save.stats[name] = (save.stats[name] ?? 0) + n;
    for (const b of BADGES) if (b.count === name && save.stats[name] >= b.goal) unlock(b.id);
    if (name === 'gear' || name === 'stomp' || name === 'pound') return;   // (these happen a lot: no need to save every single one right now)
    writeSave();
  }

  // ---------- the Badges screen ----------
  const panel = document.createElement('div');
  panel.id = 'badges';
  panel.className = 'overlay hidden';
  panel.innerHTML = `<h2>🏅 Badges</h2><p class="bCount"></p><div class="badgeGrid"></div><button class="small badgesClose">Back</button>`;
  document.body.appendChild(panel);
  panel.querySelector('.badgesClose').addEventListener('click', () => panel.classList.add('hidden'));

  function open() {
    const grid = panel.querySelector('.badgeGrid');
    grid.innerHTML = '';
    for (const b of BADGES) {
      const has = !!save.badges[b.id];
      const c = document.createElement('div');
      c.className = 'badge' + (has ? ' got' : '');
      let progress = '';
      if (!has && b.count) progress = `<div class="bBar"><i style="width:${Math.min(100, ((save.stats[b.count] ?? 0) / b.goal) * 100)}%"></i></div><div class="bNum">${Math.min(save.stats[b.count] ?? 0, b.goal)} / ${b.goal}</div>`;
      c.innerHTML = `<div class="bIcon">${has ? b.icon : '🔒'}</div><div class="bName">${b.name}</div><div class="bDesc">${b.desc}</div>${progress}`;
      grid.appendChild(c);
    }
    panel.querySelector('.bCount').textContent = `${count()} of ${BADGES.length} unlocked · each one gives ⚙${REWARD}`;
    panel.classList.remove('hidden');
  }
  const count = () => BADGES.filter((b) => save.badges[b.id]).length;

  return { event, unlock, open, count, get isOpen() { return !panel.classList.contains('hidden'); }, close: () => panel.classList.add('hidden') };
}
