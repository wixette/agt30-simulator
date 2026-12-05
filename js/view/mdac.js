// SPDX-License-Identifier: Apache-2.0
//
// One multiplying DAC as Adage drew its "hybrid multiplying element" in 1966 (HT66, Fig. 3):
// the input voltage through a resistor per bit, R for the sign (fed from an inverter, -e_in),
// 2R, 4R, 8R and so on for the value bits, each switched onto one summing line by its bit; an
// amplifier with R in its feedback gives e_out = -N e_in. The figure shows four branches and
// "etc."; here the register's fifteen bits (sign and 14) each have one, 2R to 2^14 R. Whether
// the AGT-30's MDACs were built this way is not documented: FJCC68 p. 750 cites this paper for
// them. The Array viewpoint's close-up draws it (design/array-view.md §5).

/** The value bits after the sign. */
export const VALUE_BITS = 14;

/**
 * A branch of the element: its bit, its resistor as a multiple of R, its weight, and what it
 * adds to N with the code given.
 * @typedef {{ bit: number; on: boolean; ohms: number; weight: number; adds: number }} Branch
 */

/**
 * The branches for a 15-bit code, the sign first. The sign's branch takes -e_in through R,
 * so it weighs -1; value bit k (k = 1 for the highest) goes through 2^k R and weighs 2^-k.
 * @param {number} code a half-word
 * @returns {Branch[]}
 */
export function mdacBranches(code) {
  /** @type {Branch[]} */
  const out = [];
  const sign = ((code >> VALUE_BITS) & 1) === 1;
  out.push({ bit: VALUE_BITS, on: sign, ohms: 1, weight: -1, adds: sign ? -1 : 0 });
  for (let k = 1; k <= VALUE_BITS; k++) {
    const bit = VALUE_BITS - k;
    const on = ((code >> bit) & 1) === 1;
    out.push({ bit, on, ohms: 2 ** k, weight: 2 ** -k, adds: on ? 2 ** -k : 0 });
  }
  return out;
}

/**
 * N as the figure's summing line adds it up. With the sign bit set this is one step (2^-14)
 * below the ones' complement value the registers hold: the figure says "1's complement for
 * negative numbers" but does not show how that step was made up.
 * @param {number} code
 * @returns {number}
 */
export const mdacSum = (code) => mdacBranches(code).reduce((a, b) => a + b.adds, 0);

/**
 * The code with one bit flipped: the close-up's copy, never the register.
 * @param {number} code
 * @param {number} bit 0 to 14
 * @returns {number}
 */
export const flipBit = (code, bit) => (code ^ (1 << bit)) & 0o77777;
