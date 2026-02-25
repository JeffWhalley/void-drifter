import { type Player, createPlayer, updatePlayer, damagePlayer, grantXp } from "./player";
import {
  type Weapon, type Projectile, createWeapon,
  updateWeapons, updateProjectiles, type NearestEnemy,
} from "./weapons";
import { type Enemy, updateEnemies, damageEnemy } from "./enemies";
import { type XpOrb, spawnXpOrbs, updateXpOrbs } from "./xporbs";
import { type Spawner, createSpawner, updateSpawner } from "./spawner";
import { type Camera, createCamera, updateCamera, addShake, applyCamera } from "./camera";
import { type Upgrade, pickUpgradeChoices } from "./upgrades";
import { vdist } from "./math";
import { spawnBurst, spawnThrustParticles, updateParticles, drawParticles, clearParticles } from "./particles";
import {
  initStarfield, drawStarfield, drawPlayer, drawWeapons, drawProjectiles,
  drawEnemies, drawXpOrbs, drawHUD, drawTitleScreen, drawDeathScreen, drawUpgradeScreen,
} from "./renderer";
import { isDown, anyKey } from "./input";

export type GamePhase = "title" | "playing" | "upgrading" | "dead";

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
  upgradeChoices: Upgrade[];
  upgradeSelected: number;
  deathDelay: number;
  keyReleased: boolean;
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
    upgradeChoices: [],
    upgradeSelected: -1,
    deathDelay: 0,
    keyReleased: false,
  };
}

export function resetGame(gs: GameState) {
  const fresh = createGameState();
  Object.assign(gs, fresh);
  gs.phase = "playing";
  gs.keyReleased = false;
}

export function updateGame(gs: GameState, dt: number) {
  gs.time += dt;

  switch (gs.phase) {
    case "title":
      if (gs.keyReleased && anyKey()) {
        gs.phase = "playing";
        gs.keyReleased = false;
      }
      if (!anyKey()) gs.keyReleased = true;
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
      handleUpgradeInput(gs);
      return;

    case "playing":
      break;
  }

  gs.elapsed += dt;

  // Player
  updatePlayer(gs.player, dt);
  spawnThrustParticles(gs.player.pos, gs.player.angle, gs.player.thrustTrail);

  // Find nearest enemy for weapon targeting
  let nearest: NearestEnemy | null = null;
  let nearestDist = 500; // max targeting range
  for (const e of gs.enemies) {
    const d = vdist(gs.player.pos, e.pos);
    if (d < nearestDist) {
      nearestDist = d;
      nearest = { pos: e.pos, id: e.id };
    }
  }

  // Weapons + projectiles
  updateWeapons(gs.weapons, gs.projectiles, gs.player, gs.time, dt, nearest);
  updateProjectiles(gs.projectiles, dt);

  // Enemies
  updateSpawner(gs.spawner, gs.enemies, gs.player, dt);
  updateEnemies(gs.enemies, gs.player, dt);

  // Collisions: projectiles vs enemies
  for (let pi = gs.projectiles.length - 1; pi >= 0; pi--) {
    const proj = gs.projectiles[pi];
    for (let ei = gs.enemies.length - 1; ei >= 0; ei--) {
      const enemy = gs.enemies[ei];
      if (proj.hitIds.has(enemy.id)) continue;
      const dist = vdist(proj.pos, enemy.pos);
      if (dist < enemy.radius + proj.radius) {
        const killed = damageEnemy(enemy, proj.damage);
        spawnBurst(enemy.pos, 4, 80, enemy.color, 2);
        if (killed) {
          spawnBurst(enemy.pos, 15, 150, enemy.color, 3);
          spawnXpOrbs(enemy.pos, enemy.xpValue, gs.xpOrbs);
          addShake(gs.camera, 3);
          gs.player.kills++;
          gs.enemies.splice(ei, 1);
        }
        if (proj.piercing) {
          proj.hitIds.add(enemy.id);
        } else {
          gs.projectiles.splice(pi, 1);
          break;
        }
      }
    }
  }

  // Collisions: enemies vs player
  for (const e of gs.enemies) {
    const dist = vdist(gs.player.pos, e.pos);
    if (dist < e.radius + 12) {
      if (damagePlayer(gs.player, e.damage)) {
        addShake(gs.camera, 8);
        spawnBurst(gs.player.pos, 10, 120, "#ff6b6b", 3);
      }
    }
  }

  // XP orbs
  const xpGained = updateXpOrbs(gs.xpOrbs, gs.player, dt);
  if (xpGained > 0) {
    const leveled = grantXp(gs.player, xpGained);
    if (leveled) {
      gs.phase = "upgrading";
      gs.upgradeChoices = pickUpgradeChoices(3);
      gs.upgradeSelected = -1;
      gs.keyReleased = false;
      return;
    }
  }

  // Particles
  updateParticles(dt);

  // Camera
  updateCamera(gs.camera, gs.player.pos, dt);

  // Death check
  if (gs.player.hp <= 0) {
    gs.phase = "dead";
    gs.deathDelay = 1.0;
    gs.keyReleased = false;
    spawnBurst(gs.player.pos, 30, 200, "#ff6b6b", 4);
    spawnBurst(gs.player.pos, 20, 150, "#ffd700", 3);
    addShake(gs.camera, 15);
  }

  // Cull far-away enemies
  for (let i = gs.enemies.length - 1; i >= 0; i--) {
    if (vdist(gs.enemies[i].pos, gs.player.pos) > 1200) {
      gs.enemies.splice(i, 1);
    }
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
    gs.upgradeChoices[choice].apply(gs.player, gs.weapons);
    gs.phase = "playing";
    gs.keyReleased = false;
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
    return;
  }

  // Starfield (screen space, parallax)
  drawStarfield(ctx, gs.camera.pos.x, gs.camera.pos.y, w, h);

  // World space
  applyCamera(ctx, gs.camera, w, h);

  // Draw order: particles, xp, projectiles, enemies, weapons, player
  drawParticles(ctx);
  drawXpOrbs(ctx, gs.xpOrbs, gs.time);
  drawProjectiles(ctx, gs.projectiles);
  drawEnemies(ctx, gs.enemies, gs.time);
  drawWeapons(ctx, gs.weapons, gs.player, gs.time);
  if (gs.phase !== "dead") {
    drawPlayer(ctx, gs.player, gs.time);
  }

  // HUD (screen space)
  drawHUD(ctx, gs.player, gs.elapsed, w, h, gs.weapons.length);

  if (gs.phase === "upgrading") {
    drawUpgradeScreen(ctx, w, h, gs.upgradeChoices, gs.upgradeSelected);
  }

  if (gs.phase === "dead") {
    drawDeathScreen(ctx, w, h, gs.player, gs.elapsed, gs.time);
  }
}
