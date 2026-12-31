// What booth staff can change without touching code.
const KEY = "lantern-booth.settings.v1";
export const DEFAULTS = Object.freeze({
  eventName: "Lantern Night", rounds: 3, rushTime: 45, skill: 0.5, volume: 0.9, calm: false, twists: true,
  houseName: "THE HOUSE", houseScore: 1000, initials: false, caster: true,
});
const clamp = (v, lo, hi, fallback) => (Number.isFinite(+v) && v !== "" && v !== null ? Math.min(hi, Math.max(lo, +v)) : fallback);
const text = (v, max, fallback) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : fallback);

export function cleanSettings(o) {
  const v = o && typeof o === "object" ? o : {}, d = DEFAULTS;
  return {
    eventName: text(v.eventName, 28, d.eventName), rounds: Math.round(clamp(v.rounds, 1, 5, d.rounds)), rushTime: Math.round(clamp(v.rushTime, 20, 90, d.rushTime)),
    skill: clamp(v.skill, 0, 1, d.skill), volume: clamp(v.volume, 0, 1, d.volume), calm: v.calm === true, twists: v.twists !== false, initials: v.initials === true, caster: v.caster !== false,
    houseName: text(v.houseName, 14, d.houseName), houseScore: Math.round(clamp(v.houseScore, 0, 99999, d.houseScore)),
  };
}
export function loadSettings(storage) { try { return cleanSettings(JSON.parse(storage.getItem(KEY) || "{}")); } catch { return cleanSettings({}); } }
export function saveSettings(storage, s) { try { storage.setItem(KEY, JSON.stringify(cleanSettings(s))); } catch { /* private window: settings last until reload */ } }
