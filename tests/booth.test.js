import test from "node:test";
import assert from "node:assert/strict";
import { createFlow } from "../src/flow.js";
import { attachStaffPanel } from "../src/staff.js";
import { DEFAULTS, cleanSettings, loadSettings } from "../src/settings.js";
import { addEntry, cleanInitials, loadBoard, placeFor, playsToday, saveBoard, sharpestOfDay, toCsv, topOfDay } from "../src/board.js";
import { lanternName, NAME_COUNT } from "../src/names.js";
import { createRng } from "../src/rng.js";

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

test("a solo score gets a lantern name and lands on the board without any typing", () => {
  const { flow, s, log } = make();
  flow.press(0); flow.release(0); until(flow, "match", 12);
  s.sim.state.players[0].points = 2000;
  until(flow, "results", 60);
  assert.equal(s.place, 1); assert.match(s.name, /^[A-Z]+ [A-Z]+$/);
  assert.equal(s.board.length, 1); assert.equal(s.board[0].name, s.name); assert.equal(s.board[0].score, s.lastScore);
  assert.equal(log.filter((e) => e.type === "board").length, 1);
  until(flow, "board", 12); until(flow, "attract", 12);
});

test("names are never handed out twice in a day, even past the last one", () => {
  const rnd = createRng(9), taken = new Set();
  for (let k = 0; k < NAME_COUNT + 40; k++) { const n = lanternName(rnd, taken); assert.ok(!taken.has(n), n); taken.add(n); }
});

test("the button can be tried in the lobby, and the try does not follow anyone into the match", () => {
  const { flow, s, log } = make();
  flow.press(1); run(flow, 0.6); flow.release(1);
  const e = log.find((x) => x.type === "practice");
  assert.equal(e.i, 1); assert.ok(e.power > 0.6 && e.power < 0.8);
  until(flow, "match", 12);
  assert.equal(s.sim.state.players[1].shots, 0); assert.equal(s.held[1], false);
});

test("a button held to join does not turn into a match shot", () => {
  const { flow, s } = make();
  flow.press(0); [1, 2, 3].forEach((i) => { flow.press(i); flow.release(i); });
  until(flow, "match", 12);
  run(flow, 2.5);
  assert.equal(s.sim.state.players[0].shots, 0);
});

test("from the first press to the demo, a whole solo turn stays under 75 seconds", () => {
  const { flow, s } = make(); let t = 0;
  flow.press(0); flow.release(0);
  while (s.screen !== "attract" && t < 200) { flow.update(1 / 60); t += 1 / 60; if (s.screen === "match" && s.t < 5) s.sim.state.players[0].points = 50; }
  assert.ok(t < 75, `took ${t.toFixed(1)}`);
});

test("when staff ask for initials, the same button types them", () => {
  const { flow, s, log } = make({ settings: { ...DEFAULTS, initials: true } });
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
  assert.deepEqual(topOfDay(b, DAY).map((e) => e.name), ["ANN", "BO"]);
  assert.equal(placeFor(b, 500, DAY), 3); assert.equal(placeFor(b, 501, DAY), 1); assert.equal(placeFor(b, 0, DAY), 0);
  assert.deepEqual(topOfDay(b, DAY + 86400000), []);
  assert.match(toCsv(b), /^name,score,aim,time\nANN,500,,/);
});

test("board: the second screen counts today and finds the sharpest aim", () => {
  let b = addEntry([], { name: "OLD", score: 9, aim: 99, time: DAY - 86400000 });
  b = addEntry(b, { name: "A", score: 500, aim: 70, time: DAY }); b = addEntry(b, { name: "B", score: 100, aim: 85, time: DAY }); b = addEntry(b, { name: "C", score: 900, time: DAY });
  assert.equal(playsToday(b, DAY), 3); assert.equal(sharpestOfDay(b, DAY).name, "B"); assert.equal(sharpestOfDay([], DAY), null);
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

test("staff are told when clearing the board cannot be saved", () => {
  const fields = Object.fromEntries(["eventName", "rounds", "rushTime", "skill", "volume", "calm", "houseName", "houseScore", "initials"].map((n) => [n, { type: n === "calm" || n === "initials" ? "checkbox" : "text", value: "", checked: false }]));
  const form = { elements: fields }, note = { textContent: "" }, reset = { textContent: "" };
  const box = { open: false, querySelector: () => form, addEventListener: (event, fn) => { if (event === "close") box.close = fn; }, showModal() { box.open = true; } };
  const elements = { staff: box, "staff-note": note, reset, "use-last": {}, full: {}, second: {}, csv: {} };
  const previous = globalThis.document;
  globalThis.document = { getElementById: (id) => elements[id] };
  try {
    const flow = { state: { settings: { ...DEFAULTS }, board: [{ name: "OLD", score: 10, time: DAY }] }, releaseAll() {}, home() {} };
    const open = attachStaffPanel({ flow, storage: { setItem() { throw new Error("full"); } }, audio: { volume() {} }, link: { open: () => true }, onClose() {} });
    open(); reset.onclick(); reset.onclick();
    assert.deepEqual(flow.state.board, []);
    assert.match(note.textContent, /not saving/i);
  } finally { globalThis.document = previous; }
});
