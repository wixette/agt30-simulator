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
const isPcKey = (holder) => holder !== "pointer" && holder !== "focus";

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
 * A control's name, for keeping bindings and finding them: 0-15, pulse1, pedal0, pedal1, or a
 * dial's step, d0- and d0+ to d5- and d5+.
 * @param {Control | KeyId} c
 * @returns {string}
 */
export function controlId(c) {
  if (typeof c !== "object") return String(c);
  return "key" in c ? String(c.key) : `d${c.dial}${c.dir < 0 ? "-" : "+"}`;
}

/**
 * A control from its name (controlId), or undefined.
 * @param {string} id
 * @returns {Control | undefined}
 */
export function controlOf(id) {
  if (id === "pulse1" || id === "pedal0" || id === "pedal1") return { key: id };
  if (/^(1[0-5]|[0-9])$/.test(id)) return { key: Number(id) };
  const m = /^d([0-5])([-+])$/.exec(id);
  return m ? { dial: Number(m[1]), dir: m[2] === "-" ? -1 : 1 } : undefined;
}

/**
 * The PC key bound to a function key, PULSE 1 or a pedal, or a dial's step.
 * @param {KeyId | { dial: number; dir: -1 | 1 }} what
 * @param {ReadonlyMap<string, Control> | Readonly<Record<string, Control>>} [bindings] the standard layout if not given
 * @returns {string | undefined} its code
 */
export function codeFor(what, bindings = BINDINGS) {
  const want = controlId(typeof what === "object" ? what : { key: what });
  for (const [code, c] of bindings instanceof Map ? bindings : Object.entries(bindings)) if (controlId(c) === want) return code;
  return undefined;
}

/** The layout's version, kept with the reader's bindings: a later standard does not mix with them (§5). */
export const LAYOUT_VERSION = 1;
/** Where the reader's bindings and each program's start are kept in the browser (§5). */
export const STORAGE_KEY = "agt30.controls";

/**
 * Whether a key may be bound: not one the page or the browser keeps, nor a modifier but Shift (§2, rule 5).
 * @param {string} code
 * @returns {boolean}
 */
export const bindable = (code) => code !== "" && code !== "Unidentified" && !RESERVED.includes(code) && !/^(Control|Alt|Meta|OS|Fn|CapsLock)/.test(code);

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
    /** @type {Map<string, Control>} the reader's bindings, by key code: the standard layout until changed (§5) */
    this.bindings = new Map(Object.entries(BINDINGS));
    /** @type {Map<string, Mode>} each program's start, where the reader chose one (§2, rule 1) */
    this.starts = new Map();
    /** @type {(() => void)[]} told when the bindings or the starts change */
    this.changed = [];
  }

  /**
   * The key bound to a control, by the reader's bindings.
   * @param {KeyId | { dial: number; dir: -1 | 1 }} what
   * @returns {string | undefined}
   */
  codeFor(what) {
    return codeFor(what, this.bindings);
  }

  /**
   * Binds a key to a control (§5): the key leaves the control it held, which is then unbound, and
   * the control leaves its old key. Everything held is let go first.
   * @param {Control} control
   * @param {string} code
   * @returns {{ ok: boolean; from?: Control }} ok false for a key that may not be bound; from, the control the key held before
   */
  bind(control, code) {
    if (!bindable(code)) return { ok: false };
    this.releaseAll();
    const id = controlId(control);
    const from = this.bindings.get(code);
    for (const [k, c] of [...this.bindings]) if (controlId(c) === id) this.bindings.delete(k);
    this.bindings.set(code, control);
    this.tell();
    return { ok: true, from: from && controlId(from) !== id ? from : undefined };
  }

  /** Back to the standard layout (§5). */
  reset() {
    this.releaseAll();
    this.bindings = new Map(Object.entries(BINDINGS));
    this.tell();
  }

  /**
   * A program's start (§2, rule 1): the reader's choice, else its manifest's.
   * @param {string} program its id
   * @param {Mode} manifest
   * @returns {Mode}
   */
  startFor(program, manifest) {
    return this.starts.get(program) ?? manifest;
  }

  /**
   * Sets a program's start; the manifest's is not kept, so that a later manifest's is followed.
   * @param {string} program
   * @param {Mode} mode
   * @param {Mode} manifest
   */
  setStart(program, mode, manifest) {
    if (mode === manifest) this.starts.delete(program);
    else this.starts.set(program, mode);
    this.tell();
  }

  tell() {
    for (const f of this.changed) f();
  }

  /** @returns {string} the bindings and the starts, as kept in the browser */
  save() {
    /** @type {Record<string, string>} */
    const bindings = {};
    for (const [code, c] of this.bindings) bindings[code] = controlId(c);
    return JSON.stringify({ version: LAYOUT_VERSION, bindings, starts: Object.fromEntries(this.starts) });
  }

  /**
   * Restores what save() kept. Bindings of another layout's version are dropped, the starts kept;
   * anything unreadable is ignored.
   * @param {string | null} text
   */
  restore(text) {
    if (!text) return;
    try {
      const o = JSON.parse(text);
      if (o && typeof o.starts === "object") {
        for (const [id, m] of Object.entries(o.starts)) if (m === "typing" || m === "controls") this.starts.set(id, m);
      }
      if (o && o.version === LAYOUT_VERSION && typeof o.bindings === "object") {
        /** @type {Map<string, Control>} */
        const b = new Map();
        const seen = new Set();
        for (const [code, id] of Object.entries(o.bindings)) {
          const c = typeof id === "string" ? controlOf(id) : undefined;
          if (c && bindable(code) && !seen.has(id)) (b.set(code, c), seen.add(id));
        }
        this.bindings = b;
      }
    } catch {
      // kept by another build, or edited by hand: the standard layout stands
    }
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
    const c = this.bindings.get(code);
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
    // a key let go goes up whatever it is bound to now
    for (const [k, set] of [...this.holders]) if (set.has(code)) this.hold(k === "pulse1" || k.startsWith("pedal") ? /** @type {KeyId} */ (k) : Number(k), code, false);
    this.turning.delete(code);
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
