import { type Vec2, vec, vadd, vsub, vscale, vnorm, vdist, vlen, randAngle, vfromAngle, randRange } from "./math";
import type { Player } from "./player";

export type EnemyType = "drone" | "charger" | "tank" | "swarm" | "sniper" | "bomber" | "splitter" | "boss"
  | "warper" | "leech" | "orbiter" | "shielder" | "voidling";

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
  shootTimer: number;
  isFinalBoss: boolean;
  // Boss variant
  bossVariant: number;        // index into BOSS_VARIANTS, -1 for non-bosses
  bossPatternTimer: number;   // secondary timer for variant patterns
  // Warper
  warpTimer: number;
  warpPhase: number;   // 0=stalk, 1=fading out, 2=fading in/lunge
  warpAlpha: number;
  // Leech
  healTargetId: number;
  healTargetPos: Vec2;
  // Orbiter
  orbitDir: number;     // 1 or -1
  // Shielder
  shieldAuraActive: boolean;
  // Voidling
  phaseTimer: number;
  isVoidPhase: boolean;
}

export interface EnemyProjectile {
  pos: Vec2;
  vel: Vec2;
  life: number;
  damage: number;
  radius: number;
  color: string;
}

export interface BossVariant {
  id: string;
  name: string;
  color: string;
}

export const BOSS_VARIANTS: BossVariant[] = [
  { id: "radial",      name: "Void Sentinel", color: "#ffd700" },
  { id: "spiral",      name: "Void Spiral",   color: "#ff66ff" },
  { id: "shotgun",     name: "Void Blaster",  color: "#ff4444" },
  { id: "cross",       name: "Void Crucifix", color: "#44ffff" },
  { id: "gatling",     name: "Void Gunner",   color: "#ffaa00" },
  { id: "mines",       name: "Void Sapper",   color: "#88ff88" },
  { id: "rings",       name: "Void Pulsar",   color: "#ff88ff" },
  { id: "star",        name: "Void Star",     color: "#ffff44" },
  { id: "wave",        name: "Void Weaver",   color: "#44ff88" },
  { id: "scatter",     name: "Void Storm",    color: "#ff8844" },
  { id: "pinwheel",    name: "Void Spinner",  color: "#aa44ff" },
  { id: "aimed_burst", name: "Void Sniper",   color: "#ff4488" },
];

// Hard variants for final boss (stage 5)
const HARD_VARIANT_INDICES = [1, 4, 6, 9, 10, 11]; // spiral, gatling, rings, scatter, pinwheel, aimed_burst

export function assignBossVariant(enemy: Enemy, isFinalBoss: boolean) {
  if (isFinalBoss) {
    enemy.bossVariant = HARD_VARIANT_INDICES[Math.floor(Math.random() * HARD_VARIANT_INDICES.length)];
  } else {
    enemy.bossVariant = Math.floor(Math.random() * BOSS_VARIANTS.length);
  }
  enemy.color = BOSS_VARIANTS[enemy.bossVariant].color;
}

export function getBossVariantName(enemy: Enemy): string {
  if (enemy.bossVariant < 0 || enemy.bossVariant >= BOSS_VARIANTS.length) return "Void Guardian";
  return BOSS_VARIANTS[enemy.bossVariant].name;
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
  bomber:  { hp: 15,  damage: 25, speed: 110, radius: 10, xpValue: 3,  color: "#ff4500" },
  splitter:{ hp: 45,  damage: 10, speed: 65,  radius: 16, xpValue: 5,  color: "#00ff88" },
  boss:    { hp: 600, damage: 15, speed: 30,  radius: 35, xpValue: 50, color: "#ffd700" },
  warper:  { hp: 30,  damage: 18, speed: 0,   radius: 13, xpValue: 6,  color: "#00ccff" },
  leech:   { hp: 40,  damage: 6,  speed: 55,  radius: 14, xpValue: 7,  color: "#88ff44" },
  orbiter: { hp: 35,  damage: 10, speed: 70,  radius: 12, xpValue: 5,  color: "#ff77cc" },
  shielder:{ hp: 60,  damage: 8,  speed: 50,  radius: 18, xpValue: 8,  color: "#6688ff" },
  voidling:{ hp: 50,  damage: 15, speed: 80,  radius: 15, xpValue: 6,  color: "#9944ff" },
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
    shootTimer: 2 + Math.random() * 2,
    isFinalBoss: false,
    // Boss variant
    bossVariant: -1,
    bossPatternTimer: 0,
    // Warper
    warpTimer: randRange(2.5, 4.0),
    warpPhase: 0,
    warpAlpha: 1,
    // Leech
    healTargetId: -1,
    healTargetPos: vec(0, 0),
    // Orbiter
    orbitDir: Math.random() < 0.5 ? 1 : -1,
    // Shielder
    shieldAuraActive: type === "shielder",
    // Voidling
    phaseTimer: randRange(2.5, 4.0),
    isVoidPhase: false,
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
      case "bomber":
        // Rush toward player
        e.vel = vscale(dir, e.speed);
        break;
      case "splitter":
        // Chase
        e.vel = vscale(dir, e.speed);
        break;
      case "boss":
        updateBossMovement(e, player, dt, dir, dist);
        break;

      case "warper":
        updateWarper(e, player, dt, dir, dist);
        break;
      case "leech":
        updateLeechMovement(e, enemies, player, dir, dist);
        break;
      case "orbiter":
        updateOrbiterMovement(e, player, dir, dist);
        break;
      case "shielder":
        // Simple chase like tank
        e.vel = vscale(dir, e.speed);
        break;
      case "voidling":
        updateVoidling(e, player, dt, dir, dist);
        break;
    }

    e.pos = vadd(e.pos, vscale(e.vel, dt));
  }
}

function updateWarper(e: Enemy, player: Player, dt: number, dir: Vec2, dist: number) {
  e.warpTimer -= dt;

  switch (e.warpPhase) {
    case 0: // Stalk — drift slowly toward player
      e.vel = vscale(dir, 30);
      e.warpAlpha = 1;
      if (e.warpTimer <= 0) {
        e.warpPhase = 1; // start fading out
        e.warpTimer = 0.3;
      }
      break;
    case 1: // Fading out
      e.vel = vec(0, 0);
      e.warpAlpha = Math.max(0, e.warpTimer / 0.3);
      if (e.warpTimer <= 0) {
        // Teleport near player
        const angle = randAngle();
        const teleportDist = randRange(100, 180);
        e.pos = vadd(player.pos, vfromAngle(angle, teleportDist));
        e.warpPhase = 2; // start fading in
        e.warpTimer = 0.3;
      }
      break;
    case 2: // Fading in + lunge
      e.warpAlpha = 1 - (e.warpTimer / 0.3);
      if (e.warpTimer <= 0) {
        // Lunge at player
        const toP = vsub(player.pos, e.pos);
        const d = vlen(toP);
        const lungeDir = d > 0 ? vscale(toP, 1 / d) : vec(1, 0);
        e.vel = vscale(lungeDir, 300);
        e.warpPhase = 3; // lunging
        e.warpTimer = 0.5;
        e.warpAlpha = 1;
      }
      break;
    case 3: // Lunging
      // Decelerate slightly
      e.vel = vscale(e.vel, Math.pow(0.3, dt));
      if (e.warpTimer <= 0) {
        e.warpPhase = 0;
        e.warpTimer = randRange(2.5, 4.0);
        e.warpAlpha = 1;
      }
      break;
  }
}

function updateLeechMovement(e: Enemy, enemies: Enemy[], player: Player, dir: Vec2, dist: number) {
  // Find nearest wounded non-leech non-boss enemy within 200px
  let bestDist = Infinity;
  let bestTarget: Enemy | null = null;
  for (const other of enemies) {
    if (other.id === e.id) continue;
    if (other.type === "leech" || other.type === "boss") continue;
    if (other.hp >= other.maxHp) continue;
    const d = vdist(e.pos, other.pos);
    if (d < 200 && d < bestDist) {
      bestDist = d;
      bestTarget = other;
    }
  }

  if (bestTarget) {
    e.healTargetId = bestTarget.id;
    e.healTargetPos = { ...bestTarget.pos };
    // Orbit the heal target at ~40px
    const toTarget = vsub(bestTarget.pos, e.pos);
    const tDist = vlen(toTarget);
    const tDir = tDist > 0 ? vscale(toTarget, 1 / tDist) : vec(0, 0);
    if (tDist > 50) {
      e.vel = vscale(tDir, e.speed);
    } else {
      // Orbit around target
      e.vel = vec(-tDir.y * e.speed * 0.6, tDir.x * e.speed * 0.6);
    }
  } else {
    e.healTargetId = -1;
    // Chase player
    e.vel = vscale(dir, e.speed);
  }
}

function updateOrbiterMovement(e: Enemy, player: Player, dir: Vec2, dist: number) {
  const orbitDist = 280;
  if (dist > orbitDist + 40) {
    // Move closer
    e.vel = vscale(dir, e.speed);
  } else if (dist < orbitDist - 40) {
    // Move away
    e.vel = vscale(dir, -e.speed * 0.5);
  } else {
    // Strafe perpendicular
    e.vel = vec(-dir.y * e.speed * e.orbitDir, dir.x * e.speed * e.orbitDir);
  }
}

function updateVoidling(e: Enemy, player: Player, dt: number, dir: Vec2, dist: number) {
  e.phaseTimer -= dt;
  if (e.phaseTimer <= 0) {
    e.isVoidPhase = !e.isVoidPhase;
    e.phaseTimer = randRange(2.5, 4.0);
  }

  const speedMult = e.isVoidPhase ? 1.8 : 1.0;
  e.vel = vscale(dir, e.speed * speedMult);
}

// Heal wounded allies — called from game.ts update loop
export function updateLeechHealing(enemies: Enemy[], dt: number) {
  for (const e of enemies) {
    if (e.type !== "leech") continue;
    if (e.healTargetId < 0) continue;
    const target = enemies.find(o => o.id === e.healTargetId);
    if (!target || target.hp >= target.maxHp) {
      e.healTargetId = -1;
      continue;
    }
    // Update cached position for renderer
    e.healTargetPos = { ...target.pos };
    // Heal 15 HP/s
    target.hp = Math.min(target.maxHp, target.hp + 15 * dt);
  }
}

// Check if enemy is near a shielder (for damage reduction)
export function getShielderDamageReduction(enemy: Enemy, enemies: Enemy[]): number {
  if (enemy.type === "shielder") return 1; // shielder doesn't shield itself
  for (const e of enemies) {
    if (e.type !== "shielder") continue;
    if (vdist(e.pos, enemy.pos) < 120) {
      return 0.5; // 50% damage reduction
    }
  }
  return 1;
}

export function damageEnemy(e: Enemy, amount: number): boolean {
  e.hp -= amount;
  e.flashTimer = 1;
  return e.hp <= 0;
}

export function updateEnemyShooting(
  enemies: Enemy[], player: Player, projectiles: EnemyProjectile[], dt: number
) {
  for (const e of enemies) {
    if (e.type === "sniper") {
      e.shootTimer -= dt;
      if (e.shootTimer <= 0) {
        e.shootTimer = 2.0 + Math.random();
        const dir = vnorm(vsub(player.pos, e.pos));
        projectiles.push({
          pos: { ...e.pos },
          vel: vscale(dir, 280),
          life: 2.5,
          damage: e.damage,
          radius: 5,
          color: "#ff00ff",
        });
      }
    } else if (e.type === "boss") {
      updateBossShooting(e, player, projectiles, dt);
    } else if (e.type === "orbiter") {
      e.shootTimer -= dt;
      if (e.shootTimer <= 0) {
        e.shootTimer = 1.5 + Math.random() * 0.5;
        const dir = vnorm(vsub(player.pos, e.pos));
        // 3-shot burst with spread
        for (const spread of [-0.1, 0, 0.1]) {
          const angle = Math.atan2(dir.y, dir.x) + spread;
          projectiles.push({
            pos: { ...e.pos },
            vel: vfromAngle(angle, 200),
            life: 2.0,
            damage: e.damage,
            radius: 4,
            color: "#ff77cc",
          });
        }
      }
    }
  }
}

function updateBossMovement(e: Enemy, player: Player, dt: number, dir: Vec2, dist: number) {
  const variant = e.bossVariant >= 0 ? BOSS_VARIANTS[e.bossVariant] : null;
  const vid = variant?.id ?? "radial";

  switch (vid) {
    case "gatling": {
      // Orbit player at ~250px
      const orbitDist = 250;
      if (dist > orbitDist + 40) {
        e.vel = vscale(dir, e.speed * 2);
      } else if (dist < orbitDist - 40) {
        e.vel = vscale(dir, -e.speed);
      } else {
        e.vel = vec(-dir.y * e.speed * 1.5, dir.x * e.speed * 1.5);
      }
      break;
    }
    case "mines": {
      // Chase, dash away if player gets close
      if (dist < 180) {
        // Dash away
        e.vel = vscale(dir, -200);
      } else {
        e.vel = vscale(dir, e.speed);
      }
      break;
    }
    case "rings": {
      // Stationary, teleport every 5s
      e.vel = vec(0, 0);
      e.bossPatternTimer -= dt;
      if (e.bossPatternTimer <= 0) {
        e.bossPatternTimer = 5;
        const angle = randAngle();
        const teleportDist = randRange(150, 350);
        e.pos = vadd(player.pos, vfromAngle(angle, teleportDist));
      }
      break;
    }
    case "wave": {
      // Strafe perpendicular to player
      const perpDir = vec(-dir.y, dir.x);
      if (dist > 350) {
        e.vel = vscale(dir, e.speed * 1.5);
      } else if (dist < 150) {
        e.vel = vscale(dir, -e.speed);
      } else {
        e.vel = vscale(perpDir, e.speed * 1.2);
      }
      break;
    }
    case "scatter": {
      // Aggressive fast chase
      e.vel = vscale(dir, 60);
      break;
    }
    case "aimed_burst": {
      // Stop moving during telegraph (bossPatternTimer > 0 means in telegraph/burst)
      if (e.bossPatternTimer > 0) {
        e.vel = vec(0, 0);
      } else {
        e.vel = vscale(dir, e.speed);
      }
      break;
    }
    case "shotgun": {
      // Slow chase, back away if < 150px
      if (dist < 150) {
        e.vel = vscale(dir, -e.speed * 0.8);
      } else {
        e.vel = vscale(dir, e.speed);
      }
      break;
    }
    default:
      // Slow chase (radial, spiral, cross, star, pinwheel)
      e.vel = vscale(dir, e.speed);
      break;
  }
}

function updateBossShooting(e: Enemy, player: Player, projectiles: EnemyProjectile[], dt: number) {
  const variant = e.bossVariant >= 0 ? BOSS_VARIANTS[e.bossVariant] : null;
  const vid = variant?.id ?? "radial";
  const vcolor = variant?.color ?? "#ffd700";
  const toPlayer = vsub(player.pos, e.pos);
  const playerAngle = Math.atan2(toPlayer.y, toPlayer.x);

  switch (vid) {
    case "radial": {
      // 12 evenly-spaced bullets in circle
      e.shootTimer -= dt;
      if (e.shootTimer <= 0) {
        e.shootTimer = e.isFinalBoss ? 2.0 : 2.5;
        const count = e.isFinalBoss ? 24 : 12;
        for (let i = 0; i < count; i++) {
          const angle = (i / count) * Math.PI * 2;
          projectiles.push({
            pos: { ...e.pos }, vel: vfromAngle(angle, 220),
            life: 2.0, damage: e.damage, radius: 6, color: vcolor,
          });
        }
      }
      break;
    }
    case "spiral": {
      // 3-arm rotating spiral, 1 bullet per arm every 0.15s
      e.shootTimer -= dt;
      e.bossPatternTimer += dt * 1.5; // rotation angle
      if (e.shootTimer <= 0) {
        e.shootTimer = 0.15;
        for (let arm = 0; arm < 3; arm++) {
          const angle = e.bossPatternTimer + (arm / 3) * Math.PI * 2;
          projectiles.push({
            pos: { ...e.pos }, vel: vfromAngle(angle, 200),
            life: 2.5, damage: e.damage, radius: 5, color: vcolor,
          });
        }
      }
      break;
    }
    case "shotgun": {
      // 8-bullet cone (60° spread) aimed at player
      e.shootTimer -= dt;
      if (e.shootTimer <= 0) {
        e.shootTimer = 1.8;
        const spread = Math.PI / 3; // 60°
        for (let i = 0; i < 8; i++) {
          const angle = playerAngle - spread / 2 + (i / 7) * spread;
          projectiles.push({
            pos: { ...e.pos }, vel: vfromAngle(angle, 240),
            life: 1.8, damage: e.damage, radius: 5, color: vcolor,
          });
        }
      }
      break;
    }
    case "cross": {
      // 4 lines of 3 bullets in + pattern, rotates 45° each volley
      e.shootTimer -= dt;
      if (e.shootTimer <= 0) {
        e.shootTimer = 2.0;
        const baseAngle = e.bossPatternTimer;
        e.bossPatternTimer += Math.PI / 4; // rotate 45° next time
        for (let arm = 0; arm < 4; arm++) {
          const armAngle = baseAngle + (arm / 4) * Math.PI * 2;
          for (let j = 0; j < 3; j++) {
            const speed = 180 + j * 40;
            projectiles.push({
              pos: { ...e.pos }, vel: vfromAngle(armAngle, speed),
              life: 2.0, damage: e.damage, radius: 5, color: vcolor,
            });
          }
        }
      }
      break;
    }
    case "gatling": {
      // Rapid aimed bullet every 0.2s for 1.5s burst, then 2s pause
      // bossPatternTimer: >0 = burst remaining, <=0 = pause remaining (uses shootTimer)
      if (e.bossPatternTimer > 0) {
        // In burst
        e.bossPatternTimer -= dt;
        e.shootTimer -= dt;
        if (e.shootTimer <= 0) {
          e.shootTimer = 0.2;
          const dir = vnorm(toPlayer);
          projectiles.push({
            pos: { ...e.pos }, vel: vscale(dir, 280),
            life: 2.0, damage: e.damage, radius: 4, color: vcolor,
          });
        }
        if (e.bossPatternTimer <= 0) {
          e.shootTimer = 2.0; // pause
        }
      } else {
        // Pausing
        e.shootTimer -= dt;
        if (e.shootTimer <= 0) {
          e.bossPatternTimer = 1.5; // start burst
          e.shootTimer = 0;
        }
      }
      break;
    }
    case "mines": {
      // Drop 4 stationary mines every 3s
      e.shootTimer -= dt;
      if (e.shootTimer <= 0) {
        e.shootTimer = 3.0;
        for (let i = 0; i < 4; i++) {
          const angle = (i / 4) * Math.PI * 2 + Math.random() * 0.5;
          const offset = vfromAngle(angle, 30);
          projectiles.push({
            pos: vadd(e.pos, offset), vel: vec(0, 0),
            life: 5.0, damage: e.damage * 1.5, radius: 10, color: vcolor,
          });
        }
      }
      break;
    }
    case "rings": {
      // Expanding ring of 20 bullets every 2.5s
      e.shootTimer -= dt;
      if (e.shootTimer <= 0) {
        e.shootTimer = 2.5;
        for (let i = 0; i < 20; i++) {
          const angle = (i / 20) * Math.PI * 2;
          projectiles.push({
            pos: { ...e.pos }, vel: vfromAngle(angle, 160),
            life: 3.0, damage: e.damage, radius: 5, color: vcolor,
          });
        }
      }
      break;
    }
    case "star": {
      // 5-arm star: 5 lines of 4 bullets along star points
      e.shootTimer -= dt;
      if (e.shootTimer <= 0) {
        e.shootTimer = 2.2;
        for (let arm = 0; arm < 5; arm++) {
          const armAngle = (arm / 5) * Math.PI * 2 + e.bossPatternTimer;
          for (let j = 0; j < 4; j++) {
            const speed = 160 + j * 35;
            projectiles.push({
              pos: { ...e.pos }, vel: vfromAngle(armAngle, speed),
              life: 2.2, damage: e.damage, radius: 5, color: vcolor,
            });
          }
        }
        e.bossPatternTimer += 0.3; // slight rotation each volley
      }
      break;
    }
    case "wave": {
      // Two sinusoidal streams aimed at player, continuous fire
      e.shootTimer -= dt;
      e.bossPatternTimer += dt * 6; // sine phase
      if (e.shootTimer <= 0) {
        e.shootTimer = 0.3;
        for (const offsetAngle of [-Math.PI / 6, Math.PI / 6]) {
          const baseAngle = playerAngle + offsetAngle;
          const sineOffset = Math.sin(e.bossPatternTimer) * 0.3;
          const angle = baseAngle + sineOffset;
          projectiles.push({
            pos: { ...e.pos }, vel: vfromAngle(angle, 220),
            life: 2.5, damage: e.damage, radius: 5, color: vcolor,
          });
        }
      }
      break;
    }
    case "scatter": {
      // 16 bullets at random angles every 1.5s
      e.shootTimer -= dt;
      if (e.shootTimer <= 0) {
        e.shootTimer = 1.5;
        for (let i = 0; i < 16; i++) {
          const angle = randAngle();
          projectiles.push({
            pos: { ...e.pos }, vel: vfromAngle(angle, 180 + Math.random() * 60),
            life: 2.0, damage: e.damage, radius: 5, color: vcolor,
          });
        }
      }
      break;
    }
    case "pinwheel": {
      // 6-arm pinwheel, continuous rotation, 1 bullet per arm every 0.25s
      e.shootTimer -= dt;
      e.bossPatternTimer += dt * 2.0; // rotation
      if (e.shootTimer <= 0) {
        e.shootTimer = 0.25;
        for (let arm = 0; arm < 6; arm++) {
          const angle = e.bossPatternTimer + (arm / 6) * Math.PI * 2;
          projectiles.push({
            pos: { ...e.pos }, vel: vfromAngle(angle, 190),
            life: 2.5, damage: e.damage, radius: 5, color: vcolor,
          });
        }
      }
      break;
    }
    case "aimed_burst": {
      // 3-round burst of fast bullets aimed at player, every 2.5s, with 0.5s telegraph
      // bossPatternTimer: >0 means in telegraph/burst phase
      if (e.bossPatternTimer > 0) {
        e.bossPatternTimer -= dt;
        e.shootTimer -= dt;
        if (e.shootTimer <= 0 && e.bossPatternTimer < 0.5) {
          // Fire burst (3 rounds spaced 0.12s apart)
          e.shootTimer = 0.12;
          const dir = vnorm(toPlayer);
          projectiles.push({
            pos: { ...e.pos }, vel: vscale(dir, 350),
            life: 2.0, damage: e.damage * 1.3, radius: 4, color: vcolor,
          });
        }
        if (e.bossPatternTimer <= 0) {
          e.shootTimer = 2.5; // cooldown between bursts
        }
      } else {
        e.shootTimer -= dt;
        if (e.shootTimer <= 0) {
          e.bossPatternTimer = 0.86; // 0.5s telegraph + 0.36s for 3 shots
          e.shootTimer = 0.5; // first shot delay (telegraph duration)
        }
      }
      break;
    }
  }
}

export function updateEnemyProjectiles(projectiles: EnemyProjectile[], dt: number) {
  for (let i = projectiles.length - 1; i >= 0; i--) {
    const p = projectiles[i];
    p.pos = vadd(p.pos, vscale(p.vel, dt));
    p.life -= dt;
    if (p.life <= 0) projectiles.splice(i, 1);
  }
}
