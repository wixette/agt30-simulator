// SPDX-License-Identifier: Apache-2.0
//
// The keyboard and focus (docs/ui-design.md, U20): typing goes to the machine, to the device the
// running monitor reads, in every viewpoint and whatever was clicked last; the Teletype's paper
// is the Teletype; a click on a control does not take the focus, and ends typing in a text field
// or on the paper.

import { keyToChar } from "./teletype.js";
import { t } from "../l10n/l10n.js";
import { el } from "../ui/components.js";

/** @typedef {import("../sim/agt.js").Agt30} Agt30 */

/** How many of the keys just typed the status bar shows, and for how long, ms (U20, rule 6). */
const TYPED_SHOWN = 12;
const TYPED_MS = 3000;

/** Controls that work on a click and leave the focus where it was (U20, rule 4). */
const CONTROLS = 'button, [role="button"], [role="tab"], [role="switch"], [role="slider"], [role="menuitem"], [role="menuitemradio"], [role="separator"], #view3d, canvas';

/**
 * Whether an element takes typing itself: a text field.
 * @param {Element | null} e
 * @returns {boolean}
 */
export function isTextField(e) {
  if (!e) return false;
  if (e instanceof HTMLInputElement) return !["button", "checkbox", "radio", "range", "submit", "reset"].includes(e.type);
  return e instanceof HTMLTextAreaElement || e instanceof HTMLSelectElement || (e instanceof HTMLElement && e.isContentEditable);
}

/** Whether a menu or a modal dialog is open, and takes its own keys. */
const overlayOpen = () => document.querySelector("dialog[open], .menu") !== null;

/**
 * Where typing goes now: "field" (a text field has the focus), "tty" (the paper has it, or the
 * monitor reads the Teletype) or "console" (AMRMX reads the console keyboard).
 * @param {Agt30} agt
 * @param {HTMLElement} paper
 * @returns {"field" | "tty" | "console"}
 */
export function typingGoesTo(agt, paper) {
  const a = document.activeElement;
  if (isTextField(a)) return "field";
  if (a === paper) return "tty";
  return agt.bare?.keyboard ? "console" : "tty";
}

/**
 * Wires the page's keyboard to the machine.
 * @param {{ machine: () => Agt30; paper: HTMLElement; say: (msg: string) => void; status: HTMLElement }} o
 * @returns {{ render: () => void }}
 */
export function wireKeys({ machine, paper, say, status }) {
  // what the reader has just typed, shown beside the label for a moment, as a program that does
  // not echo its keys (QUBIC) shows nothing of them (ours, U20)
  let typed = "";
  let typedAt = 0;
  document.addEventListener("keydown", (e) => {
    if (e.defaultPrevented || e.isComposing || overlayOpen()) return;
    const a = document.activeElement;
    if (isTextField(a)) return;
    // Space and Enter press a control reached with Tab (U20, rule 3)
    if ((e.key === " " || e.key === "Enter") && a instanceof Element && a !== paper && a.matches(CONTROLS)) return;
    const ch = keyToChar(e);
    if (ch === null) return;
    e.preventDefault();
    const agt = machine();
    typed = ch === "\r" ? "" : (typed + (ch >= " " && ch < "\x7f" ? ch : "")).slice(-TYPED_SHOWN);
    typedAt = performance.now();
    if (a === paper) {
      agt.typeTeletype(ch);
      // AMRMX started with the console keyboard does not read the Teletype's line
      if (agt.bare?.keyboard) say(t("status.tty.console"));
    } else agt.press(ch);
  });

  // a click on a control leaves the focus where it was; a click on any control also ends typing
  // in a text field or on the paper, the reader having turned back to the machine (rule 4)
  document.addEventListener(
    "mousedown",
    (e) => {
      const target = /** @type {Element | null} */ (e.target instanceof Element ? e.target : null);
      if (!target || isTextField(target) || target.closest("#tty-paper")) return;
      const control = target.closest(CONTROLS);
      if (!control || control.closest("dialog")) return;
      e.preventDefault();
      const a = document.activeElement;
      if (a instanceof HTMLElement && (isTextField(a) || a === paper)) a.blur();
    },
    true,
  );

  let shown = "";
  return {
    render() {
      const agt = machine();
      const to = typingGoesTo(agt, paper);
      if (performance.now() - typedAt > TYPED_MS) typed = "";
      // the console keyboard while AMRMX does not read it (IC bit 15 clear: BROSE's pause)
      const unread = to === "console" && !agt.bare?.keyboardRead;
      const label = to === "field" ? t("status.keys.field") : unread ? t("status.keys.console.unread") : to === "console" ? t("status.keys.console") : t("status.keys.tty");
      // the keys just typed, in amber, what the reader did (U10): a program that does not echo them
      // shows nothing else of them
      const keys = to === "field" ? "" : typed;
      const now = `${label}\u0000${keys}`;
      if (now === shown) return;
      shown = now;
      status.replaceChildren(label, ...(keys ? [el("span", { class: "typed", text: keys, title: t("status.keys.typed") })] : []));
    },
  };
}
