import type { Player } from "./player";
import type { Weapon, Projectile as WProjectile } from "./weapons";
import { getWeaponWorldPos } from "./weapons";
import type { Enemy, EnemyProjectile } from "./enemies";
import type { XpOrb } from "./xporbs";
import { drawParticles } from "./particles";
import { type Vec2, vfromAngle, vadd, vdist } from "./math";
import { STAGE_COUNT } from "./spawner";
import { BOSS_VARIANTS, getBossVariantName } from "./enemies";
import { type AchievementState, type AchievementNotification, type AchievementIcon, ACHIEVEMENTS } from "./achievements";

// --- Starfield ---

interface Star {
  x: number; y: number; size: number; brightness: number;
  layer: number; color: string; twinkleSpeed: number; twinklePhase: number;
}
const stars: Star[] = [];

const STAR_COLORS = [
  "#ffffff", "#ffffff", "#ffffff", "#ffffff", // mostly white
  "#aaccff", "#aaccff",  // blue-white
  "#ffddaa",             // warm amber
  "#ccddff",             // cool blue
  "#ffccaa",             // peach
  "#ddddff",             // lavender
];

export function initStarfield() {
  stars.length = 0;
  for (let i = 0; i < 350; i++) {
    stars.push({
      x: (Math.random() - 0.5) * 4000,
      y: (Math.random() - 0.5) * 4000,
      size: Math.random() * 2 + 0.4,
      brightness: Math.random() * 0.5 + 0.15,
      layer: Math.random() < 0.3 ? 0.25 : Math.random() < 0.6 ? 0.55 : 1,
      color: STAR_COLORS[Math.floor(Math.random() * STAR_COLORS.length)],
      twinkleSpeed: 1.5 + Math.random() * 3,
      twinklePhase: Math.random() * Math.PI * 2,
    });
  }
}

let _starTime = 0;
export function drawStarfield(ctx: CanvasRenderingContext2D, camX: number, camY: number, w: number, h: number) {
  _starTime += 0.016; // approximate dt for twinkling
  for (const s of stars) {
    const px = ((s.x - camX * s.layer) % 2000 + 3000) % 2000 - 1000 + w / 2;
    const py = ((s.y - camY * s.layer) % 2000 + 3000) % 2000 - 1000 + h / 2;
    if (px < -10 || px > w + 10 || py < -10 || py > h + 10) continue;
    // Twinkle: gentle brightness oscillation
    const twinkle = 1 + Math.sin(_starTime * s.twinkleSpeed + s.twinklePhase) * 0.25;
    ctx.globalAlpha = s.brightness * twinkle;
    ctx.fillStyle = s.color;
    ctx.beginPath();
    ctx.arc(px, py, s.size, 0, Math.PI * 2);
    ctx.fill();
    // Bright stars get a subtle cross-spike
    if (s.size > 1.6 && s.brightness > 0.4) {
      ctx.globalAlpha = s.brightness * twinkle * 0.3;
      ctx.strokeStyle = s.color;
      ctx.lineWidth = 0.5;
      const spike = s.size * 2.5;
      ctx.beginPath();
      ctx.moveTo(px - spike, py);
      ctx.lineTo(px + spike, py);
      ctx.moveTo(px, py - spike);
      ctx.lineTo(px, py + spike);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
}

// --- Player ---

export function drawPlayer(ctx: CanvasRenderingContext2D, p: Player, time: number) {
  const { x, y } = p.pos;
  const a = p.angle;

  // Invincibility flash (but not during dash)
  if (p.iFrames > 0 && !p.dashing && Math.floor(p.iFrames * 10) % 2 === 0) return;

  // Dash afterimage
  if (p.dashing) {
    ctx.save();
    ctx.globalAlpha = 0.3;
    ctx.translate(x - Math.cos(a) * 20, y - Math.sin(a) * 20);
    ctx.rotate(a);
    ctx.fillStyle = "#4ecdc4";
    ctx.beginPath();
    ctx.moveTo(16, 0);
    ctx.lineTo(-10, -10);
    ctx.lineTo(-6, -3);
    ctx.lineTo(-12, 0);
    ctx.lineTo(-6, 3);
    ctx.lineTo(-10, 10);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.globalAlpha = 1;
  }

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
  // Orbit trails — dashed for evolutions
  for (const w of weapons) {
    const wpos = getWeaponWorldPos(w, player, time);
    const isEvolved = w.type === "hellfire" || w.type === "storm_lance" ||
      w.type === "void_cannon" || w.type === "arc_swarm" || w.type === "nova_burst" ||
      w.type === "vortex_mine" || w.type === "phantom_blade" || w.type === "shock_pulse" || w.type === "ricochet_storm";
    ctx.strokeStyle = w.color;
    ctx.globalAlpha = isEvolved ? 0.12 : 0.06;
    ctx.lineWidth = isEvolved ? 1.5 : 1;
    ctx.beginPath();
    ctx.arc(player.pos.x, player.pos.y, w.orbitRadius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;

    // Weapon pod
    ctx.save();
    ctx.translate(wpos.x, wpos.y);

    // Glow — bigger for evolved weapons
    const glowR = isEvolved ? 14 : 10;
    const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, glowR);
    glow.addColorStop(0, w.color + (isEvolved ? "60" : "40"));
    glow.addColorStop(1, "transparent");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, glowR, 0, Math.PI * 2);
    ctx.fill();

    // Type-specific pod shapes
    const s = isEvolved ? 6 : 5; // pod size
    ctx.fillStyle = "#1a1a2e";
    ctx.strokeStyle = w.color;
    ctx.lineWidth = isEvolved ? 2 : 1.5;

    switch (w.type) {
      case "missile": case "hellfire": case "arc_swarm": case "phantom_blade":
        // Triangle pointing outward
        ctx.beginPath();
        ctx.moveTo(s * 1.2, 0);
        ctx.lineTo(-s * 0.7, -s * 0.8);
        ctx.lineTo(-s * 0.7, s * 0.8);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        break;
      case "tesla": case "storm_lance": case "ricochet": case "ricochet_storm": case "shock_pulse":
        // Diamond
        ctx.beginPath();
        ctx.moveTo(0, -s);
        ctx.lineTo(s * 0.7, 0);
        ctx.lineTo(0, s);
        ctx.lineTo(-s * 0.7, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        break;
      case "flak": case "nova_burst": case "pulse": case "mine": case "vortex_mine":
        // Hexagon
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          ctx[i === 0 ? "moveTo" : "lineTo"](Math.cos(a) * s, Math.sin(a) * s);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        break;
      case "railgun": case "drill":
        // Elongated rectangle
        ctx.beginPath();
        ctx.rect(-s * 1.2, -s * 0.5, s * 2.4, s);
        ctx.fill();
        ctx.stroke();
        break;
      case "void_cannon":
        // Octagon (evolved feel)
        ctx.beginPath();
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          ctx[i === 0 ? "moveTo" : "lineTo"](Math.cos(a) * s, Math.sin(a) * s);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        break;
      default:
        // Circle (blaster, laser, shotgun, orb)
        ctx.beginPath();
        ctx.arc(0, 0, s, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        break;
    }

    // Inner dot
    ctx.fillStyle = w.color;
    ctx.beginPath();
    ctx.arc(0, 0, isEvolved ? 2.5 : 2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}

// --- Projectiles ---

export function drawProjectiles(ctx: CanvasRenderingContext2D, projectiles: WProjectile[]) {
  for (const p of projectiles) {
    const alpha = Math.min(1, p.life * 3);
    ctx.globalAlpha = alpha;
    const { x, y } = p.pos;
    const r = p.radius;
    const speed = Math.sqrt(p.vel.x * p.vel.x + p.vel.y * p.vel.y);
    const angle = Math.atan2(p.vel.y, p.vel.x);

    const wt = p.weaponType;

    // --- Homing projectiles: flat-color exhaust trail (no gradient) ---
    if (p.homing && speed > 0) {
      const tailLen = 16;
      const tx = x - (p.vel.x / speed) * tailLen;
      const ty = y - (p.vel.y / speed) * tailLen;
      ctx.strokeStyle = p.color;
      ctx.lineWidth = r * 0.7;
      ctx.lineCap = "round";
      ctx.globalAlpha = alpha * 0.35;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(tx, ty);
      ctx.stroke();
      ctx.globalAlpha = alpha;
      ctx.lineCap = "butt";
    }

    // --- Weapon-type-specific projectile shapes (no gradients) ---
    if (wt === "missile" || wt === "hellfire" || wt === "arc_swarm") {
      // Missile: elongated diamond with bright nose
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      // Exhaust halo (flat circle, dim)
      ctx.fillStyle = p.color;
      ctx.globalAlpha = alpha * 0.2;
      ctx.beginPath();
      ctx.arc(-r * 1.2, 0, r * 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = alpha;
      // Body
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.moveTo(r * 1.8, 0);
      ctx.lineTo(0, -r * 0.6);
      ctx.lineTo(-r * 1.2, -r * 0.3);
      ctx.lineTo(-r * 1.2, r * 0.3);
      ctx.lineTo(0, r * 0.6);
      ctx.closePath();
      ctx.fill();
      // Nose highlight
      ctx.fillStyle = "#fff";
      ctx.beginPath();
      ctx.arc(r * 0.8, 0, r * 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

    } else if (wt === "tesla" || wt === "storm_lance") {
      // Tesla: jagged bolt shape (no glow gradient)
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      // Dim halo
      ctx.fillStyle = p.color;
      ctx.globalAlpha = alpha * 0.15;
      ctx.beginPath();
      ctx.arc(0, 0, r * 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = alpha;
      // Jagged bolt — colored wide stroke then white narrow
      ctx.strokeStyle = p.color;
      ctx.lineWidth = r * 0.9;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(-r * 2, 0);
      ctx.lineTo(-r * 0.5, -r * 0.8);
      ctx.lineTo(r * 0.3, r * 0.5);
      ctx.lineTo(r * 2, 0);
      ctx.stroke();
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = r * 0.4;
      ctx.stroke();
      ctx.lineCap = "butt";
      // Core
      ctx.fillStyle = "#fff";
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

    } else if (wt === "railgun") {
      // Railgun: long bright beam trail (flat triangle, no gradient)
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      const beamLen = r * 6;
      // Beam body
      ctx.fillStyle = p.color;
      ctx.globalAlpha = alpha * 0.5;
      ctx.beginPath();
      ctx.moveTo(r, -r * 0.4);
      ctx.lineTo(-beamLen, 0);
      ctx.lineTo(r, r * 0.4);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = alpha;
      // Bright core
      ctx.fillStyle = "#fff";
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

    } else if (wt === "laser" || wt === "void_cannon") {
      // Laser: thin streak (flat stroke, no gradient)
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      const streakLen = r * 4;
      ctx.strokeStyle = p.color;
      ctx.lineWidth = r * 0.5;
      ctx.globalAlpha = alpha * 0.5;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(r, 0);
      ctx.lineTo(-streakLen, 0);
      ctx.stroke();
      ctx.lineCap = "butt";
      ctx.globalAlpha = alpha;
      // Core dot
      ctx.fillStyle = "#fff";
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

    } else if (wt === "orb" || wt === "nova_burst") {
      // Orb: pulsing sphere with ring (flat circles, no gradient)
      const orbPulse = 1 + Math.sin(p.life * 8) * 0.15;
      // Outer halo
      ctx.fillStyle = p.color;
      ctx.globalAlpha = alpha * 0.15;
      ctx.beginPath();
      ctx.arc(x, y, r * 2 * orbPulse, 0, Math.PI * 2);
      ctx.fill();
      // Body
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(x, y, r * orbPulse, 0, Math.PI * 2);
      ctx.fill();
      // White highlight
      ctx.fillStyle = "#fff";
      ctx.beginPath();
      ctx.arc(x - r * 0.15, y - r * 0.15, r * 0.35, 0, Math.PI * 2);
      ctx.fill();
      // Ring
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 1;
      ctx.globalAlpha = alpha * 0.4;
      ctx.beginPath();
      ctx.arc(x, y, r * 1.5 * orbPulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = alpha;

    } else if (wt === "flak") {
      // Flak: tiny bright sparkle (2 flat circles)
      const sparkle = 1 + Math.sin(p.life * 20) * 0.3;
      ctx.fillStyle = p.color;
      ctx.globalAlpha = alpha * 0.4;
      ctx.beginPath();
      ctx.arc(x, y, r * 1.3 * sparkle, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = "#fff";
      ctx.beginPath();
      ctx.arc(x, y, r * 0.5 * sparkle, 0, Math.PI * 2);
      ctx.fill();

    } else if (wt === "shotgun" || wt === "ricochet_storm") {
      // Shotgun: small bright pellet with flat trail
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      const tLen = r * 3;
      ctx.strokeStyle = p.color;
      ctx.lineWidth = r * 0.4;
      ctx.globalAlpha = alpha * 0.4;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-tLen, 0);
      ctx.stroke();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

    } else if (wt === "boomerang" || wt === "phantom_blade") {
      // Boomerang: spinning crescent
      ctx.save();
      ctx.translate(x, y);
      const spin = (p.life * 12) % (Math.PI * 2);
      ctx.rotate(spin);
      ctx.strokeStyle = p.color;
      ctx.lineWidth = r * 0.8;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.2, -Math.PI * 0.7, Math.PI * 0.7);
      ctx.stroke();
      ctx.fillStyle = "#fff";
      ctx.beginPath();
      ctx.arc(r * 1.0, 0, r * 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineCap = "butt";
      ctx.restore();

    } else if (wt === "mine" || wt === "vortex_mine") {
      // Mine: pulsing circle with X
      const pulse = 1 + Math.sin(p.life * 4) * 0.15;
      // Outer danger zone (dim)
      if (wt === "vortex_mine") {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 1;
        ctx.globalAlpha = alpha * 0.15;
        ctx.beginPath();
        ctx.arc(x, y, 90 * pulse, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.globalAlpha = alpha * 0.3;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(x, y, (p.mineRadius ?? 60) * 0.5 * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = alpha;
      // Body
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(x, y, r * pulse, 0, Math.PI * 2);
      ctx.fill();
      // X mark
      ctx.strokeStyle = "#000";
      ctx.lineWidth = 1.5;
      const xr = r * 0.6;
      ctx.beginPath();
      ctx.moveTo(x - xr, y - xr);
      ctx.lineTo(x + xr, y + xr);
      ctx.moveTo(x + xr, y - xr);
      ctx.lineTo(x - xr, y + xr);
      ctx.stroke();

    } else if (wt === "pulse" || wt === "shock_pulse") {
      // Pulse: expanding ring effect
      const ringPhase = 1 - (p.life / 0.25);
      const ringR = r * (1 + ringPhase * 3);
      ctx.strokeStyle = p.color;
      ctx.lineWidth = r * 0.6;
      ctx.globalAlpha = alpha * 0.7;
      ctx.beginPath();
      ctx.arc(x, y, ringR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = "#fff";
      ctx.beginPath();
      ctx.arc(x, y, r * 0.4, 0, Math.PI * 2);
      ctx.fill();

    } else if (wt === "ricochet") {
      // Ricochet: spinning diamond
      ctx.save();
      ctx.translate(x, y);
      const spin = (p.life * 10) % (Math.PI * 2);
      ctx.rotate(spin);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.moveTo(0, -r * 1.2);
      ctx.lineTo(r * 0.7, 0);
      ctx.lineTo(0, r * 1.2);
      ctx.lineTo(-r * 0.7, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

    } else if (wt === "drill") {
      // Drill: rotating spiral
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      const spin = (p.life * 15) % (Math.PI * 2);
      // Spiral arms
      ctx.strokeStyle = p.color;
      ctx.lineWidth = r * 0.5;
      ctx.lineCap = "round";
      for (let arm = 0; arm < 3; arm++) {
        const base = spin + (arm / 3) * Math.PI * 2;
        ctx.beginPath();
        for (let t = 0; t <= 1; t += 0.1) {
          const spiralR = r * 0.3 + t * r * 0.9;
          const spiralA = base + t * Math.PI;
          const sx = Math.cos(spiralA) * spiralR;
          const sy = Math.sin(spiralA) * spiralR;
          t === 0 ? ctx.moveTo(sx, sy) : ctx.lineTo(sx, sy);
        }
        ctx.stroke();
      }
      ctx.lineCap = "butt";
      // Core
      ctx.fillStyle = "#fff";
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

    } else {
      // Default (blaster + generic): halo + core (no gradient)
      ctx.fillStyle = p.color;
      ctx.globalAlpha = alpha * 0.2;
      ctx.beginPath();
      ctx.arc(x, y, r * 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.beginPath();
      ctx.arc(x, y, r * 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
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
      case "bomber":
        drawBomber(ctx, x, y, r, e, time);
        break;
      case "splitter":
        drawSplitter(ctx, x, y, r, e, time);
        break;
      case "boss":
        drawBoss(ctx, x, y, r, e, time);
        break;
      case "warper":
        drawWarper(ctx, x, y, r, e, time);
        break;
      case "leech":
        drawLeech(ctx, x, y, r, e, time);
        break;
      case "orbiter":
        drawOrbiter(ctx, x, y, r, e, time);
        break;
      case "shielder":
        drawShielder(ctx, x, y, r, e, time);
        break;
      case "voidling":
        drawVoidling(ctx, x, y, r, e, time);
        break;
    }
    ctx.restore();

    // Leech heal beam
    if (e.type === "leech" && e.healTargetId >= 0) {
      ctx.save();
      ctx.strokeStyle = "#88ff44";
      ctx.lineWidth = 2;
      ctx.globalAlpha = 0.5 + Math.sin(time * 12) * 0.3;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(e.healTargetPos.x, e.healTargetPos.y);
      ctx.stroke();
      // Pulsing glow along beam
      ctx.strokeStyle = "#ccff88";
      ctx.lineWidth = 1;
      ctx.globalAlpha = 0.3 + Math.sin(time * 18) * 0.2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(e.healTargetPos.x, e.healTargetPos.y);
      ctx.stroke();
      ctx.restore();
    }

    // Shielder aura circle
    if (e.type === "shielder") {
      ctx.save();
      ctx.globalAlpha = 0.08 + Math.sin(time * 2) * 0.03;
      ctx.fillStyle = "#6688ff";
      ctx.beginPath();
      ctx.arc(x, y, 120, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 0.25;
      ctx.strokeStyle = "#6688ff";
      ctx.lineWidth = 1;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.arc(x, y, 120, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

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

function drawBomber(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, e: Enemy, time: number) {
  ctx.translate(x, y);
  const pulse = 1 + Math.sin(time * 10) * 0.12;
  // Danger glow
  const glow = ctx.createRadialGradient(0, 0, r * 0.3, 0, 0, r * 1.6 * pulse);
  glow.addColorStop(0, "#ff6600");
  glow.addColorStop(0.6, "#ff4500");
  glow.addColorStop(1, "transparent");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.6 * pulse, 0, Math.PI * 2);
  ctx.fill();
  // Body
  ctx.fillStyle = e.color;
  ctx.beginPath();
  ctx.arc(0, 0, r * pulse, 0, Math.PI * 2);
  ctx.fill();
  // Inner bright
  ctx.fillStyle = "#ffaa00";
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.4, 0, Math.PI * 2);
  ctx.fill();
  // Warning symbol
  ctx.fillStyle = "#000";
  ctx.font = `bold ${Math.round(r * 1.2)}px monospace`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("!", 0, 1);
  ctx.textBaseline = "alphabetic";
}

function drawSplitter(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, e: Enemy, time: number) {
  ctx.translate(x, y);
  ctx.rotate(time * 1.5);
  const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
  grad.addColorStop(0, "#44ffaa");
  grad.addColorStop(1, e.color);
  ctx.fillStyle = grad;
  // Trefoil: 3 overlapping circles
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * r * 0.35, Math.sin(a) * r * 0.35, r * 0.55, 0, Math.PI * 2);
    ctx.fill();
  }
  // Core
  ctx.fillStyle = "#aaffcc";
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.25, 0, Math.PI * 2);
  ctx.fill();
}

function drawBoss(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, e: Enemy, time: number) {
  const vid = e.bossVariant >= 0 && e.bossVariant < BOSS_VARIANTS.length
    ? BOSS_VARIANTS[e.bossVariant].id : "radial";
  switch (vid) {
    case "radial": drawBossRadial(ctx, x, y, r, e, time); break;
    case "spiral": drawBossSpiral(ctx, x, y, r, e, time); break;
    case "shotgun": drawBossShotgun(ctx, x, y, r, e, time); break;
    case "cross": drawBossCross(ctx, x, y, r, e, time); break;
    case "gatling": drawBossGatling(ctx, x, y, r, e, time); break;
    case "mines": drawBossMines(ctx, x, y, r, e, time); break;
    case "rings": drawBossRings(ctx, x, y, r, e, time); break;
    case "star": drawBossStar(ctx, x, y, r, e, time); break;
    case "wave": drawBossWave(ctx, x, y, r, e, time); break;
    case "scatter": drawBossScatter(ctx, x, y, r, e, time); break;
    case "pinwheel": drawBossPinwheel(ctx, x, y, r, e, time); break;
    case "aimed_burst": drawBossAimedBurst(ctx, x, y, r, e, time); break;
    default: drawBossRadial(ctx, x, y, r, e, time); break;
  }
}

// Helper: draw boss aura
function drawBossAura(ctx: CanvasRenderingContext2D, r: number, color: string, alpha = 0.25) {
  const [cr, cg, cb] = hexToRgb(color);
  const aura = ctx.createRadialGradient(0, 0, r * 0.5, 0, 0, r * 2);
  aura.addColorStop(0, `rgba(${cr},${cg},${cb},${alpha})`);
  aura.addColorStop(1, "transparent");
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(0, 0, r * 2, 0, Math.PI * 2);
  ctx.fill();
}

function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace("#", "");
  return [parseInt(h.substring(0, 2), 16), parseInt(h.substring(2, 4), 16), parseInt(h.substring(4, 6), 16)];
}

// Helper: draw boss eye
function drawBossEye(ctx: CanvasRenderingContext2D, r: number, time: number, eyeColor = "#ff4444") {
  const eyePulse = 0.3 + Math.sin(time * 4) * 0.1;
  ctx.fillStyle = eyeColor;
  ctx.beginPath();
  ctx.arc(0, 0, r * eyePulse, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#fff";
  ctx.beginPath();
  ctx.arc(0, 0, r * eyePulse * 0.4, 0, Math.PI * 2);
  ctx.fill();
}

// Helper: draw polygon body
function drawPolygonBody(ctx: CanvasRenderingContext2D, r: number, sides: number, color: string, darkColor: string) {
  const grad = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r);
  grad.addColorStop(0, "#fff");
  grad.addColorStop(0.3, color);
  grad.addColorStop(1, darkColor);
  ctx.fillStyle = grad;
  ctx.beginPath();
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * Math.PI * 2;
    ctx[i === 0 ? "moveTo" : "lineTo"](Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.stroke();
}

// 1. Radial — Void Sentinel (gold octagon, original boss)
function drawBossRadial(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, _e: Enemy, time: number) {
  ctx.translate(x, y);
  drawBossAura(ctx, r, "#ffd700");
  // Orbiting shields
  ctx.strokeStyle = "#ffd700";
  ctx.lineWidth = 3;
  for (let i = 0; i < 6; i++) {
    const a = time * 0.8 + (i / 6) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.85, a, a + 0.5);
    ctx.stroke();
  }
  drawPolygonBody(ctx, r, 8, "#ffd700", "#b8860b");
  drawBossEye(ctx, r, time);
}

// 2. Spiral — Void Spiral (magenta hexagon, spinning trails)
function drawBossSpiral(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, _e: Enemy, time: number) {
  ctx.translate(x, y);
  drawBossAura(ctx, r, "#ff66ff");
  // Spiral trails
  ctx.strokeStyle = "#ff66ff";
  ctx.lineWidth = 2;
  for (let arm = 0; arm < 3; arm++) {
    ctx.beginPath();
    for (let t = 0; t < 20; t++) {
      const angle = time * 1.5 + (arm / 3) * Math.PI * 2 + t * 0.15;
      const dist = r * 0.4 + t * r * 0.08;
      const px = Math.cos(angle) * dist;
      const py = Math.sin(angle) * dist;
      t === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
  ctx.save();
  ctx.rotate(time * 1.2);
  drawPolygonBody(ctx, r, 6, "#ff66ff", "#992299");
  ctx.restore();
  drawBossEye(ctx, r, time, "#ffaaff");
}

// 3. Shotgun — Void Blaster (red diamond, barrel markings)
function drawBossShotgun(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, _e: Enemy, time: number) {
  ctx.translate(x, y);
  drawBossAura(ctx, r, "#ff4444");
  // Barrel lines
  ctx.strokeStyle = "#ff6666";
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + time * 0.3;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5);
    ctx.lineTo(Math.cos(a) * r * 1.3, Math.sin(a) * r * 1.3);
    ctx.stroke();
  }
  // Diamond body
  const grad = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r);
  grad.addColorStop(0, "#fff");
  grad.addColorStop(0.3, "#ff4444");
  grad.addColorStop(1, "#880000");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.lineTo(r * 0.8, 0);
  ctx.lineTo(0, r);
  ctx.lineTo(-r * 0.8, 0);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "#ff4444";
  ctx.lineWidth = 2;
  ctx.stroke();
  drawBossEye(ctx, r, time, "#ff8888");
}

// 4. Cross — Void Crucifix (cyan square, cross overlay)
function drawBossCross(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, _e: Enemy, time: number) {
  ctx.translate(x, y);
  drawBossAura(ctx, r, "#44ffff");
  ctx.save();
  ctx.rotate(time * 0.5);
  drawPolygonBody(ctx, r, 4, "#44ffff", "#008888");
  // Cross lines
  ctx.strokeStyle = "#aaffff";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, -r * 1.2);
  ctx.lineTo(0, r * 1.2);
  ctx.moveTo(-r * 1.2, 0);
  ctx.lineTo(r * 1.2, 0);
  ctx.stroke();
  ctx.restore();
  drawBossEye(ctx, r, time, "#44ffff");
}

// 5. Gatling — Void Gunner (amber pentagon, spinning barrel ring)
function drawBossGatling(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, _e: Enemy, time: number) {
  ctx.translate(x, y);
  drawBossAura(ctx, r, "#ffaa00");
  // Spinning barrel ring
  ctx.save();
  ctx.rotate(time * 4);
  ctx.strokeStyle = "#ffcc44";
  ctx.lineWidth = 2;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r * 0.6, Math.sin(a) * r * 0.6);
    ctx.lineTo(Math.cos(a) * r * 1.1, Math.sin(a) * r * 1.1);
    ctx.stroke();
  }
  ctx.restore();
  drawPolygonBody(ctx, r, 5, "#ffaa00", "#885500");
  drawBossEye(ctx, r, time, "#ffdd44");
}

// 6. Mines — Void Sapper (green hexagon, hazard marks)
function drawBossMines(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, _e: Enemy, time: number) {
  ctx.translate(x, y);
  drawBossAura(ctx, r, "#88ff88");
  // Hazard orbiting dots
  for (let i = 0; i < 4; i++) {
    const a = time * 0.6 + (i / 4) * Math.PI * 2;
    const px = Math.cos(a) * r * 1.4;
    const py = Math.sin(a) * r * 1.4;
    ctx.fillStyle = "#88ff88";
    ctx.beginPath();
    ctx.arc(px, py, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  drawPolygonBody(ctx, r, 6, "#88ff88", "#226622");
  // Hazard stripes
  ctx.strokeStyle = "#44aa44";
  ctx.lineWidth = 2;
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(i * r * 0.25, -r * 0.6);
    ctx.lineTo(i * r * 0.25, r * 0.6);
    ctx.stroke();
  }
  drawBossEye(ctx, r, time, "#ccffcc");
}

// 7. Rings — Void Pulsar (pink circle, pulsing rings)
function drawBossRings(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, _e: Enemy, time: number) {
  ctx.translate(x, y);
  drawBossAura(ctx, r, "#ff88ff");
  // Pulsing concentric rings
  for (let i = 1; i <= 3; i++) {
    const pulse = 0.5 + Math.sin(time * 3 + i) * 0.2;
    ctx.strokeStyle = `rgba(255,136,255,${pulse})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, r * (0.5 + i * 0.35), 0, Math.PI * 2);
    ctx.stroke();
  }
  // Circle body
  const grad = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r);
  grad.addColorStop(0, "#fff");
  grad.addColorStop(0.3, "#ff88ff");
  grad.addColorStop(1, "#882288");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#ff88ff";
  ctx.lineWidth = 2;
  ctx.stroke();
  drawBossEye(ctx, r, time, "#ffaaff");
}

// 8. Star — Void Star (yellow 5-pointed star)
function drawBossStar(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, _e: Enemy, time: number) {
  ctx.translate(x, y);
  drawBossAura(ctx, r, "#ffff44");
  ctx.save();
  ctx.rotate(time * 0.4);
  // Star shape
  const grad = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r);
  grad.addColorStop(0, "#fff");
  grad.addColorStop(0.3, "#ffff44");
  grad.addColorStop(1, "#888800");
  ctx.fillStyle = grad;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const dist = i % 2 === 0 ? r : r * 0.45;
    ctx[i === 0 ? "moveTo" : "lineTo"](Math.cos(a) * dist, Math.sin(a) * dist);
  }
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "#ffff44";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
  drawBossEye(ctx, r, time, "#ffffaa");
}

// 9. Wave — Void Weaver (teal wavy body)
function drawBossWave(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, _e: Enemy, time: number) {
  ctx.translate(x, y);
  drawBossAura(ctx, r, "#44ff88");
  // Wavy distortion ring
  ctx.strokeStyle = "#44ff88";
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i <= 32; i++) {
    const a = (i / 32) * Math.PI * 2;
    const wave = r * 1.1 + Math.sin(a * 6 + time * 3) * r * 0.15;
    const px = Math.cos(a) * wave;
    const py = Math.sin(a) * wave;
    i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.stroke();
  // Body — wavy circle
  const grad = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r);
  grad.addColorStop(0, "#fff");
  grad.addColorStop(0.3, "#44ff88");
  grad.addColorStop(1, "#115533");
  ctx.fillStyle = grad;
  ctx.beginPath();
  for (let i = 0; i <= 32; i++) {
    const a = (i / 32) * Math.PI * 2;
    const wave = r + Math.sin(a * 4 + time * 2) * r * 0.1;
    const px = Math.cos(a) * wave;
    const py = Math.sin(a) * wave;
    i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  drawBossEye(ctx, r, time, "#88ffbb");
}

// 10. Scatter — Void Storm (orange jagged circle)
function drawBossScatter(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, _e: Enemy, time: number) {
  ctx.translate(x, y);
  drawBossAura(ctx, r, "#ff8844");
  // Lightning bolts
  ctx.strokeStyle = "#ffaa66";
  ctx.lineWidth = 2;
  for (let i = 0; i < 6; i++) {
    const a = time * 0.7 + (i / 6) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5);
    const midA = a + 0.2;
    ctx.lineTo(Math.cos(midA) * r * 1.0, Math.sin(midA) * r * 1.0);
    ctx.lineTo(Math.cos(a) * r * 1.5, Math.sin(a) * r * 1.5);
    ctx.stroke();
  }
  // Jagged body
  const grad = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r);
  grad.addColorStop(0, "#fff");
  grad.addColorStop(0.3, "#ff8844");
  grad.addColorStop(1, "#883300");
  ctx.fillStyle = grad;
  ctx.beginPath();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const dist = i % 2 === 0 ? r : r * 0.75;
    ctx[i === 0 ? "moveTo" : "lineTo"](Math.cos(a) * dist, Math.sin(a) * dist);
  }
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "#ff8844";
  ctx.lineWidth = 2;
  ctx.stroke();
  drawBossEye(ctx, r, time, "#ffcc88");
}

// 11. Pinwheel — Void Spinner (purple, spinning blades)
function drawBossPinwheel(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, _e: Enemy, time: number) {
  ctx.translate(x, y);
  drawBossAura(ctx, r, "#aa44ff");
  ctx.save();
  ctx.rotate(time * 2);
  // Spinning blades
  ctx.fillStyle = "#bb66ff";
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    ctx.save();
    ctx.rotate(a);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(r * 1.3, -r * 0.15);
    ctx.lineTo(r * 1.1, r * 0.15);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
  // Central body
  const grad = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r * 0.7);
  grad.addColorStop(0, "#fff");
  grad.addColorStop(0.4, "#aa44ff");
  grad.addColorStop(1, "#440088");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.7, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#aa44ff";
  ctx.lineWidth = 2;
  ctx.stroke();
  drawBossEye(ctx, r, time, "#dd88ff");
}

// 12. Aimed Burst — Void Sniper (hot pink, scope/crosshair)
function drawBossAimedBurst(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, e: Enemy, time: number) {
  ctx.translate(x, y);
  drawBossAura(ctx, r, "#ff4488");
  // Crosshair lines (flash during telegraph)
  const telegraphing = e.bossPatternTimer > 0.5;
  const lineAlpha = telegraphing ? 0.5 + Math.sin(time * 20) * 0.5 : 0.3;
  ctx.strokeStyle = `rgba(255,68,136,${lineAlpha})`;
  ctx.lineWidth = telegraphing ? 3 : 1;
  ctx.beginPath();
  ctx.moveTo(0, -r * 2);
  ctx.lineTo(0, r * 2);
  ctx.moveTo(-r * 2, 0);
  ctx.lineTo(r * 2, 0);
  ctx.stroke();
  // Scope ring
  ctx.strokeStyle = "#ff4488";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.3, 0, Math.PI * 2);
  ctx.stroke();
  // Body — octagon
  drawPolygonBody(ctx, r, 8, "#ff4488", "#881133");
  drawBossEye(ctx, r, time, "#ff88aa");
}

function drawWarper(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, e: Enemy, time: number) {
  ctx.translate(x, y);
  ctx.globalAlpha = e.warpAlpha;
  ctx.rotate(time * 3);
  // Diamond shape
  const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
  grad.addColorStop(0, "#66eeff");
  grad.addColorStop(1, e.color);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.lineTo(r * 0.7, 0);
  ctx.lineTo(0, r);
  ctx.lineTo(-r * 0.7, 0);
  ctx.closePath();
  ctx.fill();
  // Concentric rings
  ctx.strokeStyle = "#00ccff";
  ctx.lineWidth = 1;
  for (let i = 1; i <= 2; i++) {
    ctx.globalAlpha = e.warpAlpha * (0.4 / i);
    ctx.beginPath();
    ctx.arc(0, 0, r * (0.5 + i * 0.4), 0, Math.PI * 2);
    ctx.stroke();
  }
  // Flash on teleport arrival (warpPhase 2, early)
  if (e.warpPhase === 2 && e.warpAlpha > 0.7) {
    ctx.globalAlpha = (e.warpAlpha - 0.7) * 3;
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawLeech(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, e: Enemy, time: number) {
  ctx.translate(x, y);
  // Organic oval body
  const pulse = 1 + Math.sin(time * 4) * 0.08;
  const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
  grad.addColorStop(0, "#bbff88");
  grad.addColorStop(1, e.color);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(0, 0, r * pulse, r * 0.7 * pulse, 0, 0, Math.PI * 2);
  ctx.fill();
  // 3 bezier tendrils
  ctx.strokeStyle = "#66cc22";
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + time * 1.5;
    const tx = Math.cos(a) * r * 1.4;
    const ty = Math.sin(a) * r * 1.4;
    const cx1 = Math.cos(a + 0.5) * r * 0.8;
    const cy1 = Math.sin(a + 0.5) * r * 0.8;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r * 0.4, Math.sin(a) * r * 0.4);
    ctx.quadraticCurveTo(cx1, cy1, tx, ty);
    ctx.stroke();
  }
  // Core
  ctx.fillStyle = "#ccff99";
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.25, 0, Math.PI * 2);
  ctx.fill();
}

function drawOrbiter(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, e: Enemy, time: number) {
  ctx.translate(x, y);
  ctx.rotate(time * 2 * e.orbitDir);
  // Pentagon shape
  const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
  grad.addColorStop(0, "#ffaadd");
  grad.addColorStop(1, e.color);
  ctx.fillStyle = grad;
  ctx.beginPath();
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
    ctx[i === 0 ? "moveTo" : "lineTo"](Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "#ffccee";
  ctx.lineWidth = 1;
  ctx.stroke();
  // Scope ring at center
  ctx.strokeStyle = "#ff55aa";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.3, 0, Math.PI * 2);
  ctx.stroke();
  // Trailing dots along orbit (in world space, drawn after reset)
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  // Skip — trail dots handled in body rotation space
}

function drawShielder(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, e: Enemy, time: number) {
  ctx.translate(x, y);
  // Large hexagon body
  const grad = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r);
  grad.addColorStop(0, "#aabbff");
  grad.addColorStop(1, e.color);
  ctx.fillStyle = grad;
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    ctx[i === 0 ? "moveTo" : "lineTo"](Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "#99aaff";
  ctx.lineWidth = 2;
  ctx.stroke();
  // 4 rotating shield arcs
  ctx.strokeStyle = "#88bbff";
  ctx.lineWidth = 3;
  for (let i = 0; i < 4; i++) {
    const a = time * 1.2 + (i / 4) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.7, a, a + 0.8);
    ctx.stroke();
  }
  // Inner core
  ctx.fillStyle = "#ccddff";
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.2, 0, Math.PI * 2);
  ctx.fill();
}

function drawVoidling(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, e: Enemy, time: number) {
  ctx.translate(x, y);
  if (e.isVoidPhase) {
    ctx.globalAlpha = 0.3;
  }
  ctx.rotate(time * 2);
  // 5-pointed star
  const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
  grad.addColorStop(0, e.isVoidPhase ? "#6622cc" : "#cc88ff");
  grad.addColorStop(1, e.isVoidPhase ? "#330066" : e.color);
  ctx.fillStyle = grad;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const dist = i % 2 === 0 ? r : r * 0.45;
    ctx[i === 0 ? "moveTo" : "lineTo"](Math.cos(a) * dist, Math.sin(a) * dist);
  }
  ctx.closePath();
  ctx.fill();
  // Shimmer effect in void phase
  if (e.isVoidPhase) {
    ctx.strokeStyle = "#bb77ff";
    ctx.lineWidth = 1;
    ctx.globalAlpha = 0.2 + Math.sin(time * 15) * 0.15;
    ctx.beginPath();
    ctx.arc(0, 0, r * (1.1 + Math.sin(time * 10) * 0.15), 0, Math.PI * 2);
    ctx.stroke();
  }
  // Core
  ctx.globalAlpha = e.isVoidPhase ? 0.4 : 1;
  ctx.fillStyle = "#ddaaff";
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.2, 0, Math.PI * 2);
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
  canvasW: number, canvasH: number, weaponCount: number, stage: number = 1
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

  // Stage indicator (top left)
  ctx.textAlign = "left";
  ctx.fillStyle = "#4ecdc4";
  ctx.font = "bold 14px monospace";
  ctx.fillText(`Stage ${stage}/${STAGE_COUNT}`, 20, 30);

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

  // Dash cooldown indicator
  const dashSize = 30;
  const dashX = 20;
  const dashY = canvasH - 80;
  const dashReady = player.dashCooldown <= 0;
  const dashPct = dashReady ? 1 : 1 - player.dashCooldown / player.dashCooldownMax;

  ctx.fillStyle = "rgba(0,0,0,0.5)";
  ctx.beginPath();
  ctx.arc(dashX + dashSize / 2, dashY, dashSize / 2, 0, Math.PI * 2);
  ctx.fill();

  // Cooldown sweep
  if (!dashReady) {
    ctx.fillStyle = "rgba(78,205,196,0.3)";
    ctx.beginPath();
    ctx.moveTo(dashX + dashSize / 2, dashY);
    ctx.arc(dashX + dashSize / 2, dashY, dashSize / 2, -Math.PI / 2, -Math.PI / 2 + dashPct * Math.PI * 2);
    ctx.closePath();
    ctx.fill();
  }

  // Border
  ctx.strokeStyle = dashReady ? "#4ecdc4" : "#555";
  ctx.lineWidth = dashReady ? 2 : 1;
  ctx.beginPath();
  ctx.arc(dashX + dashSize / 2, dashY, dashSize / 2, 0, Math.PI * 2);
  ctx.stroke();

  // Label
  ctx.fillStyle = dashReady ? "#4ecdc4" : "#666";
  ctx.font = "bold 9px monospace";
  ctx.textAlign = "center";
  ctx.fillText("DASH", dashX + dashSize / 2, dashY + 3);
  ctx.fillStyle = "#555";
  ctx.font = "8px monospace";
  ctx.fillText("[SPC]", dashX + dashSize / 2, dashY + dashSize / 2 + 12);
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
  ctx.fillText("SPACE to dash (invincible dodge)", w / 2, h / 2 + 120);
  ctx.fillText("Q to deploy bomb (screen clear)", w / 2, h / 2 + 140);
  ctx.fillText("Weapons fire automatically", w / 2, h / 2 + 160);

  ctx.fillStyle = "#4ecdc4";
  ctx.fillText("TAB: Achievements", w / 2, h / 2 + 200);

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
  if (player.maxCombo > 0) {
    ctx.fillStyle = "#ffd700";
    ctx.fillText(`Best Combo: ${player.maxCombo}x`, w / 2, h / 2 + 55);
  }

  const blink = Math.sin(time * 3) > 0 ? 1 : 0.3;
  ctx.globalAlpha = blink;
  ctx.fillStyle = "#fff";
  ctx.font = "14px monospace";
  ctx.fillText("Press any key to restart", w / 2, h / 2 + 95);
  ctx.globalAlpha = 1;

  ctx.textBaseline = "alphabetic";
}

function drawUpgradeIcon(ctx: CanvasRenderingContext2D, id: string, cx: number, cy: number, size: number, color: string, time: number) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 2;
  ctx.lineCap = "round";
  const s = size / 2;

  switch (id) {
    case "add_blaster":
      for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(-s*0.4+i*s*0.4, -s*0.4+i*s*0.4, s*0.2, 0, Math.PI*2); ctx.fill(); }
      break;
    case "add_laser":
      for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(-s*0.7, i*s*0.3); ctx.lineTo(s*0.7, i*s*0.3); ctx.stroke(); }
      break;
    case "add_orb":
      ctx.beginPath(); ctx.arc(0, 0, s*0.35, 0, Math.PI*2); ctx.fill();
      ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(0, 0, s*0.6, 0, Math.PI*2); ctx.stroke();
      break;
    case "add_shotgun":
      for (let i = -2; i <= 2; i++) { const a = -Math.PI/6+i*Math.PI/12; ctx.beginPath(); ctx.arc(Math.cos(a)*s*0.55, Math.sin(a)*s*0.55, s*0.12, 0, Math.PI*2); ctx.fill(); }
      break;
    case "add_railgun":
      ctx.beginPath(); ctx.rect(-s*0.7, -s*0.15, s*1.2, s*0.3); ctx.fill();
      ctx.beginPath(); ctx.arc(s*0.7, 0, s*0.15, 0, Math.PI*2); ctx.fill();
      break;
    case "add_flak":
      for (let i = 0; i < 8; i++) { const a = (i/8)*Math.PI*2; ctx.beginPath(); ctx.arc(Math.cos(a)*s*0.5, Math.sin(a)*s*0.5, s*0.1, 0, Math.PI*2); ctx.fill(); }
      break;
    case "add_missile":
      ctx.beginPath(); ctx.moveTo(s*0.6, 0); ctx.lineTo(-s*0.4, -s*0.45); ctx.lineTo(-s*0.2, 0); ctx.lineTo(-s*0.4, s*0.45); ctx.closePath(); ctx.fill();
      break;
    case "add_tesla":
      ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(-s*0.3, -s*0.6); ctx.lineTo(s*0.1, -s*0.1); ctx.lineTo(-s*0.1, s*0.1); ctx.lineTo(s*0.3, s*0.6); ctx.stroke();
      break;
    case "add_boomerang":
      ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(0, 0, s*0.55, -Math.PI*0.8, Math.PI*0.4); ctx.stroke();
      break;
    case "add_mine":
      ctx.beginPath(); ctx.arc(0, 0, s*0.4, 0, Math.PI*2); ctx.fill();
      ctx.strokeStyle = "#000"; ctx.lineWidth = 1.5;
      const xr2 = s*0.25; ctx.beginPath(); ctx.moveTo(-xr2, -xr2); ctx.lineTo(xr2, xr2); ctx.moveTo(xr2, -xr2); ctx.lineTo(-xr2, xr2); ctx.stroke();
      ctx.strokeStyle = color;
      break;
    case "add_pulse":
      ctx.lineWidth = 1.5;
      for (let r2 = 0.2; r2 <= 0.6; r2 += 0.2) { ctx.beginPath(); ctx.arc(0, 0, s*r2, 0, Math.PI*2); ctx.stroke(); }
      break;
    case "add_ricochet":
      ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-s*0.5, -s*0.4); ctx.lineTo(0, s*0.1); ctx.lineTo(s*0.5, -s*0.4); ctx.stroke();
      for (const px of [-s*0.5, 0, s*0.5]) { ctx.beginPath(); ctx.arc(px, px === 0 ? s*0.1 : -s*0.4, s*0.08, 0, Math.PI*2); ctx.fill(); }
      break;
    case "add_drill":
      ctx.lineWidth = 2; ctx.beginPath();
      for (let t = 0; t <= Math.PI*3; t += 0.2) { const dr = s*0.15+t*s*0.1; const dx = Math.cos(t)*dr; const dy = Math.sin(t)*dr; t === 0 ? ctx.moveTo(dx, dy) : ctx.lineTo(dx, dy); }
      ctx.stroke();
      break;
    // Stat upgrades
    case "hp_up":
      ctx.beginPath(); ctx.moveTo(0, -s*0.15); ctx.bezierCurveTo(-s*0.55, -s*0.65, -s*0.65, s*0.1, 0, s*0.55);
      ctx.bezierCurveTo(s*0.65, s*0.1, s*0.55, -s*0.65, 0, -s*0.15); ctx.fill();
      break;
    case "speed_up":
      for (let i = 0; i < 2; i++) { const ox = i*s*0.35-s*0.15; ctx.beginPath(); ctx.moveTo(ox-s*0.2, s*0.2); ctx.lineTo(ox+s*0.15, 0); ctx.lineTo(ox-s*0.2, -s*0.2); ctx.stroke(); }
      break;
    case "pickup_up":
      ctx.beginPath(); ctx.arc(0, -s*0.15, s*0.15, Math.PI, 0); ctx.lineTo(s*0.4, s*0.5); ctx.arc(0, s*0.5, s*0.4, 0, Math.PI); ctx.closePath(); ctx.fill();
      break;
    case "dmg_up":
      ctx.beginPath(); ctx.moveTo(0, -s*0.6); ctx.lineTo(s*0.15, -s*0.1); ctx.lineTo(s*0.5, s*0.1); ctx.lineTo(s*0.15, s*0.15); ctx.lineTo(s*0.2, s*0.55);
      ctx.lineTo(0, s*0.25); ctx.lineTo(-s*0.2, s*0.55); ctx.lineTo(-s*0.15, s*0.15); ctx.lineTo(-s*0.5, s*0.1); ctx.lineTo(-s*0.15, -s*0.1); ctx.closePath(); ctx.fill();
      break;
    case "fire_rate":
      ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(0, 0, s*0.45, 0, Math.PI*2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -s*0.35); ctx.moveTo(0, 0); ctx.lineTo(s*0.25, s*0.1); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(s*0.45, -s*0.15); ctx.lineTo(s*0.65, -s*0.3); ctx.lineTo(s*0.5, -s*0.05); ctx.stroke();
      break;
    case "heal":
      ctx.beginPath(); ctx.rect(-s*0.12, -s*0.45, s*0.24, s*0.9); ctx.fill();
      ctx.beginPath(); ctx.rect(-s*0.45, -s*0.12, s*0.9, s*0.24); ctx.fill();
      break;
    case "crit_up":
      ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(0, 0, s*0.45, 0, Math.PI*2); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, s*0.25, 0, Math.PI*2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, -s*0.6); ctx.lineTo(0, s*0.6); ctx.moveTo(-s*0.6, 0); ctx.lineTo(s*0.6, 0); ctx.stroke();
      break;
    case "orbit_speed":
      ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, s*0.4, -Math.PI*0.3, Math.PI*1.3); ctx.stroke();
      ctx.beginPath(); const ax2 = Math.cos(Math.PI*1.3)*s*0.4; const ay2 = Math.sin(Math.PI*1.3)*s*0.4;
      ctx.moveTo(ax2, ay2); ctx.lineTo(ax2+s*0.2, ay2-s*0.05); ctx.moveTo(ax2, ay2); ctx.lineTo(ax2+s*0.05, ay2+s*0.2); ctx.stroke();
      break;
    case "bomb_charge":
      ctx.beginPath(); ctx.arc(0, s*0.1, s*0.35, 0, Math.PI*2); ctx.fill();
      ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, -s*0.25); ctx.lineTo(0, -s*0.55); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, -s*0.55, s*0.08, 0, Math.PI*2); ctx.fill();
      break;
    default:
      ctx.beginPath(); ctx.arc(0, 0, s*0.4, 0, Math.PI*2); ctx.fill();
      break;
  }

  ctx.lineCap = "butt";
  ctx.restore();
}

export function drawUpgradeScreen(
  ctx: CanvasRenderingContext2D, w: number, h: number,
  choices: { id: string; name: string; description: string; color: string }[],
  selected: number,
  animTime: number,
) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);

  // Animated overlay fade
  const overlayAlpha = Math.min(0.6, animTime / 0.3 * 0.6);
  ctx.fillStyle = `rgba(0,0,0,${overlayAlpha})`;
  ctx.fillRect(0, 0, w, h);

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  // Title with scale animation
  const titleScale = 1 + Math.max(0, 0.2 * (1 - animTime / 0.3));
  ctx.save();
  ctx.translate(w / 2, h / 2 - 140);
  ctx.scale(titleScale, titleScale);
  ctx.fillStyle = "#ffd700";
  ctx.font = "bold 28px monospace";
  const titleAlpha = Math.min(1, animTime / 0.2);
  ctx.globalAlpha = titleAlpha;
  ctx.fillText("LEVEL UP!", 0, 0);
  ctx.restore();
  ctx.globalAlpha = 1;

  ctx.fillStyle = "#aaa";
  ctx.font = "12px monospace";
  ctx.globalAlpha = Math.min(1, animTime / 0.4);
  ctx.fillText("Press 1, 2, or 3 to choose", w / 2, h / 2 - 108);
  ctx.globalAlpha = 1;

  const cardW = 220;
  const cardH = 160;
  const gap = 20;
  const totalW = choices.length * cardW + (choices.length - 1) * gap;
  const startX = w / 2 - totalW / 2;

  for (let i = 0; i < choices.length; i++) {
    const c = choices[i];
    const isSel = i === selected;
    const isEvolution = c.name.startsWith("EVOLVE:");

    // Card slide-up + fade animation
    const cardDelay = i * 0.08;
    const cardProgress = Math.min(1, Math.max(0, (animTime - cardDelay) / 0.3));
    const eased = 1 - Math.pow(1 - cardProgress, 3); // ease-out cubic
    const slideY = (1 - eased) * 20;
    const cardAlpha = eased;

    if (cardAlpha <= 0) continue;

    const cx = startX + i * (cardW + gap);
    const cy = h / 2 - 50 + slideY;

    ctx.globalAlpha = cardAlpha;

    // Card background
    ctx.fillStyle = isSel ? "rgba(255,255,255,0.12)" : isEvolution ? "rgba(255,215,0,0.08)" : "rgba(255,255,255,0.05)";
    roundRect(ctx, cx, cy, cardW, cardH, 10);
    ctx.fill();

    // Border
    const borderWidth = isEvolution ? 1.5 + Math.sin(animTime * 4) * 0.5 : isSel ? 2 : 1;
    ctx.strokeStyle = isSel ? c.color : isEvolution ? "#ffd700" : "#444";
    ctx.lineWidth = borderWidth;
    roundRect(ctx, cx, cy, cardW, cardH, 10);
    ctx.stroke();

    // Evolution: golden double-border + pulsing corner sparkles
    if (isEvolution) {
      ctx.strokeStyle = "#ffd700";
      ctx.lineWidth = 1;
      ctx.globalAlpha = cardAlpha * 0.5;
      roundRect(ctx, cx - 3, cy - 3, cardW + 6, cardH + 6, 12);
      ctx.stroke();
      ctx.globalAlpha = cardAlpha;

      // Corner sparkles (4 diamonds)
      const sparkleAlpha = 0.4 + Math.sin(animTime * 4) * 0.3;
      ctx.fillStyle = "#ffd700";
      ctx.globalAlpha = cardAlpha * sparkleAlpha;
      const corners = [
        [cx + 6, cy + 6], [cx + cardW - 6, cy + 6],
        [cx + 6, cy + cardH - 6], [cx + cardW - 6, cy + cardH - 6]
      ];
      for (const [dx, dy] of corners) {
        const ds = 4;
        ctx.beginPath();
        ctx.moveTo(dx, dy - ds);
        ctx.lineTo(dx + ds, dy);
        ctx.lineTo(dx, dy + ds);
        ctx.lineTo(dx - ds, dy);
        ctx.closePath();
        ctx.fill();
      }
      ctx.globalAlpha = cardAlpha;
    }

    // Number badge (filled circle, top-left)
    ctx.fillStyle = c.color;
    ctx.beginPath();
    ctx.arc(cx + 18, cy + 18, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#000";
    ctx.font = "bold 14px monospace";
    ctx.fillText(`${i + 1}`, cx + 18, cy + 19);

    // Icon
    const iconCx = cx + cardW / 2;
    const iconCy = cy + 48;
    drawUpgradeIcon(ctx, c.id, iconCx, iconCy, 40, c.color, animTime);

    // Name
    ctx.fillStyle = isEvolution ? "#ffd700" : "#fff";
    ctx.font = "bold 13px monospace";
    ctx.fillText(c.name, cx + cardW / 2, cy + 85);

    // Divider line
    ctx.strokeStyle = isEvolution ? "#ffd700" : "#444";
    ctx.lineWidth = 1;
    ctx.globalAlpha = cardAlpha * 0.4;
    ctx.beginPath();
    ctx.moveTo(cx + 20, cy + 96);
    ctx.lineTo(cx + cardW - 20, cy + 96);
    ctx.stroke();
    ctx.globalAlpha = cardAlpha;

    // Description (word-wrap for longer text)
    ctx.fillStyle = "#aaa";
    ctx.font = "10px monospace";
    const desc = c.description;
    const maxLineW = cardW - 24;
    const words = desc.split(" ");
    let line = "";
    let lineY = cy + 115;
    for (const word of words) {
      const test = line ? line + " " + word : word;
      if (ctx.measureText(test).width > maxLineW && line) {
        ctx.fillText(line, cx + cardW / 2, lineY);
        line = word;
        lineY += 14;
      } else {
        line = test;
      }
    }
    if (line) ctx.fillText(line, cx + cardW / 2, lineY);
  }

  ctx.globalAlpha = 1;
  ctx.textBaseline = "alphabetic";
}

// --- Enemy Projectiles ---

export function drawEnemyProjectiles(ctx: CanvasRenderingContext2D, projectiles: EnemyProjectile[]) {
  for (const p of projectiles) {
    const alpha = Math.min(1, p.life * 2);
    ctx.globalAlpha = alpha;

    // Outer glow
    const glow = ctx.createRadialGradient(p.pos.x, p.pos.y, 0, p.pos.x, p.pos.y, p.radius * 3);
    glow.addColorStop(0, "rgba(255,0,255,0.5)");
    glow.addColorStop(1, "transparent");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(p.pos.x, p.pos.y, p.radius * 3, 0, Math.PI * 2);
    ctx.fill();

    // Core
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.pos.x, p.pos.y, p.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.arc(p.pos.x, p.pos.y, p.radius * 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// --- Floating Damage Text ---

export function drawFloatingTexts(
  ctx: CanvasRenderingContext2D,
  texts: { pos: Vec2; text: string; color: string; life: number; maxLife: number }[]
) {
  for (const ft of texts) {
    const alpha = ft.life / ft.maxLife;
    const scale = 1 + (1 - alpha) * 0.3; // grow slightly as fading
    ctx.globalAlpha = alpha;
    ctx.fillStyle = ft.color;
    ctx.font = `bold ${Math.round(12 * scale)}px monospace`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(ft.text, ft.pos.x, ft.pos.y);

    // White outline for readability
    ctx.strokeStyle = "rgba(0,0,0,0.5)";
    ctx.lineWidth = 2;
    ctx.strokeText(ft.text, ft.pos.x, ft.pos.y);
  }
  ctx.globalAlpha = 1;
  ctx.textBaseline = "alphabetic";
}

// --- Screen Flash (level-up) ---

export function drawScreenFlash(ctx: CanvasRenderingContext2D, w: number, h: number, intensity: number) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = Math.min(intensity * 1.5, 0.6);
  ctx.fillStyle = "#ffd700";
  ctx.fillRect(0, 0, w, h);
  ctx.globalAlpha = 1;
}

// --- Minimap ---

export function drawMinimap(
  ctx: CanvasRenderingContext2D,
  player: { pos: Vec2 },
  enemies: { pos: Vec2; color: string; type: string }[],
  enemyProjectiles: { pos: Vec2 }[],
  canvasW: number, canvasH: number,
) {
  const size = 100;
  const margin = 15;
  const cx = canvasW - margin - size / 2;
  const cy = margin + size / 2;
  const range = 600; // world units shown on minimap

  ctx.setTransform(1, 0, 0, 1, 0, 0);

  // Background
  ctx.globalAlpha = 0.25;
  ctx.fillStyle = "#111";
  ctx.beginPath();
  ctx.arc(cx, cy, size / 2, 0, Math.PI * 2);
  ctx.fill();

  // Border
  ctx.globalAlpha = 0.4;
  ctx.strokeStyle = "#4ecdc4";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, size / 2, 0, Math.PI * 2);
  ctx.stroke();

  // Clip to circle
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, size / 2 - 1, 0, Math.PI * 2);
  ctx.clip();

  // Enemies
  ctx.globalAlpha = 0.7;
  for (const e of enemies) {
    const dx = (e.pos.x - player.pos.x) / range * (size / 2);
    const dy = (e.pos.y - player.pos.y) / range * (size / 2);
    if (dx * dx + dy * dy > (size / 2) * (size / 2)) continue;
    ctx.fillStyle = e.color;
    ctx.beginPath();
    ctx.arc(cx + dx, cy + dy, 2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Enemy projectiles
  ctx.globalAlpha = 0.5;
  ctx.fillStyle = "#ff00ff";
  for (const ep of enemyProjectiles) {
    const dx = (ep.pos.x - player.pos.x) / range * (size / 2);
    const dy = (ep.pos.y - player.pos.y) / range * (size / 2);
    if (dx * dx + dy * dy > (size / 2) * (size / 2)) continue;
    ctx.beginPath();
    ctx.arc(cx + dx, cy + dy, 1.5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();

  // Player dot (center)
  ctx.globalAlpha = 1;
  ctx.fillStyle = "#4ecdc4";
  ctx.beginPath();
  ctx.arc(cx, cy, 3, 0, Math.PI * 2);
  ctx.fill();
}

// --- Health Pickups ---

export function drawHealthPickups(
  ctx: CanvasRenderingContext2D,
  pickups: { pos: Vec2; life: number }[],
  time: number
) {
  for (const hp of pickups) {
    const pulse = 1 + Math.sin(time * 5 + hp.pos.x) * 0.2;
    const r = 5 * pulse;
    const { x, y } = hp.pos;

    // Glow
    const glow = ctx.createRadialGradient(x, y, 0, x, y, r * 3);
    glow.addColorStop(0, "rgba(68,255,136,0.4)");
    glow.addColorStop(1, "transparent");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, r * 3, 0, Math.PI * 2);
    ctx.fill();

    // Core
    ctx.fillStyle = "#44ff88";
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    // Cross
    ctx.fillStyle = "#fff";
    ctx.fillRect(x - r * 0.5, y - r * 0.15, r, r * 0.3);
    ctx.fillRect(x - r * 0.15, y - r * 0.5, r * 0.3, r);
  }
}

// --- Boss Health Bar ---

export function drawBossHealthBar(
  ctx: CanvasRenderingContext2D,
  boss: { hp: number; maxHp: number },
  canvasW: number,
  bossName: string,
) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);

  const barW = Math.min(400, canvasW - 100);
  const barH = 12;
  const x = canvasW / 2 - barW / 2;
  const y = 25;
  const pct = Math.max(0, boss.hp / boss.maxHp);

  // Label
  ctx.fillStyle = "#ffd700";
  ctx.font = "bold 11px monospace";
  ctx.textAlign = "center";
  ctx.fillText(bossName.toUpperCase(), canvasW / 2, y - 8);

  // Background
  ctx.fillStyle = "rgba(0,0,0,0.6)";
  roundRect(ctx, x - 2, y - 2, barW + 4, barH + 4, 4);
  ctx.fill();

  // HP fill
  ctx.fillStyle = "#ffd700";
  roundRect(ctx, x, y, barW * pct, barH, 3);
  ctx.fill();

  // Shine
  ctx.fillStyle = "rgba(255,255,255,0.2)";
  roundRect(ctx, x, y, barW * pct, barH / 2, 3);
  ctx.fill();
}

// --- Boss Warning ---

export function drawBossWarning(
  ctx: CanvasRenderingContext2D,
  w: number, h: number, time: number,
) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const flash = Math.sin(time * 8) > 0 ? 0.8 : 0.3;
  ctx.globalAlpha = flash;
  ctx.fillStyle = "#ff0000";
  ctx.font = "bold 36px monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("WARNING", w / 2, h / 2 - 150);
  ctx.font = "14px monospace";
  ctx.fillStyle = "#ff6666";
  ctx.fillText("Stage Boss approaching...", w / 2, h / 2 - 115);
  ctx.globalAlpha = 1;
  ctx.textBaseline = "alphabetic";
}

// --- Low HP Vignette ---

export function drawVignette(
  ctx: CanvasRenderingContext2D,
  w: number, h: number, hpPct: number,
) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const intensity = (0.35 - hpPct) / 0.35; // 0 at 35% HP, 1 at 0% HP
  const alpha = intensity * 0.5;

  const grad = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.7);
  grad.addColorStop(0, "transparent");
  grad.addColorStop(1, `rgba(180,0,0,${alpha})`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
}

// --- Stage Clear Screen ---

export function drawStageClearScreen(
  ctx: CanvasRenderingContext2D, w: number, h: number,
  stage: number, time: number, bossName: string,
) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);

  // Overlay
  ctx.fillStyle = "rgba(0,0,0,0.7)";
  ctx.fillRect(0, 0, w, h);

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  // Title
  ctx.fillStyle = "#4ecdc4";
  ctx.font = "bold 36px monospace";
  ctx.fillText(`STAGE ${stage} COMPLETE`, w / 2, h / 2 - 40);

  // Boss name
  ctx.fillStyle = "#ffd700";
  ctx.font = "16px monospace";
  ctx.fillText(`${bossName} defeated!`, w / 2, h / 2 + 5);

  // Rewards
  ctx.fillStyle = "#44ff88";
  ctx.font = "14px monospace";
  ctx.fillText("+25% HP restored", w / 2, h / 2 + 35);
  ctx.fillStyle = "#ff4500";
  ctx.fillText("+1 Bomb charge", w / 2, h / 2 + 55);

  // Next stage
  const blink = Math.sin(time * 4) > 0 ? 1 : 0.5;
  ctx.globalAlpha = blink;
  ctx.fillStyle = "#aaa";
  ctx.font = "14px monospace";
  ctx.fillText(`Entering Stage ${stage + 1}...`, w / 2, h / 2 + 85);
  ctx.globalAlpha = 1;

  ctx.textBaseline = "alphabetic";
}

// --- Victory Screen ---

export function drawVictoryScreen(
  ctx: CanvasRenderingContext2D, w: number, h: number,
  player: Player, elapsed: number, time: number,
) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);

  // Overlay
  ctx.fillStyle = "rgba(0,0,0,0.8)";
  ctx.fillRect(0, 0, w, h);

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  // Title
  ctx.fillStyle = "#ffd700";
  ctx.font = "bold 48px monospace";
  ctx.fillText("VICTORY", w / 2, h / 2 - 90);

  // Subtitle
  ctx.fillStyle = "#4ecdc4";
  ctx.font = "18px monospace";
  ctx.fillText("You conquered the Void", w / 2, h / 2 - 45);

  // Stats
  ctx.fillStyle = "#ccc";
  ctx.font = "16px monospace";
  const minutes = Math.floor(elapsed / 60);
  const seconds = Math.floor(elapsed % 60);
  ctx.fillText(`Time: ${minutes}:${seconds.toString().padStart(2, "0")}`, w / 2, h / 2 + 5);
  ctx.fillText(`Kills: ${player.kills}`, w / 2, h / 2 + 30);
  ctx.fillText(`Level: ${player.level}`, w / 2, h / 2 + 55);
  if (player.maxCombo > 0) {
    ctx.fillStyle = "#ffd700";
    ctx.fillText(`Best Combo: ${player.maxCombo}x`, w / 2, h / 2 + 80);
  }

  // Restart prompt
  const blink = Math.sin(time * 3) > 0 ? 1 : 0.3;
  ctx.globalAlpha = blink;
  ctx.fillStyle = "#fff";
  ctx.font = "14px monospace";
  ctx.fillText("Press any key to restart", w / 2, h / 2 + 120);
  ctx.globalAlpha = 1;

  ctx.textBaseline = "alphabetic";
}

// --- Combo Counter ---

export function drawComboCounter(
  ctx: CanvasRenderingContext2D,
  combo: number, comboTimer: number,
  canvasW: number, canvasH: number, time: number,
) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);

  // Color escalation based on combo
  let color: string;
  let label = "";
  if (combo >= 30) { color = "#ff00ff"; label = "UNSTOPPABLE"; }
  else if (combo >= 20) { color = "#ff4444"; label = "RAMPAGE"; }
  else if (combo >= 15) { color = "#ff8c00"; label = "FRENZY"; }
  else if (combo >= 10) { color = "#ffd700"; label = "ON FIRE"; }
  else if (combo >= 5) { color = "#ffff00"; label = "COMBO"; }
  else { color = "#fff"; label = ""; }

  const x = canvasW / 2;
  const y = canvasH - 60;

  // Pulse on high combos
  const pulse = combo >= 10 ? 1 + Math.sin(time * 10) * 0.08 : 1;

  // Combo number
  ctx.globalAlpha = Math.min(1, comboTimer);
  ctx.fillStyle = color;
  ctx.font = `bold ${Math.round(24 * pulse)}px monospace`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(`${combo}x`, x, y);

  // Label
  if (label) {
    ctx.font = `bold ${Math.round(11 * pulse)}px monospace`;
    ctx.fillText(label, x, y - 18);
  }

  // XP multiplier indicator
  const xpMult = 1 + Math.min(Math.floor(combo / 5) * 0.5, 3);
  if (xpMult > 1) {
    ctx.fillStyle = "#4ecdc4";
    ctx.font = "10px monospace";
    ctx.fillText(`XP x${xpMult.toFixed(1)}`, x, y + 16);
  }

  ctx.globalAlpha = 1;
  ctx.textBaseline = "alphabetic";
}

// --- Bomb Charges ---

export function drawBombCharges(
  ctx: CanvasRenderingContext2D,
  charges: number,
  canvasW: number, canvasH: number,
) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);

  const x = 65;
  const y = canvasH - 80;
  const size = 30;

  ctx.fillStyle = "rgba(0,0,0,0.5)";
  ctx.beginPath();
  ctx.arc(x + size / 2, y, size / 2, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = charges > 0 ? "#ff4500" : "#555";
  ctx.lineWidth = charges > 0 ? 2 : 1;
  ctx.beginPath();
  ctx.arc(x + size / 2, y, size / 2, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = charges > 0 ? "#ff4500" : "#666";
  ctx.font = "bold 9px monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("BOMB", x + size / 2, y - 1);
  ctx.fillText(`${charges}`, x + size / 2, y + 9);
  ctx.textBaseline = "alphabetic";

  ctx.fillStyle = "#555";
  ctx.font = "8px monospace";
  ctx.fillText("[Q]", x + size / 2, y + size / 2 + 12);
}

// --- Achievement Notifications ---

export function drawAchievementNotifications(
  ctx: CanvasRenderingContext2D,
  notifications: AchievementNotification[],
  canvasW: number,
) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  for (let i = 0; i < notifications.length; i++) {
    const n = notifications[i];
    const elapsed = n.maxTimer - n.timer;
    const w = 280;
    const h = 60;
    const padding = 10;
    const baseY = 20 + i * (h + 8);

    // Slide animation
    let slideX: number;
    if (elapsed < 0.3) {
      // Slide in
      const t = elapsed / 0.3;
      slideX = canvasW + w - (w + padding) * easeOutCubic(t);
    } else if (n.timer < 0.3) {
      // Slide out
      const t = (0.3 - n.timer) / 0.3;
      slideX = canvasW - w - padding + (w + padding) * easeInCubic(t);
    } else {
      slideX = canvasW - w - padding;
    }

    // Background
    ctx.fillStyle = "rgba(10, 10, 20, 0.9)";
    roundRect(ctx, slideX, baseY, w, h, 8);
    ctx.fill();
    // Gold border
    ctx.strokeStyle = "#ffd700";
    ctx.lineWidth = 2;
    roundRect(ctx, slideX, baseY, w, h, 8);
    ctx.stroke();

    // Icon
    drawAchievementIcon(ctx, n.achievement.icon, slideX + 30, baseY + h / 2, 20, "#ffd700");

    // Text
    ctx.fillStyle = "#ffd700";
    ctx.font = "bold 13px monospace";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(n.achievement.name, slideX + 52, baseY + 20);
    ctx.fillStyle = "#aaa";
    ctx.font = "10px monospace";
    ctx.fillText(n.achievement.description, slideX + 52, baseY + 40);
    ctx.textBaseline = "alphabetic";
  }
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

function easeInCubic(t: number): number {
  return t * t * t;
}

// --- Achievements Panel ---

export function drawAchievementsPanel(
  ctx: CanvasRenderingContext2D,
  canvasW: number, canvasH: number,
  state: AchievementState,
  time: number,
) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = "rgba(0, 0, 10, 0.95)";
  ctx.fillRect(0, 0, canvasW, canvasH);

  const unlockedCount = Object.keys(state.unlocked).length;
  const total = ACHIEVEMENTS.length;

  // Title
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#ffd700";
  ctx.font = "bold 32px monospace";
  ctx.fillText(`ACHIEVEMENTS (${unlockedCount}/${total})`, canvasW / 2, 50);

  // Grid: 3 columns
  const cols = 3;
  const cellW = Math.min(280, (canvasW - 80) / cols);
  const cellH = 70;
  const gridW = cols * cellW;
  const startX = (canvasW - gridW) / 2;
  const startY = 100;

  for (let i = 0; i < ACHIEVEMENTS.length; i++) {
    const ach = ACHIEVEMENTS[i];
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = startX + col * cellW;
    const y = startY + row * (cellH + 8);
    const isUnlocked = !!state.unlocked[ach.id];

    // Card background
    ctx.fillStyle = isUnlocked ? "rgba(40, 40, 20, 0.8)" : "rgba(20, 20, 30, 0.6)";
    roundRect(ctx, x + 4, y, cellW - 8, cellH, 6);
    ctx.fill();
    ctx.strokeStyle = isUnlocked ? "#ffd700" : "#333";
    ctx.lineWidth = 1;
    roundRect(ctx, x + 4, y, cellW - 8, cellH, 6);
    ctx.stroke();

    // Icon
    const iconColor = isUnlocked ? "#ffd700" : "#444";
    drawAchievementIcon(ctx, ach.icon, x + 30, y + cellH / 2, 18, iconColor);

    // Name
    ctx.textAlign = "left";
    ctx.fillStyle = isUnlocked ? "#ffd700" : "#666";
    ctx.font = "bold 11px monospace";
    ctx.fillText(ach.name, x + 48, y + 24);

    // Description
    ctx.fillStyle = isUnlocked ? "#ccc" : "#444";
    ctx.font = "9px monospace";
    ctx.fillText(ach.description, x + 48, y + 44);
  }

  // Footer
  ctx.textAlign = "center";
  ctx.fillStyle = "#555";
  ctx.font = "12px monospace";
  const blink = Math.sin(time * 3) > 0 ? 1 : 0.4;
  ctx.globalAlpha = blink;
  ctx.fillText("Press TAB or ESC to return", canvasW / 2, canvasH - 30);
  ctx.globalAlpha = 1;

  ctx.textBaseline = "alphabetic";
}

// --- Achievement Icons ---

function drawAchievementIcon(
  ctx: CanvasRenderingContext2D,
  icon: AchievementIcon,
  cx: number, cy: number,
  size: number,
  color: string,
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  const s = size / 2;

  switch (icon) {
    case "skull":
      // Simple skull
      ctx.beginPath();
      ctx.arc(0, -s * 0.1, s * 0.55, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#000";
      ctx.beginPath();
      ctx.arc(-s * 0.18, -s * 0.15, s * 0.12, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(s * 0.18, -s * 0.15, s * 0.12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = color;
      ctx.fillRect(-s * 0.2, s * 0.25, s * 0.4, s * 0.2);
      break;
    case "flame":
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.7);
      ctx.quadraticCurveTo(s * 0.5, -s * 0.3, s * 0.4, s * 0.2);
      ctx.quadraticCurveTo(s * 0.2, s * 0.5, 0, s * 0.6);
      ctx.quadraticCurveTo(-s * 0.2, s * 0.5, -s * 0.4, s * 0.2);
      ctx.quadraticCurveTo(-s * 0.5, -s * 0.3, 0, -s * 0.7);
      ctx.fill();
      break;
    case "shield":
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.65);
      ctx.lineTo(s * 0.55, -s * 0.35);
      ctx.lineTo(s * 0.45, s * 0.25);
      ctx.lineTo(0, s * 0.65);
      ctx.lineTo(-s * 0.45, s * 0.25);
      ctx.lineTo(-s * 0.55, -s * 0.35);
      ctx.closePath();
      ctx.fill();
      break;
    case "star":
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
        const dist = i % 2 === 0 ? s * 0.65 : s * 0.3;
        ctx[i === 0 ? "moveTo" : "lineTo"](Math.cos(a) * dist, Math.sin(a) * dist);
      }
      ctx.closePath();
      ctx.fill();
      break;
    case "crown":
      ctx.beginPath();
      ctx.moveTo(-s * 0.55, s * 0.4);
      ctx.lineTo(-s * 0.55, -s * 0.1);
      ctx.lineTo(-s * 0.25, s * 0.15);
      ctx.lineTo(0, -s * 0.5);
      ctx.lineTo(s * 0.25, s * 0.15);
      ctx.lineTo(s * 0.55, -s * 0.1);
      ctx.lineTo(s * 0.55, s * 0.4);
      ctx.closePath();
      ctx.fill();
      break;
    case "bolt":
      ctx.beginPath();
      ctx.moveTo(s * 0.1, -s * 0.65);
      ctx.lineTo(-s * 0.3, s * 0.05);
      ctx.lineTo(s * 0.05, s * 0.05);
      ctx.lineTo(-s * 0.1, s * 0.65);
      ctx.lineTo(s * 0.3, -s * 0.05);
      ctx.lineTo(-s * 0.05, -s * 0.05);
      ctx.closePath();
      ctx.fill();
      break;
    case "clock":
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.55, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -s * 0.35);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(s * 0.25, s * 0.1);
      ctx.stroke();
      break;
    case "diamond":
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.65);
      ctx.lineTo(s * 0.45, -s * 0.1);
      ctx.lineTo(0, s * 0.65);
      ctx.lineTo(-s * 0.45, -s * 0.1);
      ctx.closePath();
      ctx.fill();
      break;
  }

  ctx.restore();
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
