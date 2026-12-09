// SPDX-License-Identifier: Apache-2.0
//
// The controls layer (design/controls.md; docs/ui-design.md, U22): the standard layout, holding
// and letting go, the dials turned by keys, and nothing left held.

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { BINDINGS, capOf, codeFor, controlId, controlOf, Controls, DIAL_FULL_MS, DIAL_HOLD_MS, DIAL_TAP, LAYOUT_VERSION, RESERVED, SWITCH_CODE } from "../js/app/controls.js";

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

  it("CTL-8: a key bound to a control moves there: the control it held has none, and the control's old key presses nothing (design/controls.md §5)", () => {
    const { c, keys } = fake();
    const r = c.bind({ key: 12 }, "KeyA");
    assert.equal(r.ok, true);
    assert.deepEqual(r.from, { key: 8 }, "A held key 8 before");
    assert.equal(c.codeFor(12), "KeyA");
    assert.equal(c.codeFor(8), undefined, "key 8 has no key now");
    assert.equal(c.keyDown("KeyZ", 0), false, "Z, key 12's old key, is bound to nothing");
    c.keyDown("KeyA", 0);
    assert.equal(keys.get("12"), true);
    // dials 4 and 5 have no keys in the standard layout, and may be given some
    assert.equal(c.codeFor({ dial: 4, dir: 1 }), undefined);
    assert.equal(c.bind({ dial: 4, dir: 1 }, "KeyX").ok, true);
    assert.equal(c.codeFor({ dial: 4, dir: 1 }), "KeyX");
    c.reset();
    assert.equal(c.codeFor(12), "KeyZ");
    assert.equal(c.codeFor({ dial: 4, dir: 1 }), undefined);
  });

  it("CTL-9: no key the page or the browser keeps may be bound, nor Ctrl, Alt or Cmd; a key held while it is bound elsewhere lets its control go (§2, rules 5 and 7)", () => {
    const { c, keys } = fake();
    for (const code of [...RESERVED, "ControlLeft", "AltRight", "MetaLeft", "CapsLock", ""]) assert.equal(c.bind({ key: 0 }, code).ok, false, code);
    assert.equal(c.codeFor(0), "Digit1", "unchanged");
    c.keyDown("KeyQ", 0);
    assert.equal(keys.get("4"), true);
    c.bind({ key: 9 }, "KeyQ");
    assert.equal(keys.get("4"), false, "let go when bindings change");
    c.keyUp("KeyQ");
    assert.equal(keys.get("9") ?? false, false);
  });

  it("CTL-10: the bindings and each program's start are kept and restored; another layout's bindings are dropped, its starts kept; anything unreadable is ignored (§5)", () => {
    const a = fake().c;
    a.bind({ key: 12 }, "KeyX");
    a.setStart("qubic", "controls", "typing");
    a.setStart("life", "controls", "controls");
    const kept = a.save();
    const b = fake().c;
    b.restore(kept);
    assert.equal(b.codeFor(12), "KeyX");
    assert.equal(b.startFor("qubic", "typing"), "controls");
    assert.equal(b.startFor("life", "controls"), "controls", "the manifest's own start is not kept");
    assert.equal(b.starts.has("life"), false);
    const old = JSON.parse(kept);
    old.version = LAYOUT_VERSION + 1;
    const c = fake().c;
    c.restore(JSON.stringify(old));
    assert.equal(c.codeFor(12), "KeyZ", "another layout's bindings: the standard stands");
    assert.equal(c.startFor("qubic", "typing"), "controls");
    for (const bad of ["{", "null", '{"version":1,"bindings":{"Tab":"0","KeyQ":"99"}}']) {
      const d = fake().c;
      d.restore(bad);
      assert.equal(d.codeFor(0) ?? "none", bad.startsWith('{"') ? "none" : "Digit1", bad);
    }
  });

  it("CTL-11: every control has a name, and its name gives it back", () => {
    /** @type {import("../js/app/controls.js").Control[]} */
    const all = [...[...Array(16).keys(), "pulse1", "pedal0", "pedal1"].map((k) => ({ key: /** @type {import("../js/app/controls.js").KeyId} */ (k) })), ...[0, 1, 2, 3, 4, 5].flatMap((n) => [{ dial: n, dir: /** @type {-1} */ (-1) }, { dial: n, dir: /** @type {1} */ (1) }])];
    for (const ctl of all) assert.deepEqual(controlOf(controlId(ctl)), ctl);
    assert.equal(controlOf("16"), undefined);
    assert.equal(controlOf("d6+"), undefined);
    assert.equal(codeFor(15, BINDINGS), "Comma");
  });
});
