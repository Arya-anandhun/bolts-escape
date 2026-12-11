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
- Phone: joystick (left), JUMP button (right), drag the screen to turn/tilt the camera, 🎥 button for views
- Keys keep the same direction while held, even if the camera swings; the camera gently swings
  behind Bolt when running forward
- A dark spot under Bolt (with a cyan ring in the air) shows where he'll land

## Your wishlist (December 2026) — build order
Story for Level 2 chips: all of it — what the Guardian is, what happened to the girl, why Bolt was built.
Level 2 falling blocks: shake, then drop. Level 2 difficulty: a bit harder than Level 1.
1. [x] Camera + controls fixes + camera views (laptop felt hard: camera, jumps, controls)
2. [ ] New moves: dash, ground pound, wall jump, roll/slide
3. [ ] Level 2: Temple Halls, built around the new moves
4. [ ] Phone: better touch controls (buttons for new moves), online link, "Add to Home Screen" app
5. [ ] Gear shop: colors, hats, trails, upgrades
6. [ ] Music: different for each level

## Progress
- [x] Step 1 — Setup, Bolt, running + double jump, training level
- [x] Step 2 — Level 1: Jungle Floor (beetle bots, snapping plants, raft, 3 hearts, 3 memory chips)
- [ ] Step 3 — Level 2: Temple Halls
- [ ] Step 4 — Level 3: Crumbling Tower
- [ ] Step 5 — Boss: Stone Guardian
- [ ] Step 6 — Memory chips + story, menus, music
- [ ] Step 7 — Phone polish + final testing

## How to run
From the `nova` folder: `python3 -m http.server 5173 --directory bolts-escape`
then open http://localhost:5173
