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

export class Player {
  constructor(spawn) {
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
      this.dashTime = DASH_TIME;
      this.dashCd = DASH_COOLDOWN;
      this.endSlide(solids);
      events.push('dash');
    }

    // ---- Slide on the ground / ground pound in the air (Ctrl or X) ----
    if (input.consumeAction() && this.stun <= 0) {
      if (this.onGround && moves.slide && this.slideTime <= 0 && this.dashTime <= 0) {
        this.slideDir = { x: Math.sin(this.facing), z: Math.cos(this.facing) };
        this.slideTime = SLIDE_TIME;
        this.height = SLIDE_HEIGHT;
        events.push('slide');
      } else if (!this.onGround && moves.pound && !this.pound) {
        this.pound = 'hang';
        this.poundTimer = POUND_HANG;
        this.dashTime = 0;
        this.vel.set(0, 0, 0);
        events.push('poundStart');
      }
    }

    // ---- Running speed ----
    if (this.dashTime > 0) {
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
      const tx = wx * RUN_SPEED, tz = wz * RUN_SPEED;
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
        this.vel.y = JUMP_SPEED * (big ? POUND_BOUNCE : 1);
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
        this.vel.y = DOUBLE_JUMP_SPEED;
        this.canDouble = false;
        this.jumpBuffer = 0;
        this.cut = false;
        this.dashTime = 0;
        events.push('double');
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
      // Sliding down a wall you're pushing against is slower (only once you know wall jump)
      if (moves.wall && this.wallTimer > 0 && hasInput && this.vel.y < -5) this.vel.y = -5;
    }

    // Move in small steps so Bolt never passes through a platform
    const wasGround = this.onGround;
    const wasPounding = this.pound === 'fall';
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

    if (this.onGround) {
      this.canDouble = true;
      if (wasPounding) {
        this.pound = null;
        this.poundBounce = 0.3;
        events.push('pound');
      } else if (!wasGround && fallSpeed < -6) events.push('land');
    }
    return events;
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
        // Bumped into the side of something tall = a wall Bolt can jump off
        if (s.max.y > p.y + 0.6 && s.min.y < p.y + 0.4) {
          this.wallTimer = 0.15;
          this.wallNormal = axis === 'x' ? { x: d > 0 ? -1 : 1, z: 0 } : { x: 0, z: d > 0 ? -1 : 1 };
        }
      }
    }
  }
}
