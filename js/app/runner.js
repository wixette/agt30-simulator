// SPDX-License-Identifier: Apache-2.0
//
// The page's main loop: it advances the machine by the wall time that passed, times the time
// scale (D2), and asks the views to paint. In slowed time the waits in which the beam draws
// nothing are skipped (at 1/100,000 a 25 ms frame period would take 40 minutes), and statements
// being typed go at the Teletype's own pace, in any time.

/** @typedef {import("../sim/agt.js").Agt30} Agt30 */

/** The most wall time one repaint may advance, ms: a hidden tab does not run away. */
const MAX_WALL_MS = 100;
/** The longest wait skipped at once in slowed time when a program drives AVG1 itself, us. */
const SKIP_LIMIT_US = 25000;

export class Runner {
  /** @param {() => Agt30} machine the machine now (Reset replaces it) */
  constructor(machine) {
    this.machine = machine;
    /** Simulated time per wall time: 1, 1/1,000 or 1/100,000. */
    this.scale = 1;
    /** Time stopped by the Array's Step, until a time is chosen again. */
    this.paused = false;
    /** In slowed time, a program driving AVG1 itself is run on a microsecond at a time, not 20,
     * so that the Array catches each point as it enters (its ripple, design/array-view.md §7). */
    this.fine = false;
    /** @type {((dtUs: number) => void)[]} called after each step, with the simulated time it took */
    this.listeners = [];
    /** @type {number | null} */
    this.last = null;
    this.tick = this.tick.bind(this);
  }

  start() {
    requestAnimationFrame(this.tick);
  }

  /**
   * Pauses time and moves on to the next point through the array: the next stroke whose point is
   * not the one now, as the Array's Step (design/array-view.md §7). Gives up after a frame or so.
   */
  step() {
    this.paused = true;
    const agt = this.machine();
    let i = agt.segs.length - 1;
    while (i >= 0 && agt.segs[i].t0 > agt.now) i--;
    const cur = i >= 0 ? agt.segs[i] : undefined;
    const start = agt.now;
    while (agt.now - start < 2 * SKIP_LIMIT_US) {
      const next = agt.segs.find((s) => s.t0 > agt.now && s.inp && s.inp !== cur?.inp);
      if (next) {
        agt.advance(next.t0);
        break;
      }
      if (agt.bare) agt.untilStroke(agt.now + SKIP_LIMIT_US, 1);
      else agt.advance(agt.nextTick > agt.now ? agt.nextTick : agt.now + 1000);
      // a stroke made by running on, by a program driving AVG1: it has begun, and is the next
      const last = agt.segs.at(-1);
      if (agt.bare && last && last !== cur && last.inp && last.t0 <= agt.now) break;
    }
    for (const f of this.listeners) f(0);
  }

  /** @param {number} t */
  tick(t) {
    const wall = this.last === null ? 16.7 : Math.min(MAX_WALL_MS, t - this.last);
    this.last = t;
    const agt = this.machine();
    let dt = this.paused ? 0 : wall * 1000 * this.scale;
    if (agt.sending.length) dt = Math.max(dt, wall * 1000);
    if (this.scale < 0.01 && !this.paused) {
      // skip to the next stroke, or to the next frame's tick, when the beam would only wait
      const segs = agt.segs;
      const under = segs.length && segs[segs.length - 1].t1 > agt.now ? segs.find((s) => s.t1 > agt.now) : undefined;
      if (under && under.t0 > agt.now + 2) dt = Math.max(dt, under.t0 - agt.now);
      else if (!under && agt.image !== null && agt.nextTick > agt.now) dt = Math.max(dt, agt.nextTick - agt.now);
      // a program driving AVG1 itself (AMRMX and NCSU's games): run on to its next stroke, up to a
      // frame at 40 a second
      else if (!under && agt.bare) {
        agt.untilStroke(agt.now + SKIP_LIMIT_US, this.fine ? 1 : undefined);
        dt = 0;
      }
    }
    if (dt > 0) agt.advance(agt.now + dt);
    for (const f of this.listeners) f(dt);
    requestAnimationFrame(this.tick);
  }
}
