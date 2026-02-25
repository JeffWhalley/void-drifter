import { type Vec2, vec, vadd, vsub, vscale, vnorm, vdist, vlen, randAngle, vfromAngle, randRange } from "./math";
import type { Player } from "./player";

export type EnemyType = "drone" | "charger" | "tank" | "swarm" | "sniper";

export interface Enemy {
  id: number;
  type: EnemyType;
  pos: Vec2;
  vel: Vec2;
  hp: number;
  maxHp: number;
  damage: number;
  speed: number;
  radius: number;
  xpValue: number;
  color: string;
  flashTimer: number;
  // Type-specific
  chargeTimer: number;
  charging: boolean;
}

let nextId = 0;

const ENEMY_DEFS: Record<EnemyType, {
  hp: number; damage: number; speed: number; radius: number;
  xpValue: number; color: string;
}> = {
  drone:   { hp: 20,  damage: 8,  speed: 90,  radius: 12, xpValue: 2,  color: "#e94560" },
  charger: { hp: 35,  damage: 20, speed: 60,  radius: 16, xpValue: 4,  color: "#ff8c00" },
  tank:    { hp: 120, damage: 12, speed: 40,  radius: 22, xpValue: 8,  color: "#8b0000" },
  swarm:   { hp: 8,   damage: 5,  speed: 130, radius: 8,  xpValue: 1,  color: "#ff69b4" },
  sniper:  { hp: 25,  damage: 15, speed: 50,  radius: 14, xpValue: 5,  color: "#9400d3" },
};

export function createEnemy(type: EnemyType, pos: Vec2, scaleMult: number): Enemy {
  const def = ENEMY_DEFS[type];
  return {
    id: nextId++,
    type,
    pos: { ...pos },
    vel: vec(0, 0),
    hp: Math.floor(def.hp * scaleMult),
    maxHp: Math.floor(def.hp * scaleMult),
    damage: Math.floor(def.damage * (1 + (scaleMult - 1) * 0.3)),
    speed: def.speed,
    radius: def.radius,
    xpValue: def.xpValue,
    color: def.color,
    flashTimer: 0,
    chargeTimer: 0,
    charging: false,
  };
}

export function spawnEnemyAtEdge(type: EnemyType, playerPos: Vec2, scaleMult: number): Enemy {
  const angle = randAngle();
  const dist = 500 + Math.random() * 200;
  const pos = vadd(playerPos, vfromAngle(angle, dist));
  return createEnemy(type, pos, scaleMult);
}

export function updateEnemies(enemies: Enemy[], player: Player, dt: number) {
  for (const e of enemies) {
    e.flashTimer = Math.max(0, e.flashTimer - dt * 5);
    const toPlayer = vsub(player.pos, e.pos);
    const dist = vlen(toPlayer);
    const dir = dist > 0 ? vscale(toPlayer, 1 / dist) : vec(0, 0);

    switch (e.type) {
      case "drone":
      case "swarm":
        // Simple chase
        e.vel = vscale(dir, e.speed);
        break;
      case "charger":
        if (!e.charging) {
          e.chargeTimer -= dt;
          e.vel = vscale(dir, e.speed * 0.3);
          if (e.chargeTimer <= 0 && dist < 300) {
            e.charging = true;
            e.vel = vscale(dir, e.speed * 4);
            e.chargeTimer = 1.5;
          }
          if (e.chargeTimer <= 0) e.chargeTimer = 1.0 + Math.random();
        } else {
          e.chargeTimer -= dt;
          e.vel = vscale(e.vel, Math.pow(0.3, dt)); // decelerate
          if (e.chargeTimer <= 0) {
            e.charging = false;
            e.chargeTimer = 1.5 + Math.random();
          }
        }
        break;
      case "tank":
        e.vel = vscale(dir, e.speed);
        break;
      case "sniper":
        // Keep distance, orbit
        if (dist < 200) {
          e.vel = vscale(dir, -e.speed * 0.5); // back away
        } else if (dist > 350) {
          e.vel = vscale(dir, e.speed);
        } else {
          // Orbit
          e.vel = vec(-dir.y * e.speed * 0.7, dir.x * e.speed * 0.7);
        }
        break;
    }

    e.pos = vadd(e.pos, vscale(e.vel, dt));
  }
}

export function damageEnemy(e: Enemy, amount: number): boolean {
  e.hp -= amount;
  e.flashTimer = 1;
  return e.hp <= 0;
}
