// Live commentary by Grok: one short line after each round and after a solo rush.
// It turns match events into plain facts, asks for a line, and forgets the answer if it comes too late.
// The facts hold seat colours and what happened. Player names, scores and the event name are never in them.
import { SEATS } from "./seats.js";
import { ranking } from "./sim.js";

// The address of server/worker.js. Leave it empty in your own copy and the game asks nobody.
export const CASTER_URL = "https://lantern-sumo-caster.smashi195.workers.dev";
export const MAX_LINE = 110;
const GIVE_UP = 6; // seconds; after that the moment has passed

const colour = (i) => SEATS[i]?.name ?? null;

export function roundFacts(s, out, seconds) {
  const final = s.round === s.rounds;
  return {
    kind: "round", round: s.round, rounds: s.rounds, twist: s.twist?.type ?? null, seconds: Math.round(seconds),
    winner: colour(s.roundWinner), out: out.map((o) => ({ who: colour(o.i), by: colour(o.by) })),
    wins: s.players.map((p) => p.wins), people: s.players.filter((p) => p.human).map((p) => colour(p.i)),
    champion: final ? colour(ranking(s.players)[0].i) : null,
  };
}
export function soloFacts(s, gold, beatTarget) {
  const p = s.players[s.hero];
  return { kind: "solo", who: colour(s.hero), bumped: p.kos, falls: p.splashes, combo: s.bestCombo, gold, beatTarget };
}

/** One tidy line that is fit for a public screen, or "" when the answer cannot be used. */
export function cleanLine(text) {
  if (typeof text !== "string") return "";
  const line = text.replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/\s*[\u2013\u2014]\s*/g, ", ")
    .replace(/[^\x20-\x7e\n]/g, "").replace(/[*_`#]/g, "").replace(/\s+/g, " ").trim().replace(/^"(.*)"$/, "$1").trim();
  return line.length > MAX_LINE || !/[a-z]{2}/i.test(line) || /[<>{}]|https?:|www\./i.test(line) ? "" : line;
}

/**
 * @param {(facts: object, signal: AbortSignal) => Promise<string>} ask
 * @param {() => boolean} enabled
 * @param {() => object} state the flow state, read only when it is needed: the first events come before the flow exists
 */
export function createCaster({ ask, enabled, state, onLine = () => {} }) {
  const c = { line: "", t: 0 };
  let job = null, out = [], gold = 0;
  function drop() { job?.abort.abort(); job = null; c.line = ""; }
  function request(facts) {
    drop();
    if (!enabled()) return;
    const mine = job = { abort: new AbortController(), waited: 0 };
    Promise.resolve().then(() => ask(facts, mine.abort.signal)).then((text) => {
      if (job !== mine) return;
      job = null; c.line = cleanLine(text); c.t = 0;
      if (c.line) onLine(c.line);
    }).catch(() => { if (job === mine) job = null; }); // no network, no line: the game carries on
  }
  c.on = (e) => {
    const sim = () => state().sim.state;
    if (e.type === "screen") {
      if (e.screen !== "results") { drop(); out = []; gold = 0; }
      else if (sim().mode === "rush") request(soloFacts(sim(), gold, state().beatHouse));
    }
    else if (e.type === "round") out = [];
    else if (e.type === "fight") drop(); // nothing to read while people play
    else if (e.type === "splash") { if (sim().mode !== "rush") out.push({ i: e.i, by: e.by }); else if (e.gold && e.by === sim().hero) gold++; }
    else if (e.type === "roundEnd") request(roundFacts(sim(), out, e.seconds));
  };
  c.update = (dt) => { c.t += dt; if (job && (job.waited += dt) > GIVE_UP) { job.abort.abort(); job = null; } };
  return c;
}

/** Ask our own small server, which holds the API key. The key is never in the game. */
export function askServer(url, facts, signal) {
  return fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(facts), signal, credentials: "omit", referrerPolicy: "origin" })
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`caster ${r.status}`)))).then((o) => o.line);
}
