// Keyboard, touch, arcade buttons and gamepads all end up as press(seat) and release(seat).
import { SEATS } from "./seats.js";

function touchSeat(x, y, width, height) {
  return (x < width / 2 ? 0 : 1) + (y < height / 2 ? 0 : 2);
}

export function attachInput(canvas, { press, release, releaseAll, wake, staff, checkPress }) {
  const seatOf = (e) => SEATS.findIndex((s) => s.code === e.code);
  const open = () => document.querySelector("dialog[open]");
  addEventListener("pointerdown", (e) => {
    const panel = open();
    if (!panel) return;
    const { left, right, top, bottom } = panel.getBoundingClientRect();
    if (e.clientX >= left && e.clientX <= right && e.clientY >= top && e.clientY <= bottom) return;
    const i = touchSeat(e.clientX, e.clientY, innerWidth, innerHeight);
    if (!checkPress?.(i)) return;
    e.preventDefault(); e.stopImmediatePropagation();
  }, true);
  addEventListener("keydown", (e) => {
    if (e.code === "F2") { e.preventDefault(); staff(); return; }
    if (open()) {
      const i = seatOf(e), active = document.activeElement;
      const typing = active?.tagName === "TEXTAREA" || active?.isContentEditable || active?.tagName === "INPUT" && ["text", "number"].includes(active.type);
      if (i >= 0 && !typing && !e.ctrlKey && !e.metaKey && !e.altKey && checkPress?.(i)) e.preventDefault();
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const i = seatOf(e);
    if (i < 0) return;
    e.preventDefault();
    if (e.repeat) return;
    wake(); press(i);
  });
  addEventListener("keyup", (e) => { const i = seatOf(e); if (i >= 0) release(i); });
  addEventListener("blur", releaseAll);
  document.addEventListener("visibilitychange", () => { if (document.hidden) releaseAll(); });

  // touch: the screen is split in four, one corner each. Two fingers in one corner count as one.
  const fingers = new Map();
  let staffTimer = 0;
  canvas.addEventListener("pointerdown", (e) => {
    wake();
    // staff: hold the top middle of the screen for three seconds
    if (e.clientY < 60 && Math.abs(e.clientX - innerWidth / 2) < 90) { staffTimer = setTimeout(staff, 3000); return; }
    const i = touchSeat(e.clientX, e.clientY, innerWidth, innerHeight);
    fingers.set(e.pointerId, i); press(i);
  });
  const lift = (e) => {
    clearTimeout(staffTimer);
    const i = fingers.get(e.pointerId);
    if (i === undefined) return;
    fingers.delete(e.pointerId);
    if (![...fingers.values()].includes(i)) release(i);
  };
  addEventListener("pointerup", lift); addEventListener("pointercancel", lift);
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());

  // gamepads: any face or shoulder button on pad 1-4 plays seat 1-4
  const down = [false, false, false, false];
  return function pollGamepads() {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (let i = 0; i < 4; i++) {
      const pad = pads[i], now = !!pad && pad.connected && pad.buttons.slice(0, 8).some((b) => b.pressed);
      if (now === down[i]) continue;
      down[i] = now;
      if (now) { if (open()) checkPress?.(i); else press(i); } else release(i);
    }
  };
}
