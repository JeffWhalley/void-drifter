import { initInput } from "./input";
import { createGameState, updateGame, renderGame } from "./game";

const canvas = document.getElementById("game") as HTMLCanvasElement;
const ctx = canvas.getContext("2d")!;

function resize() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}
window.addEventListener("resize", resize);
resize();

initInput();

const gs = createGameState();

const FIXED_DT = 1 / 60;
let accumulator = 0;
let lastTime = 0;

function loop(time: number) {
  const rawDt = lastTime ? (time - lastTime) / 1000 : FIXED_DT;
  lastTime = time;

  // Cap to prevent spiral of death
  accumulator += Math.min(rawDt, 0.1);

  while (accumulator >= FIXED_DT) {
    updateGame(gs, FIXED_DT);
    accumulator -= FIXED_DT;
  }

  renderGame(gs, ctx, canvas.width, canvas.height);
  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
