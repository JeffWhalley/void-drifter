import { type Player, createPlayer, updatePlayer, damagePlayer, grantXp } from "./player";
import {
  type Weapon, type Projectile, createWeapon,
  updateWeapons, updateProjectiles, type NearestEnemy,
} from "./weapons";
import {
  type Enemy, type EnemyProjectile, createEnemy,
  updateEnemies, damageEnemy, updateEnemyShooting, updateEnemyProjectiles,
  updateLeechHealing, getShielderDamageReduction, getBossVariantName,
} from "./enemies";
import { type XpOrb, spawnXpOrbs, updateXpOrbs } from "./xporbs";
import { type Spawner, createSpawner, updateSpawner, advanceStage, STAGE_COUNT, STAGE_DURATIONS } from "./spawner";
import { type Camera, createCamera, updateCamera, addShake, applyCamera } from "./camera";
import { type Upgrade, pickUpgradeChoices } from "./upgrades";
import { type Vec2, vec, vadd, vsub, vdist, vfromAngle, vnorm, vscale, vlen, randAngle, randRange } from "./math";
import { playKill, playPlayerHit, playDash, playLevelUp, playExplosion, playBossSpawn, playVictory, playCrit, playBomb, playComboMilestone, playChainArc, playEvolution, playAchievement } from "./audio";
import { spawnBurst, spawnThrustParticles, spawnParticle, updateParticles, drawParticles, clearParticles } from "./particles";
import {
  initStarfield, drawStarfield, drawPlayer, drawWeapons, drawProjectiles,
  drawEnemies, drawXpOrbs, drawHUD, drawTitleScreen, drawDeathScreen, drawUpgradeScreen,
  drawEnemyProjectiles, drawFloatingTexts, drawScreenFlash, drawMinimap,
  drawHealthPickups, drawBossHealthBar, drawVignette, drawBossWarning,
  drawStageClearScreen, drawVictoryScreen, drawComboCounter, drawBombCharges,
  drawAchievementNotifications, drawAchievementsPanel,
} from "./renderer";
import { isDown, anyKey } from "./input";
import {
  type AchievementState, type AchievementNotification, type RunStats,
  loadAchievementState, saveAchievementState, createRunStats,
  checkAchievements, buildAchievementStats, updateAchievementNotifications,
  ACHIEVEMENTS,
} from "./achievements";

export type GamePhase = "title" | "playing" | "upgrading" | "dead" | "stage_clear" | "victory" | "achievements";

export interface FloatingText {
  pos: Vec2;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface HealthPickup {
  pos: Vec2;
  vel: Vec2;
  life: number;
  healAmount: number;
  magnetized: boolean;
}

export interface GameState {
  phase: GamePhase;
  player: Player;
  weapons: Weapon[];
  projectiles: Projectile[];
  enemies: Enemy[];
  xpOrbs: XpOrb[];
  spawner: Spawner;
  camera: Camera;
  time: number;
  elapsed: number;
  enemyProjectiles: EnemyProjectile[];
  floatingTexts: FloatingText[];
  healthPickups: HealthPickup[];
  screenFlash: number;
  bossWarning: number;
  lastBossName: string;
  preAchievementPhase: GamePhase;
  upgradeChoices: Upgrade[];
  upgradeSelected: number;
  deathDelay: number;
  keyReleased: boolean;
  stageClearTimer: number;
  slowMo: number;
  bombReleased: boolean;
  upgradeAnimTime: number;
  // Achievements
  achievementState: AchievementState;
  achievementNotifications: AchievementNotification[];
  runStats: RunStats;
  achievementCheckTimer: number;
  tabReleased: boolean;
}

export function createGameState(): GameState {
  initStarfield();
  clearParticles();
  const player = createPlayer();
  return {
    phase: "title",
    player,
    weapons: [createWeapon("blaster", 0)],
    projectiles: [],
    enemies: [],
    xpOrbs: [],
    spawner: createSpawner(),
    camera: createCamera(),
    time: 0,
    elapsed: 0,
    enemyProjectiles: [],
    floatingTexts: [],
    healthPickups: [],
    screenFlash: 0,
    bossWarning: 0,
    lastBossName: "",
    preAchievementPhase: "title",
    upgradeChoices: [],
    upgradeSelected: -1,
    deathDelay: 0,
    keyReleased: false,
    stageClearTimer: 0,
    slowMo: 0,
    bombReleased: true,
    upgradeAnimTime: 0,
    // Achievements
    achievementState: loadAchievementState(),
    achievementNotifications: [],
    runStats: createRunStats(),
    achievementCheckTimer: 0,
    tabReleased: true,
  };
}

export function resetGame(gs: GameState) {
  const achState = gs.achievementState;
  const achNotifs = gs.achievementNotifications;
  const fresh = createGameState();
  Object.assign(gs, fresh);
  gs.achievementState = achState;
  gs.achievementNotifications = achNotifs;
  gs.phase = "playing";
  gs.keyReleased = false;
}

// Extracted kill handling so both direct projectile kills and chain kills can reuse it.
// Returns true if this was a boss kill that changed the game phase.
function handleEnemyKill(gs: GameState, enemy: Enemy): boolean {
  spawnBurst(enemy.pos, 15, 150, enemy.color, 3);
  // Combo system
  gs.player.combo++;
  gs.player.comboTimer = 2.5;
  if (gs.player.combo > gs.player.maxCombo) gs.player.maxCombo = gs.player.combo;
  // Combo milestone sounds
  if (gs.player.combo % 5 === 0) {
    playComboMilestone(gs.player.combo);
  }
  // XP with combo multiplier
  const xpMult = 1 + Math.min(Math.floor(gs.player.combo / 5) * 0.5, 3);
  spawnXpOrbs(enemy.pos, Math.ceil(enemy.xpValue * xpMult), gs.xpOrbs);
  // Combo 15+: magnetize all XP orbs
  if (gs.player.combo >= 15) {
    for (const orb of gs.xpOrbs) orb.magnetized = true;
  }
  addShake(gs.camera, 0.5);
  gs.player.kills++;

  // Track kill by type
  gs.runStats.killsByType[enemy.type] = (gs.runStats.killsByType[enemy.type] ?? 0) + 1;

  // Bomber: explode dealing area damage
  if (enemy.type === "bomber") {
    const blastDist = vdist(enemy.pos, gs.player.pos);
    if (blastDist < 80) {
      if (damagePlayer(gs.player, enemy.damage)) {
        gs.runStats.damageTakenThisStage += enemy.damage;
        addShake(gs.camera, 4);
        spawnBurst(gs.player.pos, 10, 120, "#ff6b6b", 3);
        playPlayerHit();
      }
    }
    spawnBurst(enemy.pos, 25, 200, "#ff4500", 4);
    spawnBurst(enemy.pos, 15, 120, "#ffd700", 3);
    addShake(gs.camera, 2);
    playExplosion();
  }

  // Splitter: spawn 3 swarm children
  if (enemy.type === "splitter") {
    for (let k = 0; k < 3; k++) {
      const offset = vfromAngle(randAngle(), 15);
      gs.enemies.push(createEnemy("swarm", vadd(enemy.pos, offset), 1));
    }
  }

  // Boss: big explosion + stage transition
  if (enemy.type === "boss") {
    spawnBurst(enemy.pos, 40, 300, enemy.color, 5);
    spawnBurst(enemy.pos, 30, 200, "#fff", 4);
    addShake(gs.camera, 8);
    playExplosion();
    gs.spawner.bossAlive = false;
    gs.slowMo = 1.0; // dramatic slow-mo on boss kill
    gs.runStats.bossesKilled++;
    gs.lastBossName = getBossVariantName(enemy);

    // Check achievements with justKilledBoss flag
    doAchievementCheck(gs, true, false);

    if (gs.spawner.stage >= STAGE_COUNT) {
      // Final boss defeated — victory!
      gs.phase = "victory";
      gs.keyReleased = false;
      gs.screenFlash = 0.8;
      playVictory();
      // Cumulative stats
      gs.achievementState.totalVictories++;
      gs.achievementState.totalRuns++;
      gs.achievementState.totalKills += gs.player.kills;
      saveAchievementState(gs.achievementState);
      doAchievementCheck(gs, false, true);
    } else {
      // Stage clear — heal and transition, grant bomb charge
      gs.phase = "stage_clear";
      gs.stageClearTimer = 3;
      gs.player.hp = Math.min(gs.player.maxHp, gs.player.hp + Math.floor(gs.player.maxHp * 0.25));
      gs.player.bombCharges = Math.min(gs.player.bombMaxCharges, gs.player.bombCharges + 1);
      gs.screenFlash = 0.5;
      // Reset stage damage tracker after check
      gs.runStats.damageTakenThisStage = 0;
    }
    return true;
  }

  // Health pickup chance (15%)
  if (Math.random() < 0.15) {
    const angle = randAngle();
    gs.healthPickups.push({
      pos: { ...enemy.pos },
      vel: vfromAngle(angle, randRange(30, 70)),
      life: 12,
      healAmount: 8,
      magnetized: false,
    });
  }

  playKill();
  return false;
}

function doAchievementCheck(gs: GameState, justKilledBoss: boolean, justWon: boolean) {
  const stats = buildAchievementStats(
    gs.player.kills,
    gs.runStats,
    gs.elapsed,
    gs.spawner.stage,
    gs.player.level,
    gs.weapons.length,
    gs.player.maxCombo,
    gs.player.hp,
    gs.player.maxHp,
    justKilledBoss,
    justWon,
    gs.achievementState.totalRuns,
  );
  const newlyUnlocked = checkAchievements(stats, gs.achievementState);
  for (const ach of newlyUnlocked) {
    playAchievement();
    gs.achievementNotifications.push({
      achievement: ach,
      timer: 3.6,
      maxTimer: 3.6,
    });
  }
}

export function updateGame(gs: GameState, dt: number) {
  gs.time += dt;

  // Achievement notifications always update
  updateAchievementNotifications(gs.achievementNotifications, dt);

  switch (gs.phase) {
    case "title":
      // Tab to open achievements
      if (!isDown("Tab")) gs.tabReleased = true;
      if (gs.tabReleased && isDown("Tab")) {
        gs.preAchievementPhase = "title";
        gs.phase = "achievements";
        gs.tabReleased = false;
        gs.keyReleased = false;
        return;
      }
      if (gs.keyReleased && anyKey() && !isDown("Tab")) {
        gs.phase = "playing";
        gs.keyReleased = false;
      }
      if (!anyKey()) gs.keyReleased = true;
      return;

    case "achievements":
      if (!isDown("Tab") && !isDown("Escape")) gs.tabReleased = true;
      if (gs.tabReleased && (isDown("Tab") || isDown("Escape"))) {
        gs.phase = gs.preAchievementPhase;
        gs.tabReleased = false;
        gs.keyReleased = false;
      }
      return;

    case "dead":
      gs.deathDelay -= dt;
      if (gs.deathDelay <= 0 && gs.keyReleased && anyKey()) {
        resetGame(gs);
        return;
      }
      if (!anyKey()) gs.keyReleased = true;
      return;

    case "upgrading":
      gs.upgradeAnimTime += dt;
      handleUpgradeInput(gs);
      return;

    case "stage_clear":
      gs.stageClearTimer -= dt;
      if (gs.stageClearTimer <= 0) {
        advanceStage(gs.spawner);
        gs.phase = "playing";
        gs.keyReleased = false;
      }
      return;

    case "victory":
      if (gs.keyReleased && anyKey()) {
        resetGame(gs);
        return;
      }
      if (!anyKey()) gs.keyReleased = true;
      return;

    case "playing":
      // Tab to open achievements during gameplay
      if (!isDown("Tab")) gs.tabReleased = true;
      if (gs.tabReleased && isDown("Tab")) {
        gs.preAchievementPhase = "playing";
        gs.phase = "achievements";
        gs.tabReleased = false;
        return;
      }
      break;
  }

  // Slow-mo effect
  if (gs.slowMo > 0) {
    gs.slowMo -= dt;
    dt *= 0.25;
  }

  gs.elapsed += dt;

  // Combo decay
  if (gs.player.combo > 0) {
    gs.player.comboTimer -= dt;
    if (gs.player.comboTimer <= 0) {
      gs.player.combo = 0;
    }
  }

  // Low HP timer tracking
  if (gs.player.hp < 10 && gs.player.hp > 0) {
    gs.runStats.lowHpTimer += dt;
  }

  // Bomb activation (Q or E key)
  if (!isDown("KeyQ") && !isDown("KeyE")) gs.bombReleased = true;
  if (gs.bombReleased && (isDown("KeyQ") || isDown("KeyE")) && gs.player.bombCharges > 0) {
    gs.bombReleased = false;
    gs.player.bombCharges--;
    gs.runStats.bombsUsed++;
    playBomb();
    addShake(gs.camera, 6);
    gs.screenFlash = 0.6;
    spawnBurst(gs.player.pos, 60, 400, "#ff4500", 5);
    spawnBurst(gs.player.pos, 40, 300, "#ffd700", 4);
    spawnBurst(gs.player.pos, 30, 250, "#fff", 3);

    // Kill all regular enemies, deal 300 damage to bosses
    let bombKills = 0;
    for (let i = gs.enemies.length - 1; i >= 0; i--) {
      const e = gs.enemies[i];
      if (e.type === "boss") {
        damageEnemy(e, 300);
        spawnBurst(e.pos, 15, 150, "#ffd700", 3);
      } else {
        spawnBurst(e.pos, 10, 120, e.color, 3);
        spawnXpOrbs(e.pos, e.xpValue, gs.xpOrbs);
        gs.player.kills++;
        gs.player.combo++;
        gs.player.comboTimer = 2.5;
        gs.runStats.killsByType[e.type] = (gs.runStats.killsByType[e.type] ?? 0) + 1;
        bombKills++;
        gs.enemies.splice(i, 1);
      }
    }
    // Track max bomb kill count for carpet_bomb achievement
    if (bombKills > gs.runStats.bombKillCount) {
      gs.runStats.bombKillCount = bombKills;
    }
    // Clear enemy projectiles too
    gs.enemyProjectiles.length = 0;
  }

  // Player
  const wasDashing = gs.player.dashing;
  updatePlayer(gs.player, dt);
  spawnThrustParticles(gs.player.pos, gs.player.angle, gs.player.thrustTrail);

  // Dash sound + trail + stat tracking
  if (gs.player.dashing && !wasDashing) {
    playDash();
    gs.runStats.dashesUsed++;
  }
  if (gs.player.dashing) {
    for (let i = 0; i < 3; i++) {
      const a = randAngle();
      spawnParticle(
        gs.player.pos,
        vfromAngle(a, randRange(30, 80)),
        randRange(0.1, 0.25),
        "#4ecdc4",
        randRange(3, 6),
      );
    }
  }

  // Find nearest enemies for weapon targeting (spread across targets)
  const targetCandidates: { pos: Vec2; id: number; dist: number }[] = [];
  for (const e of gs.enemies) {
    // Skip voidlings in void phase for targeting
    if (e.type === "voidling" && e.isVoidPhase) continue;
    const d = vdist(gs.player.pos, e.pos);
    if (d < 500) {
      targetCandidates.push({ pos: e.pos, id: e.id, dist: d });
    }
  }
  targetCandidates.sort((a, b) => a.dist - b.dist);
  const targets: NearestEnemy[] = targetCandidates.slice(0, Math.max(3, gs.weapons.length));

  // Weapons + projectiles
  updateWeapons(gs.weapons, gs.projectiles, gs.player, gs.time, dt, targets);

  // Build enemy targets for homing
  const enemyTargets = gs.enemies
    .filter(e => !(e.type === "voidling" && e.isVoidPhase))
    .map(e => ({ pos: e.pos, id: e.id }));
  updateProjectiles(gs.projectiles, dt, enemyTargets, gs.player.pos);

  // Enemies
  const wasBossSpawned = gs.spawner.bossSpawned;
  updateSpawner(gs.spawner, gs.enemies, gs.player, dt);
  updateEnemies(gs.enemies, gs.player, dt);

  // Leech healing
  updateLeechHealing(gs.enemies, dt);

  // Enemy shooting (snipers, boss, orbiter)
  updateEnemyShooting(gs.enemies, gs.player, gs.enemyProjectiles, dt);
  updateEnemyProjectiles(gs.enemyProjectiles, dt);

  // Mine proximity detection + gravity well pull
  for (const proj of gs.projectiles) {
    if (proj.isProximityMine) {
      const triggerR = proj.mineRadius ?? 60;
      for (const enemy of gs.enemies) {
        const d = vdist(proj.pos, enemy.pos);
        // Gravity well: pull enemies toward mine
        if (proj.gravityWell && d < triggerR * 2) {
          const pullDir = vnorm(vsub(proj.pos, enemy.pos));
          const strength = proj.gravityStrength ?? 150;
          enemy.pos.x += pullDir.x * strength * dt;
          enemy.pos.y += pullDir.y * strength * dt;
        }
        // Detonate if enemy enters radius
        if (d < triggerR) {
          proj.life = 0; // triggers explodeOnDeath
          break;
        }
      }
    }
  }

  // Collisions: projectiles vs enemies
  // Use deferred removal: collect killed enemy indices, splice in reverse after loop
  const killedEnemyIds = new Set<number>();

  for (let pi = gs.projectiles.length - 1; pi >= 0; pi--) {
    const proj = gs.projectiles[pi];
    for (let ei = gs.enemies.length - 1; ei >= 0; ei--) {
      const enemy = gs.enemies[ei];
      if (killedEnemyIds.has(enemy.id)) continue;
      if (proj.hitIds.has(enemy.id)) continue;
      // Voidling in void phase: projectiles pass through
      if (enemy.type === "voidling" && enemy.isVoidPhase) continue;
      const dist = vdist(proj.pos, enemy.pos);
      if (dist < enemy.radius + proj.radius) {
        // Critical hit roll
        const isCrit = Math.random() < gs.player.critChance;
        // Apply shielder damage reduction
        const shieldMult = getShielderDamageReduction(enemy, gs.enemies);
        const finalDamage = Math.ceil((isCrit ? proj.damage * 3 : proj.damage) * shieldMult);

        const killed = damageEnemy(enemy, finalDamage);
        gs.runStats.totalDamageDealt += finalDamage;

        if (isCrit) {
          gs.runStats.critsLanded++;
          spawnBurst(enemy.pos, 10, 120, "#ffff00", 3);
          spawnBurst(enemy.pos, 6, 80, "#fff", 2);
          addShake(gs.camera, 0.8);
          playCrit();
          gs.floatingTexts.push({
            pos: { x: enemy.pos.x + randRange(-8, 8), y: enemy.pos.y - enemy.radius - 8 },
            text: `CRIT ${finalDamage}`,
            color: "#ffff00",
            life: 1.0,
            maxLife: 1.0,
          });
        } else {
          spawnBurst(enemy.pos, 4, 80, enemy.color, 2);
          gs.floatingTexts.push({
            pos: { x: enemy.pos.x + randRange(-8, 8), y: enemy.pos.y - enemy.radius },
            text: String(finalDamage),
            color: proj.color,
            life: 0.8,
            maxLife: 0.8,
          });
        }

        // Chain lightning: if projectile has chainCount, damage nearby enemies
        if (proj.chainCount && proj.chainCount > 0 && killed) {
          processChainLightning(gs, enemy, proj, killedEnemyIds);
        } else if (proj.chainCount && proj.chainCount > 0 && !killed) {
          // Chain even on non-kill hits
          processChainLightning(gs, enemy, proj, killedEnemyIds);
        }

        if (killed) {
          const bossPhaseChange = handleEnemyKill(gs, enemy);
          killedEnemyIds.add(enemy.id);
          if (bossPhaseChange) break;
        }
        if (proj.piercing) {
          proj.hitIds.add(enemy.id);
        } else if (proj.bounceCount && proj.bounceCount > 0) {
          // Ricochet: redirect to nearest unhit enemy
          proj.hitIds.add(enemy.id);
          proj.bounceCount--;
          proj.damage = Math.ceil(proj.damage * (proj.bounceDamageMult ?? 0.85));
          // Find nearest unhit enemy
          let bestDist = Infinity;
          let bestPos: Vec2 | null = null;
          for (const e of gs.enemies) {
            if (proj.hitIds.has(e.id) || killedEnemyIds.has(e.id)) continue;
            if (e.type === "voidling" && e.isVoidPhase) continue;
            const d = vdist(proj.pos, e.pos);
            if (d < 400 && d < bestDist) {
              bestDist = d;
              bestPos = e.pos;
            }
          }
          if (bestPos) {
            const speed = vlen(proj.vel);
            proj.vel = vscale(vnorm(vsub(bestPos, proj.pos)), speed);
          }
          // Don't remove — it bounces
        } else {
          gs.projectiles.splice(pi, 1);
          break;
        }
      }
    }
  }

  // Deferred enemy removal: splice killed enemies in reverse index order
  if (killedEnemyIds.size > 0) {
    for (let i = gs.enemies.length - 1; i >= 0; i--) {
      if (killedEnemyIds.has(gs.enemies[i].id)) {
        gs.enemies.splice(i, 1);
      }
    }
  }

  // Collisions: enemy projectiles vs player
  for (let i = gs.enemyProjectiles.length - 1; i >= 0; i--) {
    const ep = gs.enemyProjectiles[i];
    const dist = vdist(ep.pos, gs.player.pos);
    if (dist < ep.radius + 12) {
      if (damagePlayer(gs.player, ep.damage)) {
        gs.runStats.damageTakenThisStage += ep.damage;
        addShake(gs.camera, 3);
        spawnBurst(gs.player.pos, 8, 100, "#ff00ff", 2);
        playPlayerHit();
      }
      gs.enemyProjectiles.splice(i, 1);
    }
  }

  // Collisions: enemies vs player
  for (const e of gs.enemies) {
    // Voidling in void phase can't deal contact damage
    if (e.type === "voidling" && e.isVoidPhase) continue;
    const dist = vdist(gs.player.pos, e.pos);
    if (dist < e.radius + 12) {
      if (damagePlayer(gs.player, e.damage)) {
        gs.runStats.damageTakenThisStage += e.damage;
        addShake(gs.camera, 3);
        spawnBurst(gs.player.pos, 10, 120, "#ff6b6b", 3);
        playPlayerHit();
      }
    }
  }

  // XP orbs
  const xpGained = updateXpOrbs(gs.xpOrbs, gs.player, dt);
  if (xpGained > 0) {
    const leveled = grantXp(gs.player, xpGained);
    if (leveled) {
      gs.phase = "upgrading";
      gs.upgradeChoices = pickUpgradeChoices(3, gs.weapons);
      gs.upgradeSelected = -1;
      gs.keyReleased = false;
      gs.upgradeAnimTime = 0;
      gs.screenFlash = 0.4;
      addShake(gs.camera, 2);
      playLevelUp();
      return;
    }
  }

  // Screen flash decay
  if (gs.screenFlash > 0) gs.screenFlash -= dt;

  // Floating texts
  for (let i = gs.floatingTexts.length - 1; i >= 0; i--) {
    const ft = gs.floatingTexts[i];
    ft.pos.y -= 60 * dt;
    ft.life -= dt;
    if (ft.life <= 0) gs.floatingTexts.splice(i, 1);
  }

  // Health pickups
  for (let i = gs.healthPickups.length - 1; i >= 0; i--) {
    const hp = gs.healthPickups[i];
    hp.life -= dt;
    if (hp.life <= 0) { gs.healthPickups.splice(i, 1); continue; }

    const dist = vdist(hp.pos, gs.player.pos);
    if (dist < gs.player.pickupRadius || hp.magnetized) {
      hp.magnetized = true;
      const dx = gs.player.pos.x - hp.pos.x;
      const dy = gs.player.pos.y - hp.pos.y;
      const len = Math.sqrt(dx * dx + dy * dy);
      if (len > 0) {
        const pullSpeed = 350 + (gs.player.pickupRadius - dist) * 3;
        hp.vel = { x: (dx / len) * pullSpeed, y: (dy / len) * pullSpeed };
      }
    } else {
      hp.vel = { x: hp.vel.x * Math.pow(0.05, dt), y: hp.vel.y * Math.pow(0.05, dt) };
    }
    hp.pos = vadd(hp.pos, { x: hp.vel.x * dt, y: hp.vel.y * dt });

    if (dist < 18) {
      gs.player.hp = Math.min(gs.player.maxHp, gs.player.hp + hp.healAmount);
      gs.floatingTexts.push({
        pos: { x: gs.player.pos.x, y: gs.player.pos.y - 20 },
        text: `+${hp.healAmount}`,
        color: "#44ff88",
        life: 0.8,
        maxLife: 0.8,
      });
      gs.healthPickups.splice(i, 1);
    }
  }

  // Boss warning (3 seconds before boss spawn)
  if (!gs.spawner.bossSpawned && gs.spawner.stageTimer <= 3 && gs.spawner.stageTimer > 0) {
    gs.bossWarning = gs.spawner.stageTimer;
  } else {
    gs.bossWarning = 0;
  }

  // Boss spawn sound (detect when boss just spawned this frame)
  if (!wasBossSpawned && gs.spawner.bossSpawned) {
    playBossSpawn();
    addShake(gs.camera, 5);
  }

  // Particles
  updateParticles(dt);

  // Camera
  updateCamera(gs.camera, gs.player.pos, dt);

  // Periodic achievement check (every 0.5s during gameplay)
  gs.achievementCheckTimer -= dt;
  if (gs.achievementCheckTimer <= 0) {
    gs.achievementCheckTimer = 0.5;
    doAchievementCheck(gs, false, false);
  }

  // Death check
  if (gs.player.hp <= 0) {
    gs.phase = "dead";
    gs.deathDelay = 1.0;
    gs.keyReleased = false;
    spawnBurst(gs.player.pos, 30, 200, "#ff6b6b", 4);
    spawnBurst(gs.player.pos, 20, 150, "#ffd700", 3);
    addShake(gs.camera, 8);
    // Cumulative stats on death
    gs.achievementState.totalRuns++;
    gs.achievementState.totalKills += gs.player.kills;
    saveAchievementState(gs.achievementState);
    doAchievementCheck(gs, false, false);
  }

  // Cull far-away enemies (but not bosses)
  for (let i = gs.enemies.length - 1; i >= 0; i--) {
    if (gs.enemies[i].type !== "boss" && vdist(gs.enemies[i].pos, gs.player.pos) > 1200) {
      gs.enemies.splice(i, 1);
    }
  }
}

function processChainLightning(
  gs: GameState,
  sourceEnemy: Enemy,
  proj: Projectile,
  killedIds: Set<number>,
) {
  const chainCount = proj.chainCount ?? 0;
  const chainRange = proj.chainRange ?? 120;
  const chainDamageMult = proj.chainDamageMult ?? 0.7;
  let chainDamage = Math.ceil(proj.damage * chainDamageMult);
  let sourcePos = { ...sourceEnemy.pos };
  const hitByChain = new Set<number>([sourceEnemy.id]);

  for (let c = 0; c < chainCount; c++) {
    // Find nearest unhit, unkilled enemy within range
    let bestDist = Infinity;
    let bestEnemy: Enemy | null = null;
    for (const e of gs.enemies) {
      if (hitByChain.has(e.id)) continue;
      if (killedIds.has(e.id)) continue;
      if (e.type === "voidling" && e.isVoidPhase) continue;
      const d = vdist(sourcePos, e.pos);
      if (d < chainRange && d < bestDist) {
        bestDist = d;
        bestEnemy = e;
      }
    }
    if (!bestEnemy) break;

    hitByChain.add(bestEnemy.id);

    // Spawn particle arc between source and chain target
    const arcSteps = 5;
    for (let s = 0; s < arcSteps; s++) {
      const t = s / arcSteps;
      const px = sourcePos.x + (bestEnemy.pos.x - sourcePos.x) * t;
      const py = sourcePos.y + (bestEnemy.pos.y - sourcePos.y) * t;
      const jitter = (Math.random() - 0.5) * 12;
      spawnParticle(
        { x: px + jitter, y: py + jitter },
        { x: (Math.random() - 0.5) * 30, y: (Math.random() - 0.5) * 30 },
        0.2,
        proj.color,
        2,
      );
    }

    playChainArc();

    // Apply chain damage with shielder reduction
    const shieldMult = getShielderDamageReduction(bestEnemy, gs.enemies);
    const actualDamage = Math.ceil(chainDamage * shieldMult);
    const chainKilled = damageEnemy(bestEnemy, actualDamage);
    gs.runStats.totalDamageDealt += actualDamage;
    spawnBurst(bestEnemy.pos, 4, 60, proj.color, 2);
    gs.floatingTexts.push({
      pos: { x: bestEnemy.pos.x + randRange(-8, 8), y: bestEnemy.pos.y - bestEnemy.radius },
      text: String(actualDamage),
      color: proj.color,
      life: 0.6,
      maxLife: 0.6,
    });

    if (chainKilled) {
      handleEnemyKill(gs, bestEnemy);
      killedIds.add(bestEnemy.id);
    }

    // Next chain starts from this enemy
    sourcePos = { ...bestEnemy.pos };
    chainDamage = Math.ceil(chainDamage * chainDamageMult);
  }
}

function handleUpgradeInput(gs: GameState) {
  if (!gs.keyReleased) {
    if (!anyKey()) gs.keyReleased = true;
    return;
  }

  let choice = -1;
  if (isDown("Digit1") || isDown("Numpad1")) choice = 0;
  if (isDown("Digit2") || isDown("Numpad2")) choice = 1;
  if (isDown("Digit3") || isDown("Numpad3")) choice = 2;

  if (choice >= 0 && choice < gs.upgradeChoices.length) {
    const upgrade = gs.upgradeChoices[choice];

    // Check if this is an evolution upgrade
    const isEvolution = upgrade.name.startsWith("EVOLVE:");
    if (isEvolution) {
      playEvolution();
      gs.screenFlash = 0.5;
      addShake(gs.camera, 3);
    }

    upgrade.apply(gs.player, gs.weapons);
    gs.phase = "playing";
    gs.keyReleased = false;

    // Check arsenal achievement after picking upgrade
    doAchievementCheck(gs, false, false);
  }

  // Hover highlight
  gs.upgradeSelected = choice;
}

export function renderGame(gs: GameState, ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, w, h);

  if (gs.phase === "title") {
    drawTitleScreen(ctx, w, h, gs.time);
    drawAchievementNotifications(ctx, gs.achievementNotifications, w);
    return;
  }

  if (gs.phase === "achievements") {
    drawAchievementsPanel(ctx, w, h, gs.achievementState, gs.time);
    return;
  }

  // Starfield (screen space, parallax)
  drawStarfield(ctx, gs.camera.pos.x, gs.camera.pos.y, w, h);

  // World space
  applyCamera(ctx, gs.camera, w, h);

  // Draw order: particles, health pickups, xp, projectiles, enemy projectiles, enemies, weapons, player, damage numbers
  drawParticles(ctx);
  drawHealthPickups(ctx, gs.healthPickups, gs.time);
  drawXpOrbs(ctx, gs.xpOrbs, gs.time);
  drawProjectiles(ctx, gs.projectiles);
  drawEnemyProjectiles(ctx, gs.enemyProjectiles);
  drawEnemies(ctx, gs.enemies, gs.time);
  drawWeapons(ctx, gs.weapons, gs.player, gs.time);
  if (gs.phase !== "dead") {
    drawPlayer(ctx, gs.player, gs.time);
  }
  drawFloatingTexts(ctx, gs.floatingTexts);

  // HUD (screen space)
  drawHUD(ctx, gs.player, gs.elapsed, w, h, gs.weapons.length, gs.spawner.stage);

  // Combo counter
  if (gs.player.combo > 0) {
    drawComboCounter(ctx, gs.player.combo, gs.player.comboTimer, w, h, gs.time);
  }

  // Bomb charges
  drawBombCharges(ctx, gs.player.bombCharges, w, h);

  // Minimap
  drawMinimap(ctx, gs.player, gs.enemies, gs.enemyProjectiles, w, h);

  // Boss HP bar
  const boss = gs.enemies.find(e => e.type === "boss");
  if (boss) {
    drawBossHealthBar(ctx, boss, w, getBossVariantName(boss));
  }

  // Boss warning
  if (gs.bossWarning > 0) {
    drawBossWarning(ctx, w, h, gs.time);
  }

  // Low HP vignette
  const hpPct = gs.player.hp / gs.player.maxHp;
  if (hpPct < 0.35 && gs.phase === "playing") {
    drawVignette(ctx, w, h, hpPct);
  }

  // Screen flash (level-up)
  if (gs.screenFlash > 0) {
    drawScreenFlash(ctx, w, h, gs.screenFlash);
  }

  if (gs.phase === "upgrading") {
    drawUpgradeScreen(ctx, w, h, gs.upgradeChoices, gs.upgradeSelected, gs.upgradeAnimTime);
  }

  if (gs.phase === "dead") {
    drawDeathScreen(ctx, w, h, gs.player, gs.elapsed, gs.time);
  }

  if (gs.phase === "stage_clear") {
    drawStageClearScreen(ctx, w, h, gs.spawner.stage, gs.time, gs.lastBossName || "Void Guardian");
  }

  if (gs.phase === "victory") {
    drawVictoryScreen(ctx, w, h, gs.player, gs.elapsed, gs.time);
  }

  // Achievement notifications (always on top, screen space)
  drawAchievementNotifications(ctx, gs.achievementNotifications, w);
}
