// SPDX-License-Identifier: Apache-2.0
//
// The controls layer (design/controls.md; docs/ui-design.md, U22): the PC's keyboard in one of two
// modes, Typing (to the device the monitor reads, U20) or Controls (a key held holds one of the
// console's controls). Ours: no program on the AGT mapped the typewriter keyboard to the function
// keys. This module has nothing of the page in it: keys.js and strip.js wire it.

/** @typedef {number | "pulse1" | "pedal0" | "pedal1"} KeyId a function key, 0-15, PULSE 1, or a foot pedal */
/** @typedef {{ key: KeyId } | { dial: number; dir: -1 | 1 }} Control what a PC key holds */
/** @typedef {"typing" | "controls"} Mode */

/**
 * The standard layout (design/controls.md §4): the function-key box laid across the keyboard,
 * column by column (M. Howard's two players fall out of it), PULSE 1 on Backspace, the pedals on
 * the Shift keys, dials 0-3 on key pairs, down first. By position (KeyboardEvent.code), whatever
 * the layout, and whatever Shift does to a key's character.
 * @type {Readonly<Record<string, Control>>}
 */
export const BINDINGS = Object.freeze({
  Digit1: { key: 0 }, KeyQ: { key: 4 }, KeyA: { key: 8 }, KeyZ: { key: 12 },
  Digit5: { key: 1 }, KeyT: { key: 5 }, KeyG: { key: 9 }, KeyB: { key: 13 },
  Digit6: { key: 2 }, KeyY: { key: 6 }, KeyH: { key: 10 }, KeyN: { key: 14 },
  Minus: { key: 3 }, KeyP: { key: 7 }, KeyL: { key: 11 }, Comma: { key: 15 },
  Backspace: { key: "pulse1" },
  ShiftLeft: { key: "pedal0" }, ShiftRight: { key: "pedal1" },
  ArrowLeft: { dial: 0, dir: -1 }, ArrowRight: { dial: 0, dir: 1 },
  ArrowDown: { dial: 1, dir: -1 }, ArrowUp: { dial: 1, dir: 1 },
  BracketLeft: { dial: 2, dir: -1 }, BracketRight: { dial: 2, dir: 1 },
  Semicolon: { dial: 3, dir: -1 }, Quote: { dial: 3, dir: 1 },
});

/** The key that switches the mode, by position: left of 1 (design/controls.md §2). */
export const SWITCH_CODE = "Backquote";

/** Keys the page and the browser keep, never bound (U20, rule 3; design/controls.md §4). */
export const RESERVED = Object.freeze(["Tab", "Escape", "Enter", "Space", SWITCH_CODE, "ControlLeft", "ControlRight", "AltLeft", "AltRight", "MetaLeft", "MetaRight"]);

/** What a keycap shows for a key on a US keyboard; letters and digits are their own. */
const US_CAPS = /** @type {Record<string, string>} */ ({
  Minus: "-", Comma: ",", Backspace: "⌫", ShiftLeft: "⇧L", ShiftRight: "⇧R",
  ArrowLeft: "←", ArrowRight: "→", ArrowDown: "↓", ArrowUp: "↑",
  BracketLeft: "[", BracketRight: "]", Semicolon: ";", Quote: "'", Backquote: "`",
});

/** @param {string} holder @returns {boolean} whether a holder is a PC key, not the pointer or the focus */
const isPcKey = (holder) => holder in BINDINGS;

/** Keys with no character, named by their symbol whatever the layout. */
const NAMED = new Set(["Backspace", "ShiftLeft", "ShiftRight", "ArrowLeft", "ArrowRight", "ArrowDown", "ArrowUp"]);

/**
 * A key's keycap: the character the reader's own layout gives it, where the browser tells
 * (navigator.keyboard.getLayoutMap, in Chromium), else the US one.
 * @param {string} code
 * @param {Map<string, string>} [layout]
 * @returns {string}
 */
export function capOf(code, layout) {
  if (!NAMED.has(code)) {
    const own = layout?.get(code);
    // upper case, as the keycaps are, where that is one character (not ß's SS)
    if (own) return own.toUpperCase().length === 1 ? own.toUpperCase() : own;
  }
  return US_CAPS[code] ?? code.replace(/^(Key|Digit)/, "");
}

/**
 * The PC key bound to a function key, PULSE 1 or a pedal, or a dial's step.
 * @param {KeyId | { dial: number; dir: -1 | 1 }} what
 * @returns {string | undefined} its code
 */
export function codeFor(what) {
  for (const [code, c] of Object.entries(BINDINGS)) {
    if (typeof what === "object" ? "dial" in c && c.dial === what.dial && c.dir === what.dir : "key" in c && c.key === what) return code;
  }
  return undefined;
}

/** One tap of a dial's key: as one click of the strip's small arrows (U5). */
export const DIAL_TAP = 1 / 32;
/** Held longer than this, ms, a dial's key turns it on, a full travel (-1 to 1) in DIAL_FULL_MS. */
export const DIAL_HOLD_MS = 300;
export const DIAL_FULL_MS = 4000;

/**
 * The keyboard's mode and what it holds.
 * @typedef {object} Hooks
 * @property {(id: KeyId, down: boolean) => void} press the machine's key, PULSE 1 or pedal
 * @property {(n: number) => number} getDial
 * @property {(n: number, v: number) => void} setDial
 */
export class Controls {
  /** @param {Hooks} hooks */
  constructor(hooks) {
    this.hooks = hooks;
    /** @type {Mode} */
    this.mode = "typing";
    /** @type {Map<string, Set<string>>} each control held, by its id, and who holds it: the pointer, or a PC key's code */
    this.holders = new Map();
    /** @type {Map<string, { dial: number; dir: -1 | 1; since: number; last: number }>} dial keys held, by code */
    this.turning = new Map();
    /** @type {((mode: Mode, by: "reader" | "program") => void)[]} */
    this.listeners = [];
  }

  /**
   * Sets the mode; every control held is let go (design/controls.md §2, rule 7).
   * @param {Mode} mode
   * @param {"reader" | "program"} by
   */
  setMode(mode, by) {
    this.releaseAll();
    if (mode === this.mode) return;
    this.mode = mode;
    for (const f of this.listeners) f(mode, by);
  }

  toggle() {
    this.setMode(this.mode === "typing" ? "controls" : "typing", "reader");
  }

  /**
   * Holds or lets go of a key, PULSE 1 or a pedal for one holder: the machine's control is down
   * while any holder holds it (§2, rule 7), so a key and the pointer may hold it together.
   * @param {KeyId} id
   * @param {string} holder "pointer" or "focus" (the strip), or a PC key's code
   * @param {boolean} down
   */
  hold(id, holder, down) {
    const k = String(id);
    const set = this.holders.get(k) ?? new Set();
    const was = set.size > 0;
    if (down) set.add(holder);
    else set.delete(holder);
    if (set.size) this.holders.set(k, set);
    else this.holders.delete(k);
    if (set.size > 0 !== was) this.hooks.press(id, set.size > 0);
  }

  /**
   * A PC key pressed in Controls.
   * @param {string} code
   * @param {number} now ms
   * @param {boolean} [repeat] the key's auto-repeat, ignored
   * @returns {boolean} whether the key is bound
   */
  keyDown(code, now, repeat = false) {
    const c = BINDINGS[code];
    if (!c) return false;
    if (repeat) return true;
    if ("key" in c) this.hold(c.key, code, true);
    else if (!this.turning.has(code)) {
      this.turning.set(code, { dial: c.dial, dir: c.dir, since: now, last: now });
      this.turnBy(c.dial, c.dir * DIAL_TAP);
    }
    return true;
  }

  /** @param {string} code */
  keyUp(code) {
    const c = BINDINGS[code];
    if (!c) return;
    if ("key" in c) this.hold(c.key, code, false);
    else this.turning.delete(code);
  }

  /**
   * Turns the dials whose keys are held, from the main loop.
   * @param {number} now ms
   */
  tick(now) {
    for (const t of this.turning.values()) {
      const from = Math.max(t.last, t.since + DIAL_HOLD_MS);
      if (now > from) this.turnBy(t.dial, (t.dir * 2 * (now - from)) / DIAL_FULL_MS);
      t.last = now;
    }
  }

  /** @param {number} n @param {number} d */
  turnBy(n, d) {
    this.hooks.setDial(n, Math.max(-1, Math.min(1, this.hooks.getDial(n) + d)));
  }

  /** Lets go of everything the keyboard holds (blur, a mode or program change, a dialog). */
  releaseAll() {
    for (const [k, set] of [...this.holders]) {
      for (const h of [...set]) if (isPcKey(h)) this.hold(k === "pulse1" || k.startsWith("pedal") ? /** @type {KeyId} */ (k) : Number(k), h, false);
    }
    this.turning.clear();
  }

  /**
   * What the keyboard holds now, by the console's names, in the order held.
   * @returns {string[]}
   */
  held() {
    /** @type {string[]} */
    const out = [];
    for (const [k, set] of this.holders) if ([...set].some(isPcKey)) out.push(k === "pulse1" ? "P1" : k === "pedal0" ? "F1" : k === "pedal1" ? "F2" : k);
    for (const t of this.turning.values()) out.push(`D${t.dial}${t.dir < 0 ? "−" : "+"}`);
    return out;
  }
}
