import { type Vec2, vec, vadd, vsub, vscale, vlen, vnorm, vfromAngle, vdist, randAngle } from "./math";
import type { Player } from "./player";
import { playFireBlaster, playFireLaser, playFireShotgun, playFireRailgun, playFireFlak, playFireMissile, playFireTesla } from "./audio";

export type WeaponType =
  | "blaster" | "laser" | "orb" | "shotgun" | "railgun"
  | "flak" | "missile" | "tesla"
  | "boomerang" | "mine" | "pulse" | "ricochet" | "drill"
  | "hellfire" | "storm_lance" | "void_cannon" | "arc_swarm" | "nova_burst"
  | "vortex_mine" | "phantom_blade" | "shock_pulse" | "ricochet_storm";

export interface Weapon {
  type: WeaponType;
  orbitRadius: number;
  orbitSpeed: number;
  orbitAngle: number;
  cooldown: number;
  timer: number;
  damage: number;
  projectileSpeed: number;
  projectileLife: number;
  color: string;
  name: string;
}

export interface Projectile {
  pos: Vec2;
  vel: Vec2;
  life: number;
  damage: number;
  radius: number;
  color: string;
  piercing: boolean;
  hitIds: Set<number>;
  homing?: boolean;
  homingStrength?: number;
  chainCount?: number;
  chainRange?: number;
  chainDamageMult?: number;
  explodeOnDeath?: boolean;
  weaponType?: WeaponType;
  returning?: boolean;
  ownerPos?: Vec2;
  returnTimer?: number;
  isProximityMine?: boolean;
  mineRadius?: number;
  bounceCount?: number;
  bounceDamageMult?: number;
  isDrill?: boolean;
  drillTickTimer?: number;
  gravityWell?: boolean;
  gravityStrength?: number;
}

const WEAPON_DEFS: Record<WeaponType, Omit<Weapon, "orbitAngle">> = {
  blaster: {
    type: "blaster", orbitRadius: 40, orbitSpeed: 1.5, cooldown: 0.4, timer: 0,
    damage: 12, projectileSpeed: 450, projectileLife: 1.2, color: "#4ecdc4", name: "Blaster",
  },
  laser: {
    type: "laser", orbitRadius: 35, orbitSpeed: 2.0, cooldown: 0.15, timer: 0,
    damage: 5, projectileSpeed: 700, projectileLife: 0.5, color: "#a78bfa", name: "Laser",
  },
  orb: {
    type: "orb", orbitRadius: 55, orbitSpeed: 0.8, cooldown: 1.2, timer: 0,
    damage: 30, projectileSpeed: 200, projectileLife: 2.5, color: "#ffd700", name: "Orb",
  },
  shotgun: {
    type: "shotgun", orbitRadius: 45, orbitSpeed: 1.2, cooldown: 0.9, timer: 0,
    damage: 8, projectileSpeed: 380, projectileLife: 0.6, color: "#ff6b6b", name: "Shotgun",
  },
  railgun: {
    type: "railgun", orbitRadius: 50, orbitSpeed: 0.6, cooldown: 2.0, timer: 0,
    damage: 60, projectileSpeed: 1000, projectileLife: 0.8, color: "#00ffff", name: "Railgun",
  },
  flak: {
    type: "flak", orbitRadius: 48, orbitSpeed: 1.0, cooldown: 1.5, timer: 0,
    damage: 10, projectileSpeed: 300, projectileLife: 0.8, color: "#ff9966", name: "Flak",
  },
  missile: {
    type: "missile", orbitRadius: 42, orbitSpeed: 1.3, cooldown: 1.0, timer: 0,
    damage: 25, projectileSpeed: 250, projectileLife: 2.0, color: "#ff4466", name: "Missile",
  },
  tesla: {
    type: "tesla", orbitRadius: 38, orbitSpeed: 1.8, cooldown: 0.8, timer: 0,
    damage: 15, projectileSpeed: 500, projectileLife: 0.4, color: "#88ddff", name: "Tesla",
  },
  // Evolutions
  hellfire: {
    type: "hellfire", orbitRadius: 44, orbitSpeed: 1.3, cooldown: 0.9, timer: 0,
    damage: 18, projectileSpeed: 300, projectileLife: 1.5, color: "#ff2244", name: "Hellfire",
  },
  storm_lance: {
    type: "storm_lance", orbitRadius: 50, orbitSpeed: 0.7, cooldown: 1.8, timer: 0,
    damage: 55, projectileSpeed: 900, projectileLife: 0.8, color: "#44ffff", name: "Storm Lance",
  },
  void_cannon: {
    type: "void_cannon", orbitRadius: 36, orbitSpeed: 2.2, cooldown: 0.1, timer: 0,
    damage: 8, projectileSpeed: 800, projectileLife: 0.6, color: "#bb88ff", name: "Void Cannon",
  },
  arc_swarm: {
    type: "arc_swarm", orbitRadius: 40, orbitSpeed: 1.5, cooldown: 1.0, timer: 0,
    damage: 20, projectileSpeed: 280, projectileLife: 1.8, color: "#66bbff", name: "Arc Swarm",
  },
  nova_burst: {
    type: "nova_burst", orbitRadius: 52, orbitSpeed: 0.9, cooldown: 1.4, timer: 0,
    damage: 25, projectileSpeed: 180, projectileLife: 2.5, color: "#ffaa00", name: "Nova Burst",
  },
  // New base weapons
  boomerang: {
    type: "boomerang", orbitRadius: 44, orbitSpeed: 1.2, cooldown: 1.1, timer: 0,
    damage: 18, projectileSpeed: 350, projectileLife: 1.6, color: "#66ffaa", name: "Boomerang",
  },
  mine: {
    type: "mine", orbitRadius: 46, orbitSpeed: 0.7, cooldown: 2.5, timer: 0,
    damage: 35, projectileSpeed: 0, projectileLife: 6.0, color: "#ff6633", name: "Mine",
  },
  pulse: {
    type: "pulse", orbitRadius: 38, orbitSpeed: 1.6, cooldown: 1.8, timer: 0,
    damage: 20, projectileSpeed: 600, projectileLife: 0.2, color: "#ff88ff", name: "Pulse",
  },
  ricochet: {
    type: "ricochet", orbitRadius: 40, orbitSpeed: 1.4, cooldown: 0.7, timer: 0,
    damage: 14, projectileSpeed: 500, projectileLife: 1.0, color: "#ffcc44", name: "Ricochet",
  },
  drill: {
    type: "drill", orbitRadius: 42, orbitSpeed: 1.0, cooldown: 1.6, timer: 0,
    damage: 6, projectileSpeed: 150, projectileLife: 2.0, color: "#ccaa44", name: "Drill",
  },
  // New evolutions
  vortex_mine: {
    type: "vortex_mine", orbitRadius: 48, orbitSpeed: 0.7, cooldown: 2.2, timer: 0,
    damage: 45, projectileSpeed: 0, projectileLife: 7.0, color: "#ffaa33", name: "Vortex Mine",
  },
  phantom_blade: {
    type: "phantom_blade", orbitRadius: 42, orbitSpeed: 1.5, cooldown: 0.5, timer: 0,
    damage: 22, projectileSpeed: 400, projectileLife: 1.4, color: "#88ffdd", name: "Phantom Blade",
  },
  shock_pulse: {
    type: "shock_pulse", orbitRadius: 38, orbitSpeed: 1.6, cooldown: 1.6, timer: 0,
    damage: 22, projectileSpeed: 650, projectileLife: 0.25, color: "#aaddff", name: "Shock Pulse",
  },
  ricochet_storm: {
    type: "ricochet_storm", orbitRadius: 44, orbitSpeed: 1.3, cooldown: 0.8, timer: 0,
    damage: 12, projectileSpeed: 480, projectileLife: 1.2, color: "#ffdd66", name: "Ricochet Storm",
  },
};

export function createWeapon(type: WeaponType, angleOffset: number): Weapon {
  return { ...WEAPON_DEFS[type], orbitAngle: angleOffset };
}

export function getWeaponWorldPos(w: Weapon, player: Player, time: number): Vec2 {
  const angle = w.orbitAngle + time * w.orbitSpeed;
  return vadd(player.pos, vfromAngle(angle, w.orbitRadius));
}

export interface NearestEnemy {
  pos: Vec2;
  id: number;
}

export function updateWeapons(
  weapons: Weapon[],
  projectiles: Projectile[],
  player: Player,
  time: number,
  dt: number,
  targets: NearestEnemy[],
) {
  for (let wi = 0; wi < weapons.length; wi++) {
    const w = weapons[wi];
    w.timer -= dt;
    if (w.timer > 0 || targets.length === 0) continue;

    // Each weapon targets a different enemy (round-robin spread)
    const target = targets[wi % targets.length];

    w.timer = w.cooldown;
    const wpos = getWeaponWorldPos(w, player, time);
    const dir = {
      x: target.pos.x - wpos.x,
      y: target.pos.y - wpos.y,
    };
    const len = Math.sqrt(dir.x * dir.x + dir.y * dir.y);
    if (len === 0) continue;
    dir.x /= len;
    dir.y /= len;

    // Weapon fire sounds
    switch (w.type) {
      case "blaster": case "void_cannon": playFireBlaster(); break;
      case "laser": playFireLaser(); break;
      case "shotgun": case "hellfire": case "ricochet_storm": playFireShotgun(); break;
      case "railgun": case "storm_lance": case "drill": playFireRailgun(); break;
      case "flak": case "nova_burst": case "boomerang": case "phantom_blade": case "pulse": case "shock_pulse": playFireFlak(); break;
      case "missile": case "arc_swarm": playFireMissile(); break;
      case "tesla": playFireTesla(); break;
      case "ricochet": playFireBlaster(); break;
      case "mine": case "vortex_mine": playFireShotgun(); break;
    }

    switch (w.type) {
      case "shotgun":
        // Fire 5 pellets in a spread
        for (let i = -2; i <= 2; i++) {
          const spread = i * 0.15;
          const a = Math.atan2(dir.y, dir.x) + spread;
          projectiles.push({
            pos: { ...wpos },
            vel: vfromAngle(a, w.projectileSpeed),
            life: w.projectileLife,
            damage: w.damage,
            radius: 3,
            color: w.color,
            piercing: false,
            hitIds: new Set(),
            weaponType: w.type,
          });
        }
        break;

      case "railgun":
        projectiles.push({
          pos: { ...wpos },
          vel: vscale(dir, w.projectileSpeed),
          life: w.projectileLife,
          damage: w.damage,
          radius: 4,
          color: w.color,
          piercing: true,
          hitIds: new Set(),
          weaponType: w.type,
        });
        break;

      case "flak":
        // Fire 12 projectiles in 360° ring
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * Math.PI * 2;
          projectiles.push({
            pos: { ...wpos },
            vel: vfromAngle(a, w.projectileSpeed),
            life: w.projectileLife,
            damage: w.damage,
            radius: 3,
            color: w.color,
            piercing: false,
            hitIds: new Set(),
            weaponType: w.type,
          });
        }
        break;

      case "missile":
        // Single homing projectile
        projectiles.push({
          pos: { ...wpos },
          vel: vscale(dir, w.projectileSpeed),
          life: w.projectileLife,
          damage: w.damage,
          radius: 5,
          color: w.color,
          piercing: false,
          hitIds: new Set(),
          homing: true,
          homingStrength: 4.0,
          weaponType: w.type,
        });
        break;

      case "tesla":
        // Bolt that chains to 2 nearby enemies
        projectiles.push({
          pos: { ...wpos },
          vel: vscale(dir, w.projectileSpeed),
          life: w.projectileLife,
          damage: w.damage,
          radius: 4,
          color: w.color,
          piercing: false,
          hitIds: new Set(),
          chainCount: 2,
          chainRange: 120,
          chainDamageMult: 0.7,
          weaponType: w.type,
        });
        break;

      case "hellfire":
        // 5 homing pellets in spread
        for (let i = -2; i <= 2; i++) {
          const spread = i * 0.18;
          const a = Math.atan2(dir.y, dir.x) + spread;
          projectiles.push({
            pos: { ...wpos },
            vel: vfromAngle(a, w.projectileSpeed),
            life: w.projectileLife,
            damage: w.damage,
            radius: 4,
            color: w.color,
            piercing: false,
            hitIds: new Set(),
            homing: true,
            homingStrength: 3.0,
            weaponType: w.type,
          });
        }
        break;

      case "storm_lance":
        // Piercing bolt that chains to 3 enemies per hit
        projectiles.push({
          pos: { ...wpos },
          vel: vscale(dir, w.projectileSpeed),
          life: w.projectileLife,
          damage: w.damage,
          radius: 5,
          color: w.color,
          piercing: true,
          hitIds: new Set(),
          chainCount: 3,
          chainRange: 150,
          chainDamageMult: 0.6,
          weaponType: w.type,
        });
        break;

      case "void_cannon":
        // Ultra-rapid piercing shots
        projectiles.push({
          pos: { ...wpos },
          vel: vscale(dir, w.projectileSpeed),
          life: w.projectileLife,
          damage: w.damage,
          radius: 3,
          color: w.color,
          piercing: true,
          hitIds: new Set(),
          weaponType: w.type,
        });
        break;

      case "arc_swarm":
        // 3 homing bolts, each chains to 1 enemy
        for (let i = -1; i <= 1; i++) {
          const spread = i * 0.25;
          const a = Math.atan2(dir.y, dir.x) + spread;
          projectiles.push({
            pos: { ...wpos },
            vel: vfromAngle(a, w.projectileSpeed),
            life: w.projectileLife,
            damage: w.damage,
            radius: 4,
            color: w.color,
            piercing: false,
            hitIds: new Set(),
            homing: true,
            homingStrength: 3.5,
            chainCount: 1,
            chainRange: 130,
            chainDamageMult: 0.8,
            weaponType: w.type,
          });
        }
        break;

      case "nova_burst":
        // 3 piercing orbs that explode into 8 projectiles on expiry
        for (let i = -1; i <= 1; i++) {
          const spread = i * 0.3;
          const a = Math.atan2(dir.y, dir.x) + spread;
          projectiles.push({
            pos: { ...wpos },
            vel: vfromAngle(a, w.projectileSpeed),
            life: w.projectileLife,
            damage: w.damage,
            radius: 7,
            color: w.color,
            piercing: true,
            hitIds: new Set(),
            explodeOnDeath: true,
            weaponType: w.type,
          });
        }
        break;

      case "boomerang":
      case "phantom_blade":
        // Piercing projectile that returns to player after half its lifetime
        projectiles.push({
          pos: { ...wpos },
          vel: vscale(dir, w.projectileSpeed),
          life: w.projectileLife,
          damage: w.damage,
          radius: 5,
          color: w.color,
          piercing: true,
          hitIds: new Set(),
          weaponType: w.type,
          returning: false,
          ownerPos: { ...player.pos },
          returnTimer: w.projectileLife / 2,
        });
        break;

      case "mine":
        // Stationary proximity mine
        projectiles.push({
          pos: { ...wpos },
          vel: { x: 0, y: 0 },
          life: w.projectileLife,
          damage: w.damage,
          radius: 6,
          color: w.color,
          piercing: false,
          hitIds: new Set(),
          weaponType: w.type,
          isProximityMine: true,
          mineRadius: 60,
          explodeOnDeath: true,
        });
        break;

      case "vortex_mine":
        // Larger mine with gravity pull
        projectiles.push({
          pos: { ...wpos },
          vel: { x: 0, y: 0 },
          life: w.projectileLife,
          damage: w.damage,
          radius: 8,
          color: w.color,
          piercing: false,
          hitIds: new Set(),
          weaponType: w.type,
          isProximityMine: true,
          mineRadius: 90,
          explodeOnDeath: true,
          gravityWell: true,
          gravityStrength: 150,
        });
        break;

      case "pulse":
        // 8 piercing projectiles in 360° ring
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          projectiles.push({
            pos: { ...wpos },
            vel: vfromAngle(a, w.projectileSpeed),
            life: w.projectileLife,
            damage: w.damage,
            radius: 4,
            color: w.color,
            piercing: true,
            hitIds: new Set(),
            weaponType: w.type,
          });
        }
        break;

      case "shock_pulse":
        // 10 piercing projectiles in 360° ring, each chains to 1 enemy
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * Math.PI * 2;
          projectiles.push({
            pos: { ...wpos },
            vel: vfromAngle(a, w.projectileSpeed),
            life: w.projectileLife,
            damage: w.damage,
            radius: 4,
            color: w.color,
            piercing: true,
            hitIds: new Set(),
            weaponType: w.type,
            chainCount: 1,
            chainRange: 100,
            chainDamageMult: 0.7,
          });
        }
        break;

      case "ricochet":
        // Single projectile that bounces between enemies
        projectiles.push({
          pos: { ...wpos },
          vel: vscale(dir, w.projectileSpeed),
          life: w.projectileLife,
          damage: w.damage,
          radius: 4,
          color: w.color,
          piercing: false,
          hitIds: new Set(),
          weaponType: w.type,
          bounceCount: 3,
          bounceDamageMult: 0.85,
        });
        break;

      case "ricochet_storm":
        // 5 spread pellets, each bounces 3 times
        for (let i = -2; i <= 2; i++) {
          const spread = i * 0.12;
          const a = Math.atan2(dir.y, dir.x) + spread;
          projectiles.push({
            pos: { ...wpos },
            vel: vfromAngle(a, w.projectileSpeed),
            life: w.projectileLife,
            damage: w.damage,
            radius: 3,
            color: w.color,
            piercing: false,
            hitIds: new Set(),
            weaponType: w.type,
            bounceCount: 3,
            bounceDamageMult: 0.85,
          });
        }
        break;

      case "drill":
        // Slow piercing projectile, clears hitIds periodically
        projectiles.push({
          pos: { ...wpos },
          vel: vscale(dir, w.projectileSpeed),
          life: w.projectileLife,
          damage: w.damage,
          radius: 5,
          color: w.color,
          piercing: true,
          hitIds: new Set(),
          weaponType: w.type,
          isDrill: true,
          drillTickTimer: 0.2,
        });
        break;

      default:
        // blaster, laser, orb
        projectiles.push({
          pos: { ...wpos },
          vel: vscale(dir, w.projectileSpeed),
          life: w.projectileLife,
          damage: w.damage,
          radius: w.type === "orb" ? 8 : 4,
          color: w.color,
          piercing: w.type === "orb",
          hitIds: new Set(),
          weaponType: w.type,
        });
        break;
    }
  }
}

export interface EnemyTarget {
  pos: Vec2;
  id: number;
}

export function updateProjectiles(
  projectiles: Projectile[],
  dt: number,
  enemies?: EnemyTarget[],
  playerPos?: Vec2,
) {
  for (let i = projectiles.length - 1; i >= 0; i--) {
    const p = projectiles[i];

    // Boomerang return logic
    if (p.returnTimer !== undefined) {
      p.returnTimer -= dt;
      if (p.returnTimer <= 0 && !p.returning) {
        p.returning = true;
        p.hitIds.clear();
      }
      if (p.returning && playerPos) {
        p.ownerPos = { ...playerPos };
        const toOwner = vnorm(vsub(p.ownerPos, p.pos));
        const speed = vlen(p.vel);
        const curSpeed = speed > 0 ? speed : 350;
        p.vel = vscale(toOwner, curSpeed);
        // Despawn if close to player
        if (vdist(p.pos, p.ownerPos) < 20) {
          projectiles.splice(i, 1);
          continue;
        }
      }
    }

    // Drill: clear hitIds periodically for continuous damage
    if (p.isDrill && p.drillTickTimer !== undefined) {
      p.drillTickTimer -= dt;
      if (p.drillTickTimer <= 0) {
        p.drillTickTimer = 0.2;
        p.hitIds.clear();
      }
    }

    // Homing: steer toward nearest enemy
    if (p.homing && enemies && enemies.length > 0) {
      let nearestDist = Infinity;
      let nearestPos: Vec2 | null = null;
      for (const e of enemies) {
        if (p.hitIds.has(e.id)) continue;
        const d = vdist(p.pos, e.pos);
        if (d < nearestDist) {
          nearestDist = d;
          nearestPos = e.pos;
        }
      }
      if (nearestPos) {
        const toTarget = vnorm(vsub(nearestPos, p.pos));
        const speed = vlen(p.vel);
        const curDir = speed > 0 ? vscale(p.vel, 1 / speed) : toTarget;
        // Blend current direction toward target
        const strength = p.homingStrength ?? 3.0;
        const blended = vnorm({
          x: curDir.x + toTarget.x * strength * dt,
          y: curDir.y + toTarget.y * strength * dt,
        });
        p.vel = vscale(blended, speed);
      }
    }

    p.pos = vadd(p.pos, vscale(p.vel, dt));
    p.life -= dt;

    if (p.life <= 0) {
      // Explode-on-death: spawn ring of secondary projectiles
      if (p.explodeOnDeath) {
        for (let j = 0; j < 8; j++) {
          const a = (j / 8) * Math.PI * 2;
          projectiles.push({
            pos: { ...p.pos },
            vel: vfromAngle(a, 250),
            life: 0.5,
            damage: Math.ceil(p.damage * 0.5),
            radius: 3,
            color: p.color,
            piercing: false,
            hitIds: new Set(),
            weaponType: p.weaponType,
          });
        }
      }
      projectiles.splice(i, 1);
    }
  }
}
