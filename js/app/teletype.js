// SPDX-License-Identifier: Apache-2.0
//
// The Teletype in the dock (docs/ui-design.md, U9): the paper and the keyboard, after the 8800
// simulator's ASR-33. The paper is the machine's model (js/sim/teletype.js); this draws it, with
// the carriage where it really is, and sends the keys typed while it has the focus. Lower case
// goes as upper case; the Teletype had none.

import { t } from "../l10n/l10n.js";
import { DATE_PROMPT } from "../sim/amos.js";

/** @typedef {import("../sim/agt.js").Agt30} Agt30 */

/** The AMOS monitor's own editing characters (js/sim/amos.js): rub out, and kill the line. */
export const RUBOUT = "\b";
export const KILL = "\x15";

/**
 * The character a key sends, or null.
 * @param {KeyboardEvent} e
 * @returns {string | null}
 */
export function keyToChar(e) {
  if (e.metaKey || e.altKey) return null;
  if (e.ctrlKey) return e.key === "u" || e.key === "U" ? KILL : null;
  if (e.key === "Enter") return "\r";
  if (e.key === "Backspace" || e.key === "Delete") return RUBOUT;
  if (e.key === "Escape") return null;
  if (e.key.length !== 1) return null;
  const c = e.key.toUpperCase();
  return c.charCodeAt(0) < 0x80 ? c : null;
}

/**
 * Wires the Teletype pane.
 * @param {() => Agt30} machine
 * @param {() => void} onPrint called when something new is on the paper
 * @param {(msg: string) => void} say the status line
 * @returns {{ render: () => void; focus: () => void }}
 */
export function buildTeletype(machine, onPrint, say) {
  const paper = /** @type {HTMLElement} */ (document.getElementById("tty-paper"));
  const text = /** @type {HTMLElement} */ (document.getElementById("tty-text"));
  const empty = /** @type {HTMLElement} */ (document.getElementById("tty-empty"));
  /** @param {string} s */
  const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
  let shown = "";
  let column = -1;

  paper.addEventListener("keydown", (e) => {
    const ch = keyToChar(e);
    if (ch === null) return;
    e.preventDefault();
    const agt = machine();
    agt.typeTeletype(ch);
    // AMRMX started with the console keyboard does not read the Teletype's line
    if (agt.bare?.keyboard) say(t("status.tty.console"));
  });
  /** @type {HTMLElement} */ (document.getElementById("tty-rubout")).addEventListener("click", () => {
    machine().typeTeletype(RUBOUT);
    paper.focus();
  });
  /** @type {HTMLElement} */ (document.getElementById("tty-kill")).addEventListener("click", () => {
    machine().typeTeletype(KILL);
    paper.focus();
  });
  /** @type {HTMLElement} */ (document.getElementById("tty-clear")).addEventListener("click", () => {
    machine().paper.clear();
    render();
  });

  function render() {
    const tty = machine().paper;
    const all = tty.getText();
    if (all === shown && tty.column === column) return;
    const grew = all.length > shown.length;
    shown = all;
    column = tty.column;
    const lines = tty.lines;
    const out = lines.slice(0, -1).map(esc);
    let last = lines[lines.length - 1];
    if (last.length < tty.column) last += " ".repeat(tty.column - last.length);
    out.push(`${esc(last.slice(0, tty.column))}<span class="tty-cursor">${esc(last.charAt(tty.column) || " ")}</span>${esc(last.slice(tty.column + 1))}`);
    text.innerHTML = out.join("\n");
    // nothing printed yet but the monitor's date, which it asked and the simulator answered
    const b = machine().bare;
    const bare = b !== null;
    empty.textContent = !b ? t("tty.empty") : b.keyboard ? t("tty.empty.amrmx") : t("tty.empty.amrmx.tty");
    empty.hidden = bare ? !(lines.length === 1 && lines[0] === "" && tty.column === 0) : !(lines.length <= 2 && lines[0].startsWith(DATE_PROMPT) && (lines[1] ?? "") === "" && tty.column === 0) && !(lines.length === 1 && lines[0] === "" && tty.column === 0);
    paper.scrollTop = paper.scrollHeight;
    if (grew) onPrint();
  }
  render();
  return { render, focus: () => paper.focus() };
}
