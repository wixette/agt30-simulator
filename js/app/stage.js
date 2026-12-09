// SPDX-License-Identifier: Apache-2.0
//
// The stage (docs/ui-design.md, Part 2): the machine at one viewpoint at a time, with the band
// (the breadcrumb and the view tools), a part's card, and, at the end of some flights, a 2D
// surface. Room, Console, Screen and Tube (V1-V8): the camera flies (V2); the Screen is the
// full-resolution 2D picture, where the light pen works (V3); the Tube has its time, its traces
// and a live inset of the screen (V4, V5); under Screen the 3D view stops rendering (V8).

import * as THREE from "three";
import { el, icon, segmented, setTip, showMenu } from "../ui/components.js";
import { t } from "../l10n/l10n.js";
import { CrtView, GLASS_MARGIN_IN } from "../view/crt.js";
import { phosphorById } from "../view/phosphor.js";
import { TracesView } from "../view/traces.js";
import { ArrayView } from "../view/arrayview.js";
import { MDACS } from "../sim/array.js";
import { beamState } from "../view/beam.js";
import { TerminalView } from "../scene/viewer.js";
import { v3, boxOf } from "../scene/terminal3d.js";
import { act } from "./panel.js";
import { pressKey, turner } from "./strip.js";

/** @typedef {import("./link.js").View} View */
/** @typedef {{ view?: View; look?: true; label: string }} CardAction a card's button: a viewpoint, or a close look */
/** @typedef {import("../scene/viewer.js").Pose} Pose */
/** @typedef {import("../scene/terminal3d.js").TerminalParams} TerminalParams */
/** @typedef {import("../sim/agt.js").Agt30} Agt30 */

/** The phone's layouts (P11), as css/style.css has them: upright, or on its side. */
const PHONE = "(max-width: 700px), (max-height: 520px) and (orientation: landscape)";
/** Each viewpoint's parent, for the breadcrumb and for Escape (V2). */
const PARENT = /** @type {Record<View, View | null>} */ ({ room: null, console: "room", screen: "console", tube: "console", panel: "room", array: "room" });
/** Each viewpoint's icon, on the viewpoint menu's button and in its list; the Room's is Home's. */
const VIEW_ICONS = /** @type {const} */ ({ room: "home", console: "desk", screen: "monitor", tube: "frame_inspect", panel: "toggle_on", array: "grid_view" });
/** The viewpoints that own their time (V5): they start at 1/100,000 and put time back to real when left. */
const OWN_TIME = /** @type {readonly View[]} */ (["tube", "array"]);
/** The viewpoints whose 2D surface replaces the 3D view at the end of the flight (V3, V8). */
const SURFACE = /** @type {readonly View[]} */ (["screen", "array"]);
/** The array rack's head panel and a tall panel, m (params/terminal.json, rack.array's front). */
const RACK_HEAD_M = 0.15;
const RACK_PANEL_M = 0.42;
/** How much of the neighbors the Array's flight ends on, each side, as a part of the rack's width. */
const RACK_MARGIN = 0.18;
/** Where the Array's Explain choice is kept (U21). */
const EXPLAIN_KEY = "agt30.arrayExplain";
/** The time a Tube visit starts in (the table in Part 2). */
export const TUBE_SCALE = 0.00001;
/** The time an Array visit starts in: slow enough to watch a picture built point by point, fast
 * enough that a dial turned shows within a second (design/array-view.md §7, build). */
export const ARRAY_SCALE = 0.001;
/** The parts the Console viewpoint frames: the desktop and what stands on it, as the operator sees them. */
const CONSOLE_PARTS = ["console.scope", "console.keyboard", "console.dials", "console.fns", "console.joystick", "console.pen"];
/** The parts that have no control in the strip in v0.0.1 (U5). */
const NOT_IN_STRIP = new Set(["console.joystick"]);

/**
 * @typedef {object} StageOps
 * @property {() => Agt30} machine
 * @property {(msg: string) => void} say
 * @property {(view: View) => void} onView a viewpoint was chosen
 * @property {(scale: number) => void} setScale
 * @property {(on: boolean) => void} setPen
 * @property {() => void} step pauses time and moves on to the next point through the array
 */

/**
 * How time runs, for the views that show it.
 * @typedef {{ scale: number; paused: boolean }} TimeState
 */

export class Stage {
  /**
   * @param {TerminalParams} params
   * @param {StageOps} ops
   * @param {string | null} phosphorId
   */
  constructor(params, ops, phosphorId) {
    this.params = params;
    this.ops = ops;
    /** @type {View} */
    this.view = "room";
    /** @type {{ agt: Agt30; eyeUs: number; slow: boolean } | null} what the last repaint showed, for a surface uncovered between repaints */
    this.last = null;
    /** @type {string | null} the beam's state as last shown in the Tube */
    this.beamState = null;
    /** @type {string | null} the part or cable a close look frames, within the viewpoint */
    this.closeLook = null;
    this.stage = /** @type {HTMLElement} */ (document.getElementById("stage"));
    this.card = /** @type {HTMLElement} */ (document.getElementById("card"));
    this.screenEl = /** @type {HTMLElement} */ (document.getElementById("screen"));
    this.tubeEl = /** @type {HTMLElement} */ (document.getElementById("tube-overlay"));
    this.arrayEl = /** @type {HTMLElement} */ (document.getElementById("array-overlay"));
    /** @type {TimeState} */
    this.time = { scale: 1, paused: false };
    this.view3dEl = /** @type {HTMLElement} */ (document.getElementById("view3d"));
    // the CRT views: the 3D face's texture, the Screen, the Tube's inset; one phosphor (R14)
    this.faceCanvas = document.createElement("canvas");
    this.faceCrt = new CrtView(this.faceCanvas, { size: 512, margin: GLASS_MARGIN_IN });
    this.screenCrt = new CrtView(/** @type {HTMLCanvasElement} */ (document.getElementById("crt")), { margin: GLASS_MARGIN_IN });
    this.insetCrt = new CrtView(/** @type {HTMLCanvasElement} */ (document.getElementById("inset-crt")), { size: 256, margin: GLASS_MARGIN_IN });
    this.arrayView = new ArrayView(
      this.arrayEl,
      {
        title: t("array.fig.title"),
        inTitle: t("array.in.long"),
        outTitle: t("array.out.long"),
        none: t("array.none"),
        bypass: t("array.bypass"),
        full: t("array.full"),
        inCount: (n) => t("array.in.count", { n }),
        boxTip: (name, code, value, what) => t("array.box", { name, code, value, what }),
        note: (key, params) => t(`array.note.${key}`, params),
        notesLead: t("array.notes"),
        short: (key, params) => t(`array.short.${key}`, params),
        mdac: {
          title: (name) => t("array.mdac.title", { name }),
          titleLong: (name) => t("array.mdac.title.long", { name }),
          reg: (name) => t("array.mdac.reg", { name }),
          bit: (bit, w, on) => t(on ? "array.mdac.bit.on" : "array.mdac.bit.off", { bit, w }),
          eq: (p) => t("array.mdac.eq", p),
          more: (p) => t("array.mdac.more", p),
          step: t("array.mdac.step"),
          copy: (copy, reg) => t("array.mdac.copy", { copy, reg }),
          follows: t("array.mdac.follows"),
        },
        what: Object.fromEntries(MDACS.map((m) => [m, t(`array.what.${m.startsWith("R") ? "R" : m.startsWith("D") ? "D" : /[XYZ]/.test(m) ? "XYZ" : m}`, { col: m.startsWith("R") ? "XYZ"[Number(m[2]) - 1] : "", n: m })])),
      },
      () => this.go("screen"),
    );
    this.setPhosphor(phosphorId);
    this.traces = new TracesView(/** @type {HTMLCanvasElement} */ (document.getElementById("traces")), {
      x: t("trace.x"),
      y: t("trace.y"),
      z: t("trace.z"),
      empty: t("trace.empty"),
      status: (state, us, total, fps, rate, own) => (own ? t(`trace.own.${state}`) : t(`trace.${state}`, { us: us.toFixed(1), total: total.toFixed(0), ms: (1000 / fps).toFixed(0), fps: fps.toFixed(0), rate })),
    });
    /** @type {TerminalView | null} */
    this.view3d = null;
    try {
      this.view3d = new TerminalView(this.view3dEl, params, this.faceCanvas);
    } catch {
      ops.say(t("app.noWebgl"));
    }
    if (this.view3d) {
      this.view3d.onPick = (name) => this.openCard(name);
      this.view3d.onKey = (id, down) => pressKey(this.ops.machine(), id, down, this.ops.say);
      // the console keyboard on the desk: its code to AMRMX if it reads the keyboard (R18, U20)
      this.view3d.onConsoleKey = (code) => {
        const agt = this.ops.machine();
        if (!agt.bare?.pressConsoleKey(code)) this.ops.say(t("status.consoleKey.unread"));
      };
      this.view3d.onPanel = (id, down) => act(this.ops.machine(), id, down, this.ops.say);
      /** @type {ReturnType<typeof turner> | null} the desk's dial being turned */
      let knob = null;
      this.view3d.onDial = (n, x, y, start) => {
        const agt = this.ops.machine();
        const view = /** @type {TerminalView} */ (this.view3d);
        if (start) {
          knob = turner(() => view.knobOnScreen(n), () => this.ops.machine().dev.dials[n], (v) => this.ops.machine().setDial(n, v));
          knob.start(x, y);
        } else knob?.move(x, y);
        this.ops.say(t("status.dial", { n, v: agt.dev.dials[n].toFixed(3) }));
      };
      // a double-click does the card's first action (V1); every part has one, a close look
      this.view3d.onActivate = (name) => {
        const first = this.cardActions(name)[0];
        if (first) this.act(name, first);
      };
    }
    this.wireBand();
    this.wirePen();
    this.wireTube();
    this.stage.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !e.defaultPrevented && !document.querySelector("dialog[open], .menu")) this.up();
    });
    new ResizeObserver(() => this.refit()).observe(this.stage);
    // the Screen's picture and the Tube's traces keep clear of the strip, however tall the strip is
    const strip = /** @type {HTMLElement} */ (document.getElementById("strip"));
    new ResizeObserver(() => {
      const s = this.stage.getBoundingClientRect();
      const r = strip.getBoundingClientRect();
      // a strip not shown (the Tube on a phone, P11) leaves only the margin
      this.stage.style.setProperty("--strip-space", `${r.height ? Math.ceil(s.bottom - r.top) + 16 : 16}px`);
      // the traces moved with it, and the Tube's view is framed above them
      if (this.view === "tube") this.refit();
    }).observe(strip);
  }

  /**
   * The phosphor every CRT view uses: P31-like, or another by ?phosphor= (R14).
   * @param {string | null} id
   */
  setPhosphor(id) {
    const ph = phosphorById(id);
    for (const c of [this.faceCrt, this.screenCrt, this.insetCrt]) c.setPhosphor(ph);
    this.arrayView?.setPhosphor(ph);
  }

  // ---- the band ----

  wireBand() {
    const $ = (/** @type {string} */ id) => /** @type {HTMLElement} */ (document.getElementById(id));
    // Home is the way in, as in the 8800 and Leibniz simulators: the Room, framed afresh, from
    // anywhere. Reframing the viewpoint shown is choosing it again in the menu.
    $("home").addEventListener("click", () => this.go("room"));
    $("zoom-in").addEventListener("click", () => this.view3d?.zoom(0.8));
    $("zoom-out").addEventListener("click", () => this.view3d?.zoom(1.25));
    $("back").addEventListener("click", () => this.up());
  }

  /**
   * The viewpoint menu: one button naming the viewpoint, whose menu lists all four, the current
   * one checked. Its label says what it is, so it has no tooltip. Back and Escape climb a level.
   */
  renderCrumbs() {
    const host = /** @type {HTMLElement} */ (document.getElementById("crumbs"));
    const all = /** @type {View[]} */ (Object.keys(PARENT));
    const b = el("button", { class: "crumb", type: "button", "aria-haspopup": "menu", "aria-expanded": "false", "aria-label": t("view.choose", { view: t(`view.${this.view}`) }) }, [
      icon(VIEW_ICONS[this.view]),
      el("span", { text: t(`view.${this.view}`) }),
      icon("keyboard_arrow_down"),
    ]);
    b.addEventListener("click", () => showMenu(b, all.map((v) => ({ label: t(`view.${v}`), icon: VIEW_ICONS[v], checked: v === this.view, run: () => this.go(v) }))));
    host.replaceChildren(b);
    const $ = (/** @type {string} */ id) => /** @type {HTMLElement} */ (document.getElementById(id));
    $("back").hidden = this.view === "room" && !this.closeLook;
    for (const id of ["zoom-in", "zoom-out"]) $(id).hidden = SURFACE.includes(this.view);
  }

  /** Climbs one level (V2). */
  up() {
    // a part selected is let go first, as 3D tools have it; then the viewpoint climbs (U3)
    if (this.view3d?.selected) {
      this.closeCard();
      this.view3d.select(null);
      return;
    }
    if (this.closeLook) return void this.go(this.view);
    const p = PARENT[this.view];
    if (p) this.go(p);
  }

  // ---- the free area and the framing (U4) ----

  /** @returns {import("../scene/viewer.js").Rect} */
  freeRect() {
    const s = this.stage.getBoundingClientRect();
    const band = /** @type {HTMLElement} */ (document.getElementById("band")).getBoundingClientRect();
    const strip = /** @type {HTMLElement} */ (document.getElementById("strip")).getBoundingClientRect();
    let top = band.bottom - s.top;
    const traces = /** @type {HTMLElement} */ (document.getElementById("traces")).getBoundingClientRect();
    const inset = /** @type {HTMLElement} */ (document.getElementById("inset")).getBoundingClientRect();
    const tube = this.view === "tube";
    let bottom = (tube ? traces.top : strip.top) - s.top;
    // a part's card floats over the stage's edge and is not counted: opening it never moves
    // the view (V1: a click selects, only actions move). A close look, an action, frames its
    // part beside the card, so that the card describing it does not cover it.
    let right = s.width;
    if (this.closeLook && !this.card.hidden) right = this.card.getBoundingClientRect().left - s.left - 8;
    if (tube) {
      // on a desktop the inset is at the top right and the view keeps to its left; on a phone
      // (P11) the overlays keep to the top and the foot, and the view is framed between them
      if (matchMedia(PHONE).matches) {
        const note = /** @type {HTMLElement} */ (this.stage.querySelector(".tube-note")).getBoundingClientRect();
        const time = /** @type {HTMLElement} */ (this.stage.querySelector(".tube-time")).getBoundingClientRect();
        const atTop = inset.top < s.top + s.height / 2;
        top = Math.max(top, note.bottom - s.top, time.bottom - s.top, atTop ? inset.bottom - s.top : 0) + 4;
        if (!atTop) bottom = Math.min(bottom, inset.top - s.top);
      } else right = Math.min(right, inset.left - s.left - 8);
    }
    return { left: 8, top, width: Math.max(80, right - 8), height: Math.max(80, bottom - top) };
  }

  refit() {
    this.view3d?.setFree(this.freeRect());
  }

  /**
   * A box of parts, in three.js meters.
   * @param {string[]} names
   * @returns {THREE.Box3}
   */
  boxOfParts(names) {
    const box = new THREE.Box3();
    for (const n of names) {
      const b = boxOf(this.params, n);
      if (!b) continue;
      box.expandByPoint(v3(b[0], b[1], b[2]));
      box.expandByPoint(v3(b[3], b[4], b[5]));
    }
    return box;
  }

  /**
   * The pose of a viewpoint.
   * @param {View} v
   * @returns {Pose}
   */
  pose(v) {
    const view = /** @type {TerminalView} */ (this.view3d);
    if (v === "room") {
      // straight at the scope, a little from above: the scope's screen is centered and faces the
      // reader, and the other machines show their depth. The scope stands at the installation's
      // middle; the box is made even about it all the same, so the framing is centered on it.
      const box = this.boxOfParts(this.params.parts.map((p) => p.name));
      const cx = this.boxOfParts(["console.scope"]).getCenter(new THREE.Vector3()).x;
      const half = Math.max(cx - box.min.x, box.max.x - cx);
      box.min.x = cx - half;
      box.max.x = cx + half;
      return view.frame(box, new THREE.Vector3(0, 0.3, 1));
    }
    if (v === "console") {
      const box = this.boxOfParts(CONSOLE_PARTS);
      const desk = boxOf(this.params, "console.desk");
      if (desk) box.expandByPoint(v3(desk[0], desk[1], desk[5])).expandByPoint(v3(desk[3], desk[4], desk[5]));
      return view.frame(box, new THREE.Vector3(0, 0.3, 1));
    }
    if (v === "array") {
      // into the array's rack, square on. The array filled the rack (CCT21c), but the rack is tall
      // and narrow: framed whole, the flight ended on all four racks. So it ends close on the
      // rack's upper front, its head panel and first tall panel, the rack filling most of the
      // width, its top edge and its neighbors' edges in view so that it is plainly the one;
      // the card and a double-click still take the whole rack (V1).
      const r = this.boxOfParts(["rack.array"]);
      const w = r.max.x - r.min.x;
      const band = new THREE.Box3(
        new THREE.Vector3(r.min.x - w * RACK_MARGIN, r.max.y - RACK_HEAD_M - RACK_PANEL_M, r.max.z),
        new THREE.Vector3(r.max.x + w * RACK_MARGIN, r.max.y + 0.05, r.max.z),
      );
      return view.frame(band, new THREE.Vector3(0, 0.15, 1));
    }
    if (v === "panel") {
      // the operator's control panel on the processor rack, square on, from where the operator stands
      const ocp = /** @type {THREE.Mesh} */ (view.built.ocp.face);
      return view.frame(new THREE.Box3().setFromObject(ocp), new THREE.Vector3(0, 0.15, 1));
    }
    const face = view.built.face;
    face.geometry.computeBoundingBox();
    const fb = /** @type {THREE.Box3} */ (face.geometry.boundingBox).clone().applyMatrix4(face.matrixWorld);
    if (v === "screen") return view.frame(fb, new THREE.Vector3(0, 0, 1));
    // the Tube: the scope cut open, seen from its left and a little above
    return view.frame(this.boxOfParts(["console.scope"]), new THREE.Vector3(-1, 0.3, 0.6));
  }

  // ---- going to a viewpoint ----

  /**
   * Goes to a viewpoint: the camera flies; a 2D surface cross-fades in at the end of the
   * flight, out at the start of the way back (V2).
   * A card belongs to the part, not to the camera: a viewpoint reached by acting on a part (its
   * card's button, or a double-click) keeps that part's card open, except on the Screen, where
   * no part is shown; a viewpoint chosen by the menu, Back, Home or Escape closes it.
   * @param {View} v
   * @param {boolean} [animate]
   * @param {string | null} [part] the part acted on, whose card stays open
   */
  async go(v, animate = true, part = null) {
    const from = this.view;
    this.view = v;
    this.stage.dataset.view = v;
    this.closeLook = null;
    this.view3d?.setCutaway(null);
    // the link names the viewpoint chosen, whether or not the camera gets there undisturbed
    this.ops.onView(v);
    // a viewpoint is reached with nothing highlighted: the part it frames is looked at, not marked
    this.view3d?.select(null);
    if (part && !SURFACE.includes(v)) this.openCard(part);
    else this.closeCard();
    this.renderCrumbs();
    // leaving the Screen: the picture fades out, the 3D view comes back
    if (SURFACE.includes(from) && from !== v) {
      this.screenEl.hidden = true;
      this.arrayEl.hidden = true;
      // a surface out of sight keeps no picture: it would show, stale, when it comes back
      this.screenCrt.clear();
      this.arrayView.clear();
      if (this.view3d) this.view3d.active = true;
      this.view3dEl.style.opacity = "1";
    }
    if (from === "tube" && v !== "tube") this.insetCrt.clear();
    // the Tube's inset shows the machine as it is now from its first frame
    if (v === "tube" && from !== "tube" && this.last) this.insetCrt.paint(this.last.agt.segs, this.last.agt.now, this.last.eyeUs, { beam: this.last.slow });
    this.tubeEl.hidden = v !== "tube";
    this.view3d?.setInside(v === "tube");
    // the panel's controls take clicks where they can be seen to (R21)
    if (this.view3d) this.view3d.panelLive = v === "panel";
    // V5: the Tube and the Array own their time; leaving them puts time back to real
    const own = OWN_TIME.includes(v);
    if (own !== OWN_TIME.includes(from) || this.time.paused || (v === "array") !== (from === "array")) this.setTime(v === "tube" ? TUBE_SCALE : v === "array" ? ARRAY_SCALE : 1);
    this.ops.setPen(v === "screen");
    // the overlays are laid out before the free area is measured; the flight moves the
    // picture's center to it, in step with the camera
    await new Promise((r) => requestAnimationFrame(r));
    if (animate) this.view3d?.setFreeForFlight(this.freeRect());
    else this.refit();
    if (this.view3d) await this.view3d.goTo(() => this.pose(v), animate);
    if (this.view !== v) return;
    if (SURFACE.includes(v)) {
      // painted from the machine as it is now before it is uncovered, never a frame late
      if (v === "screen") {
        if (this.last) this.screenCrt.paint(this.last.agt.segs, this.last.agt.now, this.last.eyeUs, { beam: this.last.slow });
        this.screenEl.hidden = false;
      } else {
        this.arrayEl.hidden = false;
        if (this.last) this.arrayView.paint(this.last.agt, this.last.eyeUs, this.time.scale, this.time.paused);
      }
      this.view3dEl.style.opacity = "0";
      if (this.view3d) this.view3d.active = false;
    }
  }

  // ---- cards (U6) ----

  /**
   * What a part's card offers: the part's own viewpoints, less the one shown, then a close look
   * (except the desk's: Console is its close look), or, while the part is looked at, the way back
   * from it (V1a).
   * @param {string} name
   * @returns {CardAction[]}
   */
  cardActions(name) {
    /** @type {CardAction[]} */
    let list = [];
    if (name === "console.scope") list = [{ view: "screen", label: t("card.goScreen") }, { view: "tube", label: t("card.goTube") }];
    else if (name.startsWith("console.scope.tube")) list = [{ view: "screen", label: t("card.goScreen") }];
    else if (name.startsWith("console.")) list = [{ view: "console", label: t("card.goConsole") }];
    else if (name === "rack.dpr2") list = [{ view: "panel", label: t("card.goPanel") }];
    else if (name === "rack.array") list = [{ view: "array", label: t("card.goArray") }];
    // a card offers no button for the viewpoint already shown, except the desk's: the desk is
    // the console, so at Console its first action reframes Console, as the menu and Home do
    // the processor rack likewise: at Panel its first action reframes the panel, never the rack
    if (name !== "console.desk" && name !== "rack.dpr2") list = list.filter((a) => a.view !== this.view);
    // the desk's close look is Console itself, which frames it from the operator's seat; a
    // second, framing its legs and the floor, would only be a worse view of the same thing
    if (name !== "console.desk") list.push({ look: true, label: t(this.closeLook === name ? "card.lookBack" : "card.look") });
    return list;
  }

  /**
   * Does a card's action.
   * @param {string} name the part or cable
   * @param {CardAction} a
   */
  act(name, a) {
    if (a.view) this.go(a.view, true, name);
    // the close look's button steps back to the viewpoint's framing, the card left open (V1a)
    else if (this.closeLook === name) this.go(this.view, true, name);
    else this.look(name);
  }

  /**
   * A close look: the camera flies in to frame one part, always from the same place: the first
   * of a fixed list of directions from which nothing hides it (viewer.lookPose). It is a move
   * within the viewpoint, not a viewpoint: no link, no menu entry; Back and
   * Escape return to the viewpoint's framing. The card stays open, with nothing highlighted.
   * @param {string} name
   */
  look(name) {
    const view = this.view3d;
    const o = view?.built.parts.get(name) ?? view?.built.cables.get(name);
    if (!view || !o) return;
    this.closeLook = name;
    this.openCard(name);
    view.select(null);
    view.setCutaway(name);
    this.renderCrumbs();
    // the free area changes (the card is counted); the flight moves the picture there
    view.setFreeForFlight(this.freeRect());
    view.goTo(() => view.lookPose(o));
  }

  /** @param {string | null} name */
  openCard(name) {
    if (!name) {
      this.closeCard();
      return;
    }
    const cable = name.startsWith("cable.");
    const ud = (this.view3d?.built.parts.get(name) ?? this.view3d?.built.cables.get(name))?.userData ?? {};
    const close = el("button", { class: "btn icon-only card-close", type: "button" }, [icon("close")]);
    setTip(close, t("card.close"));
    close.addEventListener("click", () => {
      // the close look frames its part beside the card: closing the card steps back too (V1a)
      if (this.closeLook) return void this.go(this.view);
      this.closeCard();
      this.view3d?.select(null);
    });
    const actions = this.cardActions(name).map((a) => {
      const b = el("button", { class: "btn tonal small", type: "button", text: a.label });
      b.addEventListener("click", () => this.act(name, a));
      return b;
    });
    /** @type {(Node | null)[]} */
    const parts = [
      close,
      el("h2", { text: t(cable ? name : `part.${name}`) }),
      // the actions under the title, where they are in sight however long the text (U6)
      actions.length ? el("div", { class: "card-actions" }, actions) : null,
      el("p", { text: t(cable ? "cable.what" : `part.${name}.what`) }),
      NOT_IN_STRIP.has(name) ? el("p", { text: t("card.notInStrip") }) : null,
      !cable && ud.confidence ? el("p", { class: "confidence", text: t(`confidence.${ud.confidence}`) }) : null,
    ];
    this.card.replaceChildren(.../** @type {Node[]} */ (parts.filter(Boolean)));
    this.card.hidden = false;
  }

  closeCard() {
    if (this.card.hidden) return;
    this.card.hidden = true;
  }

  // ---- the Screen's light pen (V3) ----

  wirePen() {
    const canvas = this.screenCrt.canvas;
    let pressed = false;
    // while its switch is down, a ring on the picture shows where the pen is and what it sees: its
    // field of view, to scale; under a finger, around it
    const ring = el("div", { class: "pen-ring", "aria-hidden": "true" });
    ring.hidden = true;
    /** @type {HTMLElement} */ (canvas.parentElement).append(ring);
    /** @param {PointerEvent} e */
    const aim = (e) => {
      const [x, y] = this.screenCrt.toInches(e.clientX, e.clientY);
      const agt = this.ops.machine();
      agt.pen(x, y, pressed);
      ring.hidden = !pressed;
      if (pressed) {
        const box = /** @type {HTMLElement} */ (canvas.parentElement).getBoundingClientRect();
        const r = canvas.getBoundingClientRect();
        const d = (2 * agt.dsply.pen.aperture * r.width) / this.screenCrt.span;
        Object.assign(ring.style, { width: `${d}px`, height: `${d}px`, left: `${e.clientX - box.left}px`, top: `${e.clientY - box.top}px` });
        this.ops.say(t("status.pen", { x: x.toFixed(2), y: y.toFixed(2) }));
      }
    };
    canvas.addEventListener("pointerdown", (e) => {
      canvas.focus({ preventScroll: true });
      canvas.setPointerCapture(e.pointerId);
      pressed = true;
      aim(e);
    });
    canvas.addEventListener("pointermove", aim);
    for (const ev of ["pointerup", "pointercancel"])
      canvas.addEventListener(ev, (e) => {
        pressed = false;
        aim(/** @type {PointerEvent} */ (e));
      });
    canvas.addEventListener("pointerleave", () => {
      this.ops.machine().pen(0, 0, false);
      ring.hidden = true;
    });
  }

  // ---- the Tube (V4, V5) ----

  wireTube() {
    // the time is one choice of three: the series' segmented button
    this.setTimeShown = segmented(
      /** @type {HTMLElement} */ (document.getElementById("tube-scale")),
      t("tube.time.tip"),
      // how fast simulated time runs (V5), slowest first
      [
        { id: String(TUBE_SCALE), label: t("tube.time.slowest") },
        { id: "0.001", label: t("tube.time.slow") },
        { id: "1", label: t("tube.time.real") },
      ],
      (id) => this.setTime(Number(id)),
    );
    // the Array's chip: the same three times, and Step
    this.setArrayTimeShown = segmented(
      /** @type {HTMLElement} */ (document.getElementById("array-scale")),
      t("tube.time.tip"),
      [
        { id: String(TUBE_SCALE), label: t("tube.time.slowest") },
        { id: "0.001", label: t("tube.time.slow") },
        { id: "1", label: t("tube.time.real") },
      ],
      (id) => this.setTime(Number(id)),
    );
    // Explain: the view's explanations and sources, off by default, remembered (U21)
    const explain = /** @type {HTMLElement} */ (document.getElementById("array-explain"));
    const setExplain = (/** @type {boolean} */ on) => {
      this.arrayEl.classList.toggle("explain", on);
      explain.setAttribute("aria-pressed", String(on));
      try {
        localStorage.setItem(EXPLAIN_KEY, on ? "1" : "0");
      } catch {
        // storage refused: the choice lasts the visit
      }
    };
    let stored = null;
    try {
      stored = localStorage.getItem(EXPLAIN_KEY);
    } catch {
      // as above
    }
    setExplain(stored === "1");
    explain.addEventListener("click", () => setExplain(!this.arrayEl.classList.contains("explain")));
    /** @type {HTMLElement} */ (document.getElementById("array-refs")).addEventListener("click", () => document.getElementById("tab-refs")?.click());
    /** @type {HTMLElement} */ (document.getElementById("array-step")).addEventListener("click", () => {
      this.time = { scale: this.time.scale, paused: true };
      this.markTime(null);
      this.ops.step();
    });
    /** @type {HTMLElement} */ (document.getElementById("inset")).addEventListener("click", () => this.go("screen"));
  }

  /**
   * Sets how fast time runs, and shows it; time paused by Step runs again.
   * @param {number} scale
   */
  setTime(scale) {
    this.time = { scale, paused: false };
    this.ops.setScale(scale);
    this.markTime(scale);
  }

  /** @param {number | null} scale null: paused, none chosen */
  markTime(scale) {
    const id = scale === null ? "" : String(scale);
    this.setTimeShown?.(id);
    this.setArrayTimeShown?.(id);
  }

  /**
   * Whether the reader's keys go to the console keyboard, which lights softly on the desk (U22).
   * @param {boolean} on
   */
  setKeysHere(on) {
    if (this.view3d) this.view3d.keysHere = on;
  }

  // ---- painting ----

  /**
   * Paints what is shown.
   * @param {Agt30} agt
   * @param {number} eyeUs the eye's window (R14)
   * @param {boolean} slow time is slowed: show the spot
   */
  paint(agt, eyeUs, slow) {
    this.last = { agt, eyeUs, slow };
    // the 3D view renders until the Screen's 2D surface takes over at the end of the flight (V8)
    if (this.view3d?.active) {
      this.faceCrt.paint(agt.segs, agt.now, eyeUs, { beam: slow });
      this.view3d.update(agt);
    }
    if (!this.screenEl.hidden) this.screenCrt.paint(agt.segs, agt.now, eyeUs, { beam: slow });
    if (!this.arrayEl.hidden) this.arrayView.paint(agt, eyeUs, this.time.scale, this.time.paused);
    if (this.view === "tube") {
      this.insetCrt.paint(agt.segs, agt.now, eyeUs, { beam: slow });
      this.traces.paint(agt);
      // the beam's state, beside it in words (R20): on and drawing, or off and why
      const state = beamState(agt);
      if (this.beamState !== state) {
        this.beamState = state;
        const el = /** @type {HTMLElement} */ (document.getElementById("beam-state"));
        el.textContent = t(`beam.${state}`);
        el.dataset.on = String(state === "drawing");
      }
    }
  }
}
