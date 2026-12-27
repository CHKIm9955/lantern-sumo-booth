// The booth's high-score board. Pure functions over a plain array, plus a tiny storage wrapper.
export const BOARD_SIZE = 8;
const KEEP = 5000; // more solo games than a booth can run in a week
const KEY = "lantern-booth.board.v1";
// Initials go up on a public screen, so a few three-letter words are swapped for a friendly one.
const BLOCKED = new Set(["ASS", "SEX", "FUK", "FUC", "FUX", "FCK", "KKK", "FAG", "CUM", "TIT", "NIG", "NGR", "DIK", "DIC", "COK", "KYS", "CNT", "SHT", "HOE", "GOD", "WTF", "STD", "PUS", "JEW", "GAY", "NAZ"]);

export function cleanInitials(text) {
  const v = String(text).toUpperCase().replace(/[^A-Z]/g, "").slice(0, 3).padEnd(3, "A");
  return BLOCKED.has(v) ? "FUN" : v;
}
export const dayKey = (time) => { const d = new Date(time); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const byScore = (a, b) => b.score - a.score || a.time - b.time; // on a tie, whoever got there first stays on top

export function topOfDay(entries, now, size = BOARD_SIZE) { return entries.filter((e) => dayKey(e.time) === dayKey(now)).sort(byScore).slice(0, size); }
/** The place a new score would take today (1 = first), or 0 when it does not reach the board. */
export function placeFor(entries, score, now, size = BOARD_SIZE) {
  if (!(score > 0)) return 0;
  const place = topOfDay(entries, now, Infinity).filter((e) => e.score >= score).length + 1;
  return place <= size ? place : 0;
}
export const cleanName = (text) => String(text).toUpperCase().replace(/[^A-Z0-9 ]/g, "").trim().slice(0, 20) || "LANTERN";
export function addEntry(entries, { name, score, time, aim = null }) { return [...entries, { name: cleanName(name), score: Math.round(score), time, aim }].slice(-KEEP); }
/** Today's best aim, for the second screen. */
export function sharpestOfDay(entries, now) {
  return entries.filter((e) => dayKey(e.time) === dayKey(now) && Number.isFinite(e.aim)).sort((a, b) => b.aim - a.aim || b.score - a.score || a.time - b.time)[0] || null;
}
export const playsToday = (entries, now) => entries.filter((e) => dayKey(e.time) === dayKey(now)).length;
export function toCsv(entries) { return ["name,score,aim,time", ...[...entries].sort(byScore).map((e) => `${e.name},${e.score},${e.aim ?? ""},${new Date(e.time).toISOString()}`)].join("\n"); }

export function loadBoard(storage) {
  try {
    const list = JSON.parse(storage.getItem(KEY) || "[]");
    return Array.isArray(list) ? list.filter((e) => e && typeof e.name === "string" && Number.isFinite(e.score) && Number.isFinite(e.time)) : [];
  } catch { return []; }
}
export function saveBoard(storage, entries) { try { storage.setItem(KEY, JSON.stringify(entries)); return true; } catch { return false; } }
