import { type Vec2, vec, vadd, vscale, vfromAngle, vdist, randAngle } from "./math";
import type { Player } from "./player";

export type WeaponType = "blaster" | "laser" | "orb" | "shotgun" | "railgun";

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
  nearestEnemy: NearestEnemy | null,
) {
  for (const w of weapons) {
    w.timer -= dt;
    if (w.timer > 0 || !nearestEnemy) continue;

    w.timer = w.cooldown;
    const wpos = getWeaponWorldPos(w, player, time);
    const dir = {
      x: nearestEnemy.pos.x - wpos.x,
      y: nearestEnemy.pos.y - wpos.y,
    };
    const len = Math.sqrt(dir.x * dir.x + dir.y * dir.y);
    if (len === 0) continue;
    dir.x /= len;
    dir.y /= len;

    if (w.type === "shotgun") {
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
        });
      }
    } else if (w.type === "railgun") {
      projectiles.push({
        pos: { ...wpos },
        vel: vscale(dir, w.projectileSpeed),
        life: w.projectileLife,
        damage: w.damage,
        radius: 4,
        color: w.color,
        piercing: true,
        hitIds: new Set(),
      });
    } else {
      projectiles.push({
        pos: { ...wpos },
        vel: vscale(dir, w.projectileSpeed),
        life: w.projectileLife,
        damage: w.damage,
        radius: w.type === "orb" ? 8 : 4,
        color: w.color,
        piercing: w.type === "orb",
        hitIds: new Set(),
      });
    }
  }
}

export function updateProjectiles(projectiles: Projectile[], dt: number) {
  for (let i = projectiles.length - 1; i >= 0; i--) {
    const p = projectiles[i];
    p.pos = vadd(p.pos, vscale(p.vel, dt));
    p.life -= dt;
    if (p.life <= 0) projectiles.splice(i, 1);
  }
}
