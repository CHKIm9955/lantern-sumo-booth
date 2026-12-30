import test from "node:test";
import assert from "node:assert/strict";
import { attachInput } from "../src/input.js";

function touchInput(checkRunning) {
  const oldAdd = globalThis.addEventListener, oldDocument = globalThis.document;
  const oldWidth = globalThis.innerWidth, oldHeight = globalThis.innerHeight, handlers = {}, calls = [];
  const panel = { getBoundingClientRect: () => ({ left: 400, right: 900, top: 100, bottom: 700 }) };
  globalThis.addEventListener = (name, fn) => { handlers[name] = fn; };
  globalThis.innerWidth = 1280; globalThis.innerHeight = 720;
  globalThis.document = { activeElement: null, querySelector: () => panel, addEventListener() {} };
  attachInput({ addEventListener() {} }, { press() {}, release() {}, releaseAll() {}, wake() {}, staff() {}, checkPress: (i) => { if (checkRunning) calls.push(i); return checkRunning; } });
  return {
    handlers,
    calls,
    pointer(clientX, clientY) { return { pointerType: "touch", clientX, clientY, preventDefault() { this.prevented = true; }, stopImmediatePropagation() { this.stopped = true; } }; },
    restore() {
      if (oldAdd === undefined) delete globalThis.addEventListener; else globalThis.addEventListener = oldAdd;
      if (oldDocument === undefined) delete globalThis.document; else globalThis.document = oldDocument;
      if (oldWidth === undefined) delete globalThis.innerWidth; else globalThis.innerWidth = oldWidth;
      if (oldHeight === undefined) delete globalThis.innerHeight; else globalThis.innerHeight = oldHeight;
    },
  };
}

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

test("touches on the Q and M signs count as seats 0 and 3 during a booth check", () => {
  const input = touchInput(true);
  try {
    const q = input.pointer(62, 230), m = input.pointer(1215, 655);
    input.handlers.pointerdown(q); input.handlers.pointerdown(m);
    assert.deepEqual(input.calls, [0, 3]);
    assert.equal(q.prevented, true); assert.equal(m.prevented, true);
  } finally { input.restore(); }
});

test("mouse-reported pointers count during a booth check", () => {
  const input = touchInput(true);
  try {
    const mouse = input.pointer(62, 230);
    mouse.pointerType = "mouse";
    input.handlers.pointerdown(mouse);
    assert.deepEqual(input.calls, [0]);
  } finally { input.restore(); }
});

test("a touch inside the staff panel is left alone during a booth check", () => {
  const input = touchInput(true);
  try {
    const panelTouch = input.pointer(500, 200);
    input.handlers.pointerdown(panelTouch);
    assert.deepEqual(input.calls, []);
    assert.equal(panelTouch.prevented, undefined);
    assert.equal(panelTouch.stopped, undefined);
  } finally { input.restore(); }
});

test("touches do not count when no booth check is running", () => {
  const input = touchInput(false);
  try {
    const q = input.pointer(62, 230);
    input.handlers.pointerdown(q);
    assert.deepEqual(input.calls, []);
    assert.equal(q.prevented, undefined);
    assert.equal(q.stopped, undefined);
  } finally { input.restore(); }
});
