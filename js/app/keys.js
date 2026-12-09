// SPDX-License-Identifier: Apache-2.0
//
// The keyboard and focus (docs/ui-design.md, U20, U22): typing goes to the machine, to the device
// the running monitor reads, in every viewpoint and whatever was clicked last; the Teletype's
// paper is the Teletype; a click on a control does not take the focus, and ends typing in a text
// field or on the paper. In Controls (design/controls.md) the keys hold the console's controls
// instead. Where they go is shown in the strip's Keys group, at the device that receives them,
// and when it changes by itself (§3.1-§3.4).

import { keyToChar } from "./teletype.js";
import { t } from "../l10n/l10n.js";
import { el, icon, setTip } from "../ui/components.js";
import { SWITCH_CODE } from "./controls.js";

/** @typedef {import("../sim/agt.js").Agt30} Agt30 */
/** @typedef {import("./controls.js").Controls} Controls */
/** @typedef {"field" | "tty" | "tty-unread" | "console" | "console-unread" | "controls"} Destination */

/** A new destination the reader did not choose is announced once it has held this long, ms (§3.4). */
const SETTLE_MS = 300;
/** In Controls, a key bound to nothing says how to type at most this often, ms (§2, rule 6). */
const HINT_MS = 10000;

/** How many of the keys just typed the Keys group shows, and for how long, ms (U20, rule 6). */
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
 * Where the keys go now, and whether anything reads them there (design/controls.md §3.1).
 * @param {Agt30} agt
 * @param {HTMLElement} paper
 * @param {Controls} controls
 * @param {boolean} [offPaper] where they would go if the paper did not have the focus
 * @returns {Destination}
 */
export function destination(agt, paper, controls, offPaper = false) {
  const to = typingGoesTo(agt, paper);
  if (to === "field") return "field";
  // the paper is the Teletype in either mode; AMRMX on the console keyboard does not read it
  if (document.activeElement === paper && !offPaper) return agt.bare?.keyboard ? "tty-unread" : "tty";
  if (document.activeElement === paper) {
    if (controls.mode === "controls") return "controls";
    return agt.bare?.keyboard ? (agt.bare.keyboardRead ? "console" : "console-unread") : "tty";
  }
  if (controls.mode === "controls") return "controls";
  // the console keyboard while AMRMX does not read it (IC bit 15 clear: BROSE's pause)
  if (to === "console") return agt.bare?.keyboardRead ? "console" : "console-unread";
  return "tty";
}

/**
 * Wires the page's keyboard to the machine, and builds the strip's Keys group.
 * @param {{ machine: () => Agt30; paper: HTMLElement; say: (msg: string) => void; controls: Controls; ttyTab: HTMLElement; ttyShown: () => boolean; onEdit: () => void }} o
 * @returns {{ group: HTMLElement; render: () => Destination }} render: where the keys go now
 */
export function wireKeys({ machine, paper, say, controls, ttyTab, ttyShown, onEdit }) {
  // ---- the Keys group (§3.1): the switch, and where the keys go ----
  /** @param {"typing" | "controls"} mode @param {"keyboard" | "sports_esports"} name @param {string} label @param {string} tip */
  const segment = (mode, name, label, tip) => {
    const b = el("button", { class: "keys-seg", type: "button", role: "radio", "aria-checked": "false" }, [icon(name), el("span", { text: label })]);
    setTip(b, tip);
    b.addEventListener("click", () => controls.setMode(mode, "reader"));
    return b;
  };
  const typingSeg = segment("typing", "keyboard", t("keys.mode.typing"), t("keys.mode.typing.tip"));
  const controlsSeg = segment("controls", "sports_esports", t("keys.mode.controls"), t("keys.mode.controls.tip"));
  /** each destination's words @type {Record<Destination, () => string>} */
  const words = {
    tty: () => t("keys.to.tty"),
    "tty-unread": () => t("keys.to.tty-unread"),
    console: () => t("keys.to.console"),
    // the device on the first line, "not read now" on the second: one line each, whatever the width
    "console-unread": () => t("keys.to.console"),
    field: () => t("keys.to.field"),
    controls: () => t("keys.to.controls"),
  };
  const to = el("span", { class: "keys-to" });
  const typedEl = el("span", { class: "keys-typed" });
  const note = el("span", { class: "keys-note", text: t("keys.unread"), hidden: true });
  // the way off the paper, while the keys print there and would go elsewhere without it (U20, rule 2)
  const leave = el("button", { class: "keys-leave", type: "button", hidden: true }, [el("kbd", { class: "keycap", text: "Esc" }), el("span", { text: t("keys.leave") })]);
  setTip(leave, t("keys.leave.tip"));
  leave.addEventListener("click", () => paper.blur());
  const dest = el("div", { class: "keys-dest", "aria-live": "polite" }, [to]);
  // a quiet hint while nothing else is to be said, so that the second line is never empty
  const hint = el("span", { class: "keys-hint" });
  /** each destination's hint @type {Record<Destination, () => string>} */
  const hints = {
    tty: () => t("keys.hint.read"),
    "tty-unread": () => "",
    console: () => t("keys.hint.read"),
    "console-unread": () => "",
    field: () => t("keys.hint.field"),
    controls: () => t("keys.hint.controls"),
  };
  const sub = el("div", { class: "keys-sub" }, [note, typedEl, hint, leave]);
  const line = el("div", { class: "keys-line" }, [dest, sub]);
  // Edit keys: the bindings, the key tester and each program's start (design/controls.md §5)
  const edit = el("button", { class: "strip-mini", type: "button" }, [icon("tune")]);
  setTip(edit, t("keys.edit"));
  edit.addEventListener("click", onEdit);
  const switchEl = el("div", { class: "keys-switch", role: "radiogroup", "aria-label": t("keys.label") }, [typingSeg, controlsSeg]);
  const group = el("div", { class: "strip-group keys-group" }, [
    el("div", { class: "strip-label-row" }, [el("span", { class: "keys-title" }, [el("span", { class: "strip-label", text: t("keys.label") }), el("kbd", { class: "keycap", text: "`" })]), edit]),
    switchEl,
    line,
  ]);
  setTip(group, t("keys.tip"));
  // the Teletype's tab carries a badge while the keys print on paper not in view (§3.2)
  const badge = el("span", { class: "keys-badge", hidden: true }, [icon("keyboard")]);
  ttyTab.append(badge);

  /** Restarts a short CSS animation on an element. @param {Element} e @param {string} name */
  const flash = (e, name) => {
    e.classList.remove(name);
    void (/** @type {HTMLElement} */ (e).offsetWidth);
    e.classList.add(name);
  };
  // a change the reader did not make is shown on the group (§3.4)
  controls.listeners.push((_mode, by) => {
    if (by === "program") flash(switchEl, "changed");
  });

  // what the reader has just typed, shown under the destination for a moment, as a program that
  // does not echo its keys (QUBIC) shows nothing of them (ours, U20)
  let typed = "";
  let typedAt = 0;
  // what was typed on the paper went to the Teletype: not shown as typed to the machine after it
  paper.addEventListener("blur", () => (typed = ""));
  let hintAt = -Infinity;
  document.addEventListener("keydown", (e) => {
    if (e.defaultPrevented || e.isComposing || overlayOpen()) return;
    const a = document.activeElement;
    if (isTextField(a)) return;
    // Escape leaves the paper: the keys go back to the machine (U20, rule 2); not a Teletype key
    if (a === paper && e.key === "Escape") {
      e.preventDefault();
      paper.blur();
      return;
    }
    // ` switches the mode, in either (§2, rule 2)
    if (e.code === SWITCH_CODE && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      // on the paper it leaves the paper, as Escape does: back to the mode the switch shows
      if (a === paper) paper.blur();
      else if (!e.repeat) controls.toggle();
      return;
    }
    // Space and Enter press a control reached with Tab (U20, rule 3)
    if ((e.key === " " || e.key === "Enter") && a instanceof Element && a !== paper && a.matches(CONTROLS)) return;
    if (controls.mode === "controls" && a !== paper) {
      // Tab, Escape and the browser's keys stay theirs (§2, rule 5)
      if (e.ctrlKey || e.metaKey || e.altKey || e.key === "Tab" || e.key === "Escape") return;
      e.preventDefault();
      if (controls.keyDown(e.code, performance.now(), e.repeat)) {
        if (!e.repeat) flash(line, "hit");
      } else if (performance.now() - hintAt > HINT_MS) {
        // a key bound to nothing: the reader may have forgotten the mode (§2, rule 6)
        hintAt = performance.now();
        say(t("status.keys.controls.unbound"));
        flash(line, "unread");
      }
      return;
    }
    const ch = keyToChar(e);
    if (ch === null) return;
    e.preventDefault();
    const agt = machine();
    typed = ch === "\r" ? "" : (typed + (ch >= " " && ch < "\x7f" ? ch : "")).slice(-TYPED_SHOWN);
    typedAt = performance.now();
    const d = destination(agt, paper, controls);
    flash(line, d.endsWith("-unread") ? "unread" : "hit");
    if (d.startsWith("tty") && !ttyShown()) flash(badge, "hit");
    if (a === paper) {
      agt.typeTeletype(ch);
      // AMRMX started with the console keyboard does not read the Teletype's line
      if (agt.bare?.keyboard) say(t("status.tty.console"));
    } else agt.press(ch);
  });
  document.addEventListener("keyup", (e) => controls.keyUp(e.code));
  // nothing is left held when the page loses the keyboard (§2, rule 7)
  window.addEventListener("blur", () => controls.releaseAll());
  document.addEventListener("visibilitychange", () => document.hidden && controls.releaseAll());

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
  /** the machine's own destination, and since when, for announcing a change (§3.4) */
  let settled = /** @type {string | null} */ (null);
  let pending = "";
  let pendingAt = 0;
  return {
    group,
    render() {
      const agt = machine();
      const now = performance.now();
      controls.tick(now);
      // a menu or dialog open takes the keyboard: nothing stays held under it (§2, rule 7)
      if (overlayOpen() && controls.holders.size + controls.turning.size) controls.releaseAll();
      const d = destination(agt, paper, controls);
      if (now - typedAt > TYPED_MS) typed = "";
      const held = controls.held();
      const extra = d === "controls" ? (held.length ? held.join(" ") : "") : d === "field" ? "" : typed;
      // on the paper: where Escape would send the keys, if that is not the Teletype anyway
      const away = d.startsWith("tty") && document.activeElement === paper ? destination(agt, paper, controls, true) : "tty";
      const back = away === "controls" ? "controls" : away.startsWith("console") ? "console" : "";
      const state = `${d}\u0000${extra}\u0000${controls.mode}\u0000${ttyShown()}\u0000${back}\u0000${document.activeElement === paper}`;
      // the machine's side of it: which device the monitor reads, and whether it reads it now
      const own = agt.bare?.keyboard ? (agt.bare.keyboardRead ? "console" : "console-unread") : "tty";
      if (own !== pending) {
        pending = own;
        pendingAt = now;
      } else if (own !== settled && now - pendingAt > SETTLE_MS) {
        if (settled !== null && controls.mode === "typing") flash(line, "changed");
        settled = own;
      }
      if (state === shown) return d;
      shown = state;
      to.textContent = words[d]();
      dest.title = to.textContent + (d === "console-unread" ? ` · ${t("keys.unread")}` : "");
      note.hidden = d !== "console-unread";
      leave.hidden = !back;
      typedEl.hidden = !!back || !extra;
      hint.textContent = hints[d]();
      hint.hidden = !!back || !!extra || !hint.textContent;
      sub.title = back ? "" : [note.hidden ? "" : note.textContent, extra || hint.textContent].filter(Boolean).join(" ");
      typedEl.textContent = extra;
      typedEl.classList.toggle("held", d === "controls");
      group.dataset.to = d;
      // the paper has the keys whatever the mode: the switch is suspended, as for a text field
      group.dataset.paper = String(document.activeElement === paper);
      typingSeg.setAttribute("aria-checked", String(controls.mode === "typing"));
      controlsSeg.setAttribute("aria-checked", String(controls.mode === "controls"));
      group.closest("#strip")?.classList.toggle("controls", controls.mode === "controls");
      // the device shows that it receives (§3.2): the paper's print position, the Teletype's tab
      paper.dataset.keys = d === "tty" ? "live" : d === "tty-unread" ? "unread" : "off";
      badge.hidden = !d.startsWith("tty") || ttyShown();
      return d;
    },
  };
}
