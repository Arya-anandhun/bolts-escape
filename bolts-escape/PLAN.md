# 🤖 Bolt's Escape — Game Plan

A 3D platformer that runs in the browser (computer + phone).

## Story
Bolt is a round, cute robot with big glowing eyes. He wakes up deep inside an
ancient jungle temple with no memory — he was built long ago by the people who
lived there. To escape, he runs, jumps and double-jumps his way out, collecting
**memory chips** that slowly reveal who built him and why.

**Mood:** starts bright and sunny, gets darker and more mysterious deeper inside.

## Levels
| # | Place | Mood | New things |
|---|---|---|---|
| 0 | Training Ground (The Waking Clearing) | Sunny | Learn to move, jump, double jump |
| 1 | Jungle Floor | Sunny, happy drums | Beetle bots, snapping plants |
| 2 | Temple Halls | Torch-lit, echoes | Stone heads spitting darts, spike traps, falling blocks |
| 3 | Crumbling Tower | Dark, spooky | Bats, climbing while the floor collapses |
| Boss | Stone Guardian | Big and dramatic | Fist slams + shockwaves; double jump over them, jump on its glowing hands |

## Collectibles
- ⚙️ Gears everywhere
- 💾 3 hidden memory chips per level → unlock pieces of Bolt's story
  - Level 1 chips: who built Bolt. A girl in a lantern workshop built him, named him "Bolt", and
    switched him off as the Guardian woke: "When you wake up — RUN."

## Getting hit
3 hearts. Getting hit = knocked back + lose a heart. Out of hearts or falling = back to the last checkpoint with full hearts.

## Decisions from play-testing
- Bolt's run speed: 5.5 (7 felt too fast)
- Music: not yet (decided before Level 1)
- Level 1 difficulty: just right (no changes needed)
- Level 2 difficulty: just right (no changes needed)

## Admin panel + Records (added after Level 1)
- Secret admin panel: type the password `paul_911` any time (on phones: tap the big title 5 times, then type it)
  - Go to any level, never lose hearts, fly (endless jumps), unlock all levels, reset save
  - The game pauses while it's open; an "🛠 ADMIN" badge shows while a cheat is on
- Records (🏆 button on the title screen): best time, most gears, most memories for each level, saved on this device
  - Runs where a cheat was on are not recorded

## Difficulty
Easy to start, harder later. Lots of checkpoints, unlimited tries.

## Controls
- Computer: WASD / arrow keys to move, Space to jump (again in the air = double jump), M to mute
- Camera: Q / E, mouse drag, or two-finger swipe on the trackpad (left/right turns, up/down tilts); pinch to zoom
- C (or the 🎥 button) changes the view: Normal, Close, Far, Top-down, First person (remembered next time)
- Phone: touch anywhere on the left side and the joystick appears under your thumb; big JUMP / DASH / ⬇ buttons
  on the right (little buzz on Android); drag the right side to turn/tilt the camera; 🎥 button for views
- Pause: ⏸ button, Esc or P. Pause menu: keep playing / restart level / menu.
  The game pauses by itself when you switch to another app or tab.
- Phones held upright show "Turn your phone sideways for the best view!"
- App icon (Bolt's face) + manifest.json, so "Add to Home Screen" gives a full-screen app
- Keys keep the same direction while held, even if the camera swings; the camera gently swings
  behind Bolt when running forward
- A dark spot under Bolt (with a cyan ring in the air) shows where he'll land

## New moves
Bolt learns each move by grabbing an orange **upgrade chip** (lightning bolt, orange light beam).
Plan: dash + ground pound chips in Level 2, wall jump + slide chips in Level 3.
Until then: admin panel → "⚡ Learn all moves". Learned moves are saved; "Reset my save" forgets them.
- **Dash** — Shift (phone: DASH button). Zooms forward, works in the air. Unlimited, short wait between dashes.
- **Ground pound** — Ctrl or X in the air (phone: ⬇ button). Freezes + spins, then slams down.
  Smashes enemies you land on, shockwave knocks out beetles and makes plants dizzy (3 s),
  breaks cracked stone floors, and jumping right after landing = big bounce (1.4× higher).
- **Wall jump** — jump into a tall wall, press Space again while touching it. Gives the double jump back.
  Holding toward a wall makes you slide down it slowly.
- **Slide** — Ctrl or X while on the ground (phone: ⬇ button). Belly slide, half height (fits under low traps).
  Jump out of a slide = long jump.

## Level 2: Temple Halls (built)
Dark, torch-lit, no ceiling (black above). The camera moves in front of walls so it never hides Bolt.
- A Entrance hall: 2 spike rows. Side room on the right → **Ground Pound upgrade** on a pedestal.
- B Dart corridor: stone heads (low darts = jump over, high darts = wait). High alcove → **memory 1** (double jump).
- C Great chamber: platforms over a dark pit (one slides side to side), Guardian face on the far wall.
  Left side path → **Dash upgrade**. Far right platform → **memory 2** (too far without Dash).
  Stone Beetle on the last platform.
- D Falling-block hall: 3 blocks shake then drop — keep running. They rise again after a while.
- E Final hall: spikes + 2 Stone Beetles + exit. Cracked floor → ground pound → secret room → **memory 3**.
- 3 checkpoints, 36 gears, 14 enemies/traps. Stone Beetles: jump on = bonk off; only ground pound beats them.
- Story: The Guardian (made to protect, can't tell friend from enemy) · The Tower (she escaped up the tower,
  "I'll wait for you at the very top") · The Heart Key (the gear inside Bolt can put the Guardian to sleep).
- Upgrades are hidden, so the level can be finished without them.

## Realistic upgrade (you asked for graphics + world + feel)
Your choices: Graphics setting High/Low (auto: phones start on Low) · Bolt = fully realistic robot ·
order: graphics → world → feel.
- [x] Part 1 — Graphics:
  - ✨ Graphics: High/Low button on the title screen and pause menu (saved)
  - High: soft glow on bright things (eyes, torches, portals), sharp soft shadows, full sharpness
  - Reflections on shiny metal everywhere; sky that fades to deep blue overhead (outdoor levels)
  - Realistic surfaces drawn by code: rock with cracks, carved temple blocks, grass, dirt with pebbles,
    wood planks, tree bark (with bumps that catch the light)
  - Rippling, flowing river water
  - New realistic Bolt: shiny painted metal shell with seams + rivets, glass visor in a steel frame,
    glowing lens eyes, ear sensors, springy antenna, battery backpack with cables + blinking lights,
    jointed chrome arms with claws, piston legs with bending knees and boots
  - (The old cartoon Bolt is kept in extras/bolt-cartoon.js in case you want him back)
- [x] Part 2 — World (styled after Road Riot's look):
  - Film color look on High: richer colors, warm tint, darker corners
  - Fluffy lumpy trees with crooked trunks and shade underneath; leafy bushes; all sway in the wind
  - Swaying grass tufts and little flower clumps on every grassy island (fewer on Low)
  - Far-away hazy hills on the horizon, softer clouds, flocks of birds circling
  - Jungle: mossy boulders where the islands meet the river
  - Temple: rubble along the walls, hanging vines, cobwebs in corners, 2 broken statues at the entrance
  - Faster: gears and spike traps are now one piece each (temple went from 23 ms to 10 ms per frame)
  - FPS counter in the bottom-left corner (press F to hide)
- [x] Part 3 — Feel:
  - Particles: dust from jumps/landings/slides (colored by the ground), dust rings on hard landings and
    ground pounds, metal sparks (stone floors, beetles, wall slides, getting hurt), smoke, sparkles on
    gears/chips/upgrades/checkpoints, river splashes, a glowing dash streak, embers from every torch,
    glittering dust in the temple air, pollen floating outdoors
  - Sounds: footsteps that sound different on grass, stone and wood; landings that thump harder from
    higher up; splashes; crunchier pound/break/thud
  - Echo: big echo in the stone temple, a little outdoors
  - Background: wind + birds (Training), wind + river + birds (Jungle), deep hum + water drips (Temple)
  - Animation: Bolt leans into turns, looks around when standing still, squashes more on big landings;
    the camera dips a little on hard landings

## Your wishlist (December 2026) — build order
Story for Level 2 chips: all of it — what the Guardian is, what happened to the girl, why Bolt was built.
Level 2 falling blocks: shake, then drop. Level 2 difficulty: a bit harder than Level 1.
1. [x] Camera + controls fixes + camera views (laptop felt hard: camera, jumps, controls)
2. [x] New moves: dash, ground pound, wall jump, slide (see "New moves" below)
3. [x] Level 2: Temple Halls (see below)
4. [~] Phone: touch controls + app icon done. Putting it online / on GitHub: LATER — only once the game
   has no bugs and is very realistic (your decision, 11 Dec 2026)
5. [x] Gear shop: colors, hats, trails, upgrades (title-screen button + Gizmo the shopkeeper robot
   in every level; gears you pick up + a finish bonus for a fast time)
   - Upgrades: Extra Heart, Gear Magnet, Faster Running, Longer Dash, Super Jump, Shield
6. [ ] Music: different for each level

## Progress
- [x] Step 1 — Setup, Bolt, running + double jump, training level
- [x] Step 2 — Level 1: Jungle Floor (beetle bots, snapping plants, raft, 3 hearts, 3 memory chips)
- [x] Step 3 — Level 2: Temple Halls
- [x] Step 4 — Level 3: Crumbling Tower (crumbling slabs, swinging blades, wind gusts; learn Slide
  and Wall Jump; meet Pip the tower keeper, who says Lina went to the Cloud Gardens)
- [x] Level 4: Cloud Gardens (bouncy mushrooms, moving islands, blinking light bridges, thorn bushes,
  bee bots; meet Gran Willow, who says Lina went to the Crystal Caves to find the Heart Gear)
- [x] Travel movies between levels (js/travel.js): ~10 s, skippable, play right when you reach the exit —
  jungle path, temple doors, spiral stairs, Sky Bridge, leaf ride down to the Crystal Caves
- [x] Level 5: Crystal Caves, much harder (falling stalactites, crystal bats, a pitch-dark chasm lit by Bolt's
  lamp and glowing crystals, a mine cart ride jumping over beams; meet Digby the miner mole, who says Lina went
  to the Sunken Lake). After a travel movie the next level starts straight away.
- [x] Levels 1–5 made about 2× longer: a new middle part in each with a new danger (rolling logs, fire vents, spin bars, seed spitters, steam geysers), a 4th memory chip, Lina's signs and more checkpoints
- [x] Level 6: The Sunken Lake — meet Captain Moss (turtle ferryman); lily pads, jumping robot fish, tide basin,
  boat ride, whirlpool, fast current; Bolt finds HALF of the Heart Gear (Lina has the other half). Travel movie Level 5 → 6 (mine lift).
- [x] Level 7: Guardian's Mountain Keep (the last level, the hardest, ~400m): lava cracks that burst into fire,
      rising lava in the shaft (zig-zag + chimney wall-jumps), giant gear wheels and turning gears, stone minions,
      Grandpa's camp, the Hall of Dangers (logs, darts, pendulums, bees, bats, jumping fish), ramparts with a
      piston CHALLENGE, a SECRET hideout and a beam SHORTCUT, 4 memory chips, 8 checkpoints
- [x] Level 7 boss: the Stone Guardian, 3 phases (fist slams + shockwave rings, rock throws, the arena breaks
      apart). Ground pound the glowing crystals on its fists, 2 hits a phase. Robot beat it in ~40 s.
- [x] Level 7 ending: Lina jumps down, Bolt talks to her, the whole Heart Gear flies into the Guardian's chest,
      the door home rises
- [x] Travel movie Level 6 → 7 (out of the lake, the mountain at dusk, the Guardian's eyes open, Lina's ribbon)
- [x] Ending movie (the Guardian sleeps; Lina, Grandpa and Bolt walk home; THE END) + credits roll
- [x] Bigger levels, AI photo textures (Higgsfield), shader pack, auto-resolution so it stays at 60 FPS
- [ ] Step 6 — Memory chips + story, menus, music
- [ ] Step 7 — Phone polish + final testing

## How to run
From the `nova` folder: `python3 -m http.server 5173 --directory bolts-escape`
then open http://localhost:5173

## After the ending: "do everything" (2026-12-23)
Group 1, new moves + extras:
- [x] Shop "🚀 Moves" tab: Glide Wings (hold Space after double jump), Magnet Hand (grab ledges + pulls gears from farther), Charge Jump (stand still, hold X, let go)
- [x] Shop "🐾 Pets" tab: Robot Bird, Robot Puppy, Tiny Drone (follow Bolt, fetch gears)
- [x] More shop items: 6 colors, 5 hats (party, santa, wizard, viking, halo), 4 trails (snow, confetti, stars, lightning)
- [x] 🏅 Badges: 21 achievements, ⚙10 each, Badges screen on the menu
- [x] 📷 Photo mode (O): free camera, 6 filters, poses, saves a picture to Downloads
- [ ] Group 2: bonus Level 8, Lina's level, Time Trial with ghost, Boss Rush
- [ ] Group 3: day/night, rain/snow, real music per level (Higgsfield credits)
- [ ] Group 4: bug hunt before GitHub
