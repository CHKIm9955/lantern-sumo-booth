import test from "node:test";
import assert from "node:assert/strict";
import { createSim, ranking, targetOf, aimOf, STEP } from "../src/sim.js";
import { createRng } from "../src/rng.js";

function play(sim, control = () => [], limit = 400) {
  const log = [];
  for (let k = 0; k < limit / STEP && !sim.state.done; k++) log.push(...sim.step(control(sim.state)));
  return log;
}

const TWIST_TYPES = ["wind", "smallRing", "heavyHit"];
function collectTwistFalls(humans, controlFor, player = null) {
  const falls = Object.fromEntries(TWIST_TYPES.map((type) => [type, { total: 0, alone: 0 }]));
  for (let seed = 1; seed <= 10000 && TWIST_TYPES.some((type) => falls[type].total < 300); seed++) {
    const sim = createSim({ seed, humans, rounds: 3, twists: true }), control = controlFor(seed);
    for (let k = 0; k < 400 / STEP && !sim.state.done; k++) {
      for (const e of sim.step(control(sim.state))) {
        if (e.type !== "splash" || !sim.state.twist || (player !== null && e.i !== player)) continue;
        const tally = falls[sim.state.twist.type];
        tally.total++; if (e.by < 0) tally.alone++;
      }
    }
  }
  for (const type of TWIST_TYPES) assert.ok(falls[type].total >= 300, `${type}: only ${falls[type].total} falls`);
  return falls;
}

function randomActions(seed) {
  const rnd = createRng((seed >>> 0) ^ 0x9e3779b9), down = Array(4).fill(false), hold = Array(4).fill(0);
  const wait = Array.from({ length: 4 }, () => rnd() * 1.5);
  return () => {
    for (let i = 0; i < 4; i++) {
      if (down[i]) {
        hold[i] -= STEP;
        if (hold[i] <= 0) { down[i] = false; wait[i] = 0.15 + rnd() * 1.2; }
      } else if (wait[i] > 0) wait[i] -= STEP;
      else { down[i] = true; hold[i] = 0.15 + rnd() * 0.8; }
    }
    return down.slice();
  };
}

test("the same seed gives the same match", () => {
  const a = createSim({ seed: 42 }), b = createSim({ seed: 42 });
  assert.deepEqual(play(a), play(b));
  assert.deepEqual(a.state, b.state);
});

test("showdown twists are seeded, start after round one, and do not repeat", () => {
  const rounds = (seed) => play(createSim({ seed, rounds: 5 })).filter((e) => e.type === "round").map((e) => e.twist);
  const a = rounds(42), b = rounds(42);
  assert.deepEqual(a, b);
  assert.equal(a.length, 5);
  assert.equal(a[0], null);
  for (let k = 2; k < a.length; k++) assert.notEqual(a[k].name, a[k - 1].name);
  for (const twist of a.slice(1)) assert.ok(twist.description.trim().split(/\s+/).length <= 5);
});

test("rush and staff opt-out never get twists", () => {
  const rounds = (options) => play(createSim({ seed: 42, rounds: 5, ...options })).filter((e) => e.type === "round");
  assert.ok(rounds({ mode: "rush", humans: [true, false, false, false] }).every((e) => !e.twist));
  assert.ok(rounds({ twists: false }).every((e) => !e.twist));
});

test("twists shrink the ring, turn the wind, and strengthen bumps", () => {
  const found = new Set(); let smallRingSim;
  for (let seed = 1; seed <= 100 && found.size < 3; seed++) {
    const sim = createSim({ seed, rounds: 2 }); let event;
    while (sim.state.round < 2 && !sim.state.done) for (const e of sim.step()) if (e.type === "round" && e.round === 2) event = e;
    if (event?.twist) {
      found.add(event.twist.name);
      if (event.twist.name === "SMALL RING") {
        smallRingSim = sim;
        assert.equal(sim.state.R, 0.82);
        assert.equal(sim.state.players[0].x, -0.46 * 0.82);
        assert.equal(sim.state.players[0].y, -0.46 * 0.82);
      }
    }
  }
  assert.deepEqual([...found].sort(), ["HEAVY HIT", "SMALL RING", "WIND"]);

  smallRingSim.state.phase = "fight"; smallRingSim.state.phaseT = 6;
  const smallRingWarning = smallRingSim.step();
  assert.ok(smallRingWarning.some((e) => e.type === "shrink"));
  assert.ok(Math.abs(smallRingSim.state.R - (0.82 - (smallRingSim.state.phaseT - 6) * 0.045)) < 1e-12);

  const plainSim = createSim({ twists: false }); plainSim.step();
  plainSim.state.phase = "fight"; plainSim.state.phaseT = 6;
  const plainWarning = plainSim.step();
  assert.ok(plainWarning.some((e) => e.type === "shrink"));
  assert.ok(Math.abs(plainSim.state.R - (1 - (plainSim.state.phaseT - 6) * 0.045)) < 1e-12);

  const windX = (elapsed) => {
    const sim = createSim(); sim.step(); const s = sim.state, p = s.players[0];
    s.phase = "fight"; s.phaseT = elapsed; s.twist = { type: "wind", angle: 0 };
    s.players.forEach((q) => { q.alive = false; });
    Object.assign(p, { alive: true, x: 0, y: 0, vx: 0, vy: 0, charging: false }); sim.step();
    return p.vx;
  };
  assert.ok(windX(0) > 0); assert.ok(windX(2.5) < 0, "wind changes direction during the round");

  const edgeWind = (angle) => {
    const sim = createSim(); sim.step(); const s = sim.state, p = s.players[0];
    s.phase = "fight"; s.phaseT = 0; s.twist = { type: "wind", angle };
    s.players.forEach((q) => { q.alive = false; });
    Object.assign(p, { alive: true, x: 0.75, y: 0, vx: 0, vy: 0, charging: false, hitBy: -1 }); sim.step();
    return p;
  };
  assert.equal(edgeWind(0).vx, 0, "unhit lanterns do not get an outward wind push near the rope");
  assert.ok(edgeWind(Math.PI / 2).vy > 0, "wind still pushes along the rope");

  const collisionSpeed = (twist) => {
    const sim = createSim(); sim.step(); const s = sim.state;
    s.phase = "fight"; s.twist = twist; s.players.forEach((p) => { p.alive = false; });
    Object.assign(s.players[0], { alive: true, x: -0.1, y: 0, vx: 0.2, vy: 0, charging: false });
    Object.assign(s.players[1], { alive: true, x: 0.1, y: 0, vx: -0.2, vy: 0, charging: false }); sim.step();
    return Math.abs(s.players[0].vx);
  };
  assert.ok(collisionSpeed({ type: "heavyHit" }) > collisionSpeed(null));
});

test("wind state shows its direction, strength, and an approaching flip", () => {
  const sim = createSim({ twists: false }); sim.step();
  const s = sim.state;
  s.phase = "fight"; s.phaseT = 0; s.twist = { type: "wind", angle: 0 };
  const windAt = (angle) => {
    s.twist.angle = angle - (s.phaseT + STEP) * Math.PI * 2 / 5;
    sim.step();
    return s.wind;
  };

  let wind = windAt(0);
  assert.equal(wind.strength, 0.2);
  assert.ok(wind.direction.x > 0);
  assert.ok(Math.abs(Math.hypot(wind.direction.x, wind.direction.y) - 1) < 1e-12);
  assert.equal(wind.turningSoon, false);

  wind = windAt(Math.PI / 2 - 0.51 * Math.PI * 2 / 5);
  assert.equal(wind.turningSoon, false);
  wind = windAt(Math.PI / 2 - 0.49 * Math.PI * 2 / 5);
  assert.equal(wind.turningSoon, true);
  assert.ok(Math.abs(wind.turnsIn - 0.49) < 1e-10);
  wind = windAt(Math.PI / 2 + 0.1);
  assert.ok(wind.direction.x < 0);
  assert.equal(wind.turningSoon, false);

  s.phase = "intro"; sim.step();
  assert.equal(s.wind, null);
});

test("random beginners rarely fall without a cause in every twist", () => {
  const falls = collectTwistFalls([true, true, true, true], (seed) => randomActions(seed));
  for (const type of TWIST_TYPES) assert.ok(falls[type].alone / falls[type].total < 0.4, `${type}: ${falls[type].alone} of ${falls[type].total} falls had nobody to blame`);
});

test("a hard-dashing player rarely falls without a cause in every twist", () => {
  const falls = collectTwistFalls([true, false, false, false], () => (s) => {
    const p = s.players[0]; return [p.charging ? p.charge < 0.6 : targetOf(s.players, p) >= 0];
  }, 0);
  for (const type of TWIST_TYPES) assert.ok(falls[type].alone / falls[type].total < 0.2, `${type}: ${falls[type].alone} of ${falls[type].total} falls had nobody to blame`);
});

test("a showdown always ends with a champion, in booth time", () => {
  for (let seed = 1; seed <= 60; seed++) {
    const sim = createSim({ seed, rounds: 5 });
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

test("missing a shot leaves you on the platform: nearly every fall is a bump", () => {
  let falls = 0, alone = 0;
  for (let seed = 1; seed <= 60; seed++) {
    // someone who dashes hard at anything the arrow meets, every time
    const sim = createSim({ mode: "rush", humans: [true, false, false, false], seed });
    for (const e of play(sim, (s) => { const p = s.players[0]; return [p.charging ? p.charge < 0.6 : targetOf(s.players, p) >= 0]; })) if (e.type === "splash" && e.i === 0) { falls++; if (e.by < 0) alone++; }
  }
  assert.ok(falls > 60, `${falls} falls`); assert.ok(alone / falls < 0.15, `${alone} of ${falls} falls had nobody to blame`);
});

test("aim counts dashes that were pointed at someone", () => {
  const p = { i: 0, x: 0, y: 0, ang: 0, alive: true }, at = (i, x, y) => ({ i, x, y, alive: true });
  assert.equal(targetOf([p, at(1, 0.5, 0.2)], p), 1); assert.equal(targetOf([p, at(1, 0.5, 0.3)], p), -1); assert.equal(targetOf([p, at(1, -0.5, 0)], p), -1);
  assert.equal(targetOf([p, at(1, 0.8, 0), at(2, 0.4, 0)], p), 2);
  assert.equal(aimOf({ shots: 4, onTarget: 4 }), null); assert.equal(aimOf({ shots: 8, onTarget: 6 }), 75);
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

test("no seat has an advantage with twists on", () => {
  const wins = [0, 0, 0, 0], matches = 1200;
  for (let k = 1; k <= matches; k++) { const sim = createSim({ seed: k * 7919, rounds: 3, twists: true }); play(sim); wins[sim.state.winner]++; }
  for (const w of wins) assert.ok(Math.abs(w / matches - 0.25) < 0.06, `wins by seat: ${wins}`);
});
