import type { Player } from "./player";
import { type Weapon, type WeaponType, createWeapon } from "./weapons";

export interface Upgrade {
  id: string;
  name: string;
  description: string;
  color: string;
  apply: (player: Player, weapons: Weapon[]) => void;
}

export interface EvolutionUpgrade extends Upgrade {
  recipe: [WeaponType, WeaponType];
  resultType: WeaponType;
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
  {
    id: "add_flak", name: "Flak", description: "Add a 360° ring-fire cannon",
    color: "#ff9966",
    apply: (_p, w) => w.push(createWeapon("flak", nextOrbitAngle(w))),
  },
  {
    id: "add_missile", name: "Missile", description: "Add a homing missile launcher",
    color: "#ff4466",
    apply: (_p, w) => w.push(createWeapon("missile", nextOrbitAngle(w))),
  },
  {
    id: "add_tesla", name: "Tesla", description: "Add a chain-lightning emitter",
    color: "#88ddff",
    apply: (_p, w) => w.push(createWeapon("tesla", nextOrbitAngle(w))),
  },
  {
    id: "add_boomerang", name: "Boomerang", description: "Add a returning piercing blade",
    color: "#66ffaa",
    apply: (_p, w) => w.push(createWeapon("boomerang", nextOrbitAngle(w))),
  },
  {
    id: "add_mine", name: "Mine", description: "Add a proximity mine layer",
    color: "#ff6633",
    apply: (_p, w) => w.push(createWeapon("mine", nextOrbitAngle(w))),
  },
  {
    id: "add_pulse", name: "Pulse", description: "Add a 360° close-range burst",
    color: "#ff88ff",
    apply: (_p, w) => w.push(createWeapon("pulse", nextOrbitAngle(w))),
  },
  {
    id: "add_ricochet", name: "Ricochet", description: "Add a bouncing projectile",
    color: "#ffcc44",
    apply: (_p, w) => w.push(createWeapon("ricochet", nextOrbitAngle(w))),
  },
  {
    id: "add_drill", name: "Drill", description: "Add a slow continuous damage beam",
    color: "#ccaa44",
    apply: (_p, w) => w.push(createWeapon("drill", nextOrbitAngle(w))),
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
  {
    id: "crit_up", name: "Precision Core", description: "+5% critical hit chance",
    color: "#ffff00",
    apply: (p) => { p.critChance = Math.min(0.5, p.critChance + 0.05); },
  },
  {
    id: "bomb_charge", name: "Ordnance Bay", description: "+1 bomb charge",
    color: "#ff4500",
    apply: (p) => { p.bombMaxCharges++; p.bombCharges++; },
  },
];

export const EVOLUTION_UPGRADES: EvolutionUpgrade[] = [
  {
    id: "evolve_hellfire",
    name: "EVOLVE: Hellfire",
    description: "Shotgun + Missile → 5 homing pellets",
    color: "#ff2244",
    recipe: ["shotgun", "missile"],
    resultType: "hellfire",
    apply: (_p, w) => evolveWeapons(w, ["shotgun", "missile"], "hellfire"),
  },
  {
    id: "evolve_storm_lance",
    name: "EVOLVE: Storm Lance",
    description: "Railgun + Tesla → Piercing chain bolt",
    color: "#44ffff",
    recipe: ["railgun", "tesla"],
    resultType: "storm_lance",
    apply: (_p, w) => evolveWeapons(w, ["railgun", "tesla"], "storm_lance"),
  },
  {
    id: "evolve_nova_burst",
    name: "EVOLVE: Nova Burst",
    description: "Orb + Flak → Piercing orbs that explode",
    color: "#ffaa00",
    recipe: ["orb", "flak"],
    resultType: "nova_burst",
    apply: (_p, w) => evolveWeapons(w, ["orb", "flak"], "nova_burst"),
  },
  {
    id: "evolve_arc_swarm",
    name: "EVOLVE: Arc Swarm",
    description: "Tesla + Missile → 3 homing chain bolts",
    color: "#66bbff",
    recipe: ["tesla", "missile"],
    resultType: "arc_swarm",
    apply: (_p, w) => evolveWeapons(w, ["tesla", "missile"], "arc_swarm"),
  },
  {
    id: "evolve_void_cannon",
    name: "EVOLVE: Void Cannon",
    description: "Blaster + Laser → Ultra-rapid piercing",
    color: "#bb88ff",
    recipe: ["blaster", "laser"],
    resultType: "void_cannon",
    apply: (_p, w) => evolveWeapons(w, ["blaster", "laser"], "void_cannon"),
  },
  {
    id: "evolve_vortex_mine",
    name: "EVOLVE: Vortex Mine",
    description: "Mine + Orb → Gravity mines that pull enemies",
    color: "#ffaa33",
    recipe: ["mine", "orb"],
    resultType: "vortex_mine",
    apply: (_p, w) => evolveWeapons(w, ["mine", "orb"], "vortex_mine"),
  },
  {
    id: "evolve_phantom_blade",
    name: "EVOLVE: Phantom Blade",
    description: "Boomerang + Laser → Rapid returning blades",
    color: "#88ffdd",
    recipe: ["boomerang", "laser"],
    resultType: "phantom_blade",
    apply: (_p, w) => evolveWeapons(w, ["boomerang", "laser"], "phantom_blade"),
  },
  {
    id: "evolve_shock_pulse",
    name: "EVOLVE: Shock Pulse",
    description: "Pulse + Tesla → Chain-burst AOE ring",
    color: "#aaddff",
    recipe: ["pulse", "tesla"],
    resultType: "shock_pulse",
    apply: (_p, w) => evolveWeapons(w, ["pulse", "tesla"], "shock_pulse"),
  },
  {
    id: "evolve_ricochet_storm",
    name: "EVOLVE: Ricochet Storm",
    description: "Ricochet + Shotgun → 5 bouncing pellets",
    color: "#ffdd66",
    recipe: ["ricochet", "shotgun"],
    resultType: "ricochet_storm",
    apply: (_p, w) => evolveWeapons(w, ["ricochet", "shotgun"], "ricochet_storm"),
  },
];

function evolveWeapons(weapons: Weapon[], recipe: [WeaponType, WeaponType], result: WeaponType) {
  // Remove one of each ingredient
  for (const ingredientType of recipe) {
    const idx = weapons.findIndex(w => w.type === ingredientType);
    if (idx !== -1) weapons.splice(idx, 1);
  }
  // Add evolved weapon
  weapons.push(createWeapon(result, nextOrbitAngle(weapons)));
}

function nextOrbitAngle(weapons: Weapon[]): number {
  if (weapons.length === 0) return 0;
  // Spread evenly
  return (weapons.length / (weapons.length + 1)) * Math.PI * 2;
}

function hasWeaponType(weapons: Weapon[], type: WeaponType): boolean {
  return weapons.some(w => w.type === type);
}

function getEligibleEvolutions(weapons: Weapon[]): EvolutionUpgrade[] {
  return EVOLUTION_UPGRADES.filter(evo =>
    hasWeaponType(weapons, evo.recipe[0]) &&
    hasWeaponType(weapons, evo.recipe[1]) &&
    !hasWeaponType(weapons, evo.resultType)
  );
}

export function pickUpgradeChoices(count: number, weapons: Weapon[]): Upgrade[] {
  const eligible = getEligibleEvolutions(weapons);
  const choices: Upgrade[] = [];

  // Guarantee 1 evolution slot if any are available
  if (eligible.length > 0) {
    const shuffledEvo = [...eligible].sort(() => Math.random() - 0.5);
    choices.push(shuffledEvo[0]);
  }

  // Fill remaining slots from regular pool
  const shuffled = [...ALL_UPGRADES].sort(() => Math.random() - 0.5);
  for (const u of shuffled) {
    if (choices.length >= count) break;
    // Avoid duplicates
    if (choices.some(c => c.id === u.id)) continue;
    choices.push(u);
  }

  // Shuffle final order so evolution isn't always first
  return choices.sort(() => Math.random() - 0.5);
}
