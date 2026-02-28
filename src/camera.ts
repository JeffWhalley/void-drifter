import { type Vec2, vlerp } from "./math";

export interface Camera {
  pos: Vec2;
  shake: number;
  shakeX: number;
  shakeY: number;
}

export function createCamera(): Camera {
  return { pos: { x: 0, y: 0 }, shake: 0, shakeX: 0, shakeY: 0 };
}

export function updateCamera(cam: Camera, target: Vec2, dt: number) {
  cam.pos = vlerp(cam.pos, target, 1 - Math.pow(0.001, dt));

  if (cam.shake > 0) {
    cam.shake *= Math.pow(0.005, dt); // faster decay — shake dissipates quickly
    cam.shakeX = (Math.random() - 0.5) * cam.shake * 2;
    cam.shakeY = (Math.random() - 0.5) * cam.shake * 2;
    if (cam.shake < 0.2) cam.shake = 0;
  } else {
    cam.shakeX = 0;
    cam.shakeY = 0;
  }
}

export function addShake(cam: Camera, amount: number) {
  cam.shake = Math.min(cam.shake + amount, 10); // lower cap prevents seizure-level shake
}

export function applyCamera(ctx: CanvasRenderingContext2D, cam: Camera, canvasW: number, canvasH: number) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.translate(
    Math.round(canvasW / 2 - cam.pos.x + cam.shakeX),
    Math.round(canvasH / 2 - cam.pos.y + cam.shakeY)
  );
}
