// Keyboard and touch input merged into one steering state.
export function makeInput(canvas) {
  const keys = new Set();
  const state = { steer: 0, throttle: 0, drift: false, itemPressed: false, pausePressed: false };
  const touch = { steer: 0, throttle: 0, drift: false };

  window.addEventListener("keydown", (event) => {
    const key = event.key.toLowerCase();
    if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)) event.preventDefault();
    if (key === " " && !keys.has(" ")) state.itemPressed = true;
    if (key === "p" && !keys.has("p")) state.pausePressed = true;
    keys.add(key);
  });
  window.addEventListener("keyup", (event) => keys.delete(event.key.toLowerCase()));

  // Touch halves: left/right steer, top half gas, two-finger drift.
  canvas.addEventListener("touchstart", (event) => {
    event.preventDefault();
    const rect = canvas.getBoundingClientRect();
    for (const t of event.changedTouches) {
      const x = (t.clientX - rect.left) / rect.width;
      const y = (t.clientY - rect.top) / rect.height;
      if (x < 0.3) touch.steer = -1;
      else if (x > 0.7) touch.steer = 1;
      else if (y > 0.75) state.itemPressed = true;
      touch.throttle = 1;
      touch.drift = event.touches.length > 1;
    }
  }, { passive: false });
  canvas.addEventListener("touchend", (event) => {
    if (event.touches.length === 0) {
      touch.steer = 0;
      touch.throttle = 0;
      touch.drift = false;
    }
  });

  return {
    read() {
      const left = keys.has("a") || keys.has("arrowleft");
      const right = keys.has("d") || keys.has("arrowright");
      const up = keys.has("w") || keys.has("arrowup");
      const down = keys.has("s") || keys.has("arrowdown");
      state.steer = (right ? 1 : 0) - (left ? 1 : 0) || touch.steer;
      state.throttle = (up ? 1 : 0) - (down ? 1 : 0) || touch.throttle;
      state.drift = keys.has("shift") || keys.has("x") || touch.drift;
      return state;
    },
    consumeItem() {
      const pressed = state.itemPressed;
      state.itemPressed = false;
      return pressed;
    },
    consumePause() {
      const pressed = state.pausePressed;
      state.pausePressed = false;
      return pressed;
    },
  };
}
