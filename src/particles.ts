import { type Vec2, vadd, vscale, vfromAngle, randAngle, randRange } from "./math";

export interface Particle {
  pos: Vec2;
  vel: Vec2;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

const pool: Particle[] = [];
const MAX_PARTICLES = 800;

export function spawnParticle(
  pos: Vec2, vel: Vec2, life: number, color: string, size: number
) {
  if (pool.length >= MAX_PARTICLES) return;
  pool.push({
    pos: { ...pos }, vel: { ...vel },
    life, maxLife: life, color, size,
  });
}

export function spawnBurst(pos: Vec2, count: number, speed: number, color: string, size: number) {
  for (let i = 0; i < count; i++) {
    const angle = randAngle();
    const spd = randRange(speed * 0.4, speed);
    spawnParticle(pos, vfromAngle(angle, spd), randRange(0.3, 0.8), color, size);
  }
}

export function spawnThrustParticles(pos: Vec2, angle: number, intensity: number) {
  if (Math.random() > intensity) return;
  const spread = randRange(-0.5, 0.5);
  const backAngle = angle + Math.PI + spread;
  const spd = randRange(80, 180);
  spawnParticle(
    vadd(pos, vfromAngle(angle + Math.PI, 12)),
    vfromAngle(backAngle, spd),
    randRange(0.15, 0.35),
    Math.random() > 0.5 ? "#4ecdc4" : "#2a9d8f",
    randRange(2, 4),
  );
}

export function updateParticles(dt: number) {
  for (let i = pool.length - 1; i >= 0; i--) {
    const p = pool[i];
    p.pos = vadd(p.pos, vscale(p.vel, dt));
    p.vel = vscale(p.vel, Math.pow(0.3, dt)); // friction
    p.life -= dt;
    if (p.life <= 0) pool.splice(i, 1);
  }
}

export function drawParticles(ctx: CanvasRenderingContext2D) {
  for (const p of pool) {
    const alpha = p.life / p.maxLife;
    const r = p.size * (0.4 + alpha * 0.6);

    // Soft outer halo — larger, dimmer circle (no gradient, just alpha)
    ctx.globalAlpha = alpha * 0.25;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.pos.x, p.pos.y, r * 1.8, 0, Math.PI * 2);
    ctx.fill();

    // Bright core
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.pos.x, p.pos.y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

export function clearParticles() {
  pool.length = 0;
}
