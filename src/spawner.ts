import type { EnemyType, Enemy } from "./enemies";
import { spawnEnemyAtEdge } from "./enemies";
import type { Player } from "./player";

export interface Spawner {
  timer: number;
  elapsed: number;
  waveNumber: number;
}

export function createSpawner(): Spawner {
  return { timer: 2.0, elapsed: 0, waveNumber: 0 };
}

interface WaveConfig {
  interval: number;
  types: { type: EnemyType; weight: number }[];
  count: number;
  scaleMult: number;
}

function getWaveConfig(elapsed: number): WaveConfig {
  const minute = elapsed / 60;

  // Ramp difficulty over time
  const scaleMult = 1 + minute * 0.35;
  const baseCount = Math.floor(2 + minute * 1.5);

  if (minute < 1) {
    return {
      interval: 2.5,
      types: [{ type: "drone", weight: 1 }],
      count: Math.min(baseCount, 4),
      scaleMult,
    };
  }
  if (minute < 2) {
    return {
      interval: 2.0,
      types: [
        { type: "drone", weight: 3 },
        { type: "swarm", weight: 2 },
      ],
      count: baseCount,
      scaleMult,
    };
  }
  if (minute < 3.5) {
    return {
      interval: 1.8,
      types: [
        { type: "drone", weight: 2 },
        { type: "swarm", weight: 2 },
        { type: "charger", weight: 1 },
      ],
      count: baseCount,
      scaleMult,
    };
  }
  if (minute < 5) {
    return {
      interval: 1.5,
      types: [
        { type: "drone", weight: 2 },
        { type: "swarm", weight: 3 },
        { type: "charger", weight: 2 },
        { type: "tank", weight: 1 },
      ],
      count: baseCount,
      scaleMult,
    };
  }
  // 5+ minutes: everything
  return {
    interval: 1.2,
    types: [
      { type: "drone", weight: 2 },
      { type: "swarm", weight: 3 },
      { type: "charger", weight: 2 },
      { type: "tank", weight: 2 },
      { type: "sniper", weight: 1 },
    ],
    count: Math.min(baseCount, 15),
    scaleMult,
  };
}

function pickType(types: { type: EnemyType; weight: number }[]): EnemyType {
  const total = types.reduce((s, t) => s + t.weight, 0);
  let roll = Math.random() * total;
  for (const t of types) {
    roll -= t.weight;
    if (roll <= 0) return t.type;
  }
  return types[0].type;
}

export function updateSpawner(
  spawner: Spawner, enemies: Enemy[], player: Player, dt: number
) {
  spawner.elapsed += dt;
  spawner.timer -= dt;

  if (spawner.timer <= 0) {
    const config = getWaveConfig(spawner.elapsed);
    spawner.timer = config.interval;
    spawner.waveNumber++;

    for (let i = 0; i < config.count; i++) {
      const type = pickType(config.types);
      enemies.push(spawnEnemyAtEdge(type, player.pos, config.scaleMult));
    }
  }
}
