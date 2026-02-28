// Achievement system — definitions, state, persistence, check engine

export interface AchievementDef {
  id: string;
  name: string;
  description: string;
  icon: AchievementIcon;
  check: (stats: AchievementStats) => boolean;
}

export type AchievementIcon = "skull" | "flame" | "shield" | "star" | "crown" | "bolt" | "clock" | "diamond";

export interface AchievementStats {
  kills: number;
  critsLanded: number;
  killsByType: Record<string, number>;
  bombKillCount: number;
  elapsed: number;
  damageTakenThisStage: number;
  lowHpTimer: number;
  stage: number;
  level: number;
  weaponCount: number;
  maxCombo: number;
  hp: number;
  maxHp: number;
  justKilledBoss: boolean;
  justWon: boolean;
  totalRuns: number;
}

export interface RunStats {
  critsLanded: number;
  bossesKilled: number;
  bombsUsed: number;
  dashesUsed: number;
  totalDamageDealt: number;
  damageTakenThisStage: number;
  lowHpTimer: number;
  killsByType: Record<string, number>;
  bombKillCount: number;
}

export function createRunStats(): RunStats {
  return {
    critsLanded: 0,
    bossesKilled: 0,
    bombsUsed: 0,
    dashesUsed: 0,
    totalDamageDealt: 0,
    damageTakenThisStage: 0,
    lowHpTimer: 0,
    killsByType: {},
    bombKillCount: 0,
  };
}

export interface AchievementState {
  unlocked: Record<string, number>; // id -> timestamp
  totalKills: number;
  totalRuns: number;
  totalVictories: number;
}

export interface AchievementNotification {
  achievement: AchievementDef;
  timer: number;    // seconds remaining (total ~3.6s: 0.3 slide in, 3.0 hold, 0.3 slide out)
  maxTimer: number;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  // Combat (6)
  {
    id: "first_blood", name: "First Blood", description: "Kill your first enemy",
    icon: "skull", check: s => s.kills >= 1,
  },
  {
    id: "centurion", name: "Centurion", description: "Kill 100 enemies in a run",
    icon: "skull", check: s => s.kills >= 100,
  },
  {
    id: "mass_extinction", name: "Mass Extinction", description: "Kill 500 enemies in a run",
    icon: "skull", check: s => s.kills >= 500,
  },
  {
    id: "crit_master", name: "Critical Mass", description: "Land 50 crits in a run",
    icon: "flame", check: s => s.critsLanded >= 50,
  },
  {
    id: "bomber_dodge", name: "Bomb Disposal", description: "Kill 10 bombers in a run",
    icon: "skull", check: s => (s.killsByType["bomber"] ?? 0) >= 10,
  },
  {
    id: "carpet_bomb", name: "Carpet Bomber", description: "Kill 20+ enemies with one bomb",
    icon: "diamond", check: s => s.bombKillCount >= 20,
  },
  // Survival (4)
  {
    id: "survivor_5", name: "Five Minute Mark", description: "Survive for 5 minutes",
    icon: "clock", check: s => s.elapsed >= 300,
  },
  {
    id: "untouchable", name: "Untouchable", description: "Complete a stage without taking damage",
    icon: "shield", check: s => s.damageTakenThisStage === 0 && s.justKilledBoss,
  },
  {
    id: "cockroach", name: "Cockroach", description: "Survive below 10 HP for 30 seconds",
    icon: "shield", check: s => s.lowHpTimer >= 30,
  },
  {
    id: "full_health_boss", name: "Perfect Form", description: "Defeat a boss at full HP",
    icon: "shield", check: s => s.justKilledBoss && s.hp >= s.maxHp,
  },
  // Progression (4)
  {
    id: "stage_2", name: "Into the Void", description: "Reach Stage 2",
    icon: "star", check: s => s.stage >= 2,
  },
  {
    id: "victory", name: "Void Conqueror", description: "Defeat the final boss",
    icon: "crown", check: s => s.justWon,
  },
  {
    id: "level_20", name: "Overleveled", description: "Reach level 20",
    icon: "star", check: s => s.level >= 20,
  },
  {
    id: "arsenal", name: "Walking Arsenal", description: "Have 6+ weapons at once",
    icon: "bolt", check: s => s.weaponCount >= 6,
  },
  // Mastery (4)
  {
    id: "combo_15", name: "Frenzy", description: "Reach 15x combo",
    icon: "flame", check: s => s.maxCombo >= 15,
  },
  {
    id: "combo_30", name: "Unstoppable Force", description: "Reach 30x combo",
    icon: "flame", check: s => s.maxCombo >= 30,
  },
  {
    id: "speed_run", name: "Speed Demon", description: "Win in under 8 minutes",
    icon: "clock", check: s => s.justWon && s.elapsed < 480,
  },
  {
    id: "veteran", name: "Veteran Drifter", description: "Complete 10 total runs",
    icon: "crown", check: s => s.totalRuns >= 10,
  },
];

const STORAGE_KEY = "void_drifter_achievements";

export function loadAchievementState(): AchievementState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        unlocked: parsed.unlocked ?? {},
        totalKills: parsed.totalKills ?? 0,
        totalRuns: parsed.totalRuns ?? 0,
        totalVictories: parsed.totalVictories ?? 0,
      };
    }
  } catch { /* ignore parse errors */ }
  return { unlocked: {}, totalKills: 0, totalRuns: 0, totalVictories: 0 };
}

export function saveAchievementState(state: AchievementState) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch { /* ignore quota errors */ }
}

export function checkAchievements(
  stats: AchievementStats,
  state: AchievementState,
): AchievementDef[] {
  const newlyUnlocked: AchievementDef[] = [];
  for (const def of ACHIEVEMENTS) {
    if (state.unlocked[def.id]) continue;
    if (def.check(stats)) {
      state.unlocked[def.id] = Date.now();
      newlyUnlocked.push(def);
    }
  }
  if (newlyUnlocked.length > 0) {
    saveAchievementState(state);
  }
  return newlyUnlocked;
}

export function buildAchievementStats(
  kills: number,
  runStats: RunStats,
  elapsed: number,
  stage: number,
  level: number,
  weaponCount: number,
  maxCombo: number,
  hp: number,
  maxHp: number,
  justKilledBoss: boolean,
  justWon: boolean,
  totalRuns: number,
): AchievementStats {
  return {
    kills,
    critsLanded: runStats.critsLanded,
    killsByType: runStats.killsByType,
    bombKillCount: runStats.bombKillCount,
    elapsed,
    damageTakenThisStage: runStats.damageTakenThisStage,
    lowHpTimer: runStats.lowHpTimer,
    stage,
    level,
    weaponCount,
    maxCombo,
    hp,
    maxHp,
    justKilledBoss,
    justWon,
    totalRuns,
  };
}

export function updateAchievementNotifications(
  notifications: AchievementNotification[], dt: number,
) {
  for (let i = notifications.length - 1; i >= 0; i--) {
    notifications[i].timer -= dt;
    if (notifications[i].timer <= 0) {
      notifications.splice(i, 1);
    }
  }
}
