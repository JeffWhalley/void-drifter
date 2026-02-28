const keys = new Set<string>();

export function initInput() {
  window.addEventListener("keydown", (e) => {
    keys.add(e.code);
    // Prevent scrolling with arrow keys / space
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space", "Tab"].includes(e.code)) {
      e.preventDefault();
    }
  });
  window.addEventListener("keyup", (e) => keys.delete(e.code));
  window.addEventListener("blur", () => keys.clear());
}

export function isDown(code: string): boolean {
  return keys.has(code);
}

export function anyKey(): boolean {
  return keys.size > 0;
}

export function getThrustInput(): { x: number; y: number } {
  let x = 0;
  let y = 0;
  if (isDown("KeyW") || isDown("ArrowUp")) y -= 1;
  if (isDown("KeyS") || isDown("ArrowDown")) y += 1;
  if (isDown("KeyA") || isDown("ArrowLeft")) x -= 1;
  if (isDown("KeyD") || isDown("ArrowRight")) x += 1;
  // Normalize diagonal
  const len = Math.sqrt(x * x + y * y);
  if (len > 0) { x /= len; y /= len; }
  return { x, y };
}
