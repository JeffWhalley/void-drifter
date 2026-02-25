import { type Vec2, vec, vadd, vscale, vlen, clamp } from "./math";
import { getThrustInput } from "./input";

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
  // Stats (modified by upgrades)
  thrust: number;
  drag: number;
  maxSpeed: number;
  pickupRadius: number;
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
    thrust: 600,
    drag: 1.8,
    maxSpeed: 280,
    pickupRadius: 60,
  };
}

export function updatePlayer(p: Player, dt: number) {
  const input = getThrustInput();
  const thrusting = input.x !== 0 || input.y !== 0;

  if (thrusting) {
    p.vel = vadd(p.vel, vscale(input, p.thrust * dt));
    p.angle = Math.atan2(input.y, input.x);
    p.thrustTrail = Math.min(1, p.thrustTrail + dt * 6);
  } else {
    p.thrustTrail = Math.max(0, p.thrustTrail - dt * 3);
  }

  // Drag
  p.vel = vscale(p.vel, Math.pow(1 - p.drag * 0.1, dt * 60));

  // Speed cap
  const speed = vlen(p.vel);
  if (speed > p.maxSpeed) {
    p.vel = vscale(p.vel, p.maxSpeed / speed);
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
