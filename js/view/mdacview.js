// SPDX-License-Identifier: Apache-2.0
//
// The Array viewpoint's MDAC close-up (design/array-view.md §5): one multiplying DAC drawn after
// Adage's 1966 figure of its hybrid multiplying element (HT66, Fig. 3; js/view/mdac.js). The
// input voltage runs along the top; each of the register's fifteen bits closes or opens its
// branch's switch, the sign's from an inverter through R, the value bits' through 2R to 2^14 R,
// onto one summing line and an amplifier. The bits can be flipped, on a copy only: the view looks
// at the machine and never changes it (U15).

import { fromFrac } from "../sim/words.js";
import { VALUE_BITS, flipBit, mdacBranches, mdacSum } from "./mdac.js";

const SVG = "http://www.w3.org/2000/svg";

// ---- the geometry ----
const W = 1090;
const H = 430;
const BUS = 62; // the input line
const NEG = 118; // the inverter's output, -e_in
const X0 = 170; // the sign's branch
const DX = 54; // between branches
const RES = [150, 196]; // a resistor's top and foot
const SW = 232; // the switches
const SUM = 290; // the summing line
const REG = 340; // the register's cells
const AMP = X0 + DX * VALUE_BITS + 36; // the amplifier's input

/**
 * @param {string} tag
 * @param {Record<string, string | number>} attrs
 * @param {Element} [parent]
 * @returns {SVGElement}
 */
function s(tag, attrs, parent) {
  const e = /** @type {SVGElement} */ (document.createElementNS(SVG, tag));
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  parent?.appendChild(e);
  return e;
}

/** @param {number} v @param {number} [d] @returns {string} */
const frac = (v, d = 3) => `${v < 0 ? "−" : "+"}${Math.abs(v).toFixed(d)}`;
/** @param {number} h @returns {string} */
const oct = (h) => (h & 0o77777).toString(8).padStart(5, "0");
const SUP = "⁰¹²³⁴⁵⁶⁷⁸⁹";
/** @param {number} n @returns {string} */
const sup = (n) => [...String(n)].map((c) => SUP[Number(c)]).join("");
/** A branch's resistor, as the figure writes it: R, 2R, 4R, 8R, then 2 to a power. @param {number} k */
const ohms = (k) => (k === 0 ? "R" : k <= 3 ? `${2 ** k}R` : `2${sup(k)}R`);
/** A branch's weight: -1, then 2^-k. @param {number} k */
const weight = (k) => (k === 0 ? "−1" : `2⁻${sup(k)}`);

/**
 * A symbol with a subscript, e_in or e_out, as SVG text.
 * @param {SVGElement} t
 * @param {string} pre
 * @param {string} sub
 */
function subscript(t, pre, sub) {
  t.textContent = pre;
  const ts = s("tspan", { "baseline-shift": "sub", "font-size": "70%" }, t);
  ts.textContent = sub;
}

/**
 * The close-up's messages.
 * @typedef {object} MdacTexts
 * @property {(name: string) => string} title short, Explain off
 * @property {(name: string) => string} titleLong
 * @property {(name: string) => string} reg the register's caption
 * @property {(bit: number, w: string, on: boolean) => string} bit a bit's accessible name and tooltip
 * @property {(p: Record<string, string>) => string} eq the equation under the drawing
 * @property {(p: Record<string, string>) => string} more what Explain adds to it
 * @property {(v: string) => string} step the note for a negative code, behind its info button
 * @property {(copy: string, reg: string) => string} copy the copy differs from the register
 * @property {string} follows how to flip a bit, with Explain on
 */

export class MdacView {
  /**
   * @param {HTMLElement} host #array-mdac
   * @param {MdacTexts} texts
   * @param {() => void} onBack
   */
  constructor(host, texts, onBack) {
    this.host = host;
    this.texts = texts;
    this.titleEl = /** @type {HTMLElement} */ (host.querySelector("#array-mdac-title"));
    this.eqEl = /** @type {HTMLElement} */ (host.querySelector("#array-mdac-eq"));
    this.moreEl = /** @type {HTMLElement} */ (host.querySelector("#array-mdac-more"));
    this.stepEl = /** @type {HTMLElement} */ (host.querySelector("#array-mdac-stepnote"));
    this.why = /** @type {HTMLButtonElement} */ (host.querySelector("#array-mdac-why"));
    this.why.hidden = false;
    /** Whether the reader opened the sign's note; it shows while the sign bit is set. */
    this.stepOpen = false;
    this.why.addEventListener("click", () => {
      this.stepOpen = !this.stepOpen;
      this.why.setAttribute("aria-expanded", String(this.stepOpen));
      this.render();
    });
    this.copyLine = /** @type {HTMLElement} */ (host.querySelector("#array-mdac-copyline"));
    this.copyEl = /** @type {HTMLElement} */ (host.querySelector("#array-mdac-copy"));
    this.reset = /** @type {HTMLButtonElement} */ (host.querySelector("#array-mdac-reset"));
    /** @type {HTMLButtonElement} */ (host.querySelector("#array-mdac-back")).addEventListener("click", onBack);
    this.reset.addEventListener("click", () => {
      this.copy = null;
      this.render();
    });
    host.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onBack();
      }
    });
    /** @type {string} the MDAC shown */
    this.name = "";
    /** @type {number} the register's code, as the machine holds it now */
    this.code = 0;
    /** @type {number | null} the copy, once a bit is flipped; null follows the register */
    this.copy = null;
    /** @type {number} the voltage coming in, a fraction of full scale */
    this.ein = 0;
    /** @type {SVGElement[]} */
    this.branchEls = [];
    /** @type {SVGElement[]} */
    this.cellEls = [];
    /** @type {SVGElement[]} */
    this.addEls = [];
    /** @type {Map<string, SVGElement>} */
    this.labels = new Map();
    /** @type {HTMLElement} */ (host.querySelector("#array-mdac-fig")).replaceChildren(this.build());
  }

  /** The code the drawing shows: the copy, or the register's. */
  get shown() {
    return this.copy ?? this.code;
  }

  /**
   * Shows an MDAC; a new one drops the copy.
   * @param {string} name
   */
  open(name) {
    if (name !== this.name) this.copy = null;
    this.name = name;
    const [brief, long] = this.titleEl.children;
    brief.textContent = this.texts.title(name);
    long.textContent = this.texts.titleLong(name);
    this.labels.get("reg")?.replaceChildren(this.texts.reg(name));
    this.render();
  }

  /**
   * What the machine gives the MDAC now: its code and the voltage coming in.
   * @param {number} code
   * @param {number} ein
   */
  update(code, ein) {
    if (code === this.code && ein === this.ein) return;
    this.code = code;
    this.ein = ein;
    this.render();
  }

  /** @returns {SVGElement} */
  build() {
    const svg = s("svg", { viewBox: `0 0 ${W} ${H}`, class: "array-svg mdac-svg", role: "group" });
    const defs = s("defs", {}, svg);
    const m = s("marker", { id: "mdac-o", viewBox: "0 0 10 10", refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: "auto" }, defs);
    s("path", { d: "M0 0L10 5L0 10z", class: "mark sig" }, m);
    const g = s("g", {}, svg);
    /**
     * @param {string} key
     * @param {number} x
     * @param {number} y
     * @param {string} cls
     * @param {string} [anchor]
     * @param {string} [text]
     */
    const label = (key, x, y, cls, anchor = "start", text = "") => {
      const t = s("text", { x, y, class: cls, "text-anchor": anchor }, g);
      t.textContent = text;
      if (key) this.labels.set(key, t);
      return t;
    };
    const last = X0 + DX * VALUE_BITS;
    // the input line, and the inverter that gives the sign's branch -e_in
    subscript(label("", 4, BUS - 10, "sig big strong"), "e", "in");
    label("ein", 44, BUS - 10, "sig");
    s("path", { d: `M4 ${BUS}H${last}`, class: "wire" }, g);
    s("circle", { cx: 40, cy: BUS, r: 3, class: "dot" }, g);
    s("path", { d: `M40 ${BUS}V${NEG}H58`, class: "wire" }, g);
    s("path", { d: `M58 ${NEG - 18}L94 ${NEG}L58 ${NEG + 18}Z`, class: "amp" }, g);
    label("", 64, NEG + 5, "name small", "start", "−1");
    s("path", { d: `M94 ${NEG}H${X0}V${RES[0]}`, class: "wire" }, g);
    subscript(label("", 100, NEG - 8, "sig small"), "−e", "in");
    // the branches, the sign's first
    for (let k = 0; k <= VALUE_BITS; k++) {
      const x = X0 + DX * k;
      const b = s("g", { class: "branch" }, g);
      if (k > 0) {
        s("circle", { cx: x, cy: BUS, r: 3, class: "dot" }, b);
        s("path", { d: `M${x} ${BUS}V${RES[0]}`, class: "wire" }, b);
      }
      // the resistor, a zigzag
      const z = [];
      const n = 6;
      for (let i = 0; i <= n; i++) z.push(`${i === 0 || i === n ? x : x + (i % 2 ? 7 : -7)} ${RES[0] + ((RES[1] - RES[0]) * i) / n}`);
      s("path", { d: `M${z.join("L")}`, class: "wire res" }, b);
      label("", x + 10, RES[0] + 26, "name small", "start", ohms(k));
      // the switch: a circle, its contact drawn across when closed
      s("path", { d: `M${x} ${RES[1]}V${SW - 11}`, class: "wire" }, b);
      s("circle", { cx: x, cy: SW, r: 11, class: "switch" }, b);
      s("path", { d: `M${x - 7} ${SW - 7}L${x + 7} ${SW + 7}M${x + 7} ${SW - 7}L${x - 7} ${SW + 7}`, class: "switch-x" }, b);
      s("path", { d: `M${x} ${SW + 11}V${SUM}`, class: "wire" }, b);
      s("circle", { cx: x, cy: SUM, r: 3, class: "dot" }, b);
      // the bit drives it from below
      s("path", { d: `M${x} ${REG - 2}V${SW + 13}`, class: "code-in thin" }, g);
      this.addEls.push(label("", x, SUM + 22, "sig tiny", "middle"));
      this.branchEls.push(b);
      // the register's cell
      const cell = s("g", { class: "bitcell", tabindex: 0, role: "button" }, g);
      s("title", {}, cell);
      s("rect", { x: x - DX / 2 + 3, y: REG, width: DX - 6, height: 34, rx: 4 }, cell);
      s("text", { x, y: REG + 23, class: "code big", "text-anchor": "middle" }, cell);
      label("", x, REG + 54, "code small", "middle", weight(k));
      const bit = VALUE_BITS - k;
      cell.addEventListener("click", () => this.flip(bit));
      cell.addEventListener("keydown", (e) => {
        const ke = /** @type {KeyboardEvent} */ (e);
        if (ke.key === "Enter" || ke.key === " ") {
          ke.preventDefault();
          this.flip(bit);
        }
      });
      this.cellEls.push(cell);
    }
    label("reg", X0 - DX / 2, REG + 76, "name small");
    // the summing line, the amplifier with R in its feedback, the output
    s("path", { d: `M${X0} ${SUM}H${AMP}`, class: "wire" }, g);
    s("path", { d: `M${AMP - 14} ${SUM}V${SUM - 54}H${AMP + 54}V${SUM}`, class: "wire thin" }, g);
    label("", AMP + 14, SUM - 60, "name small", "start", "R");
    s("path", { d: `M${AMP} ${SUM - 24}L${AMP + 44} ${SUM}L${AMP} ${SUM + 24}Z`, class: "amp" }, g);
    s("path", { d: `M${AMP + 44} ${SUM}H${AMP + 70}`, class: "wire", "marker-end": "url(#mdac-o)" }, g);
    subscript(label("", AMP + 8, SUM + 50, "sig big strong"), "e", "out");
    label("eout", AMP + 8, SUM + 70, "sig");
    return svg;
  }

  /** @param {number} bit */
  flip(bit) {
    this.copy = flipBit(this.shown, bit);
    if (this.copy === this.code) this.copy = null;
    this.render();
  }

  render() {
    const code = this.shown;
    const branches = mdacBranches(code);
    const n = mdacSum(code);
    const out = -n * this.ein;
    branches.forEach((b, k) => {
      this.branchEls[k].classList.toggle("on", b.on);
      const add = this.addEls[k];
      add.textContent = b.on ? frac(b.adds * this.ein, k > 9 ? 4 : 3).replace(/^([+−])0\./, "$1.") : "";
      const cell = this.cellEls[k];
      cell.classList.toggle("on", b.on);
      const t = cell.querySelector("text");
      if (t) t.textContent = b.on ? "1" : "0";
      const tip = this.texts.bit(b.bit, weight(k), b.on);
      cell.setAttribute("aria-label", tip);
      const title = cell.querySelector("title");
      if (title) title.textContent = tip;
      cell.setAttribute("aria-pressed", String(b.on));
    });
    const ein = this.labels.get("ein");
    if (ein) ein.textContent = frac(this.ein);
    const eo = this.labels.get("eout");
    if (eo) eo.textContent = frac(out);
    const terms = branches.filter((b) => b.on).map((b, i) => (b.weight < 0 ? "−1" : `${i === 0 ? "" : "+ "}2⁻${sup(VALUE_BITS - b.bit)}`));
    const p = { terms: terms.length ? terms.join(" ") : "0", n: frac(n, 5), ein: frac(this.ein), out: frac(out, 5), code: oct(code) };
    this.eqEl.textContent = this.texts.eq(p);
    this.moreEl.textContent = this.texts.more(p);
    // the sign's one step, behind its info button, there only when the sign bit is set; the
    // button keeps its place, so that the line does not move as X's, Y's and Z's codes change sign
    const sign = branches[0].on;
    this.why.style.visibility = sign ? "visible" : "hidden";
    this.stepEl.hidden = !(sign && this.stepOpen);
    if (sign) this.stepEl.textContent = this.texts.step(frac(fromFrac(code), 5));
    const own = this.copy !== null;
    this.copyEl.textContent = own ? this.texts.copy(oct(code), oct(this.code)) : this.texts.follows;
    this.copyLine.classList.toggle("explain-only", !own);
    this.reset.hidden = !own;
  }
}
