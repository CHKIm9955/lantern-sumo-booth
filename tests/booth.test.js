import test from "node:test";
import assert from "node:assert/strict";
import { createFlow } from "../src/flow.js";
import { DEFAULTS, cleanSettings, loadSettings } from "../src/settings.js";
import { addEntry, cleanInitials, loadBoard, placeFor, saveBoard, toCsv, topOfDay } from "../src/board.js";

const DAY = new Date(2027, 0, 12, 14).getTime();
const make = (o = {}) => { const log = []; const flow = createFlow({ settings: { ...DEFAULTS }, now: () => DAY, onEvent: (e) => log.push(e), ...o }); return { flow, log, s: flow.state }; };
const run = (flow, seconds, each) => { for (let k = 0; k < seconds * 60; k++) { each?.(); flow.update(1 / 60); } };
const until = (flow, screen, max = 300, each) => { for (let k = 0; k < max * 60 && flow.state.screen !== screen; k++) { each?.(); flow.update(1 / 60); } assert.equal(flow.state.screen, screen); };

test("one press opens the lobby, and one person gets a rush", () => {
  const { flow, s } = make();
  run(flow, 2); assert.equal(s.screen, "attract");
  flow.press(2); assert.equal(s.screen, "lobby"); assert.deepEqual(s.joined, [false, false, true, false]);
  flow.release(2);
  until(flow, "match", 12);
  assert.equal(s.sim.state.mode, "rush"); assert.equal(s.sim.state.hero, 2);
});

test("two people get a showdown, and four people do not have to wait", () => {
  const { flow, s } = make();
  flow.press(0); flow.press(3); until(flow, "match", 12);
  assert.equal(s.sim.state.mode, "showdown");
  const four = make(); [0, 1, 2, 3].forEach((i) => four.flow.press(i));
  assert.ok(four.s.countdown <= 3);
});

test("a player who walks away never leaves the booth stuck", () => {
  for (const seats of [[1], [0, 1], [0, 1, 2, 3]]) {
    const { flow } = make();
    seats.forEach((i) => { flow.press(i); flow.release(i); });
    until(flow, "match", 12); until(flow, "attract", 180);
  }
});

test("a bag resting on a button does not freeze the booth either", () => {
  const { flow } = make(); flow.press(1); until(flow, "match", 12); until(flow, "attract", 180);
});

test("a good score asks for initials with the same button and lands on the board", () => {
  const { flow, s, log } = make();
  flow.press(0); flow.release(0); until(flow, "match", 12);
  s.sim.state.players[0].points = 2000; let k = 0;
  until(flow, "results", 60, () => { if (++k % 40 === 0) flow.press(0); if (k % 40 === 20) flow.release(0); });
  flow.release(0);
  assert.equal(s.place, 1);
  until(flow, "initials", 10);
  for (let letter = 0; letter < 3; letter++) { for (let tap = 0; tap <= letter; tap++) { flow.press(0); run(flow, 0.05); flow.release(0); run(flow, 0.1); } run(flow, 1); }
  assert.equal(s.screen, "board");
  assert.equal(s.board[0].name, "BCD");
  assert.ok(log.some((e) => e.type === "board"));
});

test("board: ties keep the first person on top, and a new day starts empty", () => {
  let b = addEntry([], { name: "ann", score: 500, time: DAY });
  b = addEntry(b, { name: "bo", score: 500, time: DAY + 1000 });
  assert.deepEqual(topOfDay(b, DAY).map((e) => e.name), ["ANN", "BOA"]);
  assert.equal(placeFor(b, 500, DAY), 3); assert.equal(placeFor(b, 501, DAY), 1); assert.equal(placeFor(b, 0, DAY), 0);
  assert.deepEqual(topOfDay(b, DAY + 86400000), []);
  assert.match(toCsv(b), /^name,score,time\nANN,500,/);
});

test("rude initials are swapped, and broken storage is survived", () => {
  assert.equal(cleanInitials("ass"), "FUN"); assert.equal(cleanInitials("a1!"), "AAA");
  const bad = { getItem: () => "{oops", setItem: () => { throw new Error("full"); } };
  assert.deepEqual(loadBoard(bad), []); assert.equal(saveBoard(bad, []), false); assert.deepEqual(loadSettings(bad), { ...DEFAULTS });
});

test("staff settings are kept inside safe limits", () => {
  const v = cleanSettings({ rounds: 99, rushTime: "3", houseScore: "abc", eventName: "  ", volume: -1 });
  assert.equal(v.rounds, 5); assert.equal(v.rushTime, 20); assert.equal(v.houseScore, DEFAULTS.houseScore); assert.equal(v.eventName, DEFAULTS.eventName); assert.equal(v.volume, 0);
});
