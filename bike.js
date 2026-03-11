import { CONSTANTS } from './constants.js';

/**
 * Bike entity with chassis and wheels.
 */
export class Bike {
  constructor(x, y) {
    this.chassis = {
      x,
      y,
      vx: 0,
      vy: 0,
      angle: 0,
      omega: 0,
      width: CONSTANTS.CHASSIS_LENGTH,
      height: CONSTANTS.CHASSIS_HEIGHT,
    };

    this.wheels = [
      this.createWheel(x - 35, y + 25),
      this.createWheel(x + 35, y + 25),
    ];

    this.anchors = [
      { x: -35, y: 15 },
      { x: 35, y: 15 },
    ];

    this.restLength = 24;
    this.crashed = false;
    this.airborneTime = 0;
    this.flipCount = 0;
    this.combo = 1;
    this.flipRotation = 0;
    this.lastAngle = 0;
    this.lastGrounded = true;
    this.perfectLanding = false;
  }

  createWheel(x, y) {
    return {
      x,
      y,
      vx: 0,
      vy: 0,
      radius: CONSTANTS.WHEEL_RADIUS,
      rotation: 0,
      spin: 0,
      grounded: false,
    };
  }

  reset(x, y) {
    this.chassis.x = x;
    this.chassis.y = y;
    this.chassis.vx = 0;
    this.chassis.vy = 0;
    this.chassis.angle = 0;
    this.chassis.omega = 0;
    this.wheels[0].x = x - 35;
    this.wheels[0].y = y + 25;
    this.wheels[1].x = x + 35;
    this.wheels[1].y = y + 25;
    this.wheels.forEach((wheel) => {
      wheel.vx = 0;
      wheel.vy = 0;
      wheel.grounded = false;
      wheel.spin = 0;
      wheel.rotation = 0;
    });
    this.crashed = false;
    this.airborneTime = 0;
    this.flipCount = 0;
    this.combo = 1;
    this.flipRotation = 0;
    this.lastAngle = 0;
    this.lastGrounded = true;
    this.perfectLanding = false;
  }

  get forwardVector() {
    return {
      x: Math.cos(this.chassis.angle),
      y: Math.sin(this.chassis.angle),
    };
  }

  get grounded() {
    return this.wheels.some((wheel) => wheel.grounded);
  }
}
