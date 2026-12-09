// SPDX-License-Identifier: Apache-2.0
//
// The program card, the dock's Program tab (docs/ui-design.md, U7): the program's title, with
// Unload beside it, the way back to the list (U17), and what it rebuilds, how to use it, its actions (each types a statement, U8), what is ours, the
// statements, and the ADEPT source, folded.

import { el, icon, setTip } from "../ui/components.js";
import { t } from "../l10n/l10n.js";
import { fromPack, ncsu as isNcsu } from "../sim/programs.js";
import { REFERENCES } from "./aboutData.js";
import { capOf } from "./controls.js";

/** N. England's history of the NCSU lab, which names the authors of some of its games (NCSU). */
const NCSU_PAGE = REFERENCES.flatMap(([, items]) => items).find(([id]) => id === "ncsu")?.[1] ?? "";

/** @typedef {import("../sim/programs.js").Program} Program */

/**
 * Draws the card.
 * @param {HTMLElement} host
 * @param {Program | null} p
 * @param {Record<string, string>} sources the ADEPT files, by name
 * @param {{ type: (statement: string, label: string) => void; busy: boolean; programs: Program[]; load: (p: Program) => void; unload: () => void; codeFor: (what: import("./controls.js").KeyId | { dial: number; dir: -1 | 1 }) => string | undefined }} ops
 */
export function renderProgramCard(host, p, sources, ops) {
  if (!p) {
    // the empty state: what can be loaded, each a row that loads it, as the Programs menu does
    // (P2: an empty state may offer the choices that fill it)
    /** @param {Program} q */
    const row = (q) =>
      el("li", {}, [
        (() => {
          const b = el("button", { class: "program-pick", type: "button" }, [el("strong", { text: t(`program.${q.id}.title`) }), el("span", { text: t(`program.${q.id}.short`) })]);
          b.addEventListener("click", () => ops.load(q));
          return b;
        })(),
      ]);
    // in the Programs menu's groups: NCSU's software, then the simulator's own
    const ncsu = ops.programs.filter(isNcsu);
    const ours = ops.programs.filter((q) => !isNcsu(q));
    host.replaceChildren(
      el("div", { class: "program-card picking" }, [
        el("p", { class: "empty", text: t("program.none") }),
        el("h3", { text: t("programs.group.ncsu") }),
        el("ul", { class: "program-picks" }, ncsu.map(row)),
        el("h3", { text: t("programs.group.ours") }),
        el("ul", { class: "program-picks" }, ours.map(row)),
      ]),
    );
    return;
  }
  const title = t(`program.${p.id}.title`);
  const unload = el("button", { class: "btn small has-icon program-unload", type: "button", "data-tip-describes": "" }, [icon("eject"), el("span", { text: t("program.unload") })]);
  setTip(unload, t("program.unload.tip"));
  unload.addEventListener("click", () => ops.unload());
  // a switch per setting: it types the statement for the other state; its state is the machine's
  const toggles = p.toggles.map((g) => {
    const label = t(`program.toggle.${g.id}`);
    const sw = el("button", { class: "switch", type: "button", role: "switch", "aria-checked": "false", "data-toggle": g.id }, [el("span", { class: "switch-track" }, [el("span", { class: "switch-thumb" })]), el("span", { text: label })]);
    sw.addEventListener("click", () => {
      const on = sw.getAttribute("aria-checked") === "true";
      ops.type(on ? g.off : g.on, t(on ? "program.toggle.off" : "program.toggle.on", { label }));
    });
    return sw;
  });
  const actions = p.actions.map((a) => {
    const b = el("button", { class: "btn tonal small", type: "button", text: t(`program.action.${a.id}`), "aria-disabled": String(ops.busy) });
    b.addEventListener("click", () => ops.type(a.type, t(`program.action.${a.id}`)));
    return b;
  });
  const ours = el(
    "ul",
    {},
    p.reconstructions.map((id) => el("li", {}, [el("strong", { text: id }), ` ${t(`recon.${id}`)}`])),
  );
  const statements = p.statements.join("\n").replace(/\r/g, "");
  const files = p.files.map((f) =>
    el("details", {}, [el("summary", { text: t("program.source", { file: `${f}.adept` }) }), el("pre", { text: sources[f] ?? "" })]),
  );
  // who wrote it, where someone who was there has said so, in their words and cited (NE26)
  const by = !p.by ? null : el("p", { class: "by" }, [t("program.by", { words: t(`program.${p.id}.by`) }), el("a", { href: NCSU_PAGE, target: "_blank", rel: "noopener", text: t("program.by.page") }), "."]);
  host.replaceChildren(
    el("div", { class: "program-card" }, [
      el("div", { class: "program-head" }, [el("h2", { text: title }), unload]),
      el("p", { class: "rebuilds", text: p.monitor ? t("program.original.monitor", { source: p.source }) : p.ours ? t("program.ours.amrmx") : p.game ? t("program.original", { source: p.source }) : t("program.rebuilds", { source: p.source }) }),
      el("p", { text: t(`program.${p.id}.what`) }),
      by,
      el("h3", { text: t("program.use") }),
      el("p", { text: t(`program.${p.id}.use`) }),
      keyboardLine(p, ops.codeFor),
      actions.length || toggles.length ? el("h3", { text: t("program.actions") }) : null,
      actions.length || toggles.length ? el("div", { class: "actions" }, [...toggles, ...actions]) : null,
      el("h3", { text: t("program.ours") }),
      ours,
      fromPack(p) ? null : el("h3", { text: t("program.statements") }),
      fromPack(p) ? null : el("pre", { text: statements }),
      ...files,
    ]),
  );
}

/**
 * Shows the machine's own state on the card's switches (it may have changed by a statement typed
 * on the Teletype).
 * @param {HTMLElement} host
 * @param {import("../sim/agt.js").Agt30} agt
 */
export function syncSwitches(host, agt) {
  for (const sw of /** @type {NodeListOf<HTMLElement>} */ (host.querySelectorAll("[data-toggle]"))) {
    const on = sw.dataset.toggle === "depth" ? agt.dsply.view.dim !== 0 : false;
    if (sw.getAttribute("aria-checked") !== String(on)) sw.setAttribute("aria-checked", String(on));
  }
}

/**
 * The card's line on the PC keys for the controls the program uses, from the reader's bindings
 * (design/controls.md §3.6): null for a program that uses none. A control with no key shows —.
 * @param {Program} p
 * @param {(what: import("./controls.js").KeyId | { dial: number; dir: -1 | 1 }) => string | undefined} codeFor
 * @returns {HTMLElement | null}
 */
function keyboardLine(p, codeFor) {
  const capFor = (/** @type {string | undefined} */ code) => (code ? capOf(code) : "—");
  const pair = (/** @type {number} */ n) => [-1, 1].map((dir) => capFor(codeFor({ dial: n, dir: /** @type {-1 | 1} */ (dir) }))).join(" ");
  /** @type {string[]} */
  const parts = [];
  if (p.controls.includes("keys")) {
    const cols = [0, 1, 2, 3].map((c) => [0, 1, 2, 3].map((r) => capFor(codeFor(r * 4 + c))).join(" "));
    parts.push(t("program.keyboard.keys", { cols: cols.join(" · ") }));
  }
  if (p.controls.includes("dials")) parts.push(t("program.keyboard.dials", { pairs: [0, 1, 2, 3].map(pair).join(" · ") }));
  else if (p.controls.includes("dial0")) parts.push(t("program.keyboard.dial0", { pair: pair(0) }));
  return parts.length ? el("p", { class: "keyboard-line", text: t("program.keyboard", { parts: parts.join("; ") }) }) : null;
}
