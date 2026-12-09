// SPDX-License-Identifier: Apache-2.0
//
// The bindings dialog (design/controls.md §5; docs/ui-design.md, U22): the console's controls drawn
// as the strip lays them out, each with its PC key. A control clicked waits for a key, and binds
// it; otherwise the keys held light the controls they press, and a line lists what the keyboard
// reports, so that a reader finds the combinations their keyboard loses before a game does. Under
// it, each program's start, Typing or Controls. Ours: no program on the AGT had such a layer.

import { el, icon, setTip, showDialog } from "../ui/components.js";
import { t } from "../l10n/l10n.js";
import { DIALS, KEYS } from "../sim/agt.js";
import { capOf, controlId, controlOf } from "./controls.js";

/** @typedef {import("./controls.js").Controls} Controls */
/** @typedef {import("./controls.js").Control} Control */
/** @typedef {import("../sim/programs.js").Program} Program */

/**
 * A control's name, in the dialog's messages.
 * @param {Control} c
 * @returns {string}
 */
export function controlName(c) {
  if ("dial" in c) return t(c.dir < 0 ? "bind.name.dial.down" : "bind.name.dial.up", { n: c.dial });
  if (c.key === "pulse1") return t("strip.pulse");
  if (c.key === "pedal0" || c.key === "pedal1") return t("strip.pedal", { n: c.key === "pedal0" ? 1 : 2 });
  return t("strip.key", { n: c.key });
}

/**
 * Opens the dialog.
 * @param {{ controls: Controls; programs: Program[]; layout: () => Map<string, string> | undefined }} o
 * @returns {HTMLDialogElement}
 */
export function openBindings({ controls, programs, layout }) {
  /** @type {Map<string, HTMLButtonElement>} each control's button, by its name (controlId) */
  const cells = new Map();
  /** the control waiting for its key, by name, or null */
  let waiting = /** @type {string | null} */ (null);
  /** the PC keys held now, by code, in the order pressed */
  const held = new Set();

  const msg = el("p", { class: "bind-msg", "aria-live": "polite", text: t("bind.try") });
  const report = el("span", { class: "bind-report" });

  /** @param {Control} c @param {string} text @param {string} [cls] */
  const cell = (c, text, cls = "") => {
    const id = controlId(c);
    const b = /** @type {HTMLButtonElement} */ (el("button", { class: `bind-ctl ${cls}`.trim(), type: "button", "data-ctl": id }, [el("span", { class: "n", text }), el("kbd", { class: "bind-cap" })]));
    b.addEventListener("click", () => {
      waiting = waiting === id ? null : id;
      msg.textContent = waiting ? t("bind.press", { control: controlName(c) }) : t("bind.try");
      render();
    });
    cells.set(id, b);
    return b;
  };

  // the function switch box as the strip lays it out: PULSE 1 over the second column, the last
  // column set apart
  const keys = el("div", { class: "bind-keys" });
  const p1 = cell({ key: "pulse1" }, "P1", "pulse");
  p1.style.gridRow = "1";
  p1.style.gridColumn = "2";
  keys.append(p1);
  for (let n = 0; n < KEYS; n++) {
    const b = cell({ key: n }, String(n));
    b.style.gridRow = String(Math.floor(n / 4) + 2);
    b.style.gridColumn = String(n % 4 < 3 ? (n % 4) + 1 : 5);
    keys.append(b);
  }
  const pedals = el("div", { class: "bind-pedals" }, [cell({ key: "pedal0" }, "F1", "pedal"), cell({ key: "pedal1" }, "F2", "pedal")]);
  const dials = el("div", { class: "bind-dials" });
  for (let n = 0; n < DIALS; n++) {
    dials.append(el("div", { class: "bind-dial" }, [el("span", { class: "bind-dial-n", text: String(n) }), cell({ dial: n, dir: -1 }, "−"), cell({ dial: n, dir: 1 }, "+")]));
  }

  const reset = el("button", { class: "btn", type: "button" }, [icon("restart_alt"), el("span", { text: t("bind.reset") })]);
  reset.addEventListener("click", () => {
    controls.reset();
    waiting = null;
    msg.textContent = t("bind.reset.done");
    render();
  });

  // each program's start (§2, rule 1): the manifest's unless the reader chose
  const starts = el(
    "div",
    { class: "bind-starts" },
    programs.map((p) => {
      const manifest = p.keys === "controls" ? "controls" : "typing";
      const box = /** @type {HTMLInputElement} */ (el("input", { type: "checkbox" }));
      box.checked = controls.startFor(p.id, manifest) === "controls";
      box.addEventListener("change", () => controls.setStart(p.id, box.checked ? "controls" : "typing", manifest));
      return el("label", { class: "bind-start" }, [box, el("span", { text: t(`program.${p.id}.title`) })]);
    }),
  );

  /** Shows each control's key, the one waiting, and those the keys held press. */
  const render = () => {
    const lay = layout();
    for (const [id, b] of cells) {
      const c = /** @type {Control} */ (controlOf(id));
      const code = controls.codeFor("key" in c ? c.key : c);
      /** @type {HTMLElement} */ (b.querySelector(".bind-cap")).textContent = code ? capOf(code, lay) : "—";
      b.classList.toggle("unbound", !code);
      b.classList.toggle("waiting", waiting === id);
      b.classList.toggle("lit", code !== undefined && held.has(code));
      setTip(b, code ? t("bind.cell.tip", { control: controlName(c), cap: capOf(code, lay) }) : t("bind.cell.none", { control: controlName(c) }));
    }
    report.textContent = held.size ? [...held].map((code) => capOf(code, lay)).join(" ") : t("bind.report.none");
  };

  /** @param {KeyboardEvent} e */
  const down = (e) => {
    if (waiting) {
      // the key pressed is the binding; Escape cancels it (§5)
      e.preventDefault();
      e.stopPropagation();
      const c = /** @type {Control} */ (controlOf(waiting));
      if (e.code === "Escape") {
        waiting = null;
        msg.textContent = t("bind.cancelled");
      } else {
        const r = controls.bind(c, e.code);
        if (!r.ok) msg.textContent = t("bind.refused", { cap: e.key === " " ? "Space" : e.key || e.code });
        else {
          const cap = capOf(e.code, layout());
          msg.textContent = r.from ? t("bind.moved", { cap, control: controlName(c), from: controlName(r.from) }) : t("bind.done", { cap, control: controlName(c) });
          waiting = null;
        }
      }
      render();
      return;
    }
    // the tester: a bound key does nothing else here, nor scrolls the dialog
    if (controls.bindings.has(e.code)) e.preventDefault();
    if (!e.repeat) held.add(e.code);
    render();
  };
  /** @param {KeyboardEvent} e */
  const up = (e) => {
    held.delete(e.code);
    render();
  };
  const blur = () => {
    held.clear();
    render();
  };

  const d = showDialog(
    t("bind.title"),
    [
      el("div", { class: "bind-head" }, [el("p", { text: t("bind.help") }), reset]),
      el("div", { class: "bind-board" }, [
        el("section", {}, [el("h3", { text: t("strip.keys") }), keys]),
        el("section", {}, [el("h3", { text: t("strip.pedals") }), pedals]),
        el("section", {}, [el("h3", { text: t("strip.dials") }), dials]),
      ]),
      msg,
      el("p", { class: "bind-test" }, [el("span", { text: t("bind.report") }), " ", report]),
      el("h3", { text: t("bind.starts") }),
      el("p", { class: "bind-starts-help", text: t("bind.starts.help") }),
      starts,
    ],
    [{ label: t("bind.done.button"), primary: true }],
  );
  d.classList.add("bind-dialog");
  // Escape while a control waits cancels the wait, not the dialog
  d.addEventListener("cancel", (e) => {
    if (waiting) e.preventDefault();
  });
  window.addEventListener("keydown", down, true);
  window.addEventListener("keyup", up, true);
  window.addEventListener("blur", blur);
  d.addEventListener("close", () => {
    window.removeEventListener("keydown", down, true);
    window.removeEventListener("keyup", up, true);
    window.removeEventListener("blur", blur);
  });
  render();
  return d;
}
