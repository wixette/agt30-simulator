// SPDX-License-Identifier: Apache-2.0
//
// The Array viewpoint's surface (design/array-view.md): three panes read left to right, as the
// signal flows. In plots the points going into the array under the coefficients now; the middle
// draws the array as FJCC68's Fig. 9 wires it, with every coefficient and every signal of the
// point now in it; Out is the live screen. Codes are drawn in the digital blue, signals in the
// analog orange, as in docs/overview/array.svg. The point now in the array is ringed in In and
// in Out.
//
// In slowed time a new point's signals spread through the drawing in four steps, in the order
// each depends on the last (the point's codes, the columns, the products, the sums). That ripple
// is a teaching device, slower than the real thing: the real array settled all at once, in about
// 2 us (SRM5 GHA4; M. Howard remembers about 4.7 us, R25).

import { MDACS, SETTLE_US } from "../sim/array.js";
import { fromFrac } from "../sim/words.js";
import { CrtView, GLASS_MARGIN_IN } from "./crt.js";
import { arrayNotes } from "./arraynotes.js";
import { MdacView } from "./mdacview.js";

/** @typedef {import("../sim/dsply.js").Seg} Seg */
/** @typedef {import("../sim/array.js").RegName} RegName */
/** @typedef {import("../sim/array.js").MdacName} MdacName */
/** @typedef {import("../sim/array.js").Wires} Wires */
/** @typedef {import("../sim/agt.js").Agt30} Agt30 */

const SVG = "http://www.w3.org/2000/svg";
/** The strokes In looks back over for the coefficients now, us: more than a frame at any RATE. */
const IN_WINDOW_US = 60000;
/** The most strokes In draws. */
const IN_MAX = 4000;
/** How long the ripple takes, us of machine time, at most: four times the real settling, so that
 * at 1/100,000 each step lasts a fifth of a second and its order can be followed (ours). */
const RIPPLE_US = 4 * SETTLE_US;
/** How often the drawing is refreshed at real time, ms (spec §7: about ten times a second). */
const REAL_REFRESH_MS = 100;

// ---- the drawing's geometry (the overview's Figure 6, the same layout) ----

const BW = 76; // a box's width and height
const BH = 46;
const TOP = 46;
const MID = TOP + BH / 2;
const PS_X = 30;
const SC_X = 172;
const COLS = [350, 530, 710]; // the centers of X, Y and Z
const ROWS = [150, 252, 354]; // the tops of the rows' boxes
const SX = 880; // the amplifiers
const W = 1090;
const H = 472;

/**
 * The step in which a signal changes, in the ripple: what it depends on comes first.
 * @type {Record<string, number>}
 */
const STAGE = { ps: 0, sc: 1, d: 1, col: 1, prod: 2, sum: 3 };

/** A frame at 40 a second, us (SRM5 AVG1's figure for the vector generator). */
export const FRAME_US = 25000;
/** The points the processor alone could transform in a frame, before drawing any. @param {number} pointUs */
export const framePoints = (pointUs) => Math.floor(FRAME_US / pointUs);

/**
 * The signals on an MDAC's input and output, as label keys.
 * @param {MdacName} m
 * @returns {string[]}
 */
function boxWires(m) {
  if (m === "PS") return ["ps"];
  if (m === "SC") return ["ps", "sc"];
  if (m[0] === "D") return ["ps", `d.${"XYZ".indexOf(m[1])}`];
  if (m.length === 1) return ["sc", `col.${"XYZ".indexOf(m)}`];
  const i = Number(m[1]) - 1;
  const j = Number(m[2]) - 1;
  return [`col.${j}`, `prod.${i}.${j}`];
}

/**
 * Sets a text only when it changes: rewriting text under the pointer costs clicks in Safari.
 * @param {Element | undefined | null} e
 * @param {string} text
 */
const setText = (e, text) => {
  if (e && e.textContent !== text) e.textContent = text;
};

/** @param {number} v a fraction @returns {string} */
const frac = (v) => `${v < 0 ? "−" : "+"}${Math.abs(v).toFixed(3)}`;
/** @param {number} h a half-word @returns {string} */
const oct = (h) => (h & 0o77777).toString(8).padStart(5, "0");

/**
 * @param {string} tag
 * @param {Record<string, string | number>} attrs
 * @param {SVGElement} [parent]
 * @returns {SVGElement}
 */
function s(tag, attrs, parent) {
  const e = /** @type {SVGElement} */ (document.createElementNS(SVG, tag));
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  parent?.appendChild(e);
  return e;
}

/**
 * The messages the view shows, from the page's message table.
 * @typedef {object} ArrayTexts
 * @property {string} title the drawing's accessible name
 * @property {string} inTitle
 * @property {string} outTitle
 * @property {string} none nothing has gone through the array yet
 * @property {string} bypass the stroke now did not go through the array
 * @property {string} full a sum beyond full scale, held there
 * @property {(n: number) => string} inCount the strokes In shows
 * @property {(name: string, code: string, value: string, what: string) => string} boxTip
 * @property {Record<string, string>} what what each MDAC multiplies, by name (X, R12, ...)
 * @property {(key: string, params: Record<string, string | number>) => string} note a clause of the coefficients' note
 * @property {string} notesLead the note's lead-in
 * @property {(key: string, params: Record<string, string | number>) => string} short a clause's short form, for the line Explain off shows
 * @property {import("./mdacview.js").MdacTexts} mdac the close-up's
 */

export class ArrayView {
  /**
   * @param {HTMLElement} host the overlay's pane row
   * @param {ArrayTexts} texts
   * @param {() => void} onOut a click on Out: go to the Screen
   */
  constructor(host, texts, onOut) {
    this.texts = texts;
    // In
    this.inCanvas = /** @type {HTMLCanvasElement} */ (host.querySelector("#array-in"));
    this.inCaption = /** @type {HTMLElement} */ (host.querySelector("#array-in-codes"));
    this.inCount = /** @type {HTMLElement} */ (host.querySelector("#array-in-count"));
    // Out
    const out = /** @type {HTMLElement} */ (host.querySelector("#array-out"));
    out.addEventListener("click", onOut);
    this.outCrt = new CrtView(/** @type {HTMLCanvasElement} */ (host.querySelector("#array-out-crt")), { margin: GLASS_MARGIN_IN });
    this.outRing = /** @type {HTMLElement} */ (host.querySelector("#array-out-ring"));
    this.inRing = /** @type {HTMLElement} */ (host.querySelector("#array-in-ring"));
    this.status = /** @type {HTMLElement} */ (host.querySelector("#array-status"));
    this.notes = /** @type {HTMLElement} */ (host.querySelector("#array-notes"));
    /** @type {Record<RegName, number> | null} the registers the note was written for */
    this.notedRegs = null;
    this.overlay = host;
    this.linkIn = /** @type {SVGPathElement} */ (host.querySelector("#array-link-in"));
    this.linkOut = /** @type {SVGPathElement} */ (host.querySelector("#array-link-out"));
    // the drawing
    const fig = /** @type {HTMLElement} */ (host.querySelector("#array-fig"));
    /** @type {Map<string, SVGElement>} value texts, by signal or box */
    this.labels = new Map();
    /** @type {Map<string, SVGElement[]>} wires, by signal */
    this.wireEls = new Map();
    /** @type {Map<string, SVGElement>} boxes, by MDAC */
    this.boxEls = new Map();
    /** @type {SVGElement[]} the outputs' tooltips */
    this.outTips = [];
    /** @type {SVGElement | null} */
    this.svg = null;
    this.fig = fig;
    fig.replaceChildren(this.build());
    // the MDAC close-up, in the drawing's place (spec §5)
    this.mdacHost = /** @type {HTMLElement} */ (host.querySelector("#array-mdac"));
    this.mdac = new MdacView(this.mdacHost, texts.mdac, () => this.closeMdac());
    /** @type {MdacName | ""} the MDAC whose close-up is open */
    this.opened = "";
    /** @type {Wires | null} the signals of the point now in the array */
    this.wiresNow = null;
    /** @type {Seg | null} the point the drawing shows */
    this.cur = null;
    /** @type {string} what the drawing last showed, to skip repaints that change nothing */
    this.shown = "";
    this.lastReal = 0;
    /** @type {string} what In last drew */
    this.inKey = "";
  }

  /** @param {import("./phosphor.js").Phosphor} p */
  setPhosphor(p) {
    this.outCrt.setPhosphor(p);
  }

  clear() {
    this.outCrt.clear();
    this.cur = null;
    this.shown = "";
    this.inKey = "";
    this.notedRegs = null;
  }

  // ---- building the drawing ----

  /** @returns {SVGElement} */
  build() {
    const svg = s("svg", { viewBox: `0 0 ${W} ${H}`, class: "array-svg", role: "img", "aria-label": this.texts.title });
    this.svg = svg;
    s("title", {}, svg).textContent = this.texts.title;
    const defs = s("defs", {}, svg);
    for (const [id, cls] of [["arr-b", "code"], ["arr-o", "sig"]]) {
      const m = s("marker", { id, viewBox: "0 0 10 10", refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: "auto" }, defs);
      s("path", { d: "M0 0L10 5L0 10z", class: `mark ${cls}` }, m);
    }
    const wires = s("g", { class: "wires" }, svg);
    const boxes = s("g", { class: "boxes" }, svg);
    const texts = s("g", { class: "labels" }, svg);
    /**
     * A wire carrying a signal.
     * @param {string} key
     * @param {string} d
     * @param {boolean} [arrow]
     */
    const wire = (key, d, arrow = false) => {
      const p = s("path", { d, class: "wire", ...(arrow ? { "marker-end": "url(#arr-o)" } : {}) }, wires);
      const list = this.wireEls.get(key) ?? [];
      list.push(p);
      this.wireEls.set(key, list);
    };
    /** @param {number} x @param {number} y */
    const dot = (x, y) => s("circle", { cx: x, cy: y, r: 3, class: "dot" }, wires);
    /**
     * A label showing a signal or a code.
     * @param {string} key
     * @param {number} x
     * @param {number} y
     * @param {string} cls
     * @param {string} [anchor]
     */
    const label = (key, x, y, cls, anchor = "start") => {
      const t = s("text", { x, y, class: cls, "text-anchor": anchor }, texts);
      this.labels.set(key, t);
      return t;
    };
    /**
     * An MDAC: its code from above (blue), the signal in from the left (orange).
     * @param {MdacName} name
     * @param {number} x
     * @param {number} y
     */
    const box = (name, x, y) => {
      s("path", { d: `M${x + BW / 2} ${y - 14}V${y - 1}`, class: "code-in", "marker-end": "url(#arr-b)" }, wires);
      // a button: it opens the close-up; named at once, its value added once a point has gone through
      const g = s("g", { class: "mdac", tabindex: 0, role: "button", "aria-label": name }, boxes);
      s("rect", { x, y, width: BW, height: BH, rx: 5 }, g);
      s("text", { x: x + BW / 2, y: y + 17, class: "name", "text-anchor": "middle" }, g).textContent = name;
      const v = s("text", { x: x + BW / 2, y: y + 36, class: "coef", "text-anchor": "middle" }, g);
      this.labels.set(`box.${name}`, v);
      this.boxEls.set(name, g);
      g.addEventListener("click", () => this.openMdac(name));
      // hovered or focused, the box shows the signals on its input and output, even when the
      // inner signals are hidden (Explain off and time not slowed)
      const hot = (/** @type {boolean} */ on) => {
        for (const k of boxWires(name)) this.labels.get(k)?.classList.toggle("hot", on);
      };
      g.addEventListener("pointerenter", () => hot(true));
      g.addEventListener("pointerleave", () => hot(false));
      g.addEventListener("focus", () => hot(true));
      g.addEventListener("blur", () => hot(false));
      g.addEventListener("keydown", (e) => {
        const ke = /** @type {KeyboardEvent} */ (e);
        if (ke.key === "Enter" || ke.key === " ") {
          ke.preventDefault();
          this.openMdac(name);
        }
      });
    };

    // the reference into PS
    s("text", { x: 2, y: MID - 8, class: "small sig" }, texts).textContent = "ref.";
    wire("ref", `M2 ${MID}H${PS_X - 1}`, true);
    box("PS", PS_X, TOP);
    box("SC", SC_X, TOP);
    ["X", "Y", "Z"].forEach((n, j) => {
      box(/** @type {MdacName} */ (n), COLS[j] - BW / 2, TOP);
      label(`in.${j}`, COLS[j], TOP - 20, "code big", "middle");
    });
    // PS's output: to SC, and down to DX, DY and DZ
    const psBus = PS_X + BW + 12;
    wire("ps", `M${PS_X + BW} ${MID}H${SC_X - 1}`, true);
    wire("ps", `M${psBus} ${MID}V${ROWS[2] + BH / 2}`);
    dot(psBus, MID);
    label("ps", PS_X + BW + 4, MID - 8, "sig small inner");
    ROWS.forEach((r, i) => {
      wire("ps", `M${psBus} ${r + BH / 2}H${SC_X - 1}`, true);
      if (i < 2) dot(psBus, r + BH / 2);
      box(/** @type {MdacName} */ (`D${"XYZ"[i]}`), SC_X, r);
    });
    // SC's output: to X, Y and Z
    const scBus = SC_X + BW + 14;
    const scLow = TOP + BH + 22;
    wire("sc", `M${SC_X + BW} ${MID}H${COLS[0] - BW / 2 - 1}`, true);
    wire("sc", `M${scBus} ${MID}V${scLow}H${COLS[2] - BW / 2 - 18}`);
    dot(scBus, MID);
    for (const cx of COLS.slice(1)) wire("sc", `M${cx - BW / 2 - 18} ${scLow}V${MID}H${cx - BW / 2 - 1}`, true);
    dot(COLS[1] - BW / 2 - 18, scLow);
    label("sc", SC_X + BW + 4, MID - 8, "sig small inner");
    // X, Y and Z's outputs, down their columns to the R's
    COLS.forEach((cx, j) => {
      wire(`col.${j}`, `M${cx} ${TOP + BH}V${ROWS[2] + BH / 2}`);
      label(`col.${j}`, cx + 6, ROWS[0] - 14, "sig small inner");
      ROWS.forEach((r, i) => {
        wire(`col.${j}`, `M${cx} ${r + BH / 2}H${cx + 21}`, true);
        if (i < 2) dot(cx, r + BH / 2);
        box(/** @type {MdacName} */ (`R${i + 1}${j + 1}`), cx + 22, r);
      });
    });
    // each row: the products and D on one line, into the amplifier
    ROWS.forEach((r, i) => {
      const y = r + BH + 16;
      const m = r + BH / 2;
      wire(`d.${i}`, `M${SC_X + BW} ${m}H${SC_X + BW + 12}V${y}`);
      label(`d.${i}`, SC_X + BW + 16, m - 6, "sig small inner");
      COLS.forEach((cx, j) => {
        const x = cx + 22 + BW + 12;
        wire(`prod.${i}.${j}`, `M${cx + 22 + BW} ${m}H${x}V${y}`);
        label(`prod.${i}.${j}`, x + 4, m - 6, "sig small inner");
        dot(x, y);
      });
      wire(`sum.${i}`, `M${SC_X + BW + 12} ${y}H${SX}`);
      s("path", { d: `M${SX} ${y - 22}L${SX + 40} ${y}L${SX} ${y + 22}Z`, class: "amp" }, boxes);
      s("text", { x: SX + 9, y: y + 5, class: "name" }, texts).textContent = "Σ";
      wire(`out.${i}`, `M${SX + 40} ${y}H${SX + 64}`, true);
      s("text", { x: SX + 70, y: y - 6, class: "sig big strong" }, texts).textContent = ["x′", "y′", "z′"][i];
      // the value, and its volts with Explain on; both in the tooltip
      const og = s("g", { class: "out" }, texts);
      this.outTips.push(s("title", {}, og));
      og.appendChild(label(`out.${i}`, SX + 70, y + 12, "sig"));
      og.appendChild(label(`volts.${i}`, SX + 70, y + 28, "sig small explain-only"));
    });
    return svg;
  }

  // ---- why hardware ----

  /**
   * Fills the frame budget's processor column with XFORM's times, measured on a DPR-2 of its own
   * (js/sim/xform.js), and shows the routine.
   * @param {import("../sim/xform.js").XformTime} x
   * @param {string} src
   * @param {(key: string, params: Record<string, string | number>) => string} t
   */
  setWhy(x, src, t) {
    const us = Math.round(x.pointUs);
    const set = (/** @type {string} */ id, /** @type {string} */ text) => {
      const e = this.overlay.querySelector(`#${id}`);
      if (e) e.textContent = text;
    };
    set("array-why-point", t("array.why.point.cpu", { mul: x.multiplies, us }));
    set("array-why-fold", t("array.why.fold.cpu", { us: Math.round(x.foldUs) }));
    set("array-why-limit", t("array.why.limit.cpu", { us }));
    set("array-why-frame", t("array.why.frame.cpu", { n: framePoints(x.pointUs) }));
    set("array-why-src", src);
  }

  // ---- the close-up ----

  /**
   * Opens an MDAC's close-up in the drawing's place.
   * @param {MdacName} name
   */
  openMdac(name) {
    this.opened = name;
    this.fig.parentElement?.classList.add("mdac-open");
    this.fig.hidden = true;
    this.notes.hidden = true;
    this.mdacHost.hidden = false;
    this.mdac.open(name);
    this.feedMdac();
    /** @type {HTMLElement | null} */ (this.mdacHost.querySelector("#array-mdac-back"))?.focus();
  }

  closeMdac() {
    const name = this.opened;
    this.opened = "";
    this.fig.parentElement?.classList.remove("mdac-open");
    this.mdacHost.hidden = true;
    this.fig.hidden = false;
    this.notes.hidden = false;
    if (name) /** @type {SVGElement & HTMLOrSVGElement | undefined} */ (this.boxEls.get(name))?.focus();
  }

  /** Gives the open close-up its code and its incoming voltage, from the point now in the array. */
  feedMdac() {
    const m = this.opened;
    const cur = this.cur;
    if (!m || !cur?.inp || !cur.regs || !this.wiresNow) return;
    const w = this.wiresNow;
    const xyz = "XYZ".indexOf(m);
    const code = m.length === 1 && xyz >= 0 ? cur.inp[xyz] : cur.regs[/** @type {RegName} */ (m)];
    // PS converts the reference (full scale); SC and D take PS's output; X, Y, Z take SC's; an R its column's
    const ein = m === "PS" ? 1 : m === "SC" || m.startsWith("D") ? w.ps : xyz >= 0 && m.length === 1 ? w.sc : w.col[Number(m[2]) - 1];
    this.mdac.update(code, ein);
  }

  // ---- painting ----

  /**
   * Paints the panes for the machine as it is now.
   * @param {Agt30} agt
   * @param {number} eyeUs the eye's window (R14)
   * @param {number} scale simulated time per wall time
   * @param {boolean} paused
   */
  paint(agt, eyeUs, scale, paused) {
    const slow = scale < 0.05 || paused;
    // the inner signals mean something to watch only while a point's spread can be followed
    this.svg?.classList.toggle("inner-on", scale < 0.0005 || paused);
    this.outCrt.paint(agt.segs, agt.now, eyeUs, { beam: slow });
    // at real time the points pass too fast to follow: the drawing is refreshed now and then
    const wall = performance.now();
    if (!slow && wall - this.lastReal < REAL_REFRESH_MS) return;
    this.lastReal = wall;
    const now = agt.now;
    const segs = agt.segs;
    // the point now in the array: the newest whose vector has begun; and the one before it
    let k = segs.length - 1;
    while (k >= 0 && segs[k].t0 > now) k--;
    const cur = k >= 0 ? segs[k] : null;
    let prev = null;
    if (cur?.inp) for (let i = k - 1; i >= 0 && i > k - 64; i--) if (segs[i].inp && segs[i].inp !== cur.inp) { prev = segs[i]; break; }
    this.cur = cur;
    // the ripple, in slowed time only: how far the point's signals have spread, 0 to 1
    // within the stroke to it, so that it is done before the next point comes
    const span = cur ? Math.max(0.5, Math.min(RIPPLE_US, 0.8 * (cur.t1 - cur.t0))) : 1;
    const p = cur && scale < 0.0005 && !paused ? Math.max(0, Math.min(1, (now - cur.t0) / span)) : 1;
    this.paintFigure(agt, cur, prev, p);
    this.paintIn(segs, k, cur, slow);
    this.paintRing(this.outRing, cur && slow ? [cur.x1 / this.outCrt.span + 0.5, 0.5 - cur.y1 / this.outCrt.span] : null);
    this.paintNotes(cur);
    this.paintLinks(!!cur?.inp && slow);
  }

  /**
   * The line under the drawing: what the coefficients now do to the picture.
   * @param {Seg | null} cur
   */
  paintNotes(cur) {
    const regs = cur?.regs ?? null;
    if (regs === this.notedRegs) return;
    this.notedRegs = regs;
    if (!regs) {
      this.notes.replaceChildren();
      return;
    }
    const notes = arrayNotes(regs);
    const brief = document.createElement("span");
    brief.className = "brief-only";
    brief.textContent = notes.map((n) => this.texts.short(n.key, n.params ?? {})).join(" · ");
    const long = document.createElement("span");
    long.className = "explain-only";
    long.textContent = `${this.texts.notesLead} ${notes.map((n) => this.texts.note(n.key, n.params ?? {})).join("; ")}.`;
    this.notes.replaceChildren(brief, long);
  }

  /**
   * The thin lines that follow one point across the panes, in slowed time (spec §4): from its
   * ring in In to its three codes above X, Y and Z, along a line over them; and from x′, y′ and
   * z′ to a bar right of them, and on to its ring in Out.
   * @param {boolean} show
   */
  paintLinks(show) {
    const o = this.overlay.getBoundingClientRect();
    const a = this.inRing.getBoundingClientRect();
    const d = this.outRing.getBoundingClientRect();
    const ins = [0, 1, 2].map((j) => this.labels.get(`in.${j}`)?.getBoundingClientRect());
    const outs = [0, 1, 2].map((j) => this.labels.get(`out.${j}`)?.getBoundingClientRect());
    const ok =
      show &&
      !this.inRing.hidden &&
      !this.outRing.hidden &&
      ins.every((r) => r && r.width > 0) &&
      outs.every((r) => r && r.width > 0) &&
      // nothing to join where the panes are stacked (a phone) or the drawing is out of sight
      a.right < /** @type {DOMRect} */ (ins[0]).left &&
      Math.max(...outs.map((r) => /** @type {DOMRect} */ (r).right)) < d.left;
    if (!ok) {
      this.linkIn.setAttribute("d", "");
      this.linkOut.setAttribute("d", "");
      return;
    }
    const X = (/** @type {number} */ x) => x - o.left;
    const Y = (/** @type {number} */ y) => y - o.top;
    const ax = X(a.left + a.width / 2);
    const ay = Y(a.top + a.height / 2);
    const dx = X(d.left + d.width / 2);
    const dy = Y(d.top + d.height / 2);
    // in: a line just over the codes, a drop to each
    const r = /** @type {DOMRect[]} */ (ins);
    const top = Y(Math.min(...r.map((q) => q.top))) - 8;
    // reaching that line at the drawing's left edge, clear of its boxes
    const x0 = X(this.fig.getBoundingClientRect().left);
    let pin = `M${ax + 10} ${ay}C${(ax + x0) / 2} ${ay} ${(ax + x0) / 2} ${top} ${x0} ${top}H${X(r[2].left + r[2].width / 2)}`;
    for (const q of r) pin += `M${X(q.left + q.width / 2)} ${top}V${Y(q.top) - 1}`;
    // out: from each output's value to a bar, and from the bar's middle to the ring
    const s = /** @type {DOMRect[]} */ (outs);
    const bar = X(Math.max(...s.map((q) => q.right))) + 10;
    const ys = s.map((q) => Y(q.top + q.height / 2));
    let pout = "";
    for (let k = 0; k < 3; k++) pout += `M${X(s[k].right) + 3} ${ys[k]}H${bar}`;
    const mid = (ys[0] + ys[2]) / 2;
    pout += `M${bar} ${ys[0]}V${ys[2]}M${bar} ${mid}C${(bar + dx) / 2} ${mid} ${(bar + dx) / 2} ${dy} ${dx - 10} ${dy}`;
    this.linkIn.setAttribute("d", pin);
    this.linkOut.setAttribute("d", pout);
  }

  /**
   * @param {Agt30} agt
   * @param {Seg | null} cur
   * @param {Seg | null} prev
   * @param {number} p the ripple's progress
   */
  paintFigure(agt, cur, prev, p) {
    const key = cur ? `${cur.t0}|${p.toFixed(2)}` : "none";
    if (key === this.shown) return;
    this.shown = key;
    if (!cur?.inp || !cur.regs) {
      this.status.textContent = cur ? this.texts.bypass : this.texts.none;
      return;
    }
    this.status.textContent = "";
    const a = agt.array;
    const w = a.wires(cur.regs, cur.inp);
    this.wiresNow = w;
    this.feedMdac();
    const was = prev?.inp && prev.regs ? a.wires(prev.regs, prev.inp) : w;
    /** A signal in the ripple: the old value until its step, then easing to the new. */
    const at = (/** @type {string} */ kind, /** @type {number} */ now, /** @type {number} */ before) => {
      const u = Math.max(0, Math.min(1, p * 4 - STAGE[kind]));
      const e = u * u * (3 - 2 * u);
      return before + (now - before) * e;
    };
    /** @param {string} key @param {number} v */
    const sig = (key, v) => {
      setText(this.labels.get(key), frac(v));
      for (const el of this.wireEls.get(key) ?? []) el.style.strokeOpacity = String(0.3 + 0.7 * Math.min(1, Math.abs(v)));
    };
    sig("ps", at("ps", w.ps, was.ps));
    sig("sc", at("sc", w.sc, was.sc));
    for (let i = 0; i < 3; i++) {
      sig(`d.${i}`, at("d", w.d[i], was.d[i]));
      sig(`col.${i}`, at("col", w.col[i], was.col[i]));
      for (let j = 0; j < 3; j++) sig(`prod.${i}.${j}`, at("prod", w.prod[i][j], was.prod[i][j]));
      const sum = at("sum", w.sum[i], was.sum[i]);
      const out = Math.max(-1, Math.min(1, sum));
      sig(`sum.${i}`, sum);
      sig(`out.${i}`, out);
      const volts = this.labels.get(`volts.${i}`);
      const v = Math.abs(sum) > 1 ? this.texts.full : `${(out * 10).toFixed(2)} V`;
      if (volts) volts.textContent = v;
      this.outTips[i].textContent = `${["x′", "y′", "z′"][i]} ${frac(out)}, ${v}`;
    }
    // the point's codes, above X, Y and Z: they arrive first
    const inp = cur.inp;
    const pin = prev?.inp ?? inp;
    for (let j = 0; j < 3; j++) {
      setText(this.labels.get(`in.${j}`), `${"xyz"[j]} ${frac(p > 0 ? fromFrac(inp[j]) : fromFrac(pin[j]))}`);
    }
    // the coefficients, in the boxes; a coefficient of zero dims its box and its output
    for (const m of MDACS) {
      const reg = /** @type {RegName | null} */ (m === "X" || m === "Y" || m === "Z" ? null : m);
      const half = reg ? cur.regs[reg] : inp["XYZ".indexOf(m)];
      const v = fromFrac(half);
      setText(this.labels.get(`box.${m}`), frac(v));
      const g = this.boxEls.get(m);
      if (!g) continue;
      const zero = Math.abs(v) < 1e-9;
      g.classList.toggle("zero", zero);
      g.setAttribute("aria-label", this.texts.boxTip(m, oct(half), frac(v), this.texts.what[m] ?? ""));
      if (m.startsWith("R")) for (const el of this.wireEls.get(`prod.${Number(m[1]) - 1}.${Number(m[2]) - 1}`) ?? []) el.classList.toggle("zero", zero);
      if (m.startsWith("D")) for (const el of this.wireEls.get(`d.${"XYZ".indexOf(m[1])}`) ?? []) el.classList.toggle("zero", zero);
    }
  }

  /**
   * In: the points that went in under the coefficients now, from the strokes of about the
   * last frame, the one now in the array ringed.
   * @param {Seg[]} segs
   * @param {number} k the stroke now
   * @param {Seg | null} cur
   * @param {boolean} slow
   */
  paintIn(segs, k, cur, slow) {
    const regs = cur?.regs ?? null;
    // the strokes of one set of coefficients: the same values, whether or not the same copy
    const same = (/** @type {Seg} */ g) => g.regs === regs || (!!g.regs && !!regs && sameRegs(g.regs, regs));
    /** @type {Seg[]} */
    const group = [];
    if (cur?.inp && regs) {
      for (let i = k; i >= 0 && group.length < IN_MAX; i--) {
        const g = segs[i];
        if (g.t0 < cur.t0 - IN_WINDOW_US) break;
        if (!g.inp) continue;
        if (!same(g)) {
          // the strokes before the coefficients last changed belong to another sub-picture; a
          // whole frame of them is looked through, for a picture drawn with several
          if (group.length && cur.t0 - g.t0 > IN_WINDOW_US / 2) break;
          continue;
        }
        group.push(g);
      }
      group.reverse();
    }
    const key = `${group.length}|${group[0]?.t0 ?? 0}|${cur?.t0 ?? 0}`;
    if (key !== this.inKey) {
      this.inKey = key;
      this.drawIn(group);
      this.inCount.textContent = this.texts.inCount(new Set(group.map((g) => g.inp)).size);
    }
    const inp = cur?.inp;
    if (inp) this.inCaption.textContent = inp.map((h, j) => `${"xyz"[j]} ${oct(h)} = ${frac(fromFrac(h))}`).join("   ");
    else this.inCaption.textContent = "";
    this.paintRing(this.inRing, inp && slow ? [0.5 + fromFrac(inp[0]) / 2.2, 0.5 - fromFrac(inp[1]) / 2.2] : null);
  }

  /** @param {Seg[]} group */
  drawIn(group) {
    const c = this.inCanvas;
    const r = c.getBoundingClientRect();
    const dpr = Math.min(2, globalThis.devicePixelRatio || 1);
    const S = Math.max(64, Math.round(r.width * dpr));
    if (c.width !== S || c.height !== S) c.width = c.height = S;
    const ctx = /** @type {CanvasRenderingContext2D} */ (c.getContext("2d"));
    ctx.clearRect(0, 0, S, S);
    // the input space, -1 to +1, with its axes
    const X = (/** @type {number} */ v) => S / 2 + (v * S) / 2.2;
    const Y = (/** @type {number} */ v) => S / 2 - (v * S) / 2.2;
    ctx.strokeStyle = getComputedStyle(c).getPropertyValue("--grid").trim() || "#334";
    ctx.lineWidth = 1;
    ctx.strokeRect(X(-1), Y(1), X(1) - X(-1), Y(-1) - Y(1));
    ctx.beginPath();
    ctx.moveTo(X(-1), Y(0));
    ctx.lineTo(X(1), Y(0));
    ctx.moveTo(X(0), Y(-1));
    ctx.lineTo(X(0), Y(1));
    ctx.stroke();
    ctx.strokeStyle = getComputedStyle(c).getPropertyValue("--code").trim() || "#5b9be0";
    ctx.lineWidth = Math.max(1.5, S / 260);
    ctx.lineCap = "round";
    /** @type {[number, number, number] | null} */
    let at = null;
    for (const g of group) {
      const inp = /** @type {[number, number, number]} */ (g.inp);
      if (at && inp !== at) {
        if (g.vis) {
          // depth: further back (z below 0) dimmer, as depth cueing would draw it
          ctx.globalAlpha = 0.45 + 0.55 * (1 + Math.max(-1, Math.min(1, fromFrac(inp[2])))) / 2;
          ctx.beginPath();
          ctx.moveTo(X(fromFrac(at[0])), Y(fromFrac(at[1])));
          ctx.lineTo(X(fromFrac(inp[0])), Y(fromFrac(inp[1])));
          ctx.stroke();
        }
      }
      at = inp;
    }
    ctx.globalAlpha = 1;
  }

  /**
   * Places a ring at a fraction of its pane, or hides it.
   * @param {HTMLElement} ring
   * @param {[number, number] | null} at
   */
  paintRing(ring, at) {
    ring.hidden = !at;
    if (!at) return;
    ring.style.left = `${(at[0] * 100).toFixed(2)}%`;
    ring.style.top = `${(at[1] * 100).toFixed(2)}%`;
  }
}

/**
 * @param {Record<RegName, number>} a
 * @param {Record<RegName, number>} b
 * @returns {boolean}
 */
function sameRegs(a, b) {
  for (const k in a) if (a[/** @type {RegName} */ (k)] !== b[/** @type {RegName} */ (k)]) return false;
  return true;
}
