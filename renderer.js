import { Colors, CONSTANTS } from './constants.js';
import { lerp } from './level.js';

/**
 * Renderer for the game canvas.
 */
export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.width = canvas.width = window.innerWidth;
    this.height = canvas.height = window.innerHeight;
    this.camera = { x: 0, y: 0, shake: 0 };
    this.offscreen = null;
    this.terrainCache = null;
    this.terrainKey = null;
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  resize() {
    this.width = this.canvas.width = window.innerWidth;
    this.height = this.canvas.height = window.innerHeight;
    if ('OffscreenCanvas' in window) {
      this.offscreen = new OffscreenCanvas(this.width, this.height);
    }
    this.terrainCache = null;
  }

  updateCamera(targetX, targetY, dir) {
    const look = dir * CONSTANTS.CAMERA_LOOK_AHEAD;
    this.camera.x = lerp(this.camera.x, targetX + look - this.width * 0.35, CONSTANTS.CAMERA_LERP);
    this.camera.y = lerp(this.camera.y, targetY - this.height * 0.55, CONSTANTS.CAMERA_LERP);
  }

  addShake(intensity) {
    this.camera.shake = Math.min(40, this.camera.shake + intensity);
  }

  prepareTerrain(terrain, key = 'default') {
    if (!this.offscreen) return;
    if (this.terrainKey === key) return;
    const canvas = new OffscreenCanvas(Math.max(1200, Math.ceil(terrain.points[terrain.points.length - 1]?.x || 1200) + 200), this.height + 400);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = 'transparent';
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.beginPath();
    const points = terrain.points;
    if (points.length) {
      ctx.moveTo(points[0].x, points[0].y);
      points.forEach((pt) => ctx.lineTo(pt.x, pt.y));
      ctx.lineTo(points[points.length - 1].x, canvas.height);
      ctx.lineTo(points[0].x, canvas.height);
      ctx.closePath();
      ctx.fillStyle = Colors.TERRAIN_FILL;
      ctx.fill();
      ctx.strokeStyle = Colors.TERRAIN_STROKE;
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    this.terrainCache = canvas;
    this.terrainKey = key;
  }

  drawBackground() {
    const ctx = this.ctx;
    const grad = ctx.createLinearGradient(0, 0, 0, this.height);
    grad.addColorStop(0, Colors.SKY_TOP);
    grad.addColorStop(1, Colors.SKY_BOTTOM);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, this.width, this.height);

    const layers = [0.2, 0.5, 0.8];
    layers.forEach((speed, index) => {
      ctx.fillStyle = `rgba(47, 255, 226, ${0.05 + index * 0.05})`;
      for (let i = 0; i < 5; i += 1) {
        const x = -this.camera.x * speed + i * 400 + index * 120;
        const y = 100 + index * 80;
        ctx.beginPath();
        ctx.arc(x % (this.width + 400), y, 120 + index * 30, 0, Math.PI * 2);
        ctx.fill();
      }
    });
  }

  drawTerrain(terrain) {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(-this.camera.x, -this.camera.y);
    if (this.terrainCache) {
      ctx.drawImage(this.terrainCache, 0, 0);
      ctx.restore();
      return;
    }
    ctx.beginPath();
    const points = terrain.points;
    if (!points.length) {
      ctx.restore();
      return;
    }
    ctx.moveTo(points[0].x, points[0].y);
    points.forEach((pt) => ctx.lineTo(pt.x, pt.y));
    ctx.lineTo(points[points.length - 1].x, this.height + 200);
    ctx.lineTo(points[0].x, this.height + 200);
    ctx.closePath();
    ctx.fillStyle = Colors.TERRAIN_FILL;
    ctx.fill();
    ctx.strokeStyle = Colors.TERRAIN_STROKE;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
  }

  drawBike(bike) {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(-this.camera.x, -this.camera.y);

    const chassis = bike.chassis;
    ctx.save();
    ctx.translate(chassis.x, chassis.y);
    ctx.rotate(chassis.angle);
    ctx.fillStyle = Colors.BIKE_MAIN;
    ctx.strokeStyle = Colors.BIKE_ACCENT;
    ctx.lineWidth = 3;
    const width = chassis.width;
    const height = chassis.height;
    ctx.beginPath();
    if (ctx.roundRect) {
      ctx.roundRect(-width / 2, -height / 2, width, height, 12);
    } else {
      ctx.rect(-width / 2, -height / 2, width, height);
    }
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    bike.wheels.forEach((wheel) => {
      ctx.save();
      ctx.translate(wheel.x, wheel.y);
      ctx.rotate(wheel.rotation);
      ctx.strokeStyle = Colors.BIKE_MAIN;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, wheel.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-wheel.radius, 0);
      ctx.lineTo(wheel.radius, 0);
      ctx.moveTo(0, -wheel.radius);
      ctx.lineTo(0, wheel.radius);
      ctx.stroke();
      ctx.restore();
    });

    ctx.restore();
  }

  drawPickups(level) {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(-this.camera.x, -this.camera.y);
    level.coins.forEach((coin) => {
      if (coin.collected) return;
      ctx.fillStyle = Colors.COIN;
      ctx.font = '14px IBM Plex Sans, sans-serif';
      ctx.beginPath();
      ctx.arc(coin.x, coin.y, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1b1200';
      ctx.fillText('$', coin.x - 4, coin.y + 4);
    });
    level.stars.forEach((star) => {
      if (star.collected) return;
      ctx.fillStyle = Colors.STAR;
      ctx.beginPath();
      ctx.arc(star.x, star.y, 14, 0, Math.PI * 2);
      ctx.fill();
    });
    level.nitros.forEach((nitro) => {
      if (nitro.collected) return;
      ctx.fillStyle = Colors.NITRO;
      ctx.fillRect(nitro.x - 10, nitro.y - 10, 20, 20);
    });
    ctx.restore();
  }

  drawFinish(level) {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(-this.camera.x, -this.camera.y);
    ctx.strokeStyle = Colors.BIKE_ACCENT;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(level.finishX, 0);
    ctx.lineTo(level.finishX, this.height);
    ctx.stroke();
    ctx.restore();
  }

  drawParticles(particles) {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(-this.camera.x, -this.camera.y);
    particles.forEach((p) => {
      ctx.globalAlpha = p.life / p.maxLife;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  render(state) {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.width, this.height);
    const shake = this.camera.shake;
    const baseX = this.camera.x;
    const baseY = this.camera.y;
    if (shake > 0.5) {
      this.camera.shake *= 0.88;
      this.camera.x = baseX + (Math.random() - 0.5) * shake * 0.2;
      this.camera.y = baseY + (Math.random() - 0.5) * shake * 0.2;
    } else {
      this.camera.shake = 0;
    }
    this.drawBackground();
    this.drawTerrain(state.level.terrain);
    this.drawPickups(state.level);
    this.drawFinish(state.level);
    this.drawParticles(state.particles);
    this.drawBike(state.bike);
    this.camera.x = baseX;
    this.camera.y = baseY;
  }
}
