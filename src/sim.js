// The whole game without a screen: physics, bots, rounds and scoring.
// It has no DOM, no audio and no clock of its own, so it runs the same in a browser and in a test.
import { createRng } from "./rng.js";

export const LANTERN_R = 0.12;   // lantern radius; the platform starts at radius 1
export const SPIN = 2.5;         // aim arrow speed, rad/s
export const CHARGE_TIME = 0.85; // seconds to a full charge
export const STEP = 1 / 120;

export const POINTS = { ko: 100, survive: 200, gold: 300, splash: -50 };
const CREDIT_TIME = 2.5;  // a hit still counts as "your" knock-out for this long
const COMBO_TIME = 4;     // next knock-out within this time raises the multiplier
const MAX_COMBO = 5;
const BRAKE_ZONE = 0.3, BRAKE = 9;
const INTRO = 1.4;
const ROUND_END = 2.4;
const WIND_PUSH = 0.2, WIND_TURN = Math.PI * 2 / 5;
const TWISTS = [
  { type: "wind", name: "WIND", description: "It pushes you around" },
  { type: "smallRing", name: "SMALL RING", description: "Less room to stand" },
  { type: "heavyHit", name: "HEAVY HIT", description: "Bumps throw you further" },
];
// Neighbours spin in opposite directions, so all four seats are mirror images and equally good.
const SPINS = [1, -1, -1, 1];
const SPOTS = [[-0.46, -0.46], [0.46, -0.46], [-0.46, 0.46], [0.46, 0.46]];

function matchTwists(mode, rounds, seed, enabled) {
  const schedule = Array(rounds).fill(null);
  if (mode !== "showdown" || !enabled) return schedule;
  const rnd = createRng((seed >>> 0) ^ 0x74a3b2c1);
  let previous = null;
  for (let round = 1; round < rounds; round++) {
    const choices = TWISTS.filter((twist) => twist.type !== previous), picked = choices[Math.floor(rnd() * choices.length)];
    schedule[round] = { ...picked, angle: picked.type === "wind" ? rnd() * Math.PI * 2 : 0 };
    previous = picked.type;
  }
  return schedule;
}

/**
 * @param {object} o
 * @param {"showdown"|"rush"} o.mode showdown: 2-4 people, a fixed number of rounds. rush: one person against the clock.
 * @param {boolean[]} o.humans which of the four seats has a person
 */
export function createSim({ mode = "showdown", humans = [false, false, false, false], seed = 1, rounds = 3, rushTime = 45, skill = 0.5, twists = true } = {}) {
  const rnd = createRng(seed);
  const schedule = matchTwists(mode, rounds, seed, twists);
  const hero = mode === "rush" ? Math.max(0, humans.indexOf(true)) : -1;
  const s = {
    mode, hero, rounds, rushTime, t: 0, phase: "intro", phaseT: 0, round: 0, R: 1, roundStartR: 1, twist: null, wind: null,
    timeLeft: rushTime, combo: 0, comboT: 0, goldAt: 12, bestCombo: 0, warned: false, done: false, winner: -1, roundWinner: -1,
    players: [0, 1, 2, 3].map((i) => ({
      i, human: !!humans[i], x: 0, y: 0, vx: 0, vy: 0, ang: 0, spin: SPINS[i],
      charging: false, charge: 0, cd: 0, alive: false, fallT: -1, respawn: 0, gold: false, safe: 0,
      hitBy: -1, hitAt: -99, edgeAt: -99, shots: 0, onTarget: 0, points: 0, kos: 0, splashes: 0, wins: 0, aliveTime: 0,
      bot: { goal: 0, wait: 0, off: 0 },
    })),
  };
  let events = [];
  const emit = (type, data = {}) => events.push({ type, ...data });

  function place(p, x, y) {
    Object.assign(p, { x, y, vx: 0, vy: 0, charging: false, charge: 0, cd: 0, alive: true, fallT: -1, gold: false, hitBy: -1, hitAt: -99, edgeAt: -99 });
    p.ang = Math.atan2(-y, -x) + (rnd() - 0.5) * 2;
    p.bot.wait = 0.4 + rnd() * 0.9; p.bot.off = 0;
  }
  function startRound() {
    s.round++; s.twist = schedule[s.round - 1]; s.R = s.twist?.type === "smallRing" ? 0.82 : 1; s.roundStartR = s.R; s.phase = "intro"; s.phaseT = 0; s.warned = false; s.roundWinner = -1;
    s.players.forEach((p, k) => place(p, SPOTS[k][0] * s.roundStartR, SPOTS[k][1] * s.roundStartR));
    emit("round", { round: s.round, final: s.round === s.rounds, twist: s.twist ? { name: s.twist.name, description: s.twist.description } : null });
  }
  function startRush() {
    s.round = 1; s.players.forEach((p, k) => {
      if (k === hero) place(p, 0, 0);
      else p.respawn = 0.1 + k * 0.25;
    });
    emit("round", { round: 1, final: false, rush: true });
  }

  function dash(p) {
    p.charging = false;
    const power = 1.05 + 2.5 * Math.pow(p.charge, 0.8);
    p.vx += Math.cos(p.ang) * power; p.vy += Math.sin(p.ang) * power;
    p.cd = 0.22; p.charge = 0;
    emit("dash", { i: p.i, x: p.x, y: p.y, ang: p.ang, power });
  }

  /** Pressing the button locks the arrow, so that is the moment aim is judged. Running back to the middle is not a shot. */
  function countAim(p) {
    if (!s.players.some((o) => o !== p && o.alive)) return;
    const hit = targetOf(s.players, p) >= 0, fleeing = Math.hypot(p.x, p.y) > s.R * 0.55 && Math.cos(p.ang) * p.x + Math.sin(p.ang) * p.y < 0;
    if (hit) p.onTarget++;
    if (hit || !fleeing) p.shots++;
  }

  function botSkill() { return mode === "rush" ? Math.min(1, skill * 0.6 + (s.t / rushTime) * 0.5) : skill; }
  function think(p, dt) {
    const b = p.bot, k = botSkill();
    if (p.charging) { if (p.charge >= b.goal) dash(p); return; }
    if (b.wait > 0) { b.wait -= dt; return; }
    if (p.cd > 0 || Math.hypot(p.vx, p.vy) > 0.55) return;
    const fromCentre = Math.hypot(p.x, p.y);
    let tx = 0, ty = 0, goal = 0.15 + fromCentre * 0.25;
    if (fromCentre <= s.R * 0.6) {
      let best = -Infinity;
      for (const o of s.players) {
        if (o === p || !o.alive || o.safe > 0) continue;
        const v = Math.hypot(o.x, o.y) * 1.2 - Math.hypot(o.x - p.x, o.y - p.y) * 0.7 + rnd() * 0.25 - (o.human ? 0.6 * (1 - k) : 0); // gentler bots pick on each other first
        if (v > best) { best = v; tx = o.x; ty = o.y; }
      }
      goal = Math.min(1, 0.25 + Math.hypot(tx - p.x, ty - p.y) * 0.42 + rnd() * 0.3);
    }
    // a bot aims a little off, like a person who presses early or late, and takes a breath between dashes
    const want = Math.atan2(ty - p.y, tx - p.x) + b.off;
    const diff = Math.atan2(Math.sin(want - p.ang), Math.cos(want - p.ang));
    if (Math.abs(diff) < 0.12) {
      p.charging = true; p.charge = 0; b.goal = goal * (1 + (rnd() - 0.5) * (1 - k));
      b.wait = 2.6 - 2.45 * k + rnd() * 0.6; b.off = (rnd() - 0.5) * 1.5 * (1 - k);
    }
  }

  function collide(p, q) {
    const dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy);
    if (d >= LANTERN_R * 2 || d === 0) return;
    const nx = dx / d, ny = dy / d, overlap = LANTERN_R * 2 - d;
    p.x -= nx * overlap / 2; p.y -= ny * overlap / 2; q.x += nx * overlap / 2; q.y += ny * overlap / 2;
    const vn = (q.vx - p.vx) * nx + (q.vy - p.vy) * ny;
    if (vn >= 0) return;
    // a lantern that is planted (charging) is heavier, and a golden one is heavier still
    const mp = (p.charging ? 1.8 : 1) * (p.gold ? 1.5 : 1), mq = (q.charging ? 1.8 : 1) * (q.gold ? 1.5 : 1);
    const j = -1.92 * vn * (s.twist?.type === "heavyHit" ? 1.35 : 1) / (1 / mp + 1 / mq);
    p.vx -= j * nx / mp; p.vy -= j * ny / mp; q.vx += j * nx / mq; q.vy += j * ny / mq;
    // who gets the credit: the other lantern, or whoever sent that lantern flying a moment ago
    const creditP = fresh(q, 1.2) && q.hitBy !== p.i ? q.hitBy : q.i;
    const creditQ = fresh(p, 1.2) && p.hitBy !== q.i ? p.hitBy : p.i;
    p.hitBy = creditP; p.hitAt = s.t; q.hitBy = creditQ; q.hitAt = s.t;
    if (!p.human) p.charging = false;
    if (!q.human) q.charging = false;
    emit("bump", { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2, force: Math.min(1, -vn / 3) });
  }
  const fresh = (p, time) => p.hitBy >= 0 && s.t - p.hitAt < time;
  function updateWind() {
    if (s.phase !== "fight" || s.twist?.type !== "wind") { s.wind = null; return; }
    const angle = s.twist.angle + s.phaseT * WIND_TURN;
    const untilTurn = ((Math.PI / 2 - angle) % Math.PI + Math.PI) % Math.PI / WIND_TURN;
    s.wind = {
      direction: { x: Math.cos(angle), y: Math.sin(angle) }, strength: WIND_PUSH,
      turnsIn: untilTurn, turningSoon: untilTurn <= 0.5,
    };
  }

  function splash(p) {
    p.alive = false; p.fallT = 0; p.charging = false; p.charge = 0; p.splashes++;
    const by = fresh(p, CREDIT_TIME) ? p.hitBy : -1;
    let points = 0;
    if (by >= 0) {
      const k = s.players[by]; k.kos++;
      if (mode === "rush" && by === hero) {
        s.combo = s.comboT > 0 ? Math.min(MAX_COMBO, s.combo + 1) : 1; s.comboT = COMBO_TIME;
        s.bestCombo = Math.max(s.bestCombo, s.combo);
        points = p.gold ? POINTS.gold : POINTS.ko * s.combo; // gold is worth the same at any combo, so one lucky hit cannot decide the day
      } else points = POINTS.ko;
      k.points += points;
    }
    if (mode === "rush") {
      if (p.i === hero) { p.points = Math.max(0, p.points + POINTS.splash); s.combo = 0; s.comboT = 0; p.respawn = 1.2; }
      else p.respawn = 0.7 + rnd() * 0.6;
    }
    emit("splash", { i: p.i, x: p.x, y: p.y, by, points, gold: p.gold, combo: by === hero ? s.combo : 0, left: s.players.filter((o) => o.alive).length });
  }

  function physics(dt, held) {
    const fighting = s.phase === "fight";
    const live = s.players.filter((p) => p.alive);
    for (const p of live) {
      if (p.cd > 0) p.cd -= dt;
      if (p.safe > 0) p.safe -= dt;
      if (fighting) {
        p.aliveTime += dt;
        if (s.wind) {
          let wx = s.wind.direction.x * s.wind.strength, wy = s.wind.direction.y * s.wind.strength;
          const d = Math.hypot(p.x, p.y);
          if (d > s.R - BRAKE_ZONE && !fresh(p, CREDIT_TIME)) {
            const nx = p.x / d, ny = p.y / d, out = wx * nx + wy * ny;
            if (out > 0) { wx -= nx * out; wy -= ny * out; }
          }
          p.vx += wx * dt; p.vy += wy * dt;
        }
        if (p.human) {
          if (held[p.i] && !p.charging && p.cd <= 0) { p.charging = true; p.charge = 0; countAim(p); }
          else if (!held[p.i] && p.charging) dash(p);
        } else think(p, dt);
      }
      if (p.charging) p.charge = Math.min(1, p.charge + dt / CHARGE_TIME);
      else p.ang += p.spin * SPIN * dt;
      const drag = Math.exp(-(p.charging ? 4.2 : 1.7) * dt);
      p.vx *= drag; p.vy *= drag;
      // A lantern that nobody has hit digs its feet in near the rope. Missing a shot leaves you teetering, being bumped is what sends you in.
      const d = Math.hypot(p.x, p.y);
      if (d > s.R - BRAKE_ZONE && !fresh(p, CREDIT_TIME)) {
        const nx = p.x / d, ny = p.y / d, out = p.vx * nx + p.vy * ny;
        if (out > 0) { const cut = out * (1 - Math.exp(-BRAKE * dt)); p.vx -= nx * cut; p.vy -= ny * cut; }
      }
      p.x += p.vx * dt; p.y += p.vy * dt;
    }
    for (let a = 0; a < live.length; a++) for (let b = a + 1; b < live.length; b++) collide(live[a], live[b]);
    if (!fighting) return;
    for (const p of live) {
      const d = Math.hypot(p.x, p.y);
      if (d > s.R - 0.035) p.edgeAt = s.t;
      if (s.t - p.edgeAt > 0.5 && s.t - p.edgeAt < 1 && d < s.R - 0.25) { p.edgeAt = -99; emit("save", { i: p.i }); }
      if (d > s.R) {
        if (p.safe > 0) { p.x *= s.R / d; p.y *= s.R / d; p.vx = p.vy = 0; } else splash(p);
      }
    }
  }

  function rushStep(dt) {
    s.timeLeft = Math.max(0, s.timeLeft - dt);
    if (s.comboT > 0) { s.comboT -= dt; if (s.comboT <= 0) s.combo = 0; }
    if (s.timeLeft < 10) { s.R = Math.max(0.78, 1 - (10 - s.timeLeft) * 0.022); if (!s.warned) { s.warned = true; emit("shrink"); } }
    const rushed = s.rushTime - s.timeLeft, wanted = rushed < 8 ? 2 : 3;
    let bots = s.players.filter((p) => p.i !== hero && p.alive).length;
    for (const p of s.players) {
      if (p.alive || p.respawn <= 0) continue;
      p.respawn -= dt;
      if (p.respawn > 0) continue;
      if (p.i === hero) { place(p, 0, 0); p.safe = 1; emit("spawn", { i: p.i }); continue; }
      if (bots >= wanted) { p.respawn = 0.3; continue; }
      const h = s.players[hero], a = Math.atan2(-h.y, -h.x) + (rnd() - 0.5) * 2.2;
      place(p, Math.cos(a) * s.R * 0.62, Math.sin(a) * s.R * 0.62); bots++;
      if (rushed > s.goldAt) { p.gold = true; s.goldAt += 12; emit("gold", { i: p.i }); } else emit("spawn", { i: p.i });
    }
    if (s.timeLeft <= 0) { s.phase = "over"; s.phaseT = 0; s.done = true; s.winner = hero; emit("over", { winner: hero, points: s.players[hero].points }); }
  }

  function showdownStep() {
    if (s.phaseT > 6) {
      s.R = Math.min(s.R, Math.max(0.1, s.roundStartR - (s.phaseT - 6) * 0.045));
      if (!s.warned) { s.warned = true; emit("shrink"); }
    }
    const alive = s.players.filter((p) => p.alive);
    if (alive.length > 1) return;
    const seconds = s.phaseT;
    s.phase = "end"; s.phaseT = 0; s.roundWinner = alive.length ? alive[0].i : -1;
    if (alive.length) { alive[0].points += POINTS.survive; alive[0].wins++; }
    emit("roundEnd", { winner: s.roundWinner, seconds });
  }

  /** Advance by one fixed step. `held[i]` says whether seat i is holding its button. Returns what happened. */
  function step(held = []) {
    events = [];
    if (s.t === 0) { if (mode === "rush") startRush(); else startRound(); }
    const dt = STEP;
    s.t += dt; s.phaseT += dt;
    for (const p of s.players) if (p.fallT >= 0) p.fallT += dt;
    if (s.done) return events;
    if (s.phase === "intro" && s.phaseT >= INTRO) { s.phase = "fight"; s.phaseT = 0; emit("fight"); }
    updateWind();
    physics(dt, held);
    if (s.phase === "fight") { if (mode === "rush") rushStep(dt); else showdownStep(); }
    else if (s.phase === "end" && s.phaseT >= ROUND_END) {
      if (s.round < s.rounds) startRound();
      else { s.done = true; s.phase = "over"; s.winner = ranking(s.players)[0].i; emit("over", { winner: s.winner, points: s.players[s.winner].points }); }
    }
    if (s.phase !== "fight") s.wind = null;
    return events;
  }
  return { state: s, step };
}

/** The seat a lantern's arrow is pointing at right now, or -1: would a straight dash touch someone? */
export function targetOf(players, p) {
  let best = -1, near = Infinity;
  const ax = Math.cos(p.ang), ay = Math.sin(p.ang);
  for (const o of players) {
    if (o === p || !o.alive) continue;
    const dx = o.x - p.x, dy = o.y - p.y, along = dx * ax + dy * ay;
    if (along > 0 && Math.abs(dx * ay - dy * ax) < LANTERN_R * 2 && along < near) { best = o.i; near = along; }
  }
  return best;
}
/** Share of dashes that were aimed at someone, 0 to 100. Too few dashes say nothing, so they give null. */
export const aimOf = (p, atLeast = 5) => (p.shots >= atLeast ? Math.round((100 * p.onTarget) / p.shots) : null);

/** Best first. Ties go to rounds won, then knock-outs, then time spent on the platform, so a match always has a champion. */
export function ranking(players) {
  return [...players].sort((a, b) => b.points - a.points || b.wins - a.wins || b.kos - a.kos || b.aliveTime - a.aliveTime || a.i - b.i);
}
