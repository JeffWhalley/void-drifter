import { type Vec2, vadd, vsub, vscale, vnorm, vdist, randRange } from "./math";
import type { Player } from "./player";

export interface XpOrb {
  pos: Vec2;
  vel: Vec2;
  value: number;
  life: number;
  magnetized: boolean;
}

export function spawnXpOrbs(pos: Vec2, totalXp: number, orbs: XpOrb[]) {
  const count = Math.min(5, Math.ceil(totalXp / 2));
  const per = totalXp / count;
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = randRange(40, 100);
    orbs.push({
      pos: { ...pos },
      vel: { x: Math.cos(angle) * speed, y: Math.sin(angle) * speed },
      value: Math.ceil(per),
      life: 15,
      magnetized: false,
    });
  }
}

export function updateXpOrbs(orbs: XpOrb[], player: Player, dt: number): number {
  let xpGained = 0;

  for (let i = orbs.length - 1; i >= 0; i--) {
    const orb = orbs[i];
    orb.life -= dt;
    if (orb.life <= 0) { orbs.splice(i, 1); continue; }

    const dist = vdist(orb.pos, player.pos);

    // Magnet pull
    if (dist < player.pickupRadius || orb.magnetized) {
      orb.magnetized = true;
      const dir = vnorm(vsub(player.pos, orb.pos));
      const pullSpeed = Math.max(200, 400 + (player.pickupRadius - dist) * 3);
      orb.vel = vscale(dir, pullSpeed);
    } else {
      // Friction
      orb.vel = vscale(orb.vel, Math.pow(0.05, dt));
    }

    orb.pos = vadd(orb.pos, vscale(orb.vel, dt));

    // Pickup
    if (dist < 18) {
      xpGained += orb.value;
      orbs.splice(i, 1);
    }
  }

  return xpGained;
}
