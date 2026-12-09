// SPDX-License-Identifier: Apache-2.0
//
// The GDS1 scope's face: the beam's strokes, each with the time it was drawn, on a phosphor that
// glows and fades (R14; the arithmetic is in phosphor.js). The same view paints the full-
// resolution Screen viewpoint and the 3D scope face's texture, and finds where the light pen
// points.

import { gainFor, glowDeposit, glowSteady, light, PHOSPHORS, shown, STEADY_US } from "./phosphor.js";
import { rgbOf, token } from "./theme.js";

/** @typedef {import("../sim/dsply.js").Seg} Seg */
/** @typedef {import("./phosphor.js").Phosphor} Phosphor */

/** An afterglow layer is faded only when its owed fading reaches this, so that its 8-bit pixels
 * are not rounded at every repaint. */
const GLOW_STEP = 0.75;
/** The afterglow's levels of brightness, a path each. */
const GLOW_LEVELS = 24;

/**
 * An afterglow layer (phosphor.js): one exponential of the encoded decay. Opaque black, its
 * strokes in the glow's color scaled by their brightness, so that a stroke drawn again takes the
 * brighter of the two (lighten) and fading scales every pixel.
 * @typedef {object} GlowLayer
 * @property {OffscreenCanvas} canvas
 * @property {number} w its weight
 * @property {number} tauUs its fading
 * @property {number | null} at the simulated time it shows, null when empty
 * @property {number} fade it holds its light divided by this, owed until GLOW_STEP
 */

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
    /** The afterglow's layers (phosphor.js). @type {GlowLayer[]} */
    this.glows = [];
    /** When each stroke, by its ends, was last drawn: one drawn again where it was holds a
     * steady picture's glow. @type {Map<string, number>} */
    this.seen = new Map();
    this.seenPruned = 0;
    /** The glow's color at each level of brightness. @type {string[]} */
    this.glowShades = [];
    this.glowColor = "#b6e35a";
    this.setPhosphor(PHOSPHORS[0]);
  }

  /** @param {Phosphor} p */
  setPhosphor(p) {
    this.phosphor = p;
    this.gain = gainFor(p);
    this.color = token(p.color, "#e6eeff");
    if (p.glow) this.glowColor = token(p.glow.color, "#b6e35a");
    this.glowShades = shades(this.glowColor);
    this.glows = [];
    this.seen.clear();
  }

  /** Blanks the face: nothing lit (a surface left keeps no stale picture). */
  clear() {
    this.ctx.globalCompositeOperation = "source-over";
    this.ctx.globalAlpha = 1;
    this.ctx.fillStyle = token("--crt-face", "#050806");
    this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    for (const l of this.glows) l.at = null;
    this.seen.clear();
  }

  /**
   * Brings the afterglow's layers to a time: what they held fades, the strokes ended since leave
   * their glow (phosphor.js).
   * @param {Seg[]} segs
   * @param {number} now
   * @param {number} k pixels an inch
   * @param {number} spot the spot's width, pixels
   * @param {number} periodUs the picture's frame period
   * @returns {GlowLayer[]} the layers, none for a phosphor without an afterglow
   */
  afterglow(segs, now, k, spot, periodUs) {
    const g = this.phosphor.glow;
    if (!g) return [];
    const S = this.canvas.width;
    if (this.glows.length !== g.terms.length || this.glows[0].canvas.width !== S) {
      this.glows = g.terms.map(({ w, tauUs }) => ({ canvas: new OffscreenCanvas(S, S), w, tauUs, at: null, fade: 1 }));
    }
    // each layer faded to now, and the time from which strokes are still to be added to it
    const since = this.glows.map((l) => {
      const gx = /** @type {OffscreenCanvasRenderingContext2D} */ (l.canvas.getContext("2d"));
      let from = l.at;
      if (from === null || now < from || now - from > 8 * l.tauUs) {
        gx.globalCompositeOperation = "source-over";
        gx.globalAlpha = 1;
        gx.fillStyle = "#000";
        gx.fillRect(0, 0, S, S);
        l.fade = 1;
        from = now - 8 * l.tauUs;
      } else {
        l.fade *= Math.exp(-(now - from) / l.tauUs);
        if (l.fade <= GLOW_STEP) {
          gx.globalCompositeOperation = "source-over";
          gx.globalAlpha = 1;
          gx.fillStyle = `rgba(0,0,0,${1 - l.fade})`;
          gx.fillRect(0, 0, S, S);
          l.fade = 1;
        }
      }
      l.at = now;
      return from;
    });
    const oldest = Math.min(...since);
    let first = segs.length;
    while (first > 0 && segs[first - 1].t1 > oldest) first--;
    const D = glowDeposit(g);
    const steady = glowSteady(g, Math.max(1000, periodUs));
    /** @type {Path2D[][]} */
    const paths = this.glows.map(() => Array.from({ length: GLOW_LEVELS }, () => new Path2D()));
    const counts = this.glows.map(() => new Array(GLOW_LEVELS).fill(0));
    // oldest first, so that a stroke drawn twice since the last repaint is seen as drawn again
    for (let n = first; n < segs.length; n++) {
      const s = segs[n];
      if (s.t1 > now || !s.vis) continue;
      const key = `${Math.round(s.x0 * 2000)},${Math.round(s.y0 * 2000)},${Math.round(s.x1 * 2000)},${Math.round(s.y1 * 2000)}`;
      const last = this.seen.get(key);
      const again = last !== undefined && s.t1 > last && s.t1 - last <= 1.5 * periodUs;
      if (last === undefined || s.t1 > last) this.seen.set(key, s.t1);
      const e = shown(D * (again ? steady : 1) * Math.max(s.i0, s.i1));
      const x0 = S / 2 + s.x0 * k;
      const y0 = S / 2 - s.y0 * k;
      const x1 = S / 2 + s.x1 * k;
      const y1 = S / 2 - s.y1 * k;
      this.glows.forEach((l, j) => {
        if (s.t1 <= since[j]) return;
        const v = Math.min(1, (e * Math.exp(-(now - s.t1) / l.tauUs)) / l.fade);
        if (v < 0.004) return;
        const lvl = Math.min(GLOW_LEVELS - 1, Math.floor(v * GLOW_LEVELS));
        paths[j][lvl].moveTo(x0, y0);
        paths[j][lvl].lineTo(x1 + (x1 === x0 && y1 === y0 ? 0.01 : 0), y1);
        counts[j][lvl]++;
      });
    }
    this.glows.forEach((l, j) => {
      const gx = /** @type {OffscreenCanvasRenderingContext2D} */ (l.canvas.getContext("2d"));
      gx.globalCompositeOperation = "lighten";
      gx.globalAlpha = 1;
      gx.lineCap = "round";
      gx.lineWidth = spot * 1.8;
      for (let lvl = 0; lvl < GLOW_LEVELS; lvl++) {
        if (!counts[j][lvl]) continue;
        gx.strokeStyle = this.glowShades[lvl];
        gx.stroke(paths[j][lvl]);
      }
    });
    // strokes not drawn again for a while are forgotten
    if (now - this.seenPruned > 2e6 || this.seen.size > 200000) {
      for (const [key, t] of this.seen) if (now - t > 4 * periodUs + 1e6) this.seen.delete(key);
      this.seenPruned = now;
    }
    return this.glows;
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
   * @param {{ beam?: boolean; periodUs?: number }} [opts] beam: show the spot where the beam is now
   *   (slow motion); periodUs: the picture's frame period, for its afterglow (R14)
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
    const glows = this.afterglow(segs, now, k, spot, opts.periodUs ?? STEADY_US);
    if (glows.length) {
      ctx.globalCompositeOperation = "lighter";
      for (const l of glows) {
        ctx.globalAlpha = l.w * l.fade;
        ctx.drawImage(l.canvas, 0, 0);
      }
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

/**
 * A color at each of the afterglow's levels of brightness: its channels scaled.
 * @param {string} color "#rrggbb"
 * @returns {string[]}
 */
function shades(color) {
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(color.trim());
  const [r, g, b] = m ? [m[1], m[2], m[3]].map((h) => parseInt(h, 16)) : [182, 227, 90];
  return Array.from({ length: GLOW_LEVELS }, (_, lvl) => {
    const f = (lvl + 0.5) / GLOW_LEVELS;
    return `rgb(${Math.round(r * f)},${Math.round(g * f)},${Math.round(b * f)})`;
  });
}
