import test from "node:test";
import assert from "node:assert/strict";
import { checkStorage, createCheck } from "../src/check.js";

test("the booth check records each of its four buttons once", () => {
  const check = createCheck();
  check.pressButton(-1); check.pressButton(4); check.pressButton(1.5);
  assert.deepEqual(check.status().buttons, [false, false, false, false]);
  [2, 0, 3, 1, 2].forEach((i) => check.pressButton(i));
  assert.deepEqual(check.status().buttons, [true, true, true, true]);
});

test("the booth check is complete only when all checks pass", () => {
  const check = createCheck();
  [0, 1, 2, 3].forEach((i) => check.pressButton(i));
  check.markSound(true); check.markSecond(true); check.markScores(false);
  assert.equal(check.complete(), false);
  check.markScores(true);
  assert.equal(check.complete(), true);
  check.markSecond(false);
  assert.equal(check.complete(), false);
});

test("check status is a snapshot, not a way to change the result", () => {
  const check = createCheck(), status = check.status();
  status.buttons[0] = true; status.sound = true;
  assert.deepEqual(check.status(), { buttons: [false, false, false, false], sound: null, second: null, scores: null });
  assert.equal(check.complete(), false);
});

test("the booth check names what still needs attention", () => {
  const check = createCheck();
  assert.equal(check.hint(), "Press the missing buttons. On a touch screen, touch that corner beside this panel.");
  [0, 1, 2, 3].forEach((i) => check.pressButton(i));
  check.markSound(false); check.markSecond(false); check.markScores(false);
  assert.equal(check.hint(), 'Turn the volume up. Use "Open the board on a second screen". Scores are not being saved. Use "Save the board as CSV" before you close this page.');
  check.markSound(true);
  assert.equal(check.hint(), 'Use "Open the board on a second screen". Scores are not being saved. Use "Save the board as CSV" before you close this page.');
  check.markSecond(true);
  assert.equal(check.hint(), 'Scores are not being saved. Use "Save the board as CSV" before you close this page.');
});

test("an untried second screen can return to waiting", () => {
  const check = createCheck();
  check.markSecond(true);
  assert.equal(check.status().second, true);
  check.markSecond(null);
  assert.equal(check.status().second, null);
});

test("the storage check reads back and removes its own value", () => {
  const values = new Map();
  const storage = { setItem: (key, value) => values.set(key, value), getItem: (key) => values.get(key) ?? null, removeItem: (key) => values.delete(key) };
  assert.equal(checkStorage(storage), true);
  assert.equal(values.size, 0);
});

test("the storage check fails if storage throws or forgets its value", () => {
  const throws = { setItem() { throw new Error("blocked"); }, getItem() { throw new Error("blocked"); }, removeItem() {} };
  const forgets = { setItem() {}, getItem() { return null; }, removeItem() {} };
  assert.equal(checkStorage(throws), false);
  assert.equal(checkStorage(forgets), false);
});
