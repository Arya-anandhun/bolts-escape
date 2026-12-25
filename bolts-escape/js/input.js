// Reads the keyboard, mouse and phone touch controls.
export class Input {
  constructor(canvas) {
    this.down = new Set();
    this.jumpQueued = false;
    this.jumpHeld = false;
    this.dashQueued = false;    // Shift
    this.actionQueued = false;  // Ctrl or X: slide on the ground, ground pound in the air
    this.actionHeld = false;    // held down (Charge Jump)
    this.camDelta = 0;    // left/right camera turn from mouse, trackpad or finger
    this.pitchDelta = 0;  // up/down camera tilt
    this.zoomDelta = 0;   // pinch to zoom
    this.stick = { x: 0, y: 0 };
    this.onKey = null; // optional callback for one-off keys (like M for mute)

    addEventListener('keydown', (e) => {
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
      if (e.repeat) return;
      this.down.add(e.code);
      if (e.code === 'Space') { this.jumpQueued = true; this.jumpHeld = true; }
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') this.dashQueued = true;
      if (e.code === 'ControlLeft' || e.code === 'ControlRight' || e.code === 'KeyX') { e.preventDefault(); this.actionQueued = true; this.actionHeld = true; }
      if (this.onKey) this.onKey(e.code);
    });
    addEventListener('keyup', (e) => {
      this.down.delete(e.code);
      if (e.code === 'Space') this.jumpHeld = false;
      if (e.code === 'ControlLeft' || e.code === 'ControlRight' || e.code === 'KeyX') this.actionHeld = false;
    });
    addEventListener('blur', () => {
      this.down.clear(); this.jumpHeld = false; this.actionHeld = false;
      this.jumpQueued = this.dashQueued = this.actionQueued = false;   // no surprise jump when you come back
    });

    // Drag (mouse or finger) on the game to turn and tilt the camera
    let dragId = null, lastX = 0, lastY = 0;
    canvas.addEventListener('pointerdown', (e) => {
      dragId = e.pointerId;
      lastX = e.clientX;
      lastY = e.clientY;
      canvas.setPointerCapture?.(e.pointerId);
    });
    canvas.addEventListener('pointermove', (e) => {
      if (e.pointerId !== dragId) return;
      this.camDelta -= (e.clientX - lastX) * 0.006;
      this.pitchDelta += (e.clientY - lastY) * 0.005;
      lastX = e.clientX;
      lastY = e.clientY;
    });

    // Trackpad: two-finger swipe turns/tilts the camera, pinch zooms. Mouse wheel tilts.
    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      const k = e.deltaMode === 1 ? 16 : 1; // some mice scroll in "lines" instead of pixels
      if (e.ctrlKey) this.zoomDelta += e.deltaY * k * 0.01;   // pinch
      else {
        this.camDelta -= e.deltaX * k * 0.004;
        this.pitchDelta += e.deltaY * k * 0.003;
      }
    }, { passive: false });
    const endDrag = (e) => { if (e.pointerId === dragId) dragId = null; };
    canvas.addEventListener('pointerup', endDrag);
    canvas.addEventListener('pointercancel', endDrag);

    this.setupTouch();
  }

  setupTouch() {
    if (matchMedia('(pointer: coarse)').matches) document.body.classList.add('is-touch');
    addEventListener('touchstart', () => document.body.classList.add('is-touch'), { once: true, passive: true });

    const zone = document.getElementById('joyZone');
    const joy = document.getElementById('joy');
    const knob = document.getElementById('knob');
    const jump = document.getElementById('jumpBtn');
    const R = 55;
    let joyId = null;
    let cx = 0, cy = 0; // where the joystick's middle is (where your thumb first landed)

    const setStick = (t) => {
      let dx = t.clientX - cx;
      let dy = t.clientY - cy;
      const len = Math.hypot(dx, dy);
      if (len > R) { dx *= R / len; dy *= R / len; }
      knob.style.transform = `translate(${dx}px, ${dy}px)`;
      this.stick.x = dx / R;
      this.stick.y = -dy / R;
    };
    // Touch anywhere on the left side: the joystick appears right under your thumb
    zone.addEventListener('touchstart', (e) => {
      e.preventDefault();
      if (joyId !== null) return;
      const t = e.changedTouches[0];
      joyId = t.identifier;
      cx = t.clientX;
      cy = t.clientY;
      joy.style.left = `${cx}px`;
      joy.style.top = `${cy}px`;
      joy.classList.add('active');
      setStick(t);
    }, { passive: false });
    zone.addEventListener('touchmove', (e) => {
      e.preventDefault();
      for (const t of e.changedTouches) if (t.identifier === joyId) setStick(t);
    }, { passive: false });
    const endJoy = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === joyId) {
          joyId = null;
          this.stick.x = this.stick.y = 0;
          knob.style.transform = '';
          joy.classList.remove('active');
          joy.style.left = joy.style.top = '';   // back to its resting spot
        }
      }
    };
    zone.addEventListener('touchend', endJoy);
    zone.addEventListener('touchcancel', endJoy);

    // A tiny buzz when you tap a button (only on phones that can vibrate)
    const buzz = () => { try { navigator.vibrate?.(12); } catch { /* not supported */ } };

    jump.addEventListener('touchstart', (e) => {
      e.preventDefault();
      buzz();
      this.jumpQueued = true;
      this.jumpHeld = true;
    }, { passive: false });
    const endJump = (e) => { e.preventDefault(); this.jumpHeld = false; };
    jump.addEventListener('touchend', endJump);
    jump.addEventListener('touchcancel', endJump);

    // Buttons for the new moves (they only show once Bolt has learned the move)
    const tap = (id, fn) => document.getElementById(id).addEventListener('touchstart', (e) => { e.preventDefault(); buzz(); fn(); }, { passive: false });
    tap('dashBtn', () => { this.dashQueued = true; });
    tap('actBtn', () => { this.actionQueued = true; this.actionHeld = true; });
    const act = document.getElementById('actBtn');
    for (const ev of ['touchend', 'touchcancel']) act.addEventListener(ev, () => { this.actionHeld = false; });
  }

  move() {
    const k = this.down;
    let x = 0, y = 0;
    if (k.has('KeyA') || k.has('ArrowLeft')) x -= 1;
    if (k.has('KeyD') || k.has('ArrowRight')) x += 1;
    if (k.has('KeyW') || k.has('ArrowUp')) y += 1;
    if (k.has('KeyS') || k.has('ArrowDown')) y -= 1;
    x += this.stick.x;
    y += this.stick.y;
    const len = Math.hypot(x, y);
    if (len > 1) { x /= len; y /= len; }
    if (len < 0.15) { x = 0; y = 0; }
    return { x, y };
  }

  camTurn() {
    let t = 0;
    if (this.down.has('KeyQ')) t += 1;
    if (this.down.has('KeyE')) t -= 1;
    return t;
  }

  takeCamDelta() {
    const d = this.camDelta;
    this.camDelta = 0;
    return d;
  }

  takePitchDelta() {
    const d = this.pitchDelta;
    this.pitchDelta = 0;
    return d;
  }

  takeZoomDelta() {
    const d = this.zoomDelta;
    this.zoomDelta = 0;
    return d;
  }

  consumeDash() {
    const d = this.dashQueued;
    this.dashQueued = false;
    return d;
  }

  consumeAction() {
    const a = this.actionQueued;
    this.actionQueued = false;
    return a;
  }

  consumeJump() {
    const j = this.jumpQueued;
    this.jumpQueued = false;
    return j;
  }
}
