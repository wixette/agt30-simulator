// SPDX-License-Identifier: Apache-2.0
//
// The controls layer (design/controls.md; docs/ui-design.md, U22): the standard layout, holding
// and letting go, the dials turned by keys, and nothing left held.

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { BINDINGS, capOf, codeFor, Controls, DIAL_FULL_MS, DIAL_HOLD_MS, DIAL_TAP, RESERVED, SWITCH_CODE } from "../js/app/controls.js";

/** A machine of keys and dials, and what it was told. */
function fake() {
  /** @type {Map<string, boolean>} */
  const keys = new Map();
  const dials = [0, 0, 0, 0, 0, 0];
  /** @type {string[]} */
  const log = [];
  const c = new Controls({
    press: (id, down) => {
      keys.set(String(id), down);
      log.push(`${id}${down ? "v" : "^"}`);
    },
    getDial: (n) => dials[n],
    setDial: (n, v) => (dials[n] = v),
  });
  return { c, keys, dials, log };
}

describe("the controls layer (U22)", () => {
  it("CTL-1: the standard layout lays the function-key box across the keyboard, column by column: M. Howard's two players' keys (design/controls.md §4)", () => {
    const col = (/** @type {number} */ c) => [0, 1, 2, 3].map((r) => capOf(codeFor(r * 4 + c) ?? ""));
    assert.deepEqual(col(0), ["1", "Q", "A", "Z"]);
    assert.deepEqual(col(1), ["5", "T", "G", "B"]);
    assert.deepEqual(col(2), ["6", "Y", "H", "N"]);
    assert.deepEqual(col(3), ["-", "P", "L", ","]);
    assert.equal(codeFor("pulse1"), "Backspace");
    assert.equal(codeFor("pedal0"), "ShiftLeft");
    assert.equal(codeFor("pedal1"), "ShiftRight");
    assert.deepEqual([0, 1, 2, 3].map((n) => [-1, 1].map((dir) => capOf(codeFor({ dial: n, dir: /** @type {-1 | 1} */ (dir) }) ?? "")).join("")), ["←→", "↓↑", "[]", ";'"]);
  });

  it("CTL-2: every control has one key, and no key the page or the browser keeps is bound (§2, rule 5)", () => {
    const ids = Object.values(BINDINGS).map((c) => ("key" in c ? String(c.key) : `d${c.dial}${c.dir}`));
    assert.equal(new Set(ids).size, ids.length);
    for (let k = 0; k < 16; k++) assert.ok(codeFor(k), `key ${k}`);
    for (const r of RESERVED) assert.equal(BINDINGS[r], undefined, r);
    assert.ok(RESERVED.includes(SWITCH_CODE));
  });

  it("CTL-3: a key holds its control until it goes up; auto-repeat changes nothing; a control held by a key and the pointer is down until both let go (§2, rule 7)", () => {
    const { c, keys, log } = fake();
    assert.equal(c.keyDown("KeyQ", 0), true);
    c.keyDown("KeyQ", 30, true);
    assert.equal(keys.get("4"), true);
    c.hold(4, "pointer", true);
    c.keyUp("KeyQ");
    assert.equal(keys.get("4"), true, "the pointer still holds it");
    c.hold(4, "pointer", false);
    assert.equal(keys.get("4"), false);
    assert.deepEqual(log, ["4v", "4^"]);
    assert.equal(c.keyDown("KeyX", 0), false, "X is bound to nothing");
  });

  it("CTL-4: two players at once: 1, Z, left Shift and comma, minus, right Shift hold 0, 12, F1, 15, 3, F2 (design/controls.md §10)", () => {
    const { c, keys } = fake();
    for (const k of ["Digit1", "KeyZ", "ShiftLeft", "Comma", "Minus", "ShiftRight"]) c.keyDown(k, 0);
    for (const id of ["0", "12", "pedal0", "15", "3", "pedal1"]) assert.equal(keys.get(id), true, id);
    assert.deepEqual(c.held(), ["0", "12", "F1", "15", "3", "F2"]);
  });

  it("CTL-5: a dial's key steps it once when tapped and turns it while held, a full travel in about four seconds", () => {
    const { c, dials } = fake();
    c.keyDown("ArrowRight", 0);
    assert.equal(dials[0], DIAL_TAP);
    c.tick(DIAL_HOLD_MS - 10);
    assert.equal(dials[0], DIAL_TAP, "not yet turning");
    c.tick(DIAL_HOLD_MS + DIAL_FULL_MS / 4);
    assert.ok(Math.abs(dials[0] - (DIAL_TAP + 0.5)) < 1e-9, String(dials[0]));
    c.keyUp("ArrowRight");
    c.tick(10000);
    assert.ok(Math.abs(dials[0] - (DIAL_TAP + 0.5)) < 1e-9, "stopped when let go");
    c.keyDown("ArrowLeft", 0);
    c.tick(100000);
    assert.equal(dials[0], -1, "stops at the end of its travel");
  });

  it("CTL-6: a mode change lets go of everything the keyboard holds, not what the pointer holds; listeners hear who changed it", () => {
    const { c, keys } = fake();
    /** @type {string[]} */
    const heard = [];
    c.listeners.push((mode, by) => heard.push(`${mode}/${by}`));
    c.setMode("controls", "program");
    c.keyDown("KeyA", 0);
    c.keyDown("ArrowUp", 0);
    c.hold(5, "pointer", true);
    c.toggle();
    assert.equal(keys.get("8"), false);
    assert.equal(keys.get("5"), true);
    assert.equal(c.turning.size, 0);
    assert.deepEqual(heard, ["controls/program", "typing/reader"]);
    assert.equal(c.mode, "typing");
  });

  it("CTL-7: keycaps follow the reader's layout for the keys with characters, not for those named by symbol", () => {
    const layout = new Map([["KeyQ", "a"], ["Minus", "ß"], ["Backspace", "x"]]);
    assert.equal(capOf("KeyQ", layout), "A");
    assert.equal(capOf("Minus", layout), "ß");
    assert.equal(capOf("Backspace", layout), "⌫");
    assert.equal(capOf("KeyZ"), "Z");
  });
});
