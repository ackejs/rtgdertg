import { CONSTANTS, GameState } from './constants.js';
import { Bike } from './bike.js';
import { updateBikePhysics } from './physics.js';
import { Renderer } from './renderer.js';
import { InputManager } from './input.js';
import { UI } from './ui.js';
import {
  prepareLevel,
  loadBest,
  saveBest,
  applyPickupEffects,
} from './level.js';
import { level1 } from './levels/level1.js';
import { level2 } from './levels/level2.js';
import { level3 } from './levels/level3.js';

const LEVELS = [level1, level2, level3];

class AudioSystem {
  constructor() {
    this.context = null;
    this.engineOsc = null;
    this.engineGain = null;
  }

  init() {
    if (this.context) return;
    this.context = new (window.AudioContext || window.webkitAudioContext)();
    this.engineOsc = this.context.createOscillator();
    this.engineGain = this.context.createGain();
    this.engineOsc.type = 'sawtooth';
    this.engineGain.gain.value = 0.0;
    this.engineOsc.connect(this.engineGain).connect(this.context.destination);
    this.engineOsc.start();
  }

  setEngine(speed, throttle) {
    if (!this.context) return;
    const freq = 80 + Math.min(320, Math.abs(speed) * 6);
    this.engineOsc.frequency.value = freq;
    this.engineGain.gain.value = throttle ? 0.18 : 0.08;
  }

  beep(freq, duration, gain = 0.3) {
    if (!this.context) return;
    const osc = this.context.createOscillator();
    const g = this.context.createGain();
    osc.frequency.value = freq;
    osc.type = 'sine';
    g.gain.value = gain;
    osc.connect(g).connect(this.context.destination);
    osc.start();
    osc.stop(this.context.currentTime + duration);
  }

  coin() { this.beep(680, 0.08, 0.25); }
  flip() {
    if (!this.context) return;
    this.beep(440, 0.08, 0.25);
    setTimeout(() => this.beep(660, 0.08, 0.25), 80);
    setTimeout(() => this.beep(880, 0.08, 0.25), 160);
  }
  crash() {
    if (!this.context) return;
    this.beep(120, 0.2, 0.4);
  }
  win() {
    if (!this.context) return;
    [523, 659, 784].forEach((f, i) => {
      setTimeout(() => this.beep(f, 0.15, 0.3), i * 160);
    });
  }
}

class Game {
  constructor() {
    this.canvas = document.getElementById('game');
    this.renderer = new Renderer(this.canvas);
    this.input = new InputManager();
    this.ui = new UI();
    this.audio = new AudioSystem();
    const boot = document.getElementById('boot-status');
    if (boot) boot.textContent = 'Game ready';
    window.__gameReady = true;
    window.__game = this;

    this.state = GameState.MENU;
    this.levelIndex = 0;
    this.level = null;
    this.bike = new Bike(120, 360);
    this.time = 0;
    this.score = 0;
    this.coins = 0;
    this.totalFlips = 0;
    this.comboTimer = 0;
    this.starTimer = 0;
    this.nitroTimer = 0;
    this.scoreMultiplier = 1;
    this.particles = [];
    this.lastFlipCount = 0;

    this.lastFrame = performance.now();

    this.input.onPause(() => {
      if (this.state === GameState.PLAYING) this.pause();
      else if (this.state === GameState.PAUSED) this.resume();
    });

    this.ui.bindButtons({
      onPlay: () => this.startGame(0),
      onScores: () => this.showScores(),
      onResume: () => this.resume(),
      onRestart: () => this.restartLevel(),
      onMenu: () => this.returnToMenu(),
      onNext: () => this.nextLevel(),
    });

    this.returnToMenu();
    this.loop = this.loop.bind(this);
    requestAnimationFrame(this.loop);
  }

  /**
   * Start a level by index.
   * @param {number} levelIndex
   */
  startGame(levelIndex) {
    this.audio.init();
    this.levelIndex = levelIndex;
    this.loadLevel();
    this.state = GameState.PLAYING;
    this.ui.showMenu(false);
    this.ui.showHUD(true);
    this.ui.showPause(false);
    this.ui.showWin(false);
    this.ui.showGameover(false);
    this.input.setTouchVisible('ontouchstart' in window || window.innerWidth < 900);
  }

  /**
   * Load current level data and reset state.
   */
  loadLevel() {
    this.level = prepareLevel(LEVELS[this.levelIndex]);
    this.bike.reset(140, 320);
    this.renderer.prepareTerrain(this.level.terrain, this.level.name);
    this.time = 0;
    this.score = 0;
    this.coins = 0;
    this.totalFlips = 0;
    this.comboTimer = 0;
    this.starTimer = 0;
    this.nitroTimer = 0;
    this.scoreMultiplier = 1;
    this.particles = [];
    this.lastFlipCount = 0;
  }

  restartLevel() {
    this.startGame(this.levelIndex);
  }

  nextLevel() {
    const next = (this.levelIndex + 1) % LEVELS.length;
    this.startGame(next);
  }

  pause() {
    this.state = GameState.PAUSED;
    this.ui.showPause(true);
  }

  resume() {
    this.state = GameState.PLAYING;
    this.ui.showPause(false);
  }

  returnToMenu() {
    this.state = GameState.MENU;
    this.ui.showMenu(true);
    this.ui.showHUD(false);
    this.ui.showPause(false);
    this.ui.showWin(false);
    this.ui.showGameover(false);
    this.input.setTouchVisible(false);
    this.showScores();
  }

  showScores() {
    const bests = {};
    LEVELS.forEach((level) => {
      bests[level.name] = loadBest(level.name);
    });
    this.ui.showScores(bests);
  }

  addParticle(x, y, color, size = 6, life = 0.6) {
    this.particles.push({
      x,
      y,
      vx: (Math.random() - 0.5) * 120,
      vy: (Math.random() - 0.5) * 120,
      life,
      maxLife: life,
      size,
      color,
    });
  }

  updateParticles(dt) {
    this.particles = this.particles.filter((p) => {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 200 * dt;
      return p.life > 0;
    });
  }

  /**
   * Update all gameplay systems.
   * @param {number} dt
   */
  update(dt) {
    if (this.state !== GameState.PLAYING) return;

    const input = this.input.getInput();
    const wasGrounded = this.bike.grounded;
    const prevVy = this.bike.chassis.vy;
    updateBikePhysics(this.bike, input, this.level.terrain, dt);

    if (this.nitroTimer > 0) {
      const forward = this.bike.forwardVector;
      this.bike.chassis.vx += (forward.x * CONSTANTS.NITRO_FORCE * dt) / CONSTANTS.BIKE_MASS;
      this.bike.chassis.vy += (forward.y * CONSTANTS.NITRO_FORCE * dt) / CONSTANTS.BIKE_MASS;
    }

    const speed = this.bike.chassis.vx;
    this.audio.setEngine(speed, input.accel);

    this.level.coins.forEach((coin) => {
      if (coin.collected) return;
      const dx = coin.x - this.bike.chassis.x;
      const dy = coin.y - this.bike.chassis.y;
      if (Math.hypot(dx, dy) < 30) {
        coin.collected = true;
        this.coins += 1;
        this.score += CONSTANTS.COIN_VALUE * this.scoreMultiplier;
        this.audio.coin();
      }
    });

    this.level.stars.forEach((star) => {
      if (star.collected) return;
      const dx = star.x - this.bike.chassis.x;
      const dy = star.y - this.bike.chassis.y;
      if (Math.hypot(dx, dy) < 32) {
        star.collected = true;
        applyPickupEffects(this, 'star');
        this.addParticle(star.x, star.y, '#7fff8a', 8, 1);
      }
    });

    this.level.nitros.forEach((nitro) => {
      if (nitro.collected) return;
      const dx = nitro.x - this.bike.chassis.x;
      const dy = nitro.y - this.bike.chassis.y;
      if (Math.hypot(dx, dy) < 32) {
        nitro.collected = true;
        applyPickupEffects(this, 'nitro');
        this.addParticle(nitro.x, nitro.y, '#5f8cff', 8, 1);
      }
    });

    if (this.bike.flipCount > this.lastFlipCount) {
      this.totalFlips += 1;
      this.score += CONSTANTS.FLIP_BONUS * this.bike.combo * this.scoreMultiplier;
      this.comboTimer = 2;
      this.audio.flip();
      this.addParticle(this.bike.chassis.x, this.bike.chassis.y - 40, '#ff52c7', 10, 0.6);
      this.lastFlipCount = this.bike.flipCount;
    }

    if (this.bike.perfectLanding) {
      this.score += CONSTANTS.PERFECT_LAND_BONUS * this.scoreMultiplier;
      this.bike.perfectLanding = false;
      this.addParticle(this.bike.chassis.x, this.bike.chassis.y, '#2fffe2', 10, 0.5);
    }

    if (!wasGrounded && this.bike.grounded) {
      const impact = Math.abs(prevVy);
      this.addParticle(this.bike.chassis.x, this.bike.chassis.y + 10, '#2fffe2', 12, 0.6);
      if (impact > 300) this.renderer.addShake(Math.min(20, impact / 30));
    }

    if (this.bike.crashed) {
      this.state = GameState.GAMEOVER;
      this.audio.crash();
      this.renderer.addShake(20);
      this.ui.showHUD(false);
      this.ui.showGameover(true);
      this.ui.updateGameover(this);
      return;
    }

    if (this.bike.chassis.x >= this.level.finishX) {
      this.state = GameState.WIN;
      const best = loadBest(this.level.name);
      const data = { time: this.time, score: Math.floor(this.score) };
      if (!best || data.time < best.time) saveBest(this.level.name, data);
      this.audio.win();
      this.ui.showHUD(false);
      this.ui.showWin(true);
      this.ui.updateWin(this, best || data);
      return;
    }

    if (this.comboTimer > 0) this.comboTimer -= dt;
    if (this.comboTimer <= 0 && this.bike.grounded) this.bike.combo = 1;
    if (this.starTimer > 0) {
      this.starTimer -= dt;
      if (this.starTimer <= 0) this.scoreMultiplier = 1;
    }
    if (this.nitroTimer > 0) this.nitroTimer -= dt;

    this.time += dt;
  }

  /**
   * Main animation frame loop.
   * @param {number} now
   */
  loop(now) {
    const rawDt = (now - this.lastFrame) / 1000;
    const dt = Math.min(CONSTANTS.DT_MAX, rawDt);
    this.lastFrame = now;

    if (this.state === GameState.PLAYING) {
      this.update(dt);
      this.updateParticles(dt);
      this.renderer.updateCamera(this.bike.chassis.x, this.bike.chassis.y, Math.sign(this.bike.chassis.vx) || 1);
      this.ui.updateHUD(this);
    }

    if (this.state === GameState.PAUSED) {
      this.audio.setEngine(0, false);
    }
    if (this.state !== GameState.PLAYING) {
      this.audio.setEngine(0, false);
    }

    if (this.state !== GameState.MENU) {
      this.renderer.render(this);
    }

    requestAnimationFrame(this.loop);
  }
}

new Game();
