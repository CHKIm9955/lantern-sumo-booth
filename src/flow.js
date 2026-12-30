// The booth loop: attract -> lobby -> match -> results -> board -> attract.
// Solo players are given a name. Staff can switch on typed initials, which adds a screen before the board.
// Nobody has to stand by: every screen moves on by itself. Like sim.js it knows nothing about the DOM.
import { createSim, STEP, SPIN, CHARGE_TIME, aimOf } from "./sim.js";
import { addEntry, placeFor, cleanInitials, dayKey, topOfDay } from "./board.js";
import { createRng } from "./rng.js";
import { lanternName } from "./names.js";

export const LOBBY_TIME = 7;
export const RESULT_TIME = 9;
export const BOARD_TIME = 6;
export const INITIALS_TIME = 20;
const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const SPIN_RATE = 7;       // letters per second while the button is held
const LOCK_AFTER = 0.9;    // let go this long and the letter is chosen
const STUCK_AFTER = 8;     // something is resting on a button: ignore it until it is released

export function createFlow({ settings, board = [], seed = 1, now = () => Date.now(), onEvent = () => {} }) {
  let n = seed;
  const f = {
    settings, board, screen: "attract", t: 0, joined: [false, false, false, false], held: [false, false, false, false], heldFor: [0, 0, 0, 0],
    countdown: 0, sim: null, place: 0, newEntry: null, beatHouse: false, initials: null, lastScore: 0, lastAim: null, name: "", seat: -1,
    practice: [0, 1, 2, 3].map(() => ({ ang: 0, t: 9, power: 0 })), // the lobby lets people try the button before it counts
  };
  let carry = 0;
  const names = createRng(seed + 77);
  const emit = (type, data = {}) => onEvent({ type, ...data });
  const newSim = (o) => createSim({ seed: n++, rounds: f.settings.rounds, rushTime: f.settings.rushTime, skill: f.settings.skill, twists: f.settings.twists, ...o });

  function go(screen) { f.screen = screen; f.t = 0; emit("screen", { screen }); }
  function attract() { f.joined.fill(false); f.sim = newSim({ humans: [] }); f.newEntry = null; go("attract"); }
  function lobby(i) { f.joined.fill(false); f.sim = null; f.countdown = LOBBY_TIME; f.practice.forEach((p, k) => { p.ang = k % 2 ? 2 : 1; p.t = 9; p.power = 0; }); go("lobby"); join(i); }
  function join(i) {
    if (f.joined[i]) return;
    f.joined[i] = true; emit("join", { i });
    const all = f.joined.every(Boolean);
    f.countdown = all ? Math.min(f.countdown, 3) : Math.max(f.countdown, 5);
  }
  function startMatch() {
    const people = f.joined.filter(Boolean).length;
    f.sim = newSim({ mode: people === 1 ? "rush" : "showdown", humans: [...f.joined] });
    f.beatHouse = false; f.place = 0; f.held.fill(false); f.heldFor.fill(0); carry = 0; go("match");
  }
  const typing = () => f.settings.initials && f.sim.state.mode === "rush" && f.place > 0;
  function finish() {
    const s = f.sim.state;
    if (s.mode === "rush") {
      f.seat = s.hero; f.lastScore = s.players[s.hero].points;
      f.place = placeFor(f.board, f.lastScore, now()); f.beatHouse = f.lastScore > f.settings.houseScore;
      f.lastAim = aimOf(s.players[s.hero]); f.name = "";
      // a score of zero is almost always someone who walked away
      if (f.lastScore > 0 && !typing()) record(lanternName(names, new Set(f.board.filter((e) => dayKey(e.time) === dayKey(now())).map((e) => e.name))));
    }
    go("results");
  }
  function afterResults() {
    if (typing()) { f.initials = { letters: [0, 0, 0], at: 0, idle: 0, spin: 0, touched: false }; f.heldFor.fill(0); go("initials"); }
    else if (f.sim.state.mode === "rush" && topOfDay(f.board, now()).length) go("board");
    else attract();
  }
  function record(name) {
    f.name = name; f.board = addEntry(f.board, { name, score: f.lastScore, aim: f.lastAim, time: now() });
    f.newEntry = f.board[f.board.length - 1]; emit("board", { board: f.board });
  }
  function saveInitials() { record(cleanInitials(f.initials.letters.map((k) => LETTERS[k]).join(""))); f.initials = null; go("board"); }
  function initialsStep(dt) {
    const v = f.initials;
    if (f.held[f.seat]) {
      v.touched = true; v.idle = 0; v.spin += dt * SPIN_RATE;
      // the first letter moves at once, so a quick tap is one step
      while (v.spin >= 1) { v.spin -= 1; v.letters[v.at] = (v.letters[v.at] + 1) % 26; emit("tick"); }
    } else if (v.touched) {
      v.idle += dt;
      if (v.idle >= LOCK_AFTER) { v.at++; v.idle = 0; v.spin = 0; v.touched = false; emit("lock"); if (v.at > 2) return saveInitials(); }
    }
    if (f.t > INITIALS_TIME) saveInitials();
  }

  attract();
  return {
    state: f,
    press(i) {
      if (f.held[i]) return;
      f.held[i] = true; f.heldFor[i] = 0;
      if (f.screen === "attract" || (f.screen === "board" && f.t > 0.8)) lobby(i);
      else if (f.screen === "lobby") join(i);
      else if (f.screen === "results" && f.t > 2.5) { if (typing()) afterResults(); else lobby(i); }
      else if (f.screen === "initials" && i === f.seat) f.initials.spin = f.initials.spin + 1;
    },
    release(i) {
      if (f.screen === "lobby" && f.held[i] && f.joined[i]) { f.practice[i].t = 0; f.practice[i].power = Math.min(1, f.heldFor[i] / CHARGE_TIME); emit("practice", { i, power: f.practice[i].power }); }
      f.held[i] = false; f.heldFor[i] = 0; if (f.initials && i === f.seat) f.initials.spin = 0;
    },
    releaseAll() { f.held.fill(false); f.heldFor.fill(0); },
    home: attract,
    update(dt) {
      f.t += dt;
      for (let i = 0; i < 4; i++) if (f.held[i]) f.heldFor[i] += dt;
      if (f.screen === "lobby") {
        f.practice.forEach((p, i) => { p.t += dt; if (!f.held[i] && p.t > 0.5) p.ang += (i === 1 || i === 2 ? -SPIN : SPIN) * dt; });
        const before = Math.ceil(f.countdown); f.countdown -= dt;
        if (Math.ceil(f.countdown) !== before && f.countdown > 0 && f.countdown < 3) emit("count");
        if (f.countdown <= 0) startMatch();
      } else if (f.screen === "results") { if (f.t > (typing() ? 5 : RESULT_TIME)) afterResults(); }
      else if (f.screen === "initials") initialsStep(dt);
      else if (f.screen === "board" && f.t > BOARD_TIME) attract();
      if (f.sim && (f.screen === "match" || f.screen === "attract")) {
        const live = f.screen === "match";
        const held = live ? f.held.map((h, i) => h && f.heldFor[i] < STUCK_AFTER) : [];
        carry = Math.min(carry + dt, 0.1);
        while (carry >= STEP) {
          carry -= STEP;
          for (const e of f.sim.step(held)) emit(live ? e.type : "demo:" + e.type, e.type ? { ...e, type: live ? e.type : "demo:" + e.type } : {});
          if (f.sim.state.done) { if (live) finish(); else f.sim = newSim({ humans: [] }); break; }
        }
      }
    },
  };
}
