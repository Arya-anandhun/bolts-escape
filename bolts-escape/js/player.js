// How Bolt moves: running, jumping, double jump, dash, slide, ground pound, wall jump,
// gravity and bumping into platforms.
import * as THREE from 'three';

const RUN_SPEED = 5.5; // was 7 — slowed down after play-testing
const GRAVITY = 30;
const JUMP_SPEED = 10.5;
const DOUBLE_JUMP_SPEED = 9.5;
const COYOTE_TIME = 0.1;   // you can still jump a moment after running off a ledge
const JUMP_BUFFER = 0.12;  // a jump pressed just before landing still counts
const HALF_WIDTH = 0.38;
const HEIGHT = 1.05;

// New moves (Bolt learns each one from an upgrade chip)
const DASH_SPEED = 15;
const DASH_TIME = 0.17;
const DASH_COOLDOWN = 0.55;   // wait this long between dashes
const SLIDE_SPEED = 10;
const SLIDE_TIME = 0.55;
const SLIDE_HEIGHT = 0.5;     // Bolt is this short while sliding, so he fits under low things
const POUND_HANG = 0.16;      // Bolt freezes in the air for a moment before slamming down
const POUND_SPEED = 26;
const POUND_BOUNCE = 1.4;     // jump right after a ground pound = this much higher
const WALL_JUMP_UP = 10;
const WALL_JUMP_PUSH = 7;
// Moves bought in the shop
const GLIDE_FALL = 2.2;       // Glide: hold jump while falling (after your double jump) to float down this slowly
const CHARGE_TIME = 0.9;      // Charge Jump: hold Ctrl/X standing still this long for the biggest jump
const CHARGE_MAX = 1.45;      // ...which launches this many times faster than a normal jump (about twice as high)
const GRAB_REACH = 1.35;      // Magnet Hand: grab ledges up to this high above Bolt's feet

export class Player {
  constructor(spawn) {
    // Shop upgrades change these (1 = normal)
    this.speedMul = 1;   // Faster Running
    this.dashMul = 1;    // Longer Dash (farther, recharges sooner)
    this.jumpMul = 1;    // Super Jump
    this.wind = { x: 0, z: 0 };   // wind pushing Bolt (set by wind gusts each frame)
    this.pos = new THREE.Vector3();
    this.vel = new THREE.Vector3();
    this.reset(spawn);
  }

  reset(spawn) {
    this.pos.copy(spawn);
    this.vel.set(0, 0, 0);
    this.onGround = true;
    this.canDouble = true;
    this.coyote = 0;
    this.jumpBuffer = 0;
    this.cut = false;
    this.stun = 0;
    this.ground = null; // the platform Bolt is standing on (so moving rafts can carry him)
    this.facing = Math.PI; // face away from the camera (toward -z)
    this.height = HEIGHT;
    this.dashTime = 0;
    this.dashCd = 0;
    this.slideTime = 0;
    this.slideDir = { x: 0, z: 0 };
    this.pound = null;       // null, 'hang' (frozen in the air) or 'fall' (slamming down)
    this.poundTimer = 0;
    this.poundBounce = 0;    // time left to do a big bounce jump after a ground pound
    this.wallTimer = 0;      // time left where Bolt counts as touching a wall
    this.wallNormal = { x: 0, z: 0 };
    this.wallLock = 0;       // less steering for a moment after a wall jump
    this.gliding = false;
    this.charge = -1;        // -1 = not charging, else 0..1 how full the Charge Jump is
    this.grab = 0;           // time left climbing up a ledge (Magnet Hand)
    this.lastWall = null;    // the block Bolt bumped into this frame
  }

  // is there room for Bolt to stand here?
  fits(x, y, z, solids) {
    for (const s of solids) {
      if (x + HALF_WIDTH <= s.min.x || x - HALF_WIDTH >= s.max.x) continue;
      if (z + HALF_WIDTH <= s.min.z || z - HALF_WIDTH >= s.max.z) continue;
      if (y + HEIGHT <= s.min.y || y >= s.max.y) continue;
      return false;
    }
    return true;
  }

  startPound(events) {
    this.pound = 'hang';
    this.poundTimer = POUND_HANG;
    this.dashTime = 0;
    this.vel.set(0, 0, 0);
    events.push('poundStart');
  }

  get busy() { return this.dashTime > 0 || this.pound !== null; }

  // Pushed away after getting hit
  knockback(fromX, fromZ) {
    const dx = this.pos.x - fromX, dz = this.pos.z - fromZ;
    const len = Math.hypot(dx, dz) || 1;
    this.vel.set((dx / len) * 7, 7, (dz / len) * 7);
    this.onGround = false;
    this.stun = 0.35;
  }

  // Bounce up after stomping an enemy
  bounce() {
    this.pound = null;
    this.dashTime = 0;
    this.vel.y = 9;
    this.canDouble = true;
    this.cut = true;
  }

  update(dt, input, camYaw, solids) {
    const events = [];
    const moves = this.moves ?? {};
    if (this.stun > 0) this.stun -= dt;
    this.dashCd -= dt;
    this.wallTimer -= dt;
    this.wallLock -= dt;
    this.poundBounce -= dt;
    const move = this.stun > 0 ? { x: 0, y: 0 } : input.move();
    const hasInput = move.x !== 0 || move.y !== 0;

    // Turn the stick/keys into a direction based on where the camera looks
    const sin = Math.sin(camYaw), cos = Math.cos(camYaw);
    const wx = move.x * cos - move.y * sin;
    const wz = -move.x * sin - move.y * cos;
    if (hasInput && !this.busy && this.slideTime <= 0) this.facing = Math.atan2(wx, wz);

    // ---- Dash (Shift) ----
    const wantDash = input.consumeDash();
    if (wantDash && moves.dash && this.dashCd <= 0 && !this.pound && this.stun <= 0) {
      const dir = hasInput ? { x: wx, z: wz } : { x: Math.sin(this.facing), z: Math.cos(this.facing) };
      const len = Math.hypot(dir.x, dir.z) || 1;
      this.vel.set((dir.x / len) * DASH_SPEED, 0, (dir.z / len) * DASH_SPEED);
      this.facing = Math.atan2(dir.x, dir.z);
      this.dashTime = DASH_TIME * this.dashMul;
      this.dashCd = DASH_COOLDOWN / this.dashMul;
      this.endSlide(solids);
      events.push('dash');
    }

    // ---- Slide on the ground / ground pound in the air (Ctrl or X) ----
    if (input.consumeAction() && this.stun <= 0) {
      if (this.onGround && moves.charge && !hasInput && this.dashTime <= 0 && this.slideTime <= 0) {
        this.charge = 0;                             // Charge Jump: start charging
        events.push('chargeStart');
      } else if (this.onGround && moves.slide && this.slideTime <= 0 && this.dashTime <= 0) {
        this.slideDir = { x: Math.sin(this.facing), z: Math.cos(this.facing) };
        this.slideTime = SLIDE_TIME;
        this.height = SLIDE_HEIGHT;
        events.push('slide');
      } else if (!this.onGround && moves.pound && !this.pound) {
        this.startPound(events);
      }
    }

    // ---- Charge Jump: hold to charge, let go to launch ----
    if (this.charge >= 0) {
      if (!this.onGround || hasInput && this.charge < 0.15) this.charge = -1;     // walked off / changed mind
      else if (input.actionHeld) this.charge = Math.min(1, this.charge + dt / CHARGE_TIME);
      else {
        const k = this.charge;
        this.charge = -1;
        if (k > 0.15) {
          this.vel.y = JUMP_SPEED * this.jumpMul * (1.1 + (CHARGE_MAX - 1.1) * k);
          this.onGround = false;
          this.coyote = 0;
          this.cut = true;           // always full height
          this.canDouble = true;
          events.push('chargeJump');
        }
      }
    }

    // ---- Magnet Hand: climbing up a ledge Bolt grabbed ----
    if (this.grab > 0) {
      this.grab -= dt;
      this.vel.set(0, 0, 0);
      if (this.grab <= 0) {
        this.pos.copy(this.grabTo);
        this.onGround = true;
        this.ground = this.grabSolid;
        this.canDouble = true;
        events.push('climbed');
      } else {
        const k = 1 - this.grab / 0.22;
        this.pos.lerpVectors(this.grabFrom, this.grabTo, k * k);
      }
      return events;
    }

    // ---- Running speed ----
    if (this.charge >= 0) {
      this.vel.x *= Math.max(0, 1 - dt * 14); this.vel.z *= Math.max(0, 1 - dt * 14);   // planted while charging
    } else if (this.dashTime > 0) {
      this.dashTime -= dt;                         // dashing: keep zooming straight, no gravity
    } else if (this.pound) {
      this.vel.x = 0; this.vel.z = 0;              // ground pound goes straight down
    } else if (this.slideTime > 0) {
      this.slideTime -= dt;
      const k = Math.max(0, this.slideTime / SLIDE_TIME);
      const sp = SLIDE_SPEED * (0.45 + 0.55 * k);  // slows down a little near the end
      this.vel.x = this.slideDir.x * sp;
      this.vel.z = this.slideDir.z * sp;
      if (this.slideTime <= 0) this.endSlide(solids);
    } else {
      // Speed up / slow down smoothly
      // the wind adds to the speed Bolt is trying to reach, so you can still fight against it
      // standing still on the ground = Bolt braces himself, so the wind only nudges him
      const brace = this.onGround && !hasInput ? 0.15 : 1;
      const tx = wx * RUN_SPEED * this.speedMul + this.wind.x * brace, tz = wz * RUN_SPEED * this.speedMul + this.wind.z * brace;
      let a = this.stun > 0 ? 4 : this.onGround ? (hasInput ? 85 : 75) : 34;
      if (this.wallLock > 0) a = 6;                // fly away from the wall for a moment
      const accel = a * dt;
      const dx = tx - this.vel.x, dz = tz - this.vel.z;
      const dl = Math.hypot(dx, dz);
      if (dl <= accel) { this.vel.x = tx; this.vel.z = tz; }
      else { this.vel.x += (dx / dl) * accel; this.vel.z += (dz / dl) * accel; }
    }

    // ---- Jumping ----
    if (input.consumeJump()) this.jumpBuffer = JUMP_BUFFER;
    this.jumpBuffer -= dt;
    this.coyote = this.onGround ? COYOTE_TIME : this.coyote - dt;
    if (this.jumpBuffer > 0 && !this.pound) {
      if (this.coyote > 0) {
        const big = this.poundBounce > 0;
        this.vel.y = JUMP_SPEED * this.jumpMul * (big ? POUND_BOUNCE : 1);
        this.coyote = 0;
        this.jumpBuffer = 0;
        this.cut = big;          // the big bounce always goes full height
        this.onGround = false;
        this.dashTime = 0;
        this.poundBounce = 0;
        this.endSlide(solids);   // jumping out of a slide keeps the speed = long jump!
        events.push(big ? 'bigJump' : 'jump');
      } else if (moves.wall && this.wallTimer > 0) {
        this.vel.set(this.wallNormal.x * WALL_JUMP_PUSH, WALL_JUMP_UP, this.wallNormal.z * WALL_JUMP_PUSH);
        this.facing = Math.atan2(this.wallNormal.x, this.wallNormal.z);
        this.wallTimer = 0;
        this.wallLock = 0.22;
        this.jumpBuffer = 0;
        this.cut = false;
        this.dashTime = 0;
        this.canDouble = true;   // a wall jump gives you your double jump back
        events.push('wallJump');
      } else if (this.canDouble) {
        this.vel.y = DOUBLE_JUMP_SPEED * this.jumpMul;
        this.canDouble = false;
        this.jumpBuffer = 0;
        this.cut = false;
        this.dashTime = 0;
        events.push('double');
      } else if (this.easyPound && moves.pound && !this.pound && this.stun <= 0) {
        // Easy mode: no jumps left? Pressing jump again in the air = ground pound
        this.jumpBuffer = 0;
        this.startPound(events);
      }
    }
    // Let go of jump early = smaller hop
    if (!input.jumpHeld && this.vel.y > 0 && !this.cut) {
      this.vel.y *= 0.5;
      this.cut = true;
    }

    // ---- Gravity ----
    if (this.pound === 'hang') {
      this.poundTimer -= dt;
      this.vel.y = 0;
      if (this.poundTimer <= 0) this.pound = 'fall';
    } else if (this.pound === 'fall') {
      this.vel.y = -POUND_SPEED;
    } else if (this.dashTime <= 0) {
      // a bit stronger when falling, so jumps feel snappy
      const g = this.vel.y < 0 ? GRAVITY * 1.35 : GRAVITY;
      this.vel.y = Math.max(this.vel.y - g * dt, -28);
      // Glide: hold jump while falling, once the double jump is used up
      const glide = moves.glide && !this.onGround && !this.canDouble && input.jumpHeld && this.vel.y < 0 && this.stun <= 0 && this.slideTime <= 0;
      if (glide) {
        if (!this.gliding) events.push('glideStart');
        this.vel.y = Math.max(this.vel.y, -GLIDE_FALL);
      }
      this.gliding = glide;
      // Sliding down a wall you're pushing against is slower (only once you know wall jump)
      if (moves.wall && this.wallTimer > 0 && hasInput && this.vel.y < -5) this.vel.y = -5;
    }

    // Move in small steps so Bolt never passes through a platform
    if (this.pound || this.dashTime > 0) this.gliding = false;
    const wasGround = this.onGround;
    const wasPounding = this.pound === 'fall';
    this.lastWall = null;
    const fallSpeed = this.vel.y;
    this.onGround = false;
    this.ground = null;
    const maxMove = Math.max(Math.abs(this.vel.x), Math.abs(this.vel.y), Math.abs(this.vel.z)) * dt;
    const steps = Math.max(1, Math.ceil(maxMove / 0.25));
    const h = dt / steps;
    for (let i = 0; i < steps; i++) {
      this.moveAxis('x', this.vel.x * h, solids);
      this.moveAxis('z', this.vel.z * h, solids);
      this.moveAxis('y', this.vel.y * h, solids);
    }
    this.unstick(solids);

    // Magnet Hand: just missed a ledge? Grab it and climb up
    if (moves.grab && !this.onGround && this.lastWall && !this.pound && this.vel.y < 3 && hasInput && this.stun <= 0) {
      const s = this.lastWall, n = this.wallNormal;
      const up = s.max.y - this.pos.y;
      if (up > 0.15 && up < GRAB_REACH) {
        const tx = this.pos.x - n.x * 0.8, tz = this.pos.z - n.z * 0.8;
        if (this.fits(tx, s.max.y + 0.01, tz, solids) && this.fits(this.pos.x, s.max.y + 0.01, this.pos.z, solids)) {
          this.grab = 0.22;
          this.grabFrom = this.pos.clone();
          this.grabTo = new THREE.Vector3(tx, s.max.y, tz);
          this.grabSolid = s;
          this.gliding = false;
          this.vel.set(0, 0, 0);
          events.push('grab');
          return events;
        }
      }
    }

    if (this.onGround) {
      this.canDouble = true;
      this.gliding = false;
      if (wasPounding) {
        this.pound = null;
        this.poundBounce = 0.3;
        events.push('pound');
      } else if (!wasGround && fallSpeed < -6) events.push('land');
    }
    return events;
  }

  // A moving platform carries Bolt along, but he still bumps into walls on the way (instead of being pushed inside them)
  carry(delta, solids) {
    const vx = this.vel.x, vy = this.vel.y, vz = this.vel.z, ground = this.ground, onGround = this.onGround;
    this.pos.y += delta.y;            // up and down with the platform
    this.moveAxis('x', delta.x, solids);
    this.moveAxis('z', delta.z, solids);
    this.vel.set(vx, vy, vz);
    this.ground = ground; this.onGround = onGround;
  }

  // If Bolt somehow ends up inside a block (something moved into him), push him out the shortest way
  unstick(solids) {
    const p = this.pos;
    for (const s of solids) {
      if (p.x + HALF_WIDTH <= s.min.x || p.x - HALF_WIDTH >= s.max.x) continue;
      if (p.z + HALF_WIDTH <= s.min.z || p.z - HALF_WIDTH >= s.max.z) continue;
      if (p.y + this.height <= s.min.y || p.y >= s.max.y) continue;
      const up = s.max.y - p.y;                     // how far to step up onto it
      const down = p.y + this.height - s.min.y;
      const left = p.x + HALF_WIDTH - s.min.x, right = s.max.x - (p.x - HALF_WIDTH);
      const back = p.z + HALF_WIDTH - s.min.z, front = s.max.z - (p.z - HALF_WIDTH);
      const side = Math.min(left, right, back, front);
      if (up <= 0.6 && up <= side + 0.3) { p.y = s.max.y; this.vel.y = Math.max(0, this.vel.y); this.onGround = true; this.ground = s; }
      else if (down < side && down < up) { p.y = s.min.y - this.height; this.vel.y = Math.min(0, this.vel.y); }
      else if (side === left) p.x = s.min.x - HALF_WIDTH;
      else if (side === right) p.x = s.max.x + HALF_WIDTH;
      else if (side === back) p.z = s.min.z - HALF_WIDTH;
      else p.z = s.max.z + HALF_WIDTH;
    }
  }

  // Stand back up after sliding (unless something low is above Bolt — then keep sliding a bit)
  endSlide(solids) {
    if (this.height === HEIGHT) return;
    const p = this.pos;
    for (const s of solids) {
      if (p.x + HALF_WIDTH <= s.min.x || p.x - HALF_WIDTH >= s.max.x) continue;
      if (p.z + HALF_WIDTH <= s.min.z || p.z - HALF_WIDTH >= s.max.z) continue;
      if (p.y + HEIGHT <= s.min.y || p.y >= s.max.y) continue;
      this.slideTime = 0.05;
      return;
    }
    this.slideTime = 0;
    this.height = HEIGHT;
  }

  moveAxis(axis, d, solids) {
    if (d === 0) return;
    const p = this.pos;
    p[axis] += d;
    for (const s of solids) {
      if (p.x + HALF_WIDTH <= s.min.x || p.x - HALF_WIDTH >= s.max.x) continue;
      if (p.z + HALF_WIDTH <= s.min.z || p.z - HALF_WIDTH >= s.max.z) continue;
      if (p.y + this.height <= s.min.y || p.y >= s.max.y) continue;
      if (axis === 'y') {
        if (d < 0) { p.y = s.max.y; this.onGround = true; this.ground = s; }
        else p.y = s.min.y - this.height;
        this.vel.y = 0;
      } else {
        p[axis] = d > 0 ? s.min[axis] - HALF_WIDTH : s.max[axis] + HALF_WIDTH;
        this.vel[axis] = 0;
        if (s.max.y > p.y + 0.15) { this.lastWall = s; this.wallNormal = axis === 'x' ? { x: d > 0 ? -1 : 1, z: 0 } : { x: 0, z: d > 0 ? -1 : 1 }; }
        // Bumped into the side of something tall = a wall Bolt can jump off
        if (s.max.y > p.y + 0.6 && s.min.y < p.y + 0.4) {
          this.wallTimer = 0.15;
          this.wallNormal = axis === 'x' ? { x: d > 0 ? -1 : 1, z: 0 } : { x: 0, z: d > 0 ? -1 : 1 };
        }
      }
    }
  }
}
