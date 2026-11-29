// SPDX-License-Identifier: Apache-2.0
//
// The console keyboard's keys (R18): its look and layout are ours, drawn as an ASCII keyboard of
// about 1970 was: upper case only; "bit-paired", as the Teletype's and the early ASCII terminals'
// were, so that SHIFT changes a key's code by one bit (1 and !, K and [, P and @), each key
// showing its shifted character above; ESC, CTRL, SHIFT, LINE FEED, RETURN and RUB OUT in a darker
// color, as function keys were set apart; four staggered rows on a 19 mm pitch and a space bar.
// A key sends its 7-bit code to the processor on channel 6 (ANK2; research/amrmx.md).

/**
 * @typedef {object} ConsoleKey
 * @property {string} id a name for the mesh
 * @property {string} label the main legend
 * @property {string} [upper] the shifted legend, above it
 * @property {number} code the 7-bit code, unshifted (0 for a modifier)
 * @property {"shift" | "ctrl"} [mod] a modifier, held for the next key
 * @property {boolean} [fn] a function key, set apart in a darker color
 * @property {number} x its center across, from the keyset's middle, in key widths
 * @property {number} row 0 the back row … 4 the space bar's
 * @property {number} [w] its width in key widths (1)
 */

/** Characters whose shifted code differs by bit 4 (0o20): bit-paired. */
const PAIRED = "123456789:;,-./KLMNOP";

/**
 * A character's code with SHIFT: one bit changed for a bit-paired key, else the same.
 * @param {number} code
 * @returns {number}
 */
export const shifted = (code) => (PAIRED.includes(String.fromCharCode(code)) ? code ^ 0o20 : code);

/**
 * The code a key sends, with the modifiers held.
 * @param {ConsoleKey} k
 * @param {{ shift?: boolean; ctrl?: boolean }} [held]
 * @returns {number}
 */
export function codeOf(k, held = {}) {
  let c = held.shift ? shifted(k.code) : k.code;
  if (held.ctrl && c >= 0o100) c &= 0o37;
  return c;
}

/** @type {ConsoleKey[]} */
export const CONSOLE_KEYS = (() => {
  /** @type {ConsoleKey[]} */
  const keys = [];
  /** @param {string} s @param {number} row @param {number} left the first key's left edge, in key widths */
  const chars = (s, row, left) =>
    [...s].forEach((ch, i) => {
      const code = ch.charCodeAt(0);
      const up = shifted(code) !== code ? String.fromCharCode(shifted(code)) : undefined;
      keys.push({ id: `k${code.toString(8)}`, label: ch, upper: up, code, x: left + i + 0.5, row });
    });
  /** @param {string} id @param {string} label @param {number} code @param {number} row @param {number} x @param {Partial<ConsoleKey>} [more] */
  const fn = (id, label, code, row, x, more = {}) => keys.push({ id, label, code, x, row, fn: true, ...more });
  // the digits, then : and -, from half a key in
  chars("1234567890:-", 0, 0.5);
  fn("esc", "ESC", 0o33, 1, 0.5);
  chars("QWERTYUIOP", 1, 1);
  fn("lf", "LINE FEED", 0o12, 1, 11.5);
  fn("cr", "RETURN", 0o15, 1, 12.5);
  fn("ctrl", "CTRL", 0, 2, 0.75, { mod: "ctrl" });
  chars("ASDFGHJKL;", 2, 1.25);
  fn("rubout", "RUB OUT", 0o177, 2, 11.75);
  fn("shift.l", "SHIFT", 0, 3, 0.5, { mod: "shift", w: 1.5 });
  chars("ZXCVBNM,./", 3, 1.5);
  fn("shift.r", "SHIFT", 0, 3, 12, { mod: "shift", w: 1 });
  keys.push({ id: "space", label: "", code: 0o40, x: 6.75, row: 4, w: 8 });
  // centered on the keyset's middle: the widest row, the second, is 13 keys
  for (const k of keys) k.x -= 6.5;
  return keys;
})();

/**
 * The key that sends a code, and the modifiers it needs: for the keyboard on the desk to show a
 * key typed on the reader's own keyboard going down.
 * @param {number} code
 * @returns {{ key: ConsoleKey; shift: boolean; ctrl: boolean } | null}
 */
export function keyOf(code) {
  const keys = CONSOLE_KEYS.filter((k) => !k.mod);
  // a key of its own first (RETURN, not CTRL M), then a shifted one, then a control code
  for (const key of keys) if (key.code === code) return { key, shift: false, ctrl: false };
  for (const key of keys) if (shifted(key.code) === code) return { key, shift: true, ctrl: false };
  for (const key of keys) if (key.code >= 0o100 && (key.code & 0o37) === code) return { key, shift: false, ctrl: true };
  return null;
}
