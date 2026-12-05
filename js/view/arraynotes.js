// SPDX-License-Identifier: Apache-2.0
//
// What the array's coefficients do to the picture, in a few clauses, for the line under the
// Array viewpoint's drawing (design/array-view.md §4). Only what differs from the identity is
// named. The rules are ours; the arithmetic is the array's (FJCC68 eqs. 5-7).

import { fromFrac } from "../sim/words.js";

/** @typedef {import("../sim/array.js").RegName} RegName */

/** How near a coefficient must be to count as its round value. */
const TOL = 0.02;

/**
 * A clause: a message key under array.note., and its values.
 * @typedef {{ key: string; params?: Record<string, string | number> }} Note
 */

/** @param {number} v @returns {string} */
const num = (v) => (Math.round(v * 1000) / 1000).toString().replace("-", "−");

/** @param {number} rad @returns {number} whole degrees, never -0 */
const deg = (rad) => Math.round((rad * 180) / Math.PI) + 0;

/**
 * A rotation's three turns, as RXYZ builds its matrix: R = Rz Ry Rx, the point turned about x,
 * then y, then z (programs/PCUBE.adept; the dials 0, 1 and 2 set z, x and y). Read back from R:
 * its last row is (-sin y, cos y sin x, cos y cos x), its first column (cos z cos y, sin z cos y,
 * -sin y). At y = ±90° x and z turn about the same axis, and z takes it all. Only the turns not 0
 * are named, z, x, y, the dials' order: "z 27°, x 18°, y −36°".
 * @param {number[][]} R
 * @returns {string}
 */
export function turnAngles(R) {
  const sy = Math.max(-1, Math.min(1, -R[2][0]));
  const y = Math.asin(sy);
  const lock = Math.abs(sy) > 0.9995;
  const x = lock ? 0 : Math.atan2(R[2][1], R[2][2]);
  const z = lock ? Math.atan2(-R[0][1], R[1][1]) : Math.atan2(R[1][0], R[0][0]);
  const parts = /** @type {[string, number][]} */ ([["z", deg(z)], ["x", deg(x)], ["y", deg(y)]]).filter(([, d]) => d !== 0);
  return parts.map(([a, d]) => `${a} ${String(d).replace("-", "−")}°`).join(", ");
}

/**
 * The clauses for a set of registers.
 * @param {Record<RegName, number>} regs half-words
 * @returns {Note[]}
 */
export function arrayNotes(regs) {
  const v = (/** @type {RegName} */ n) => fromFrac(regs[n]);
  const R = [0, 1, 2].map((i) => [0, 1, 2].map((j) => v(/** @type {RegName} */ (`R${i + 1}${j + 1}`))));
  const near = (/** @type {number} */ a, /** @type {number} */ b) => Math.abs(a - b) < TOL;
  /** @type {Note[]} */
  const notes = [];
  const identity = R.every((row, i) => row.every((x, j) => near(x, i === j ? 1 : 0)));
  // R's rows as unit vectors at right angles to each other: a rotation (full scale stands for 1)
  const dot = (/** @type {number} */ a, /** @type {number} */ b) => R[a][0] * R[b][0] + R[a][1] * R[b][1] + R[a][2] * R[b][2];
  const rotation = [0, 1, 2].every((a) => [0, 1, 2].every((b) => near(dot(a, b), a === b ? 1 : 0)));
  const inPlane = near(R[0][2], 0) && near(R[1][2], 0) && near(R[2][0], 0) && near(R[2][1], 0);
  if (identity) notes.push({ key: "identity" });
  else if (rotation && inPlane) notes.push({ key: "turn2d", params: { deg: Math.round((Math.atan2(R[1][0], R[0][0]) * 180) / Math.PI) } });
  else if (rotation) notes.push({ key: "turn3d", params: { angles: turnAngles(R) } });
  else {
    // the diagonal at 1 and a few others not 0: each adds part of one input to another output
    const diagonal = [0, 1, 2].every((i) => near(R[i][i], 1));
    if (diagonal) {
      for (let i = 0; i < 3; i++)
        for (let j = 0; j < 3; j++)
          if (i !== j && !near(R[i][j], 0)) {
            const params = { name: `R${i + 1}${j + 1}`, v: num(R[i][j]), o: "xyz"[i], i: "xyz"[j] };
            // x gaining part of y, or y of x: the picture leans in the plane of the screen
            notes.push({ key: i < 2 && j < 2 ? "lean" : "mix", params });
          }
    } else notes.push({ key: "other" });
  }
  const sc = v("SC");
  if (!near(sc, 1)) notes.push({ key: "scale", params: { v: num(sc) } });
  for (const [n, axis] of /** @type {const} */ ([["DX", "x"], ["DY", "y"], ["DZ", "z"]])) {
    const d = v(n);
    if (!near(d, 0)) notes.push({ key: `move.${axis}`, params: { name: n, v: num(d) } });
  }
  const ps = v("PS");
  if (!near(ps, 1)) notes.push({ key: "ps", params: { v: num(ps) } });
  return notes;
}

/** The clauses' keys, for the message table's check. */
export const NOTE_KEYS = ["identity", "turn2d", "turn3d", "lean", "mix", "other", "scale", "move.x", "move.y", "move.z", "ps"];
