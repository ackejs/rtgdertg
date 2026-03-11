import { CONSTANTS } from './constants.js';
import { clamp, angleDiff } from './level.js';

function rotatePoint(x, y, angle) {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return { x: x * cos - y * sin, y: x * sin + y * cos };
}

/**
 * Update bike physics.
 * @param {import('./bike.js').Bike} bike
 * @param {Object} input
 * @param {Object} terrain
 * @param {number} dt
 */
export function updateBikePhysics(bike, input, terrain, dt) {
  const chassis = bike.chassis;
  const gravity = CONSTANTS.GRAVITY;

  chassis.vy += gravity * dt;
  bike.wheels.forEach((wheel) => {
    wheel.vy += gravity * dt;
    wheel.grounded = false;
  });

  // Suspension forces
  bike.wheels.forEach((wheel, idx) => {
    const anchorLocal = bike.anchors[idx];
    const anchorWorld = rotatePoint(anchorLocal.x, anchorLocal.y, chassis.angle);
    const ax = chassis.x + anchorWorld.x;
    const ay = chassis.y + anchorWorld.y;
    const dx = wheel.x - ax;
    const dy = wheel.y - ay;
    const dist = Math.hypot(dx, dy) || 1;
    const dirX = dx / dist;
    const dirY = dy / dist;
    const stretch = dist - bike.restLength;
    const relVx = wheel.vx - chassis.vx;
    const relVy = wheel.vy - chassis.vy;
    const relAlong = relVx * dirX + relVy * dirY;
    const force = -CONSTANTS.SUSPENSION_STIFFNESS * stretch - CONSTANTS.SUSPENSION_DAMPING * relAlong;
    const fx = dirX * force;
    const fy = dirY * force;

    wheel.vx += (fx / CONSTANTS.WHEEL_MASS) * dt;
    wheel.vy += (fy / CONSTANTS.WHEEL_MASS) * dt;
    chassis.vx -= (fx / CONSTANTS.BIKE_MASS) * dt;
    chassis.vy -= (fy / CONSTANTS.BIKE_MASS) * dt;
  });

  // Lean controls
  if (input.leanFwd) chassis.omega += (bike.grounded ? CONSTANTS.GROUND_TORQUE : CONSTANTS.AIR_TORQUE) * dt / CONSTANTS.BIKE_INERTIA;
  if (input.leanBack) chassis.omega -= (bike.grounded ? CONSTANTS.GROUND_TORQUE : CONSTANTS.AIR_TORQUE) * dt / CONSTANTS.BIKE_INERTIA;
  chassis.omega = clamp(chassis.omega, -6, 6);

  // Integrate
  chassis.x += chassis.vx * dt;
  chassis.y += chassis.vy * dt;
  chassis.angle += chassis.omega * dt;

  bike.wheels.forEach((wheel) => {
    wheel.x += wheel.vx * dt;
    wheel.y += wheel.vy * dt;
    wheel.rotation += wheel.spin * dt;
  });

  // Wheel-ground collisions
  bike.wheels.forEach((wheel) => {
    const groundY = terrain.heightAt(wheel.x);
    if (groundY === null) return;
    if (wheel.y + wheel.radius > groundY) {
      wheel.y = groundY - wheel.radius;
      if (wheel.vy > 0) wheel.vy *= -CONSTANTS.WHEEL_BOUNCE;
      wheel.vx = wheel.vx * 0.96;
      wheel.grounded = true;
    }
  });

  // Engine and brake (after ground detection)
  const forward = bike.forwardVector;
  const accel = input.accel ? 1 : 0;
  const brake = input.brake ? 1 : 0;
  const rearWheel = bike.wheels[0];

  if (rearWheel.grounded) {
    const drive = (accel ? CONSTANTS.ENGINE_FORCE : 0) - (brake ? CONSTANTS.BRAKE_FORCE : 0);
    const fx = forward.x * drive;
    const fy = forward.y * drive;
    chassis.vx += (fx / CONSTANTS.BIKE_MASS) * dt;
    chassis.vy += (fy / CONSTANTS.BIKE_MASS) * dt;
    rearWheel.vx += (fx / CONSTANTS.WHEEL_MASS) * dt;
    rearWheel.vy += (fy / CONSTANTS.WHEEL_MASS) * dt;
    rearWheel.spin += (drive / 300) * dt;
  }

  // Update chassis to follow wheels softly
  const avgWheelY = (bike.wheels[0].y + bike.wheels[1].y) / 2;
  const desiredY = avgWheelY - CONSTANTS.CHASSIS_CLEARANCE;
  chassis.y += (desiredY - chassis.y) * 0.2;

  // Crash detection
  const nose = rotatePoint(0, chassis.height / 2, chassis.angle);
  const noseX = chassis.x + nose.x;
  const noseY = chassis.y + nose.y;
  const groundAtChassis = terrain.heightAt(noseX);
  if (groundAtChassis !== null && noseY > groundAtChassis - 2) {
    bike.crashed = true;
  }
  if (bike.grounded && Math.abs(chassis.angle) > CONSTANTS.CRASH_ANGLE_RAD) {
    bike.crashed = true;
  }

  // Flip tracking
  const grounded = bike.grounded;
  if (!grounded) {
    bike.airborneTime += dt;
    const delta = angleDiff(chassis.angle, bike.lastAngle);
    bike.flipRotation += delta;
    if (Math.abs(bike.flipRotation) >= Math.PI * 2) {
      bike.flipCount += 1;
      bike.combo = Math.min(6, bike.combo + 1);
      bike.flipRotation = 0;
    }
  } else {
    if (!bike.lastGrounded && bike.airborneTime > 0.15) {
      bike.perfectLanding = Math.abs(chassis.angle) < Math.PI / 18;
    }
    bike.airborneTime = 0;
    bike.flipRotation = 0;
    bike.lastGrounded = true;
  }

  bike.lastAngle = chassis.angle;
  bike.lastGrounded = grounded;
}
