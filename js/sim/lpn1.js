// SPDX-License-Identifier: Apache-2.0
//
// The light pen, LPN1 (SRM5): a photocell behind a lens, with a fingertip switch, that sees the
// beam pass within its field of view. The AGT has one, pointed by the page. Both ways of drawing
// see the same pen: AVG1 at register level, under AMRMX, where the pen sets its hit bit and
// interrupts (avg1.js), and the simulator's own DSPLY, which enters the hit in its table (R11).
// Its field of view, 0.15 in, is ours (R26).

/** The pen's field of view on the face of the tube, inches (ours, R26). */
export const PEN_APERTURE_IN = 0.15;

export class LightPen {
  constructor() {
    /** Where it points, inches from the center. */
    this.x = 0;
    this.y = 0;
    /** Its fingertip switch. */
    this.pressed = false;
    this.aperture = PEN_APERTURE_IN;
  }

  /**
   * Where along a stroke the beam passes nearest the pen, 0 to 1, if within its field of view,
   * or null.
   * @param {number} x0 inches
   * @param {number} y0
   * @param {number} x1
   * @param {number} y1
   * @returns {number | null}
   */
  sees(x0, y0, x1, y1) {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const l2 = dx * dx + dy * dy;
    const u = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((this.x - x0) * dx + (this.y - y0) * dy) / l2));
    return Math.hypot(this.x - (x0 + u * dx), this.y - (y0 + u * dy)) <= this.aperture ? u : null;
  }
}
