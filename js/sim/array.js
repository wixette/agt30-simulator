// SPDX-License-Identifier: Apache-2.0
//
// The hybrid coordinate transformation array of the AGT-30 (FJCC68 p. 751, eqs. 5-7; GIM72
// Fig. 9):
//
//     x' = PS [ DX + SC (R11 x + R12 y + R13 z) ]
//     y' = PS [ DY + SC (R21 x + R22 y + R23 z) ]
//     z' = PS [ DZ + SC (R31 x + R32 y + R33 z) ]
//
// Every coefficient sits in a register as a 15-bit one's-complement fraction, loaded by the
// processor. Each multiplication is a multiplying DAC, whose digital input is the coefficient
// and whose analog input is the signal coming in; each sum is an operational amplifier. As
// FJCC68's Fig. 9 wires them, PS converts a reference; SC and DX-DZ multiply PS's output; x, y
// and z enter as codes to the MDACs X, Y and Z, which multiply PS * SC; each of those feeds its
// column of R's; each row's products and its D are summed: 9 + 7 multiplications besides PS,
// 12 sums (`wires`, which the Array viewpoint draws). It comes to the formula above. x', y' and
// z' leave as voltages, full scale +-10 V, which the vector generator takes as +-10 inches
// (DSPLY p. 22: full scale spans a 20-inch square).
//
// The array computes exactly on the quantized numbers (D8). Its analog error is modeled but
// off: every MDAC has a small gain error and every row's amplifier an offset, which drift
// until the array is recalibrated, "about once a year" (CCT20). `drift` (0 = just calibrated,
// 1 = a year on) scales them. The sizes of the errors are our estimate (R5), drawn from a
// fixed seed so that one machine keeps its own faults.

import { fromFrac } from "./words.js";

/** The registers, by name, in the order the diagrams draw them. */
export const REGISTERS = /** @type {const} */ (["R11", "R12", "R13", "R21", "R22", "R23", "R31", "R32", "R33", "SC", "DX", "DY", "DZ", "PS"]);
/** @typedef {typeof REGISTERS[number]} RegName */

/** The settling time of an output to 0.01 % (SRM5 GHA4, the Model 5's array; FJCC68 gives under
 * 4 us a point, M. Howard remembers about 4.7 us, R25). It paces the Array view's ripple only: the
 * array works while the vector before is drawn, and is not charged. */
export const SETTLE_US = 2;
/** Every multiplication and summation of one transformation, within (FJCC68 p. 751). */
export const TRANSFORM_US = 4;
/** A multiplier's gain error a year after calibration, at most (R5, our estimate). */
export const DRIFT_GAIN = 0.012;
/** A row's offset a year after calibration, at most, as a fraction of full scale (R5). */
export const DRIFT_OFFSET = 0.004;

/**
 * A small deterministic random source (mulberry32).
 * @param {number} seed
 * @returns {() => number} uniform in [0, 1)
 */
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The MDACs of Fig. 9, in the drawing's order: PS, SC, DX-DZ, X-Z, then R11-R33 by rows. */
export const MDACS = /** @type {const} */ (["PS", "SC", "DX", "DY", "DZ", "X", "Y", "Z", "R11", "R12", "R13", "R21", "R22", "R23", "R31", "R32", "R33"]);
/** @typedef {typeof MDACS[number]} MdacName */

/**
 * Every signal of one transformation, as FJCC68's Fig. 9 wires the array, as fractions of full
 * scale: PS converts the reference; SC and DX-DZ multiply PS's output; X, Y and Z, whose codes
 * are the point's, multiply SC's; each feeds its column of R's; a row's amplifier sums its
 * D and its three products.
 * @typedef {object} Wires
 * @property {number} ps PS's output: the reference times PS
 * @property {number} sc SC's: PS * SC
 * @property {[number, number, number]} d DX-DZ's: PS * D
 * @property {[number, number, number]} col X-Z's: PS * SC * x, y, z
 * @property {number[][]} prod the R's, [row][column]: Rij * PS * SC * xj
 * @property {[number, number, number]} sum each row's amplifier, before the output's limit
 * @property {[number, number, number]} out x', y', z': the sums, held to full scale
 */

export class HybridArray {
  constructor() {
    /** @type {Record<RegName, number>} the registers' half-words */
    this.reg = /** @type {Record<RegName, number>} */ ({});
    for (const r of REGISTERS) this.reg[r] = 0;
    this.reg.R11 = this.reg.R22 = this.reg.R33 = this.reg.SC = this.reg.PS = 0o37777;
    /** 0 = just calibrated; 1 = a year since calibration (off: 0). */
    this.drift = 0;
    /** Register loads since reset. */
    this.loads = 0;
    /** Transformations since reset. */
    this.transforms = 0;
    /** @type {Record<RegName, number> | null} a copy of the registers, shared until one is loaded */
    this.snap = null;
    const r = rng(1968);
    /** @type {number[]} gain error of each MDAC, in MDACS's order, at drift 1 */
    this.gainErr = MDACS.map(() => (r() * 2 - 1) * DRIFT_GAIN);
    /** @type {number[]} offset of each row's summing amplifier at drift 1 */
    this.offsetErr = Array.from({ length: 3 }, () => (r() * 2 - 1) * DRIFT_OFFSET);
  }

  /**
   * Loads a register with a half-word, as the processor does over the transfer bus.
   * @param {RegName} name
   * @param {number} half
   */
  load(name, half) {
    if (this.reg[name] !== half) this.snap = null;
    this.reg[name] = half;
    this.loads++;
  }

  /**
   * The registers as they are now, one copy shared by the strokes drawn until a register
   * changes, so that a view can tell the strokes of one set of coefficients.
   * @returns {Record<RegName, number>}
   */
  snapshot() {
    this.snap ??= { ...this.reg };
    return this.snap;
  }

  /**
   * The value of a register as a fraction.
   * @param {RegName} name
   * @returns {number}
   */
  value(name) {
    return fromFrac(this.reg[name]);
  }

  /**
   * Transforms one point: three 15-bit inputs in, three analog outputs out (fractions of full
   * scale; times 10 for volts or inches).
   * @param {number} xh
   * @param {number} yh
   * @param {number} zh
   * @returns {[number, number, number]}
   */
  transform(xh, yh, zh) {
    this.transforms++;
    return this.wires(this.reg, [xh, yh, zh]).out;
  }

  /**
   * One transformation, signal by signal, for given registers and inputs (Fig. 9).
   * @param {Record<RegName, number>} reg half-words
   * @param {[number, number, number]} input x, y, z half-words
   * @returns {Wires}
   */
  wires(reg, input) {
    const g = (/** @type {MdacName} */ m) => 1 + this.gainErr[MDACS.indexOf(m)] * this.drift;
    const val = (/** @type {RegName} */ n) => fromFrac(reg[n]);
    const x = input.map(fromFrac);
    const ps = val("PS") * g("PS");
    const sc = ps * val("SC") * g("SC");
    const d = /** @type {[number, number, number]} */ (/** @type {const} */ (["DX", "DY", "DZ"]).map((n) => ps * val(n) * g(n)));
    const col = /** @type {[number, number, number]} */ (/** @type {const} */ (["X", "Y", "Z"]).map((n, j) => sc * x[j] * g(n)));
    const prod = [0, 1, 2].map((i) => [0, 1, 2].map((j) => {
      const n = /** @type {RegName & MdacName} */ (`R${i + 1}${j + 1}`);
      return col[j] * val(n) * g(n);
    }));
    const sum = /** @type {[number, number, number]} */ ([0, 1, 2].map((i) => d[i] + prod[i][0] + prod[i][1] + prod[i][2] + this.offsetErr[i] * this.drift));
    const out = /** @type {[number, number, number]} */ (sum.map((v) => Math.max(-1, Math.min(1, v))));
    return { ps, sc, d, col, prod, sum, out };
  }
}
