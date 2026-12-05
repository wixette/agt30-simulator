// SPDX-License-Identifier: Apache-2.0
//
// The array's work done by the processor alone, timed (design/array-view.md §6): programs/XFORM.adept
// assembled into a core of its own and run on a DPR-2 of its own, never the machine's, from its
// entry to its return, reading the time the simulator charges (js/sim/dpr2.js TIME). It folds the
// array's registers into one matrix once, then transforms the letter A's thirteen points.

import { assemble } from "./adept.js";
import { Dpr2, opName } from "./dpr2.js";
import { Core } from "./image.js";

/** Where the routine is assembled: anywhere, in a core of its own. */
const ORIGIN = 0o1000;

/**
 * @typedef {object} XformTime
 * @property {number} foldUs folding PS, SC and D into the matrix and displacement, once a transform
 * @property {number} pointUs a point, on average
 * @property {number} points how many it transformed
 * @property {number} multiplies the multiplications a point took
 * @property {Core} core the core afterwards, for its results
 * @property {(name: string) => number} at a symbol's address
 */

/**
 * Runs XFORM once and times it.
 * @param {string} src programs/XFORM.adept
 * @returns {XformTime}
 */
export function timeXform(src) {
  const core = new Core();
  const r = assemble(core, src, ORIGIN);
  if (r.errors.length) throw new Error(`XFORM: ${r.errors[0].message} (line ${r.errors[0].line})`);
  const at = (/** @type {string} */ name) => {
    const a = core.symbols.get(name);
    if (a === undefined) throw new Error(`XFORM: no ${name}`);
    return a;
  };
  const cpu = new Dpr2(core);
  cpu.LC = at("XFORM") + 1;
  let multiplies = 0;
  /** Runs to an address; counts the multiplications on the way. @param {number} stop */
  const runTo = (stop) => {
    for (let guard = 0; cpu.LC !== stop; guard++) {
      if (guard > 1e6) throw new Error("XFORM did not finish");
      if (/^MPY/.test(opName(core.read(cpu.LC)) ?? "")) multiplies++;
      cpu.step();
    }
    return cpu.time;
  };
  const t0 = cpu.time;
  const t1 = runTo(at("XF.PT"));
  const folded = multiplies;
  const t2 = runTo(at("XF.END"));
  const points = 13;
  return { foldUs: t1 - t0, pointUs: (t2 - t1) / points, points, multiplies: (multiplies - folded) / points, core, at };
}
