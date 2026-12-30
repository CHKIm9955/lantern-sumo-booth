import test from "node:test";
import assert from "node:assert/strict";
import { attachInput } from "../src/input.js";

test("seat keys remain available for text and number fields in the staff panel", () => {
  const oldAdd = globalThis.addEventListener, oldDocument = globalThis.document;
  const handlers = {}, calls = [];
  globalThis.addEventListener = (name, fn) => { handlers[name] = fn; };
  globalThis.document = { activeElement: null, querySelector: () => ({}), addEventListener() {} };
  try {
    attachInput({ addEventListener() {} }, { press() {}, release() {}, releaseAll() {}, wake() {}, staff() {}, checkPress: (i) => { calls.push(i); return true; } });
    for (const type of ["text", "number"]) {
      document.activeElement = { tagName: "INPUT", type };
      for (const code of ["KeyQ", "KeyP", "KeyZ", "KeyM"]) {
        const event = { code, repeat: false, ctrlKey: false, metaKey: false, altKey: false, preventDefault() { this.prevented = true; } };
        handlers.keydown(event);
        assert.notEqual(event.prevented, true, `${code} was swallowed in a ${type} field`);
      }
    }
    document.activeElement = { tagName: "BODY" };
    const event = { code: "KeyQ", repeat: false, ctrlKey: false, metaKey: false, altKey: false, preventDefault() { this.prevented = true; } };
    handlers.keydown(event);
    assert.equal(event.prevented, true);
    assert.deepEqual(calls, [0]);
  } finally {
    if (oldAdd === undefined) delete globalThis.addEventListener; else globalThis.addEventListener = oldAdd;
    if (oldDocument === undefined) delete globalThis.document; else globalThis.document = oldDocument;
  }
});

test("seat keys are only caught for a running booth check", () => {
  const oldAdd = globalThis.addEventListener, oldDocument = globalThis.document;
  const handlers = {}, calls = [];
  globalThis.addEventListener = (name, fn) => { handlers[name] = fn; };
  globalThis.document = { activeElement: { tagName: "BODY" }, querySelector: () => ({}), addEventListener() {} };
  try {
    attachInput({ addEventListener() {} }, { press() {}, release() {}, releaseAll() {}, wake() {}, staff() {}, checkPress: () => false });
    const event = { code: "KeyQ", repeat: false, ctrlKey: false, metaKey: false, altKey: false, preventDefault() { this.prevented = true; } };
    handlers.keydown(event);
    assert.notEqual(event.prevented, true);
    assert.deepEqual(calls, []);
  } finally {
    if (oldAdd === undefined) delete globalThis.addEventListener; else globalThis.addEventListener = oldAdd;
    if (oldDocument === undefined) delete globalThis.document; else globalThis.document = oldDocument;
  }
});
