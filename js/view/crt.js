// SPDX-License-Identifier: Apache-2.0
//
// The GDS1 scope's face: the beam's strokes, each with the time it was drawn, on a phosphor that
// glows and fades (R14; the arithmetic is in phosphor.js). The same view paints the full-
// resolution Screen viewpoint and the 3D scope face's texture, and finds where the light pen
// points.

import { gainFor, glowDeposit, light, PHOSPHORS } from "./phosphor.js";
import { rgbOf, token } from "./theme.js";

/** @typedef {import("../sim/dsply.js").Seg} Seg */
/** @typedef {import("./phosphor.js").Phosphor} Phosphor */

/** The afterglow's layer holds its light this many times over and is shown at a third: with
 * fading in steps to 0.75, a pixel that rounding keeps from fading (1 of 255) shows as nothing. */
const GLOW_SCALE = 3;
const GLOW_STEP = 0.75;

/** Inches of the picture (12 in square; BRO68, R16). */
export const FACE_IN = 12;
/**
 * The glass shown around the picture in the Screen viewpoint and the Tube's inset, in, each side:
 * the picture's edge stays clear of the rounded corners, as on the scope, whose glass reaches
 * beyond it (AMRMX writes its command line at the very foot, from the left edge). Ours.
 */
export const GLASS_MARGIN_IN = 0.4;

export class CrtView {
  /**
   * @param {HTMLCanvasElement} canvas
   * @param {{ size?: number; margin?: number }} [opts] size: a fixed size in pixels (for a canvas not
   *   on the page, such as the 3D view's scope face); otherwise the canvas follows its size on
   *   screen. margin: glass shown around the picture, in each side (the 3D face places its picture
   *   on the glass itself, and has none)
   */
  constructor(canvas, opts = {}) {
    this.canvas = canvas;
    /** @type {number | undefined} */
    this.size = opts.size;
    /** Inches the canvas spans: the picture and the glass around it. */
    this.span = FACE_IN + 2 * (opts.margin ?? 0);
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("no 2D canvas");
    this.ctx = ctx;
    /** @type {Phosphor} */
    this.phosphor = PHOSPHORS[0];
    /** Brightness of a fresh stroke relative to a steady 40 frames-a-second picture. */
    this.gain = 1;
    /** The phosphor's color. */
    this.color = "#7dff9b";
    /** The afterglow's layer (phosphor.js), its time, and the fading owed to it. */
    /** @type {OffscreenCanvas | null} */
    this.glow = null;
    /** @type {number | null} the simulated time the layer shows, null when empty */
    this.glowAt = null;
    /** The layer holds its light divided by this; it is faded only when this falls to
     * GLOW_STEP, so that 8-bit pixels are not rounded at every repaint. */
    this.glowFade = 1;
    this.glowColor = "#b6e35a";
    this.setPhosphor(PHOSPHORS[0]);
  }

  /** @param {Phosphor} p */
  setPhosphor(p) {
    this.phosphor = p;
    this.gain = gainFor(p);
    this.color = token(p.color, "#e6eeff");
    if (p.glow) this.glowColor = token(p.glow.color, "#b6e35a");
    this.glowAt = null;
  }

  /** Blanks the face: nothing lit (a surface left keeps no stale picture). */
  clear() {
    this.ctx.globalCompositeOperation = "source-over";
    this.ctx.globalAlpha = 1;
    this.ctx.fillStyle = token("--crt-face", "#050806");
    this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    this.glowAt = null;
  }

  /**
   * Brings the afterglow's layer to a time: what it held fades, the strokes ended since leave
   * their glow (phosphor.js).
   * @param {Seg[]} segs
   * @param {number} now
   * @param {number} k pixels an inch
   * @param {number} spot the spot's width, pixels
   * @returns {OffscreenCanvas | null} the layer, or null for a phosphor without one
   */
  afterglow(segs, now, k, spot) {
    const g = this.phosphor.glow;
    if (!g) return null;
    const S = this.canvas.width;
    if (!this.glow || this.glow.width !== S) {
      this.glow = new OffscreenCanvas(S, S);
      this.glowAt = null;
    }
    const gx = /** @type {OffscreenCanvasRenderingContext2D} */ (this.glow.getContext("2d"));
    const tau = g.tauUs;
    let since = this.glowAt;
    if (since === null || now < since || now - since > 8 * tau) {
      gx.globalCompositeOperation = "source-over";
      gx.clearRect(0, 0, S, S);
      this.glowFade = 1;
      since = now - 8 * tau;
    } else {
      this.glowFade *= Math.exp(-(now - since) / tau);
      if (this.glowFade <= GLOW_STEP) {
        gx.globalCompositeOperation = "destination-out";
        gx.globalAlpha = 1;
        gx.fillStyle = `rgba(0,0,0,${1 - this.glowFade})`;
        gx.fillRect(0, 0, S, S);
        this.glowFade = 1;
      }
    }
    this.glowAt = now;
    const LEVELS = 24;
    const paths = Array.from({ length: LEVELS }, () => new Path2D());
    const counts = new Array(LEVELS).fill(0);
    const d = (GLOW_SCALE * glowDeposit(g)) / this.glowFade;
    for (let n = segs.length - 1; n >= 0; n--) {
      const s = segs[n];
      if (s.t1 <= since) break;
      if (s.t1 > now || !s.vis) continue;
      const a = Math.min(1, d * Math.exp(-(now - s.t1) / tau) * Math.max(s.i0, s.i1));
      if (a < 0.004) continue;
      const lvl = Math.min(LEVELS - 1, Math.floor(Math.sqrt(a) * LEVELS));
      const x0 = S / 2 + s.x0 * k;
      const y0 = S / 2 - s.y0 * k;
      const x1 = S / 2 + s.x1 * k;
      const y1 = S / 2 - s.y1 * k;
      paths[lvl].moveTo(x0, y0);
      paths[lvl].lineTo(x1 + (x1 === x0 && y1 === y0 ? 0.01 : 0), y1);
      counts[lvl]++;
    }
    gx.globalCompositeOperation = "lighter";
    gx.strokeStyle = this.glowColor;
    gx.lineCap = "round";
    gx.lineWidth = spot * 1.8;
    for (let lvl = 0; lvl < LEVELS; lvl++) {
      if (!counts[lvl]) continue;
      gx.globalAlpha = ((lvl + 0.5) / LEVELS) ** 2;
      gx.stroke(paths[lvl]);
    }
    gx.globalAlpha = 1;
    return this.glow;
  }

  /** Matches the canvas's pixels to its size on screen. */
  fit() {
    if (this.size) {
      if (this.canvas.width !== this.size) this.canvas.width = this.canvas.height = this.size;
      return;
    }
    const r = this.canvas.getBoundingClientRect();
    const dpr = Math.min(2, globalThis.devicePixelRatio || 1);
    const w = Math.max(64, Math.round(r.width * dpr));
    if (this.canvas.width !== w || this.canvas.height !== w) {
      this.canvas.width = w;
      this.canvas.height = w;
    }
  }

  /**
   * Paints the face as an eye sees it over the interval (now - window, now].
   * @param {Seg[]} segs strokes with absolute times, oldest first
   * @param {number} now simulated microseconds
   * @param {number} windowUs the eye's window, simulated microseconds (eyeWindowUs)
   * @param {{ beam?: boolean }} [opts] beam: show the spot where the beam is now (slow motion)
   */
  paint(segs, now, windowUs, opts = {}) {
    this.fit();
    const { ctx, canvas } = this;
    const S = canvas.width;
    const k = S / this.span;
    const tau = this.phosphor.tauUs;
    const W = Math.max(windowUs, 1e-3);
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
    ctx.fillStyle = token("--crt-face", "#050806");
    ctx.fillRect(0, 0, S, S);
    const spot = Math.max(1.1, 0.02 * k);
    const glow = this.afterglow(segs, now, k, spot);
    if (glow) {
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = this.glowFade / GLOW_SCALE;
      ctx.drawImage(glow, 0, 0);
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 1;
    }
    const LEVELS = 24;
    /** @type {Path2D[]} */
    const paths = Array.from({ length: LEVELS }, () => new Path2D());
    const counts = new Array(LEVELS).fill(0);
    const oldest = now - 6 * tau - W;
    const X = (/** @type {number} */ x) => S / 2 + x * k;
    const Y = (/** @type {number} */ y) => S / 2 - y * k;
    /** @type {[number, number] | null} */
    let beamAt = null;
    /** Lines whose brightness changes along them (depth cueing): drawn one by one, each with a
     * gradient, so there are no joints to light up. @type {[number, number, number, number, number, number][]} */
    const graded = [];
    // walk back from the newest stroke
    for (let n = segs.length - 1; n >= 0; n--) {
      const s = segs[n];
      if (s.t1 < oldest) break;
      if (s.t0 > now) continue;
      const part = s.t1 > now ? (now - s.t0) / (s.t1 - s.t0) : 1;
      if (s.t1 > now) beamAt = [s.x0 + (s.x1 - s.x0) * part, s.y0 + (s.y1 - s.y0) * part];
      if (!s.vis) continue;
      const t = s.t0 + (Math.min(now, s.t1) - s.t0) / 2;
      const ageEnd = now - t;
      const ageStart = Math.max(0, ageEnd - W);
      const lit = light(ageStart, ageEnd, tau, W);
      const pieces = Math.max(1, Math.min(8, Math.ceil(Math.abs(s.i1 - s.i0) * 12)));
      if (pieces > 1 && graded.length < 1500) {
        const a0 = Math.min(1, lit * this.gain * s.i0);
        const a1 = Math.min(1, lit * this.gain * (s.i0 + (s.i1 - s.i0) * part));
        if (Math.max(a0, a1) >= 0.004) graded.push([X(s.x0), Y(s.y0), X(s.x0 + (s.x1 - s.x0) * part), Y(s.y0 + (s.y1 - s.y0) * part), a0, a1]);
        continue;
      }
      for (let p = 0; p < pieces; p++) {
        const u0 = (p / pieces) * part;
        const u1 = ((p + 1) / pieces) * part;
        const i = s.i0 + ((s.i1 - s.i0) * (u0 + u1)) / 2;
        const a = Math.min(1, lit * this.gain * i);
        if (a < 0.004) continue;
        const lvl = Math.min(LEVELS - 1, Math.floor(Math.sqrt(a) * LEVELS));
        const path = paths[lvl];
        path.moveTo(X(s.x0 + (s.x1 - s.x0) * u0), Y(s.y0 + (s.y1 - s.y0) * u0));
        const x1 = s.x0 + (s.x1 - s.x0) * u1;
        const y1 = s.y0 + (s.y1 - s.y0) * u1;
        // a zero-length stroke still lights a dot
        path.lineTo(X(x1) + (u1 === u0 || (x1 === s.x0 && y1 === s.y0) ? 0.01 : 0), Y(y1));
        counts[lvl]++;
      }
    }
    ctx.globalCompositeOperation = "lighter";
    ctx.lineCap = "round";
    for (let lvl = 0; lvl < LEVELS; lvl++) {
      if (!counts[lvl]) continue;
      const a = ((lvl + 0.5) / LEVELS) ** 2;
      ctx.strokeStyle = this.color;
      ctx.globalAlpha = a * 0.22;
      ctx.lineWidth = spot * 3.2;
      ctx.stroke(paths[lvl]);
      // the core with flat ends: a line dimming with depth is drawn in pieces, and round ends
      // would overlap at each joint and light a row of dots
      ctx.globalAlpha = a;
      ctx.lineWidth = spot;
      ctx.lineCap = "butt";
      ctx.stroke(paths[lvl]);
      ctx.lineCap = "round";
    }
    const rgb = rgbOf(this.color).join(",");
    for (const [x0, y0, x1, y1, a0, a1] of graded) {
      if (x0 === x1 && y0 === y1) continue;
      for (const [k, w] of [[0.22, spot * 3.2], [1, spot]]) {
        const g = ctx.createLinearGradient(x0, y0, x1, y1);
        g.addColorStop(0, `rgba(${rgb},${a0 * k})`);
        g.addColorStop(1, `rgba(${rgb},${a1 * k})`);
        ctx.strokeStyle = g;
        ctx.globalAlpha = 1;
        ctx.lineWidth = w;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
        ctx.stroke();
      }
    }
    if (opts.beam && beamAt) {
      ctx.globalAlpha = 1;
      ctx.fillStyle = token("--phosphor-core", "#e8ffe9");
      ctx.beginPath();
      ctx.arc(X(beamAt[0]), Y(beamAt[1]), Math.max(2, spot * 1.6), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
  }

  /**
   * Inches on the face for a point on the canvas (for the light pen).
   * @param {number} clientX
   * @param {number} clientY
   * @returns {[number, number]}
   */
  toInches(clientX, clientY) {
    const r = this.canvas.getBoundingClientRect();
    return [((clientX - r.left) / r.width - 0.5) * this.span, (0.5 - (clientY - r.top) / r.height) * this.span];
  }
}
