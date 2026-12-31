import { createFlow } from "./flow.js";
import { createRenderer } from "./render.js";
import { createAudio } from "./audio.js";
import { createFx } from "./fx.js";
import { attachInput } from "./input.js";
import { attachStaffPanel } from "./staff.js";
import { loadSettings } from "./settings.js";
import { loadBoard, saveBoard } from "./board.js";
import { SEATS } from "./seats.js";
import { CASTER_URL, askServer, createCaster } from "./caster.js";
import { createBoardLink, startScoreboard } from "./scoreboard.js";

const params = new URLSearchParams(location.search);
const STEPPED = params.has("stepped"); // tests and videos move the clock themselves
const storage = (() => { try { return window.localStorage; } catch { return { getItem: () => null, setItem() {} }; } })();
const canvas = document.getElementById("game");
const live = document.getElementById("live");
const fixed = STEPPED ? [+(params.get("w") || 1280), +(params.get("h") || 720)] : null;
if (params.has("board")) startScoreboard({ canvas, storage, fixed, stepped: STEPPED }); else startGame();

function startGame() {
  const audio = createAudio(), fx = createFx();
  const log = [];
  let clock = 0, sinceFirework = 0;

  const pick = (n) => 1 + Math.floor(Math.random() * n);
  const sfx = (name, v, rate) => { if (STEPPED) log.push([clock, "sfx", name, v ?? 1]); audio.sfx(name, v, rate); };
  const say = (name, important) => { if (STEPPED) log.push([clock, "vo", name, important ? 2 : 1]); audio.say(name, important); };
  const announce = (text) => { live.textContent = text; };

  // a file opened from a USB stick has no address the server could trust, and tests must not spend money
  const canAsk = CASTER_URL && location.protocol.startsWith("http") && (!STEPPED || params.has("caster"));
  const caster = createCaster({ ask: (facts, signal) => askServer(CASTER_URL, facts, signal), enabled: () => Boolean(canAsk) && flow.state.settings.caster, state: () => flow.state, onLine: (line) => announce(flow.state.screen === "results" ? `${live.textContent} ${line}` : line) });

  const flow = createFlow({ settings: loadSettings(storage), board: loadBoard(storage), seed: +(params.get("seed") || Date.now() % 1e6), onEvent });
  const f = flow.state;

  function onEvent(e) {
    fx.on(e); caster.on(e);
    switch (e.type) {
      case "screen":
        fx.clear();
        if (e.screen === "lobby") { say("title", true); announce("Press your button to join."); }
        if (e.screen === "results") results();
        break;
      case "join": sfx("bump", 0.6, 1.3); announce(`${SEATS[e.i].name} joined.`); break;
      case "practice": sfx("dash", 0.2 + 0.4 * e.power, 0.9 + Math.random() * 0.2); break;
      case "count": audio.tone(520, 0.12, 0.2); break;
      case "tick": audio.tone(700, 0.04, 0.08); break;
      case "lock": audio.tone(1040, 0.14, 0.2); break;
      case "round":
        if (e.rush) fx.say("LANTERN RUSH", { dur: 1.1 });
        else {
          const title = e.final && f.settings.rounds > 1 ? "FINAL ROUND" : `ROUND ${e.round}`;
          say(e.final && f.settings.rounds > 1 ? "final" : `round${Math.min(3, e.round)}`, true);
          fx.say(title, { dur: 1.4, sub: e.twist?.name || "", detail: e.twist?.description || "" });
        }
        break;
      case "fight": sfx("gong", 0.8); say("fight", true); fx.say("LIGHT 'EM UP!", { dur: 0.8 }); break;
      case "dash": sfx("dash", 0.25 + 0.14 * e.power, 0.9 + Math.random() * 0.2); break;
      case "bump": sfx("bump", 0.35 + e.force * 0.65, 0.9 + Math.random() * 0.25); break;
      case "splash":
        sfx("splash", 0.9, 0.9 + Math.random() * 0.2);
        if (f.sim.state.mode === "rush" ? e.combo > 2 : e.left > 1) say("out" + pick(4));
        break;
      case "gold": fx.say("GOLDEN LANTERN!", { dur: 0.9, col: "#ffe27a", small: true }); audio.tone(1300, 0.3, 0.2); break;
      case "save": say("save"); break;
      case "shrink": say("shrink", true); if (f.sim.state.mode === "rush") fx.say("10 SECONDS!", { dur: 0.9, small: true }); break;
      case "roundEnd":
        if (e.winner < 0) { say("draw", true); fx.say("DOUBLE SPLASH!", { dur: 1.8, small: true }); break; }
        sfx("cheer", 0.6); fx.fireworks(e.winner, 1); say("win" + e.winner, true);
        fx.say(`${SEATS[e.winner].name.toUpperCase()} SURVIVES  +200`, { dur: 1.8, small: true, col: SEATS[e.winner].col });
        break;
      case "board": saveBoard(storage, e.board); break;
    }
  }
  function results() {
    const s = f.sim.state, w = s.winner;
    sfx("cheer", 0.9); sfx("fireworks", 0.6); fx.fireworks(w, 3); sinceFirework = 0;
    if (s.mode === "showdown") { say("champ" + w, true); announce(`${SEATS[w].name} wins with ${s.players[w].points} points.`); }
    else announce(`${f.name ? `${f.name}: ` : ""}${f.lastScore} points.${f.beatHouse ? ` You beat ${f.settings.houseName}!` : ""}`);
  }

  const view = createRenderer(canvas, { fixed }), link = createBoardLink();
  const staff = attachStaffPanel({ flow, storage, audio, link, onClose: () => { fx.calm = f.settings.calm; } });
  const poll = attachInput(canvas, { press: flow.press, release: flow.release, releaseAll: flow.releaseAll, wake: audio.wake, staff, checkPress: staff.checkPress });
  fx.calm = f.settings.calm || matchMedia("(prefers-reduced-motion: reduce)").matches;
  audio.volume(f.settings.volume);

  function update(dt) {
    clock += dt;
    flow.update(dt); fx.update(dt); link.update(dt, f); caster.update(dt);
    if (f.screen === "results" && f.t < 6 && (sinceFirework += dt) > 1.1) { sinceFirework = 0; fx.fireworks(f.sim.state.winner, 1); sfx("fireworks", 0.35); }
  }
  if (STEPPED) {
    window.__booth = { flow, state: f, fx, log, caster, step(dt = 1 / 30) { update(dt); view.draw(f, fx, clock, caster); }, shot: (q = 0.88) => canvas.toDataURL("image/jpeg", q) };
    view.draw(f, fx, 0);
  } else {
    let last = performance.now();
    const frame = (now) => {
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now;
      poll();
      if (!document.querySelector("dialog[open]")) update(dt);
      view.draw(f, fx, clock, caster); requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
    document.addEventListener("visibilitychange", () => audio.pause(document.hidden));
    // keep a booth screen from going to sleep, where the browser allows it
    const stayAwake = () => navigator.wakeLock?.request("screen").catch(() => {});
    addEventListener("pointerup", stayAwake, { once: true }); addEventListener("keyup", stayAwake, { once: true });
    document.addEventListener("visibilitychange", () => { if (!document.hidden) stayAwake(); });
  }
}
