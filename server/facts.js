// What the game may ask, and how it is put to Grok. No free text gets in, so nobody can use this server to ask Grok something else.
const COLOURS = ["Red", "Blue", "Gold", "Green"];
const TWISTS = {
  wind: "WIND (a wind pushed everyone around)",
  smallRing: "SMALL RING (less room to stand)",
  heavyHit: "HEAVY HIT (bumps threw lanterns further)",
};
const colour = (v) => COLOURS.includes(v), maybe = (v) => v === null || colour(v);
const whole = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;

/** A copy that holds only what we know, or null when anything is off. */
export function cleanFacts(o) {
  if (!o || typeof o !== "object") return null;
  if (o.kind === "solo") {
    const { who, bumped, falls, combo, gold, beatTarget } = o;
    return colour(who) && whole(bumped, 0, 200) && whole(falls, 0, 200) && whole(combo, 0, 5) && whole(gold, 0, 20) && typeof beatTarget === "boolean"
      ? { kind: "solo", who, bumped, falls, combo, gold, beatTarget } : null;
  }
  if (o.kind !== "round") return null;
  const { round, rounds, twist, seconds, winner, out, wins, people, champion } = o;
  const good = whole(rounds, 1, 5) && whole(round, 1, rounds) && (twist === null || Object.hasOwn(TWISTS, twist)) && whole(seconds, 0, 120) && maybe(winner) && maybe(champion)
    && Array.isArray(out) && out.length <= 4 && out.every((x) => x && colour(x.who) && maybe(x.by))
    && Array.isArray(wins) && wins.length === 4 && wins.every((n) => whole(n, 0, 5))
    && Array.isArray(people) && people.length >= 1 && people.length <= 4 && people.every(colour);
  return good ? { kind: "round", round, rounds, twist, seconds, winner, out: out.map(({ who, by }) => ({ who, by })), wins: [...wins], people: [...people], champion } : null;
}

export const INSTRUCTIONS = [
  "You are the ringside commentator of Lantern Sumo, a party game where paper lanterns bump each other off a platform into a pond.",
  "Write ONE line about what just happened: at most 14 words and 90 characters, playful, quick to read, fit for children.",
  "Use only the facts you are given. Never invent a hit, a number or a winner. Call the players by their colour.",
  "Tease nobody unkindly. Do not mention bots. No emoji, no hashtags, no quotation marks, plain English letters.",
  "Reply with the line and nothing else.",
].join("\n");

export function describe(f) {
  if (f.kind === "solo") return [
    `Solo rush is over. ${f.who} played alone against the clock.`, `Lanterns bumped in: ${f.bumped}. Falls into the pond: ${f.falls}.`,
    f.combo > 1 && `Best combo: x${f.combo}.`, f.gold && `Golden lanterns bumped in: ${f.gold}.`, f.beatTarget ? "The score to beat was beaten." : "The score to beat still stands.",
  ].filter(Boolean).join("\n");
  const wins = COLOURS.map((c, i) => `${c} ${f.wins[i]}`).join(", ");
  return [
    `Round ${f.round} of ${f.rounds} just ended after ${f.seconds} seconds.`, f.twist && `Twist of this round: ${TWISTS[f.twist]}.`,
    `Who fell, in order: ${f.out.map((x) => (x.by ? `${x.who} (bumped in by ${x.by})` : `${x.who} (fell in alone)`)).join(", ") || "nobody"}.`,
    f.winner ? `Last one standing: ${f.winner}.` : "Nobody was left standing: a double splash.", `Rounds won so far: ${wins}.`, `Played by people: ${f.people.join(", ")}.`,
    f.champion && `The match is over. Champion on points: ${f.champion}.`,
  ].filter(Boolean).join("\n");
}

/** The text in a Responses API answer. */
export const answerText = (o) => (Array.isArray(o?.output) ? o.output : []).filter((x) => x?.type === "message").flatMap((x) => x.content ?? []).filter((x) => x?.type === "output_text").map((x) => x.text).join("");
