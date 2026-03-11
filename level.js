import { CONSTANTS } from './constants.js';

const SAMPLE_STEP = 20;

/**
 * Build terrain points from segments.
 * @param {Array} segments
 * @returns {{points: Array, length: number}}
 */
export function buildTerrain(segments) {
  const points = [];
  let lastY = 420;
  let endX = 0;

  const pushPoint = (x, y) => {
    points.push({ x, y });
    lastY = y;
    endX = Math.max(endX, x);
  };

  for (const seg of segments) {
    if (seg.type === 'gap') {
      endX = Math.max(endX, seg.x + seg.width);
      continue;
    }

    if (seg.type === 'flat') {
      for (let x = seg.x; x <= seg.x + seg.width; x += SAMPLE_STEP) {
        pushPoint(x, lastY);
      }
    }

    if (seg.type === 'ramp_up') {
      for (let i = 0; i <= seg.width; i += SAMPLE_STEP) {
        const t = i / seg.width;
        pushPoint(seg.x + i, lastY - seg.heightDelta * t);
      }
    }

    if (seg.type === 'ramp_down') {
      for (let i = 0; i <= seg.width; i += SAMPLE_STEP) {
        const t = i / seg.width;
        pushPoint(seg.x + i, lastY + seg.heightDelta * t);
      }
    }

    if (seg.type === 'hill') {
      for (let i = 0; i <= seg.width; i += SAMPLE_STEP) {
        const t = i / seg.width;
        const height = Math.sin(t * Math.PI) * seg.height;
        pushPoint(seg.x + i, lastY - height);
      }
    }

    if (seg.type === 'loop') {
      const radius = seg.radius || 180;
      const centerX = seg.x + radius;
      const centerY = lastY - radius;
      const steps = Math.ceil((Math.PI * 2 * radius) / SAMPLE_STEP);
      for (let i = 0; i <= steps; i += 1) {
        const angle = Math.PI * 2 * (i / steps);
        const x = centerX + Math.cos(angle) * radius;
        const y = centerY + Math.sin(angle) * radius;
        pushPoint(x, y);
      }
      lastY = centerY + radius;
    }
  }

  points.sort((a, b) => a.x - b.x);
  return { points, length: endX };
}

/**
 * Create a terrain helper from points.
 * @param {Array} points
 */
export function createTerrain(points) {
  return {
    points,
    heightAt(x) {
      let left = null;
      let right = null;
      for (let i = 0; i < points.length - 1; i += 1) {
        const a = points[i];
        const b = points[i + 1];
        if (x >= a.x && x <= b.x) {
          left = a;
          right = b;
          break;
        }
      }
      if (!left || !right) return null;
      const t = (x - left.x) / (right.x - left.x || 1);
      return left.y + (right.y - left.y) * t;
    },
    normalAt(x) {
      let left = null;
      let right = null;
      for (let i = 0; i < points.length - 1; i += 1) {
        const a = points[i];
        const b = points[i + 1];
        if (x >= a.x && x <= b.x) {
          left = a;
          right = b;
          break;
        }
      }
      if (!left || !right) return { x: 0, y: -1 };
      const dx = right.x - left.x;
      const dy = right.y - left.y;
      const len = Math.hypot(dx, dy) || 1;
      return { x: -dy / len, y: dx / len };
    },
  };
}

/**
 * Build coins and pickups aligned to terrain.
 * @param {Object} levelData
 */
export function prepareLevel(levelData) {
  const { points, length } = buildTerrain(levelData.segments);
  const terrain = createTerrain(points);
  const coins = (levelData.coins || []).map((x) => ({
    x,
    y: (terrain.heightAt(x) ?? 400) - 60,
    collected: false,
  }));
  const stars = (levelData.stars || []).map((x) => ({
    x,
    y: (terrain.heightAt(x) ?? 400) - 90,
    collected: false,
  }));
  const nitros = (levelData.nitros || []).map((x) => ({
    x,
    y: (terrain.heightAt(x) ?? 400) - 80,
    collected: false,
  }));

  return {
    name: levelData.name,
    length: Math.max(levelData.length || 0, length),
    terrain,
    coins,
    stars,
    nitros,
    finishX: (levelData.length || length) - 120,
  };
}

export function getLevelStarRating(time, best) {
  if (!best) return 1;
  const ratio = time / best;
  if (ratio <= 1.05) return 3;
  if (ratio <= 1.25) return 2;
  return 1;
}

export function formatTime(totalSeconds) {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = Math.floor(totalSeconds % 60);
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function length2d(x, y) {
  return Math.hypot(x, y);
}

export function angleDiff(a, b) {
  let diff = a - b;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

export function randRange(min, max) {
  return min + Math.random() * (max - min);
}

export function applyFriction(value, amount) {
  if (value > 0) return Math.max(0, value - amount);
  return Math.min(0, value + amount);
}

export function getStorageKey(levelName) {
  return `neon-rider:${levelName}`;
}

export function loadBest(levelName) {
  const key = getStorageKey(levelName);
  const raw = localStorage.getItem(key);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch (err) {
    return null;
  }
}

export function saveBest(levelName, data) {
  const key = getStorageKey(levelName);
  localStorage.setItem(key, JSON.stringify(data));
}

export function applyPickupEffects(state, type) {
  if (type === 'star') {
    state.starTimer = CONSTANTS.STAR_DURATION;
    state.scoreMultiplier = CONSTANTS.STAR_MULTIPLIER;
  }
  if (type === 'nitro') {
    state.nitroTimer = CONSTANTS.NITRO_DURATION;
  }
}
