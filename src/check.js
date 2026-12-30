// Pure booth-check rules and a small storage read-back test.
const BUTTON_COUNT = 4;

export function checkStorage(storage) {
  const key = `lantern-booth.check.${Date.now()}-${Math.random()}`, value = "ok";
  let written = false, matched = false, removed = false;
  try { storage.setItem(key, value); written = true; matched = storage.getItem(key) === value; } catch {}
  try { storage.removeItem(key); removed = storage.getItem(key) === null; } catch {}
  return written && matched && removed;
}

export function createCheck() {
  const checks = { buttons: Array(BUTTON_COUNT).fill(false), sound: null, second: null, scores: null };
  const complete = () => checks.buttons.every(Boolean) && checks.sound === true && checks.second === true && checks.scores === true;
  const hint = () => {
    if (complete()) return "Booth ready.";
    if (checks.buttons.some((pressed) => !pressed)) return "Press the missing buttons. On a touch screen, touch that corner beside this panel.";
    const needs = [];
    if (checks.sound !== true) needs.push("Turn the volume up.");
    if (checks.second !== true) needs.push('Use "Open the board on a second screen".');
    if (checks.scores !== true) needs.push('Scores are not being saved. Use "Save the board as CSV" before you close this page.');
    return needs.join(" ");
  };
  return {
    status() { return { ...checks, buttons: [...checks.buttons] }; },
    pressButton(i) { if (Number.isInteger(i) && i >= 0 && i < BUTTON_COUNT) checks.buttons[i] = true; },
    markSound(ok) { checks.sound = ok === true; },
    markSecond(ok) { checks.second = ok === true ? true : ok === false ? false : null; },
    markScores(ok) { checks.scores = ok === true; },
    complete,
    hint,
  };
}
