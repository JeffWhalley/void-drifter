import { type Vec2, vec, vadd, vscale, vlen, vfromAngle, clamp, lerpAngle } from "./math";
import { getThrustInput, isDown } from "./input";

export interface Player {
  pos: Vec2;
  vel: Vec2;
  angle: number;
  hp: number;
  maxHp: number;
  xp: number;
  xpToNext: number;
  level: number;
  kills: number;
  iFrames: number;     // invincibility frames after hit
  thrustTrail: number;  // visual: thrust intensity
  // Dash
  dashCooldown: number;
  dashTimer: number;
  dashing: boolean;
  dashCooldownMax: number;
  // Combo
  combo: number;
  comboTimer: number;
  maxCombo: number;
  // Bomb
  bombCharges: number;
  bombMaxCharges: number;
  // Stats (modified by upgrades)
  thrust: number;
  drag: number;
  maxSpeed: number;
  pickupRadius: number;
  critChance: number;
}

export function createPlayer(): Player {
  return {
    pos: vec(0, 0),
    vel: vec(0, 0),
    angle: -Math.PI / 2,
    hp: 100,
    maxHp: 100,
    xp: 0,
    xpToNext: 10,
    level: 1,
    kills: 0,
    iFrames: 0,
    thrustTrail: 0,
    dashCooldown: 0,
    dashTimer: 0,
    dashing: false,
    dashCooldownMax: 2.5,
    combo: 0,
    comboTimer: 0,
    maxCombo: 0,
    bombCharges: 1,
    bombMaxCharges: 3,
    thrust: 2200,
    drag: 0.7,
    maxSpeed: 1000,
    pickupRadius: 60,
    critChance: 0.10,
  };
}

export function updatePlayer(p: Player, dt: number) {
  const input = getThrustInput();
  const thrusting = input.x !== 0 || input.y !== 0;

  // Dash cooldown
  if (p.dashCooldown > 0) p.dashCooldown -= dt;

  // Dash activation
  if (isDown("Space") && p.dashCooldown <= 0 && !p.dashing) {
    p.dashing = true;
    p.dashTimer = 0.15;
    p.dashCooldown = p.dashCooldownMax;
    p.iFrames = Math.max(p.iFrames, 0.2);
    if (thrusting) {
      p.vel = vscale(input, p.maxSpeed * 2.5);
      p.angle = Math.atan2(input.y, input.x);
    } else {
      p.vel = vfromAngle(p.angle, p.maxSpeed * 2.5);
    }
  }

  if (p.dashing) {
    p.dashTimer -= dt;
    p.thrustTrail = 1;
    if (p.dashTimer <= 0) {
      p.dashing = false;
    }
  } else {
    if (thrusting) {
      p.vel = vadd(p.vel, vscale(input, p.thrust * dt));
      // Smooth angle blend toward input direction
      const targetAngle = Math.atan2(input.y, input.x);
      p.angle = lerpAngle(p.angle, targetAngle, 1 - Math.pow(0.001, dt));
      p.thrustTrail = Math.min(1, p.thrustTrail + dt * 6);
    } else {
      p.thrustTrail = Math.max(0, p.thrustTrail - dt * 3);
      // When coasting, rotate toward velocity direction
      const speed = vlen(p.vel);
      if (speed > 30) {
        const velAngle = Math.atan2(p.vel.y, p.vel.x);
        p.angle = lerpAngle(p.angle, velAngle, 1 - Math.pow(0.02, dt));
      }
    }

    // Drag (not during dash)
    p.vel = vscale(p.vel, Math.pow(1 - p.drag * 0.1, dt * 60));

    // Speed cap (not during dash)
    const speed = vlen(p.vel);
    if (speed > p.maxSpeed) {
      p.vel = vscale(p.vel, p.maxSpeed / speed);
    }
  }

  // Move
  p.pos = vadd(p.pos, vscale(p.vel, dt));

  // iFrames
  if (p.iFrames > 0) p.iFrames -= dt;
}

export function damagePlayer(p: Player, amount: number): boolean {
  if (p.iFrames > 0) return false;
  p.hp -= amount;
  p.iFrames = 0.8;
  return true;
}

export function grantXp(p: Player, amount: number): boolean {
  p.xp += amount;
  if (p.xp >= p.xpToNext) {
    p.xp -= p.xpToNext;
    p.level++;
    p.xpToNext = Math.floor(10 + p.level * 6 + p.level * p.level * 0.8);
    return true; // leveled up
  }
  return false;
}
