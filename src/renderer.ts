import type { Player } from "./player";
import type { Weapon, Projectile as WProjectile } from "./weapons";
import { getWeaponWorldPos } from "./weapons";
import type { Enemy } from "./enemies";
import type { XpOrb } from "./xporbs";
import { drawParticles } from "./particles";
import { vfromAngle, vadd } from "./math";

// --- Starfield ---

interface Star { x: number; y: number; size: number; brightness: number; layer: number }
const stars: Star[] = [];

export function initStarfield() {
  stars.length = 0;
  for (let i = 0; i < 300; i++) {
    stars.push({
      x: (Math.random() - 0.5) * 4000,
      y: (Math.random() - 0.5) * 4000,
      size: Math.random() * 2 + 0.5,
      brightness: Math.random() * 0.5 + 0.2,
      layer: Math.random() < 0.3 ? 0.3 : Math.random() < 0.6 ? 0.6 : 1,
    });
  }
}

export function drawStarfield(ctx: CanvasRenderingContext2D, camX: number, camY: number, w: number, h: number) {
  for (const s of stars) {
    const px = ((s.x - camX * s.layer) % 2000 + 3000) % 2000 - 1000 + w / 2;
    const py = ((s.y - camY * s.layer) % 2000 + 3000) % 2000 - 1000 + h / 2;
    if (px < -10 || px > w + 10 || py < -10 || py > h + 10) continue;
    ctx.globalAlpha = s.brightness;
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.arc(px, py, s.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// --- Player ---

export function drawPlayer(ctx: CanvasRenderingContext2D, p: Player, time: number) {
  const { x, y } = p.pos;
  const a = p.angle;

  // Invincibility flash
  if (p.iFrames > 0 && Math.floor(p.iFrames * 10) % 2 === 0) return;

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(a);

  // Engine glow
  if (p.thrustTrail > 0.1) {
    const glow = ctx.createRadialGradient(-14, 0, 0, -14, 0, 20 * p.thrustTrail);
    glow.addColorStop(0, `rgba(78,205,196,${p.thrustTrail * 0.6})`);
    glow.addColorStop(1, "transparent");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(-14, 0, 20 * p.thrustTrail, 0, Math.PI * 2);
    ctx.fill();
  }

  // Ship body — sleek arrowhead
  ctx.fillStyle = "#e0e0e0";
  ctx.strokeStyle = "#4ecdc4";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(16, 0);      // nose
  ctx.lineTo(-10, -10);   // top wing
  ctx.lineTo(-6, -3);
  ctx.lineTo(-12, 0);     // tail notch
  ctx.lineTo(-6, 3);
  ctx.lineTo(-10, 10);    // bottom wing
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Cockpit
  const cockpit = ctx.createRadialGradient(4, 0, 0, 4, 0, 5);
  cockpit.addColorStop(0, "#4ecdc4");
  cockpit.addColorStop(1, "#2a9d8f");
  ctx.fillStyle = cockpit;
  ctx.beginPath();
  ctx.ellipse(4, 0, 4, 3, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

// --- Weapons ---

export function drawWeapons(ctx: CanvasRenderingContext2D, weapons: Weapon[], player: Player, time: number) {
  // Orbit trails
  for (const w of weapons) {
    const wpos = getWeaponWorldPos(w, player, time);
    ctx.strokeStyle = w.color;
    ctx.globalAlpha = 0.08;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(player.pos.x, player.pos.y, w.orbitRadius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;

    // Weapon pod
    ctx.save();
    ctx.translate(wpos.x, wpos.y);

    // Glow
    const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 10);
    glow.addColorStop(0, w.color + "40");
    glow.addColorStop(1, "transparent");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, 10, 0, Math.PI * 2);
    ctx.fill();

    // Body
    ctx.fillStyle = "#222";
    ctx.strokeStyle = w.color;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Inner dot
    ctx.fillStyle = w.color;
    ctx.beginPath();
    ctx.arc(0, 0, 2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}

// --- Projectiles ---

export function drawProjectiles(ctx: CanvasRenderingContext2D, projectiles: WProjectile[]) {
  for (const p of projectiles) {
    const alpha = Math.min(1, p.life * 3);
    ctx.globalAlpha = alpha;

    // Glow
    const glow = ctx.createRadialGradient(p.pos.x, p.pos.y, 0, p.pos.x, p.pos.y, p.radius * 3);
    glow.addColorStop(0, p.color + "60");
    glow.addColorStop(1, "transparent");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(p.pos.x, p.pos.y, p.radius * 3, 0, Math.PI * 2);
    ctx.fill();

    // Core
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.arc(p.pos.x, p.pos.y, p.radius * 0.6, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.pos.x, p.pos.y, p.radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// --- Enemies ---

export function drawEnemies(ctx: CanvasRenderingContext2D, enemies: Enemy[], time: number) {
  for (const e of enemies) {
    const { x, y } = e.pos;
    const r = e.radius;

    // Shadow
    ctx.fillStyle = "rgba(0,0,0,0.2)";
    ctx.beginPath();
    ctx.ellipse(x, y + r + 3, r * 0.7, 3, 0, 0, Math.PI * 2);
    ctx.fill();

    // Body
    ctx.save();
    switch (e.type) {
      case "drone":
        drawDrone(ctx, x, y, r, e, time);
        break;
      case "charger":
        drawCharger(ctx, x, y, r, e);
        break;
      case "tank":
        drawTank(ctx, x, y, r, e, time);
        break;
      case "swarm":
        drawSwarm(ctx, x, y, r, e, time);
        break;
      case "sniper":
        drawSniper(ctx, x, y, r, e, time);
        break;
    }
    ctx.restore();

    // Hit flash
    if (e.flashTimer > 0) {
      ctx.globalAlpha = e.flashTimer * 0.6;
      ctx.fillStyle = "#fff";
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    // HP bar (only if damaged)
    if (e.hp < e.maxHp) {
      const barW = r * 2.2;
      const barH = 4;
      const bx = x - barW / 2;
      const by = y - r - 10;
      const pct = e.hp / e.maxHp;
      ctx.fillStyle = "rgba(0,0,0,0.5)";
      ctx.fillRect(bx, by, barW, barH);
      ctx.fillStyle = pct > 0.5 ? "#4ecdc4" : pct > 0.25 ? "#ffc857" : "#ff4444";
      ctx.fillRect(bx, by, barW * pct, barH);
    }
  }
}

function drawDrone(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, e: Enemy, time: number) {
  ctx.translate(x, y);
  ctx.rotate(time * 2);
  const grad = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r);
  grad.addColorStop(0, "#ff7777");
  grad.addColorStop(1, e.color);
  ctx.fillStyle = grad;
  // Hexagon
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    ctx[i === 0 ? "moveTo" : "lineTo"](Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "#ff9999";
  ctx.lineWidth = 1;
  ctx.stroke();
  // Eye
  ctx.fillStyle = "#fff";
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#000";
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.15, 0, Math.PI * 2);
  ctx.fill();
}

function drawCharger(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, e: Enemy) {
  const stretch = e.charging ? 1.3 : 1.0;
  ctx.translate(x, y);
  const velAngle = Math.atan2(e.vel.y, e.vel.x);
  ctx.rotate(velAngle);
  ctx.scale(stretch, 1 / stretch);
  const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
  grad.addColorStop(0, "#ffaa44");
  grad.addColorStop(1, e.color);
  ctx.fillStyle = grad;
  // Arrow/chevron shape
  ctx.beginPath();
  ctx.moveTo(r, 0);
  ctx.lineTo(-r * 0.6, -r * 0.8);
  ctx.lineTo(-r * 0.2, 0);
  ctx.lineTo(-r * 0.6, r * 0.8);
  ctx.closePath();
  ctx.fill();
  if (e.charging) {
    ctx.strokeStyle = "#ffff00";
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

function drawTank(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, e: Enemy, time: number) {
  ctx.translate(x, y);
  // Outer ring
  ctx.strokeStyle = "#aa3333";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();
  // Body
  const grad = ctx.createRadialGradient(0, 0, r * 0.3, 0, 0, r);
  grad.addColorStop(0, "#cc5555");
  grad.addColorStop(1, e.color);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, r - 2, 0, Math.PI * 2);
  ctx.fill();
  // Inner armored plates (rotating)
  ctx.strokeStyle = "#661111";
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    const a = time * 0.5 + (i / 4) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.6, a, a + 0.8);
    ctx.stroke();
  }
  // Core
  ctx.fillStyle = "#ff4444";
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.25, 0, Math.PI * 2);
  ctx.fill();
}

function drawSwarm(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, e: Enemy, time: number) {
  ctx.translate(x, y);
  const pulse = 1 + Math.sin(time * 8) * 0.15;
  ctx.scale(pulse, pulse);
  ctx.fillStyle = e.color;
  // Tiny triangle
  ctx.beginPath();
  ctx.moveTo(r, 0);
  ctx.lineTo(-r * 0.7, -r * 0.8);
  ctx.lineTo(-r * 0.7, r * 0.8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#ffaacc";
  ctx.beginPath();
  ctx.arc(r * 0.2, 0, r * 0.25, 0, Math.PI * 2);
  ctx.fill();
}

function drawSniper(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, e: Enemy, time: number) {
  ctx.translate(x, y);
  // Diamond
  const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
  grad.addColorStop(0, "#bb66ff");
  grad.addColorStop(1, e.color);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.lineTo(r * 0.7, 0);
  ctx.lineTo(0, r);
  ctx.lineTo(-r * 0.7, 0);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "#dd88ff";
  ctx.lineWidth = 1;
  ctx.stroke();
  // Scope eye
  ctx.fillStyle = "#ff00ff";
  const blink = Math.sin(time * 3) > 0.9 ? 0.2 : 1;
  ctx.globalAlpha = blink;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
}

// --- XP Orbs ---

export function drawXpOrbs(ctx: CanvasRenderingContext2D, orbs: XpOrb[], time: number) {
  for (const orb of orbs) {
    const pulse = 1 + Math.sin(time * 6 + orb.pos.x) * 0.2;
    const r = 4 * pulse;
    const { x, y } = orb.pos;

    // Glow
    const glow = ctx.createRadialGradient(x, y, 0, x, y, r * 3);
    glow.addColorStop(0, "rgba(78,205,196,0.4)");
    glow.addColorStop(1, "transparent");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, r * 3, 0, Math.PI * 2);
    ctx.fill();

    // Core
    ctx.fillStyle = "#4ecdc4";
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.arc(x, y, r * 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

// --- HUD ---

export function drawHUD(
  ctx: CanvasRenderingContext2D, player: Player, elapsed: number,
  canvasW: number, canvasH: number, weaponCount: number
) {
  ctx.setTransform(1, 0, 0, 1, 0, 0); // reset camera

  // HP bar
  const hpW = 200;
  const hpH = 14;
  const hpX = 20;
  const hpY = canvasH - 35;
  const hpPct = player.hp / player.maxHp;

  ctx.fillStyle = "rgba(0,0,0,0.5)";
  roundRect(ctx, hpX - 2, hpY - 2, hpW + 4, hpH + 4, 4);
  ctx.fill();
  ctx.fillStyle = hpPct > 0.5 ? "#4ecdc4" : hpPct > 0.25 ? "#ffc857" : "#ff4444";
  roundRect(ctx, hpX, hpY, hpW * hpPct, hpH, 3);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.2)";
  roundRect(ctx, hpX, hpY, hpW * hpPct, hpH / 2, 3);
  ctx.fill();
  ctx.fillStyle = "#fff";
  ctx.font = "bold 10px monospace";
  ctx.textAlign = "center";
  ctx.fillText(`${player.hp} / ${player.maxHp}`, hpX + hpW / 2, hpY + 11);

  // XP bar
  const xpW = 200;
  const xpY = hpY - 20;
  const xpPct = player.xp / player.xpToNext;
  ctx.fillStyle = "rgba(0,0,0,0.5)";
  roundRect(ctx, hpX - 2, xpY - 2, xpW + 4, 10, 4);
  ctx.fill();
  ctx.fillStyle = "#a78bfa";
  roundRect(ctx, hpX, xpY, xpW * xpPct, 6, 3);
  ctx.fill();
  ctx.fillStyle = "#fff";
  ctx.font = "9px monospace";
  ctx.textAlign = "left";
  ctx.fillText(`Lv ${player.level}`, hpX, xpY - 4);
  ctx.textAlign = "right";
  ctx.fillText(`${player.xp}/${player.xpToNext} XP`, hpX + xpW, xpY - 4);

  // Timer + kills (top right)
  const minutes = Math.floor(elapsed / 60);
  const seconds = Math.floor(elapsed % 60);
  const timeStr = `${minutes}:${seconds.toString().padStart(2, "0")}`;
  ctx.textAlign = "right";
  ctx.fillStyle = "#888";
  ctx.font = "14px monospace";
  ctx.fillText(timeStr, canvasW - 20, 30);
  ctx.fillStyle = "#666";
  ctx.font = "11px monospace";
  ctx.fillText(`${player.kills} kills`, canvasW - 20, 48);
  ctx.fillText(`${weaponCount} weapons`, canvasW - 20, 63);
}

// --- UI Screens ---

export function drawTitleScreen(ctx: CanvasRenderingContext2D, w: number, h: number, time: number) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, w, h);
  drawStarfield(ctx, time * 20, 0, w, h);

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  // Title
  ctx.fillStyle = "#4ecdc4";
  ctx.font = "bold 48px monospace";
  ctx.fillText("VOID DRIFTER", w / 2, h / 2 - 60);

  // Subtitle
  ctx.fillStyle = "#888";
  ctx.font = "14px monospace";
  ctx.fillText("A space survival roguelite", w / 2, h / 2 - 20);

  // Prompt
  const blink = Math.sin(time * 3) > 0 ? 1 : 0.3;
  ctx.globalAlpha = blink;
  ctx.fillStyle = "#fff";
  ctx.font = "16px monospace";
  ctx.fillText("Press any key to start", w / 2, h / 2 + 40);
  ctx.globalAlpha = 1;

  // Controls
  ctx.fillStyle = "#555";
  ctx.font = "12px monospace";
  ctx.fillText("WASD / Arrow keys to thrust", w / 2, h / 2 + 100);
  ctx.fillText("Weapons fire automatically at nearest enemy", w / 2, h / 2 + 120);

  ctx.textBaseline = "alphabetic";
}

export function drawDeathScreen(
  ctx: CanvasRenderingContext2D, w: number, h: number,
  player: Player, elapsed: number, time: number
) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);

  // Overlay
  ctx.fillStyle = "rgba(0,0,0,0.7)";
  ctx.fillRect(0, 0, w, h);

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  ctx.fillStyle = "#ff6b6b";
  ctx.font = "bold 42px monospace";
  ctx.fillText("SHIP DESTROYED", w / 2, h / 2 - 80);

  ctx.fillStyle = "#ccc";
  ctx.font = "16px monospace";
  const minutes = Math.floor(elapsed / 60);
  const seconds = Math.floor(elapsed % 60);
  ctx.fillText(`Survived: ${minutes}:${seconds.toString().padStart(2, "0")}`, w / 2, h / 2 - 30);
  ctx.fillText(`Kills: ${player.kills}`, w / 2, h / 2);
  ctx.fillText(`Level: ${player.level}`, w / 2, h / 2 + 30);

  const blink = Math.sin(time * 3) > 0 ? 1 : 0.3;
  ctx.globalAlpha = blink;
  ctx.fillStyle = "#fff";
  ctx.font = "14px monospace";
  ctx.fillText("Press any key to restart", w / 2, h / 2 + 80);
  ctx.globalAlpha = 1;

  ctx.textBaseline = "alphabetic";
}

export function drawUpgradeScreen(
  ctx: CanvasRenderingContext2D, w: number, h: number,
  choices: { name: string; description: string; color: string }[],
  selected: number
) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);

  // Dim overlay
  ctx.fillStyle = "rgba(0,0,0,0.6)";
  ctx.fillRect(0, 0, w, h);

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  ctx.fillStyle = "#ffd700";
  ctx.font = "bold 28px monospace";
  ctx.fillText("LEVEL UP!", w / 2, h / 2 - 120);

  ctx.fillStyle = "#aaa";
  ctx.font = "12px monospace";
  ctx.fillText("Press 1, 2, or 3 to choose", w / 2, h / 2 - 88);

  const cardW = 180;
  const cardH = 100;
  const gap = 20;
  const totalW = choices.length * cardW + (choices.length - 1) * gap;
  const startX = w / 2 - totalW / 2;

  for (let i = 0; i < choices.length; i++) {
    const c = choices[i];
    const cx = startX + i * (cardW + gap);
    const cy = h / 2 - 20;
    const isSel = i === selected;

    // Card background
    ctx.fillStyle = isSel ? "rgba(255,255,255,0.12)" : "rgba(255,255,255,0.05)";
    ctx.strokeStyle = isSel ? c.color : "#444";
    ctx.lineWidth = isSel ? 2 : 1;
    roundRect(ctx, cx, cy, cardW, cardH, 10);
    ctx.fill();
    roundRect(ctx, cx, cy, cardW, cardH, 10);
    ctx.stroke();

    // Number
    ctx.fillStyle = c.color;
    ctx.font = "bold 20px monospace";
    ctx.fillText(`${i + 1}`, cx + cardW / 2, cy + 25);

    // Name
    ctx.fillStyle = "#fff";
    ctx.font = "bold 13px monospace";
    ctx.fillText(c.name, cx + cardW / 2, cy + 50);

    // Description
    ctx.fillStyle = "#aaa";
    ctx.font = "10px monospace";
    ctx.fillText(c.description, cx + cardW / 2, cy + 72);
  }

  ctx.textBaseline = "alphabetic";
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}
