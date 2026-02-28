import type { EnemyType, Enemy } from "./enemies";
import { spawnEnemyAtEdge, assignBossVariant } from "./enemies";
import type { Player } from "./player";

export const STAGE_COUNT = 5;
export const STAGE_DURATIONS = [90, 100, 110, 120, 130];
const BOSS_HP_MULTS = [1, 1.5, 2, 2.5, 3.5];

export interface Spawner {
  timer: number;
  elapsed: number;
  waveNumber: number;
  stage: number;        // 1-based current stage
  stageTimer: number;   // seconds remaining in current stage
  bossSpawned: boolean; // has boss been spawned this stage?
  bossAlive: boolean;   // is the stage boss still alive?
}

export function createSpawner(): Spawner {
  return {
    timer: 2.0,
    elapsed: 0,
    waveNumber: 0,
    stage: 1,
    stageTimer: STAGE_DURATIONS[0],
    bossSpawned: false,
    bossAlive: false,
  };
}

export function advanceStage(spawner: Spawner) {
  spawner.stage++;
  spawner.stageTimer = STAGE_DURATIONS[spawner.stage - 1];
  spawner.bossSpawned = false;
  spawner.bossAlive = false;
}

interface WaveConfig {
  interval: number;
  types: { type: EnemyType; weight: number }[];
  count: number;
  scaleMult: number;
}

function getWaveConfig(stage: number, elapsed: number): WaveConfig {
  const minute = elapsed / 60;
  const scaleMult = 1 + minute * 0.35;
  const baseCount = Math.floor(2 + minute * 1.5);

  switch (stage) {
    case 1:
      return {
        interval: 2.5,
        types: [
          { type: "drone", weight: 3 },
          { type: "swarm", weight: 2 },
        ],
        count: Math.min(baseCount, 5),
        scaleMult,
      };
    case 2:
      return {
        interval: 2.0,
        types: [
          { type: "drone", weight: 3 },
          { type: "swarm", weight: 2 },
          { type: "charger", weight: 1 },
          { type: "bomber", weight: 1 },
          { type: "orbiter", weight: 1 },
        ],
        count: baseCount,
        scaleMult,
      };
    case 3:
      return {
        interval: 1.8,
        types: [
          { type: "drone", weight: 2 },
          { type: "swarm", weight: 2 },
          { type: "charger", weight: 2 },
          { type: "bomber", weight: 1 },
          { type: "tank", weight: 1 },
          { type: "sniper", weight: 1 },
          { type: "warper", weight: 1 },
          { type: "leech", weight: 1 },
          { type: "shielder", weight: 1 },
          { type: "orbiter", weight: 1 },
        ],
        count: baseCount,
        scaleMult,
      };
    case 4:
      return {
        interval: 1.5,
        types: [
          { type: "drone", weight: 2 },
          { type: "swarm", weight: 3 },
          { type: "charger", weight: 2 },
          { type: "tank", weight: 2 },
          { type: "sniper", weight: 1 },
          { type: "bomber", weight: 2 },
          { type: "splitter", weight: 1 },
          { type: "warper", weight: 1 },
          { type: "leech", weight: 2 },
          { type: "shielder", weight: 1 },
          { type: "orbiter", weight: 2 },
          { type: "voidling", weight: 1 },
        ],
        count: baseCount,
        scaleMult,
      };
    case 5:
    default:
      return {
        interval: 1.2,
        types: [
          { type: "drone", weight: 2 },
          { type: "swarm", weight: 3 },
          { type: "charger", weight: 2 },
          { type: "tank", weight: 2 },
          { type: "sniper", weight: 1 },
          { type: "bomber", weight: 2 },
          { type: "splitter", weight: 1 },
          { type: "warper", weight: 2 },
          { type: "leech", weight: 2 },
          { type: "shielder", weight: 2 },
          { type: "orbiter", weight: 2 },
          { type: "voidling", weight: 2 },
        ],
        count: Math.min(baseCount + 3, 18),
        scaleMult,
      };
  }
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

export function getBossHpMult(stage: number): number {
  return BOSS_HP_MULTS[stage - 1] ?? 1;
}

export function updateSpawner(
  spawner: Spawner, enemies: Enemy[], player: Player, dt: number
) {
  spawner.elapsed += dt;

  // Don't spawn regular enemies once boss is out
  if (spawner.bossSpawned) return;

  spawner.stageTimer -= dt;

  // Spawn boss when stage timer expires
  if (spawner.stageTimer <= 0) {
    spawner.bossSpawned = true;
    spawner.bossAlive = true;
    const config = getWaveConfig(spawner.stage, spawner.elapsed);
    const boss = spawnEnemyAtEdge("boss", player.pos, config.scaleMult * getBossHpMult(spawner.stage));
    boss.isFinalBoss = spawner.stage === STAGE_COUNT;
    assignBossVariant(boss, boss.isFinalBoss);
    enemies.push(boss);
    return;
  }

  // Regular wave spawning
  spawner.timer -= dt;
  if (spawner.timer <= 0) {
    const config = getWaveConfig(spawner.stage, spawner.elapsed);
    spawner.timer = config.interval;
    spawner.waveNumber++;

    for (let i = 0; i < config.count; i++) {
      const type = pickType(config.types);
      enemies.push(spawnEnemyAtEdge(type, player.pos, config.scaleMult));
    }
  }
}
