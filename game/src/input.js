// Keyboard and mouse flight controls. Mouse position steers like a yoke
// while held; arrow keys and WASD always work.

export function createInput(canvas, hooks) {
  const keys = new Set();
  const input = { keys, mouseX: 0, mouseY: 0, mouseHeld: false, usingMouse: false };

  addEventListener("keydown", (e) => {
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) e.preventDefault();
    if (!e.repeat) hooks.onKey(e.code);
    keys.add(e.code);
  });
  addEventListener("keyup", (e) => keys.delete(e.code));
  addEventListener("blur", () => keys.clear());

  canvas.addEventListener("pointerdown", (e) => {
    input.mouseHeld = true;
    input.usingMouse = true;
    updateMouse(e);
    hooks.onPointer();
  });
  addEventListener("pointerup", () => { input.mouseHeld = false; });
  addEventListener("pointermove", (e) => { if (input.mouseHeld) updateMouse(e); });
  canvas.addEventListener("wheel", (e) => {
    e.preventDefault();
    hooks.onWheel(e.deltaY < 0 ? 1 : -1);
  }, { passive: false });

  function updateMouse(e) {
    input.mouseX = (e.clientX / innerWidth) * 2 - 1;
    input.mouseY = (e.clientY / innerHeight) * 2 - 1;
  }
  return input;
}

export function readControls(input) {
  const k = input.keys;
  let pitch = 0, roll = 0, yaw = 0, throttle = 0;
  if (k.has("ArrowUp") || k.has("KeyW")) pitch += 1;
  if (k.has("ArrowDown") || k.has("KeyS")) pitch -= 1;
  if (k.has("ArrowLeft") || k.has("KeyA")) roll -= 1;
  if (k.has("ArrowRight") || k.has("KeyD")) roll += 1;
  if (k.has("KeyQ")) yaw -= 1;
  if (k.has("KeyE")) yaw += 1;
  if (k.has("ShiftLeft") || k.has("ShiftRight") || k.has("Equal")) throttle += 1;
  if (k.has("ControlLeft") || k.has("ControlRight") || k.has("Minus")) throttle -= 1;
  if (input.mouseHeld) {
    roll += Math.max(-1, Math.min(1, input.mouseX * 1.6));
    pitch += Math.max(-1, Math.min(1, -input.mouseY * 1.4));
  }
  return {
    pitch: Math.max(-1, Math.min(1, pitch)),
    roll: Math.max(-1, Math.min(1, roll)),
    yaw,
    throttle,
    brake: k.has("KeyB") || k.has("Space"),
  };
}
