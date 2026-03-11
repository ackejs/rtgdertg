import { formatTime, getLevelStarRating } from './level.js';

/**
 * UI manager for HUD and screens.
 */
export class UI {
  constructor() {
    this.menu = document.getElementById('main-menu');
    this.hud = document.getElementById('hud');
    this.pauseScreen = document.getElementById('pause-screen');
    this.winScreen = document.getElementById('win-screen');
    this.gameoverScreen = document.getElementById('gameover-screen');
    this.scoresPanel = document.getElementById('scores-panel');

    this.levelEl = document.getElementById('hud-level');
    this.timerEl = document.getElementById('hud-timer');
    this.scoreEl = document.getElementById('hud-score');
    this.coinsEl = document.getElementById('hud-coins');
    this.comboEl = document.getElementById('hud-combo');
    this.minimap = document.getElementById('minimap');
  }

  bindButtons(handlers) {
    const map = [
      ['play-btn', handlers.onPlay],
      ['scores-btn', handlers.onScores],
      ['resume-btn', handlers.onResume],
      ['restart-btn', handlers.onRestart],
      ['menu-btn', handlers.onMenu],
      ['next-level-btn', handlers.onNext],
      ['win-menu-btn', handlers.onMenu],
      ['retry-btn', handlers.onRestart],
      ['gameover-menu-btn', handlers.onMenu],
    ];
    map.forEach(([id, handler]) => {
      const el = document.getElementById(id);
      if (el) el.addEventListener('click', handler);
    });
  }

  showMenu(show) {
    this.menu.classList.toggle('hidden', !show);
  }

  showHUD(show) {
    this.hud.classList.toggle('hidden', !show);
  }

  showPause(show) {
    this.pauseScreen.classList.toggle('hidden', !show);
  }

  showWin(show) {
    this.winScreen.classList.toggle('hidden', !show);
  }

  showGameover(show) {
    this.gameoverScreen.classList.toggle('hidden', !show);
  }

  updateHUD(state) {
    this.levelEl.textContent = state.level.name;
    this.timerEl.textContent = formatTime(state.time);
    this.scoreEl.textContent = `Score ${Math.floor(state.score)}`;
    this.coinsEl.textContent = `Coins ${state.coins}`;
    const progress = Math.min(100, (state.bike.chassis.x / state.level.length) * 100);
    this.minimap.style.setProperty('--progress', `${progress}%`);

    if (state.comboTimer > 0) {
      this.comboEl.classList.add('active');
      this.comboEl.textContent = `Flip x${state.bike.combo}`;
    } else {
      this.comboEl.classList.remove('active');
    }
  }

  showScores(bestByLevel) {
    this.scoresPanel.classList.remove('hidden');
    const lines = Object.entries(bestByLevel).map(([level, data]) => {
      if (!data) return `${level}: ---`;
      return `${level}: ${formatTime(data.time)} | ${data.score} pts`;
    });
    this.scoresPanel.textContent = lines.join('\n');
  }

  updateWin(state, best) {
    const winStats = document.getElementById('win-stats');
    const rating = getLevelStarRating(state.time, best?.time);
    winStats.innerHTML = `
      <div>Time: ${formatTime(state.time)}</div>
      <div>Score: ${Math.floor(state.score)}</div>
      <div>Flips: ${state.totalFlips}</div>
      <div>Stars: ${'★'.repeat(rating)}${'☆'.repeat(3 - rating)}</div>
    `;
  }

  updateGameover(state) {
    const gameoverStats = document.getElementById('gameover-stats');
    gameoverStats.innerHTML = `
      <div>Score: ${Math.floor(state.score)}</div>
      <div>Distance: ${Math.floor(state.bike.chassis.x)}m</div>
    `;
  }
}
