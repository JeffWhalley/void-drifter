import type { Player } from "./player";
import { type Weapon, type WeaponType, createWeapon } from "./weapons";

export interface Upgrade {
  id: string;
  name: string;
  description: string;
  color: string;
  apply: (player: Player, weapons: Weapon[]) => void;
}

const ALL_UPGRADES: Upgrade[] = [
  // New weapons
  {
    id: "add_blaster", name: "Blaster", description: "Add an orbiting blaster turret",
    color: "#4ecdc4",
    apply: (_p, w) => w.push(createWeapon("blaster", nextOrbitAngle(w))),
  },
  {
    id: "add_laser", name: "Laser", description: "Add a rapid-fire laser",
    color: "#a78bfa",
    apply: (_p, w) => w.push(createWeapon("laser", nextOrbitAngle(w))),
  },
  {
    id: "add_orb", name: "Orb", description: "Add a slow, piercing orb launcher",
    color: "#ffd700",
    apply: (_p, w) => w.push(createWeapon("orb", nextOrbitAngle(w))),
  },
  {
    id: "add_shotgun", name: "Shotgun", description: "Add a spread-fire shotgun",
    color: "#ff6b6b",
    apply: (_p, w) => w.push(createWeapon("shotgun", nextOrbitAngle(w))),
  },
  {
    id: "add_railgun", name: "Railgun", description: "Add a high-damage piercing railgun",
    color: "#00ffff",
    apply: (_p, w) => w.push(createWeapon("railgun", nextOrbitAngle(w))),
  },
  // Stat upgrades
  {
    id: "hp_up", name: "Hull Plating", description: "+25 max HP, heal to full",
    color: "#ff6b6b",
    apply: (p) => { p.maxHp += 25; p.hp = p.maxHp; },
  },
  {
    id: "speed_up", name: "Thrusters", description: "+15% thrust and max speed",
    color: "#4ecdc4",
    apply: (p) => { p.thrust *= 1.15; p.maxSpeed *= 1.15; },
  },
  {
    id: "pickup_up", name: "Magnet", description: "+40% XP pickup radius",
    color: "#ffd700",
    apply: (p) => { p.pickupRadius *= 1.4; },
  },
  {
    id: "dmg_up", name: "Overcharge", description: "+20% damage to all weapons",
    color: "#ff8c00",
    apply: (_p, w) => { for (const wp of w) wp.damage = Math.ceil(wp.damage * 1.2); },
  },
  {
    id: "fire_rate", name: "Overclock", description: "+20% fire rate to all weapons",
    color: "#a78bfa",
    apply: (_p, w) => { for (const wp of w) wp.cooldown *= 0.8; },
  },
  {
    id: "heal", name: "Repair Kit", description: "Heal 50 HP",
    color: "#4ecdc4",
    apply: (p) => { p.hp = Math.min(p.maxHp, p.hp + 50); },
  },
  {
    id: "orbit_speed", name: "Gyroscope", description: "Weapons orbit 30% faster",
    color: "#ffc857",
    apply: (_p, w) => { for (const wp of w) wp.orbitSpeed *= 1.3; },
  },
];

function nextOrbitAngle(weapons: Weapon[]): number {
  if (weapons.length === 0) return 0;
  // Spread evenly
  return (weapons.length / (weapons.length + 1)) * Math.PI * 2;
}

export function pickUpgradeChoices(count: number): Upgrade[] {
  const shuffled = [...ALL_UPGRADES].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, count);
}
