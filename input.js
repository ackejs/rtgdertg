import { InputActions } from './constants.js';

const KEY_MAP = new Map([
  ['ArrowRight', InputActions.ACCEL],
  ['KeyD', InputActions.ACCEL],
  ['ArrowLeft', InputActions.BRAKE],
  ['KeyA', InputActions.BRAKE],
  ['ArrowUp', InputActions.LEAN_FWD],
  ['KeyW', InputActions.LEAN_FWD],
  ['ArrowDown', InputActions.LEAN_BACK],
  ['KeyS', InputActions.LEAN_BACK],
  ['Escape', InputActions.PAUSE],
  ['KeyP', InputActions.PAUSE],
]);

/**
 * Input manager for keyboard + touch + device tilt.
 */
export class InputManager {
  constructor() {
    this.actions = {
      [InputActions.ACCEL]: false,
      [InputActions.BRAKE]: false,
      [InputActions.LEAN_FWD]: false,
      [InputActions.LEAN_BACK]: false,
      [InputActions.PAUSE]: false,
    };
    this.tilt = 0;
    this.touchEnabled = false;
    this.callbacks = [];
    this.bindKeyboard();
    this.bindTouch();
    this.bindTilt();
  }

  onPause(callback) {
    this.callbacks.push(callback);
  }

  bindKeyboard() {
    window.addEventListener('keydown', (event) => {
      const action = KEY_MAP.get(event.code);
      if (!action) return;
      if (action === InputActions.PAUSE) {
        this.callbacks.forEach((cb) => cb());
        return;
      }
      this.actions[action] = true;
    });
    window.addEventListener('keyup', (event) => {
      const action = KEY_MAP.get(event.code);
      if (!action || action === InputActions.PAUSE) return;
      this.actions[action] = false;
    });
  }

  bindTouch() {
    const controls = document.getElementById('touch-controls');
    if (!controls) return;

    const bind = (id, action) => {
      const el = document.getElementById(id);
      if (!el) return;
      const start = () => {
        this.actions[action] = true;
      };
      const end = () => {
        this.actions[action] = false;
      };
      el.addEventListener('pointerdown', start);
      el.addEventListener('pointerup', end);
      el.addEventListener('pointerleave', end);
    };

    bind('touch-accelerate', InputActions.ACCEL);
    bind('touch-brake', InputActions.BRAKE);
    bind('touch-lean-fwd', InputActions.LEAN_FWD);
    bind('touch-lean-back', InputActions.LEAN_BACK);

    this.touchEnabled = true;
  }

  bindTilt() {
    if (!('DeviceOrientationEvent' in window)) return;
    window.addEventListener('deviceorientation', (event) => {
      if (typeof event.gamma !== 'number') return;
      this.tilt = event.gamma / 30;
    });
  }

  getInput() {
    return {
      accel: this.actions[InputActions.ACCEL],
      brake: this.actions[InputActions.BRAKE],
      leanFwd: this.actions[InputActions.LEAN_FWD] || this.tilt > 0.25,
      leanBack: this.actions[InputActions.LEAN_BACK] || this.tilt < -0.25,
    };
  }

  setTouchVisible(visible) {
    const controls = document.getElementById('touch-controls');
    if (!controls) return;
    controls.classList.toggle('hidden', !visible);
  }
}
