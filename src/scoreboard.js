// The second screen: today's board on its own monitor. It is the same file opened with ?board, and it needs no network.
// Scores come from this browser's storage. The game window also sends the score of whoever is playing right now.
import { createRenderer } from "./render.js";
import { createFx } from "./fx.js";
import { loadSettings } from "./settings.js";
import { loadBoard } from "./board.js";

export const BOARD_WINDOW = "lantern-sumo-board";
const TAG = "lantern-sumo";

/** Called by the game window. Returns false when the browser blocked the new window. */
export function createBoardLink() {
  let win = null, wait = 0;
  const isOpen = () => !!win && !win.closed;
  return {
    isOpen,
    open() { if (isOpen()) return true; win = window.open(`${location.href.split(/[?#]/)[0]}?board`, BOARD_WINDOW, "popup,width=1280,height=720"); return !!win; },
    /** Sends the whole picture four times a second, so a board window that was closed and reopened is right again at once. */
    update(dt, f) {
      if (!win || win.closed || (wait -= dt) > 0) return;
      wait = 0.25;
      const s = f.screen === "match" && f.sim.state.mode === "rush" ? f.sim.state : null;
      win.postMessage({ tag: TAG, board: f.board, settings: f.settings, playing: s && { seat: s.hero, points: s.players[s.hero].points, timeLeft: s.timeLeft } }, "*");
    },
  };
}

export function startScoreboard({ canvas, storage, fixed = null, stepped = false }) {
  const view = createRenderer(canvas, { fixed }), fx = createFx();
  const f = { screen: "scoreboard", settings: loadSettings(storage), board: loadBoard(storage), playing: null };
  let clock = 0, sinceRead = 0, heard = -99;
  document.title = "Lantern Sumo: today's board";
  document.getElementById("live").remove();
  addEventListener("message", (e) => {
    if (!window.opener || e.source !== window.opener || e.data?.tag !== TAG) return;
    f.board = e.data.board; f.settings = e.data.settings; f.playing = e.data.playing; heard = clock;
  });
  canvas.addEventListener("dblclick", () => { (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {}); });
  function update(dt) {
    clock += dt;
    if (clock - heard < 2) return;
    // the game window was reloaded or closed: read what it saved
    f.playing = null;
    if ((sinceRead += dt) > 1) { sinceRead = 0; f.board = loadBoard(storage); f.settings = loadSettings(storage); }
  }
  if (stepped) { window.__board = { state: f, step(dt) { update(dt); view.draw(f, fx, clock); } }; view.draw(f, fx, 0); return; }
  let last = performance.now();
  const frame = (now) => { update(Math.min(1, Math.max(0, (now - last) / 1000))); last = now; view.draw(f, fx, clock); requestAnimationFrame(frame); };
  requestAnimationFrame(frame);
}
