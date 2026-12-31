import { DEFAULTS } from "../../src/settings.js";

export function createStaffPage() {
  const fields = Object.fromEntries(["eventName", "rounds", "rushTime", "skill", "volume", "calm", "twists", "houseName", "houseScore", "initials", "caster"].map((n) => [n, {
    type: n === "calm" || n === "twists" || n === "initials" || n === "caster" ? "checkbox" : "text",
    value: n === "volume" ? String(DEFAULTS.volume) : "",
    checked: false,
  }]));
  const form = { elements: fields }, note = { textContent: "" }, reset = { textContent: "" };
  const box = { open: false, querySelector: () => form, addEventListener: (event, fn) => { if (event === "close") box.close = fn; }, showModal() { box.open = true; } };
  const checkPanel = { hidden: true, scrolls: 0, scrollIntoView() { this.scrolls++; } };
  const elements = {
    staff: box, "staff-note": note, reset, "use-last": {}, full: {}, second: {}, report: {}, csv: {}, "check-booth": {}, "caster-row": {},
    "check-result": checkPanel, "check-hint": { textContent: "" },
    "check-button-0": {}, "check-button-1": {}, "check-button-2": {}, "check-button-3": {},
    "check-sound": {}, "check-second": {}, "check-scores": {},
  };
  return { fields, form, note, reset, box, elements, checkPanel };
}
