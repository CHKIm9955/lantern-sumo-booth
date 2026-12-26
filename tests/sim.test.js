import test from "node:test";
import assert from "node:assert/strict";
import { createSim, ranking, STEP } from "../src/sim.js";

function play(sim, control = () => [], limit = 400) {
  const log = [];
  for (let k = 0; k < limit / STEP && !sim.state.done; k++) log.push(...sim.step(control(sim.state)));
  return log;
}

test("the same seed gives the same match", () => {
  const a = createSim({ seed: 42 }), b = createSim({ seed: 42 });
  assert.deepEqual(play(a), play(b));
  assert.deepEqual(a.state, b.state);
});

test("a showdown always ends with a champion, in booth time", () => {
  for (let seed = 1; seed <= 60; seed++) {
    const sim = createSim({ seed, rounds: 3 });
    play(sim);
    assert.ok(sim.state.done, `seed ${seed} finished`);
    assert.ok(sim.state.t < 100, `seed ${seed} took ${sim.state.t.toFixed(1)}s`);
    assert.equal(sim.state.winner, ranking(sim.state.players)[0].i);
  }
});

test("people who never touch a button cannot stall a round", () => {
  const sim = createSim({ seed: 3, humans: [true, true, true, true], rounds: 1 });
  play(sim);
  assert.ok(sim.state.done);
  assert.ok(sim.state.t < 35, `took ${sim.state.t}`);
});

test("a rush lasts exactly its clock and never drops below zero points", () => {
  const sim = createSim({ mode: "rush", humans: [false, true, false, false], seed: 5, rushTime: 30 });
  play(sim);
  assert.ok(sim.state.done);
  assert.equal(sim.state.hero, 1);
  assert.ok(Math.abs(sim.state.t - 31.4) < 0.1, `took ${sim.state.t}`);
  assert.ok(sim.state.players[1].points >= 0);
});

test("score adds up from the events the player saw", () => {
  const sim = createSim({ mode: "rush", humans: [true, false, false, false], seed: 11 });
  let hold = 0;
  const log = play(sim, () => [(hold = (hold + 1) % 90) < 45, false, false, false]);
  let points = 0;
  for (const e of log) if (e.type === "splash") { if (e.by === 0) points += e.points; if (e.i === 0) points = Math.max(0, points - 50); }
  assert.equal(sim.state.players[0].points, points);
  assert.equal(log.at(-1).points, points);
});

test("ties are broken by rounds won, knock-outs, then time survived", () => {
  const p = (i, points, wins, kos, aliveTime) => ({ i, points, wins, kos, aliveTime });
  assert.deepEqual(ranking([p(0, 300, 1, 1, 9), p(1, 300, 1, 1, 12), p(2, 300, 0, 3, 40), p(3, 500, 0, 5, 1)]).map((q) => q.i), [3, 1, 0, 2]);
});

test("no seat has an advantage", () => {
  const wins = [0, 0, 0, 0], matches = 600;
  for (let k = 1; k <= matches; k++) { const sim = createSim({ seed: k * 7919, rounds: 1 }); play(sim); wins[sim.state.winner]++; }
  for (const w of wins) assert.ok(Math.abs(w / matches - 0.25) < 0.06, `wins by seat: ${wins}`);
});
