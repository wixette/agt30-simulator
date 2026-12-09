// SPDX-License-Identifier: Apache-2.0
//
// The console strip (docs/ui-design.md, U5): the six dials, the sixteen function keys and the
// light pen's state, laid out as the console lays them out. A control here and the same control
// on the desk in 3D are two ways to one operation (P2): both call the machine's setDial and
// setKey. Its words come from the messages (U11).

import { pulseText } from "./panel.js";
import { el, icon, setTip } from "../ui/components.js";
import { currentHand, watchHand } from "./hand.js";
import { t } from "../l10n/l10n.js";
import { DIALS, KEYS } from "../sim/agt.js";
import { DIAL_TRAVEL_DEG } from "../scene/viewer.js";
import { capOf, controlId, controlOf } from "./controls.js";

/** Closer than this to a knob's center, in pixels, the pointer's angle is too unsteady to follow. */
const DEAD_PX = 4;

/**
 * Turns a knob the way a hand does (U5): the knob follows the pointer's angle round its center,
 * clockwise up. Once grabbed, the pointer may circle as wide as it likes, and the wider, the
 * finer. Shared by the strip's dials and the desk's in 3D (P2).
 * @param {() => [number, number]} center the knob's center on the screen
 * @param {() => number} get the dial's value, -1..1
 * @param {(v: number) => void} set
 * @returns {{ start: (x: number, y: number) => void; move: (x: number, y: number) => void }}
 */
export function turner(center, get, set) {
  /** @type {number | null} */
  let last = null;
  let v = 0;
  /** @param {number} x @param {number} y @returns {number | null} radians clockwise from up */
  const angle = (x, y) => {
    const [cx, cy] = center();
    return Math.hypot(x - cx, y - cy) < DEAD_PX ? null : Math.atan2(x - cx, cy - y);
  };
  const perRadian = 1 / ((DIAL_TRAVEL_DEG * Math.PI) / 180);
  return {
    start(x, y) {
      v = get();
      last = angle(x, y);
    },
    move(x, y) {
      const a = angle(x, y);
      if (a === null) return;
      if (last !== null) {
        let d = a - last;
        if (d > Math.PI) d -= 2 * Math.PI;
        if (d < -Math.PI) d += 2 * Math.PI;
        v = Math.max(-1, Math.min(1, v + d * perRadian));
        set(v);
      }
      last = a;
    },
  };
}
/** One arrow key's step, and one wheel notch's. */
const STEP = 1 / 64;
/** One click of a dial's small arrows: two arrow keys' worth, about 9 degrees. */
const ARROW_STEP = 1 / 32;
/** Held down, an arrow steps again after this, then every REPEAT_MS. */
const REPEAT_DELAY_MS = 400;
const REPEAT_MS = 70;

/** @typedef {import("../sim/agt.js").Agt30} Agt30 */
/** @typedef {import("./controls.js").KeyId} KeyId */
/** @typedef {import("./controls.js").Controls} Controls */

/**
 * Presses or releases a key of the function switch box, from the strip or the desk in 3D (P2),
 * and says so in the status line.
 * @param {Agt30} agt
 * @param {KeyId} id
 * @param {boolean} down
 * @param {(msg: string) => void} say
 */
export function pressKey(agt, id, down, say) {
  if (id === "pulse1") {
    const r = agt.setPulse1(down);
    if (r) say(pulseText(agt, r));
  } else if (id === "pedal0" || id === "pedal1") {
    const n = id === "pedal0" ? 0 : 1;
    agt.setPedal(n, down);
    if (down) say(t("status.pedal", { n: n + 1 }));
  } else {
    agt.setKey(id, down);
    if (down) say(t("status.key", { n: id }));
  }
}

/**
 * A keycap: the PC key a control answers to in Controls, shown on it there, empty while none is
 * bound (design/controls.md §3.3); setCaps fills it from the reader's bindings.
 * @param {KeyId | { dial: number; dir: -1 | 1 }} what
 * @returns {HTMLElement}
 */
const cap = (what) => el("span", { class: "cap", "data-ctl": controlId(typeof what === "object" ? what : { key: what }), "aria-hidden": "true" });

/**
 * Builds the strip: the Keys group first, governing the rest (design/controls.md §3.1).
 * @param {HTMLElement} host
 * @param {() => Agt30} machine
 * @param {(msg: string) => void} say the status line
 * @param {Controls} controls the keyboard's mode and what it holds
 * @param {HTMLElement} keysGroup
 * @returns {{ update: () => void; setPen: (on: boolean) => void; setCaps: (layout?: Map<string, string>) => void; setUses: (uses: string[] | null) => void }}
 */
export function buildStrip(host, machine, say, controls, keysGroup) {
  host.setAttribute("aria-label", t("part.console.desk"));
  /** @type {[HTMLElement, string][]} each control's tooltip, to which its keycap is added */
  const tips = [];
  /** @type {SVGLineElement[]} */
  const pointers = [];
  /** @type {HTMLButtonElement[]} */
  const dialButtons = [];
  const dials = el("div", { class: "dials" });
  for (let n = 0; n < DIALS; n++) {
    const b = el("button", { class: "dial", type: "button", role: "slider", "aria-valuemin": "-1", "aria-valuemax": "1", "aria-valuenow": "0", "aria-label": t("strip.dial", { n }) });
    b.innerHTML = `<svg viewBox="-20 -20 40 40" aria-hidden="true"><circle class="knob" r="16"/><line class="pointer" x1="0" y1="-4" x2="0" y2="-14"/></svg>`;
    pointers.push(/** @type {SVGLineElement} */ (b.querySelector(".pointer")));
    setTip(b, t("strip.dial.tip", { n }));
    tips.push([b, t("strip.dial.tip", { n })]);
    /** @param {number} v */
    const set = (v) => {
      machine().setDial(n, v);
      say(t("status.dial", { n, v: machine().dev.dials[n].toFixed(3) }));
    };
    // turned round its center, as a hand turns a knob (U5)
    const knob = turner(
      () => {
        const r = /** @type {SVGElement} */ (b.querySelector("svg")).getBoundingClientRect();
        return [r.left + r.width / 2, r.top + r.height / 2];
      },
      () => machine().dev.dials[n],
      set,
    );
    b.addEventListener("pointerdown", (e) => {
      b.setPointerCapture(e.pointerId);
      knob.start(e.clientX, e.clientY);
      /** @param {PointerEvent} m */
      const move = (m) => knob.move(m.clientX, m.clientY);
      const up = () => {
        b.removeEventListener("pointermove", move);
        b.removeEventListener("pointerup", up);
        b.removeEventListener("pointercancel", up);
      };
      b.addEventListener("pointermove", move);
      b.addEventListener("pointerup", up);
      b.addEventListener("pointercancel", up);
    });
    b.addEventListener("wheel", (e) => {
      e.preventDefault();
      set(machine().dev.dials[n] - Math.sign(e.deltaY) * STEP);
    });
    b.addEventListener("keydown", (e) => {
      const d = { ArrowUp: STEP, ArrowRight: STEP, ArrowDown: -STEP, ArrowLeft: -STEP, PageUp: 8 * STEP, PageDown: -8 * STEP }[e.key];
      if (d === undefined && e.key !== "Home") return;
      e.preventDefault();
      set(e.key === "Home" ? 0 : machine().dev.dials[n] + (d ?? 0));
    });
    dialButtons.push(b);
    // under it, a pair of small arrows that step it, and keep stepping while held: down, its
    // number, up (U5)
    /** @param {number} sign @param {string} name */
    const arrow = (sign, name) => {
      const a = el("button", { class: "dial-step", type: "button", tabindex: "-1" }, [icon(/** @type {"chevron_left" | "chevron_right"} */ (name)), cap({ dial: n, dir: sign < 0 ? -1 : 1 })]);
      setTip(a, t(sign < 0 ? "strip.dial.down" : "strip.dial.up", { n }));
      tips.push([a, t(sign < 0 ? "strip.dial.down" : "strip.dial.up", { n })]);
      /** @type {ReturnType<typeof setTimeout> | undefined} */
      let timer;
      const step = () => set(machine().dev.dials[n] + sign * ARROW_STEP);
      const stop = () => clearTimeout(timer);
      a.addEventListener("pointerdown", (e) => {
        a.setPointerCapture(e.pointerId);
        step();
        const again = () => {
          step();
          timer = setTimeout(again, REPEAT_MS);
        };
        timer = setTimeout(again, REPEAT_DELAY_MS);
      });
      for (const ev of ["pointerup", "pointercancel", "lostpointercapture"]) a.addEventListener(ev, stop);
      return a;
    };
    dials.append(el("div", { class: "dial-col" }, [b, el("div", { class: "dial-steps" }, [arrow(-1, "chevron_left"), el("span", { class: "n", text: String(n) }), arrow(1, "chevron_right")])]));
  }

  // the function switch box as FNS1 lays it out: PULSE 1 alone on the top row, over the second
  // column as on the desk in 3D, the sixteen keys in a 4 x 4 grid below it, their last column set
  // apart (M. Howard, 2026-11-28); the foot pedals in a group of their own
  const keys = el("div", { class: "keys" });
  const pedals = el("div", { class: "pedals" });
  /** @type {Map<KeyId, HTMLButtonElement>} */
  const keyButtons = new Map();
  /** @param {KeyId} id @param {HTMLElement} box @param {number} [row] @param {number} [col] */
  const makeKey = (id, box, row, col) => {
    const pulse = id === "pulse1";
    const pedal = id === "pedal0" ? 1 : id === "pedal1" ? 2 : 0;
    const label = pulse ? t("strip.pulse") : pedal ? t("strip.pedal", { n: pedal }) : t("strip.key", { n: id });
    const b = el("button", { class: pulse ? "fkey pulse" : pedal ? "fkey pedal" : "fkey", type: "button", "aria-pressed": "false", "aria-label": label }, [el("span", { class: "n", text: pulse ? "P1" : pedal ? `F${pedal}` : String(id) }), cap(id)]);
    if (row) b.style.gridRow = String(row);
    if (col) b.style.gridColumn = String(col);
    const tip = pulse ? t("strip.pulse.tip") : pedal ? t("strip.pedal.tip", { n: pedal }) : t("strip.key.tip", { n: id });
    setTip(b, tip);
    tips.push([b, tip]);
    // held by the pointer, or by Space or Enter on the key reached with Tab: down while any of
    // them, or a PC key in Controls, holds it (design/controls.md §2, rule 7)
    b.addEventListener("pointerdown", (e) => {
      b.setPointerCapture(e.pointerId);
      controls.hold(id, "pointer", true);
    });
    for (const ev of ["pointerup", "pointercancel"]) b.addEventListener(ev, () => controls.hold(id, "pointer", false));
    b.addEventListener("keydown", (e) => {
      if ((e.key === " " || e.key === "Enter") && !e.repeat) {
        e.preventDefault();
        controls.hold(id, "focus", true);
      }
    });
    b.addEventListener("keyup", (e) => {
      if (e.key === " " || e.key === "Enter") controls.hold(id, "focus", false);
    });
    b.addEventListener("blur", () => controls.hold(id, "focus", false));
    keyButtons.set(id, b);
    box.append(b);
  };
  makeKey("pulse1", keys, 1, 2);
  // row 2 is a gap that sets PULSE 1's row apart
  for (let n = 0; n < KEYS; n++) makeKey(n, keys, Math.floor(n / 4) + 3, n % 4 < 3 ? (n % 4) + 1 : 5);
  // the two foot pedals, which the programs read as keys (FNS1; R18)
  makeKey("pedal0", pedals);
  makeKey("pedal1", pedals);

  // all six dials back to the center at once: a convenience of ours (the operator turned each)
  const center = el("button", { class: "strip-mini", type: "button" }, [icon("restart_alt")]);
  setTip(center, t("strip.dials.center"));
  center.addEventListener("click", () => {
    for (let n = 0; n < DIALS; n++) machine().setDial(n, 0);
    say(t("status.dialsCentered"));
  });

  // the light pen, an icon, and beside it what plays it here, the mouse or a finger (hand.js):
  // its state and how to use it in its tooltip and, pressed or tapped, in the status line, which
  // a touch screen shows where it shows no tooltip (design/controls.md §3.5)
  const handIcon = el("span", { class: "pen-hand" });
  const pen = el("button", { class: "pen", type: "button", "aria-disabled": "true", "aria-label": t("strip.pen") }, [icon("edit"), handIcon]);
  let penOn = false;
  const howTo = () => (currentHand() === "touch" ? t("strip.pen.tip.touch") : t("strip.pen.tip.mouse"));
  const penTip = () => {
    handIcon.replaceChildren(icon(currentHand() === "touch" ? "touch_app" : "mouse"));
    setTip(pen, penOn ? howTo() : `${t("strip.pen.off")}. ${howTo()}`);
  };
  penTip();
  watchHand(penTip);
  /** @type {Map<string, string> | undefined} the reader's layout, once the browser has told it */
  let layout;
  /** @param {Map<string, string>} [from] the reader's keyboard layout */
  const setCaps = (from) => {
    if (from) layout = from;
    for (const c of /** @type {NodeListOf<HTMLElement>} */ (host.querySelectorAll(".cap"))) {
      const ctl = controlOf(c.dataset.ctl ?? "");
      const code = ctl ? controls.codeFor("key" in ctl ? ctl.key : ctl) : undefined;
      c.textContent = code ? capOf(code, layout) : "";
    }
    // a control's tooltip names its key in Controls, in either mode (§3.3)
    for (const [e, tip] of tips) {
      const c = e.querySelector(".cap")?.textContent;
      setTip(e, c ? t("strip.cap.tip", { tip, cap: c }) : tip);
    }
  };
  controls.changed.push(() => setCaps());
  pen.addEventListener("click", () => say(!penOn ? t("status.penOff") : currentHand() === "touch" ? t("status.penHow.touch") : t("status.penHow.mouse")));

  // the strip's blocks, between its separators, fold as one: the dials; the function keys and the
  // pedals. A block the running program does not use is folded to its label over a chip, which
  // unfolds it; the reader may fold any block by its ‹ and unfold it by the chip, until the program
  // changes (design/controls.md §3.5). The Keys group and the light pen do not fold.
  /** @type {Map<string, { box: HTMLElement; chip: HTMLElement; byProgram: boolean }>} */
  const blocks = new Map();
  /** each block's words: its ‹, and its chip */
  const words = {
    dials: { fold: () => t("strip.fold.dials"), unfold: () => t("strip.unfold.dials") },
    keys: { fold: () => t("strip.fold.keys"), unfold: () => t("strip.unfold.keys") },
  };
  /**
   * @param {HTMLElement} box
   * @param {boolean} folded
   * @param {boolean} byProgram
   */
  const setFolded = (box, folded, byProgram) => {
    const b = /** @type {{ box: HTMLElement; chip: HTMLElement; byProgram: boolean }} */ (blocks.get(box.dataset.block ?? ""));
    b.byProgram = folded && byProgram;
    box.classList.toggle("folded", folded);
    const name = box.dataset.block === "dials" ? "dials" : "keys";
    setTip(b.chip, `${words[name].unfold()}${b.byProgram ? ` ${t("strip.fold.unused")}` : ""}`);
  };
  /** @param {string} name @param {string} foldLabel @param {HTMLElement[]} groups */
  const block = (name, foldLabel, groups) => {
    const chip = el("button", { class: "fold-chip", type: "button" }, [icon("chevron_right")]);
    const box = el("div", { class: "strip-block", "data-block": name }, [el("div", { class: "strip-group fold-view" }, [el("span", { class: "strip-label", text: foldLabel }), chip]), ...groups]);
    chip.addEventListener("click", () => setFolded(box, false, false));
    blocks.set(name, { box, chip, byProgram: false });
    return box;
  };
  /** @param {"dials" | "keys"} name @returns {HTMLElement} the ‹ that folds a block */
  const folder = (name) => {
    const b = el("button", { class: "strip-mini fold-btn", type: "button" }, [icon("chevron_left")]);
    setTip(b, words[name].fold());
    b.addEventListener("click", () => setFolded(/** @type {HTMLElement} */ (blocks.get(name)?.box), true, false));
    return b;
  };
  const label = (/** @type {string} */ text) => el("span", { class: "strip-label", text });
  const dialsBlock = block("dials", t("strip.dials"), [
    el("div", { class: "strip-group" }, [el("div", { class: "strip-label-row" }, [label(t("strip.dials")), el("span", { class: "strip-minis" }, [center, folder("dials")])]), dials]),
  ]);
  const keysBlock = block("keys", t("strip.fold.keys.label"), [
    el("div", { class: "strip-group" }, [label(t("strip.keys")), keys]),
    el("div", { class: "strip-group" }, [el("div", { class: "strip-label-row" }, [label(t("strip.pedals")), folder("keys")]), pedals]),
  ]);
  host.replaceChildren(
    keysGroup,
    el("div", { class: "strip-sep" }),
    dialsBlock,
    el("div", { class: "strip-sep" }),
    keysBlock,
    el("div", { class: "strip-sep" }),
    el("div", { class: "strip-group pen-group" }, [label(t("strip.pen")), pen]),
  );

  return {
    update() {
      const agt = machine();
      for (let n = 0; n < DIALS; n++) {
        const v = agt.dev.dials[n];
        pointers[n].setAttribute("transform", `rotate(${v * DIAL_TRAVEL_DEG})`);
        dialButtons[n].setAttribute("aria-valuenow", v.toFixed(3));
      }
      // a key pressed on the desk in 3D shows down here too (P2)
      for (const [id, b] of keyButtons) {
        const down = String(id === "pulse1" ? agt.dev.pulse1 : id === "pedal0" ? agt.dev.pedals[0] : id === "pedal1" ? agt.dev.pedals[1] : agt.keyDown(/** @type {number} */ (id)));
        if (b.getAttribute("aria-pressed") !== down) b.setAttribute("aria-pressed", down);
      }
    },
    setCaps,
    setPen(on) {
      penOn = on;
      pen.setAttribute("aria-disabled", String(!on));
      penTip();
    },
    setUses(uses) {
      // a program that lists none, and none loaded, fold nothing; the reader's folds end with it
      const any = uses !== null && uses.length > 0;
      setFolded(dialsBlock, any && !uses.some((u) => u === "dials" || u === "dial0"), true);
      setFolded(keysBlock, any && !uses.includes("keys"), true);
    },
  };
}
