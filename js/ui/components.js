// SPDX-License-Identifier: Apache-2.0
//
// The page's components (docs/ui-design.md, P10): icons, texts and tooltips, menus, tabs and
// dialogs. One of each kind, used the same way everywhere, following Material Design 3's
// patterns and WAI-ARIA's keyboard rules. After the Leibniz Stepped Reckoner simulator's
// (https://github.com/wixette/leibniz-stepped-reckoner, Apache-2.0).

import { ICONS } from "../../vendor/material-symbols/icons.js";
import { t } from "../l10n/l10n.js";

/** @typedef {keyof typeof ICONS} IconName */

const SVG = "http://www.w3.org/2000/svg";

/**
 * A Material Symbol as an inline SVG element, in the current text color.
 * @param {IconName} name
 * @returns {SVGSVGElement}
 */
export function icon(name) {
  const svg = document.createElementNS(SVG, "svg");
  svg.setAttribute("viewBox", "0 -960 960 960");
  svg.setAttribute("class", "icon");
  svg.setAttribute("aria-hidden", "true");
  const path = document.createElementNS(SVG, "path");
  path.setAttribute("d", ICONS[name]);
  svg.appendChild(path);
  return svg;
}

/**
 * An element with attributes and children.
 * @template {keyof HTMLElementTagNameMap} K
 * @param {K} tag
 * @param {Record<string, string | boolean | undefined>} [attrs]
 * @param {(Node | string | null | undefined)[]} [children]
 * @returns {HTMLElementTagNameMap[K]}
 */
export function el(tag, attrs = {}, children = []) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === false) continue;
    if (k === "class") e.className = String(v);
    else if (k === "text") e.textContent = String(v);
    else e.setAttribute(k, v === true ? "" : v);
  }
  for (const c of children) if (c !== null && c !== undefined) e.append(c);
  return e;
}

/**
 * Replace each <i data-icon="name"> placeholder under root with its icon.
 * @param {ParentNode} root
 */
export function applyIcons(root) {
  for (const i of /** @type {NodeListOf<HTMLElement>} */ (root.querySelectorAll("i[data-icon]"))) {
    i.replaceWith(icon(/** @type {IconName} */ (i.dataset.icon)));
  }
}

/**
 * Translate the texts under root: data-l10n sets the text, data-l10n-tip the tooltip and the
 * screen-reader name (an icon button's only name).
 * @param {ParentNode} root
 */
export function applyL10n(root) {
  for (const e of /** @type {NodeListOf<HTMLElement>} */ (root.querySelectorAll("[data-l10n]"))) {
    e.textContent = t(/** @type {string} */ (e.dataset.l10n));
  }
  for (const e of /** @type {NodeListOf<HTMLElement>} */ (root.querySelectorAll("[data-l10n-tip]"))) {
    setTip(e, t(/** @type {string} */ (e.dataset.l10nTip)));
  }
}

// ---- tooltips ---------------------------------------------------------------------------------
/** @type {HTMLElement | null} */
let tipBox = null;
/** @type {ReturnType<typeof setTimeout> | undefined} */
let tipTimer;

/**
 * Give an element a tooltip (shown on hover and keyboard focus) and a screen-reader name. An
 * element with its own visible label (data-tip-describes: a text button, a labeled field) keeps
 * that label as its name, and the tooltip describes it.
 * @param {HTMLElement} e
 * @param {string} text
 */
export function setTip(e, text) {
  e.dataset.tip = text;
  e.setAttribute(e.hasAttribute("data-tip-describes") ? "aria-description" : "aria-label", text);
  if (e.dataset.tipBound) return;
  e.dataset.tipBound = "1";
  const show = () => {
    clearTimeout(tipTimer);
    tipTimer = setTimeout(() => {
      // never over an open menu: the tooltip would cover what was just asked for
      if (!e.isConnected || !e.dataset.tip || openMenu) return;
      tipBox ??= document.body.appendChild(el("div", { class: "tooltip", role: "presentation" }));
      tipBox.textContent = e.dataset.tip;
      tipBox.hidden = false;
      const r = e.getBoundingClientRect();
      const b = tipBox.getBoundingClientRect();
      const below = r.bottom + 8 + b.height < window.innerHeight;
      tipBox.style.top = `${below ? r.bottom + 8 : r.top - 8 - b.height}px`;
      tipBox.style.left = `${Math.max(8, Math.min(window.innerWidth - b.width - 8, r.left + r.width / 2 - b.width / 2))}px`;
    }, 450);
  };
  const hide = () => {
    clearTimeout(tipTimer);
    if (tipBox) tipBox.hidden = true;
  };
  e.addEventListener("pointerenter", (ev) => ev.pointerType === "mouse" && show());
  e.addEventListener("pointerleave", hide);
  e.addEventListener("focus", () => e.matches(":focus-visible") && show());
  e.addEventListener("blur", hide);
  e.addEventListener("click", hide);
}

// ---- menus ------------------------------------------------------------------------------------
/**
 * @typedef {object} MenuItem
 * @property {string} label
 * @property {() => void} run
 * @property {boolean} [checked] shown with a check (a choice among several)
 * @property {IconName} [icon] shown before the label
 * @property {string | true} [divider] a line before the item, headed by the text if one is given
 * @property {boolean} [disabled] grayed, in its place; chosen, its run says why (P2)
 */

/** @type {{ box: HTMLElement; anchor: HTMLElement } | null} */
let openMenu = null;

/** Whether the last input was a pointer's, not a key's: a menu opened so gives the focus back to
 * where it was, not to its button (docs/ui-design.md, U20). */
let viaPointer = false;
document.addEventListener("pointerdown", () => (viaPointer = true), true);
document.addEventListener("keydown", () => (viaPointer = false), true);

/** Close the open menu, if any. */
export function closeMenu() {
  if (!openMenu) return;
  const { box, anchor } = openMenu;
  openMenu = null;
  box.remove();
  anchor.setAttribute("aria-expanded", "false");
}

/**
 * Open a menu under (or above) an anchor button. Arrow keys move, Enter or Space choose,
 * Escape and a click outside close it.
 * @param {HTMLElement} anchor
 * @param {MenuItem[]} items
 */
export function showMenu(anchor, items) {
  const again = openMenu?.anchor === anchor;
  closeMenu();
  if (again) return;
  const box = el("div", { class: "menu", role: "menu" });
  // where the focus goes when the menu closes: opened with the keyboard, back to its button, as
  // the menu pattern has it; opened with a pointer, to where it was, so that a key typed next goes
  // to the machine rather than opening the menu again (U20)
  const before = document.activeElement;
  const byPointer = viaPointer;
  const giveBack = () => {
    if (!byPointer) return anchor.focus();
    if (before instanceof HTMLElement && before !== document.body && before !== anchor && before.isConnected) before.focus();
    else if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  };
  const buttons = items.map((it) => {
    if (it.divider) box.appendChild(el("div", { class: "menu-divider", role: "separator" }, [typeof it.divider === "string" ? el("span", { text: it.divider }) : null]));
    const role = it.checked === undefined ? "menuitem" : "menuitemradio";
    const mark = it.checked === undefined ? null : it.checked ? icon("check") : el("span", { class: "check" });
    const b = el("button", { role, tabindex: "-1" }, [mark, it.icon ? icon(it.icon) : null, el("span", { text: it.label })]);
    if (it.checked !== undefined) b.setAttribute("aria-checked", String(it.checked));
    if (it.disabled) b.setAttribute("aria-disabled", "true");
    b.addEventListener("click", () => {
      closeMenu();
      giveBack();
      it.run();
    });
    box.appendChild(b);
    return b;
  });
  document.body.appendChild(box);
  openMenu = { box, anchor };
  if (tipBox) tipBox.hidden = true;
  anchor.setAttribute("aria-expanded", "true");
  const r = anchor.getBoundingClientRect();
  const b = box.getBoundingClientRect();
  const below = r.bottom + 4 + b.height <= window.innerHeight - 8;
  box.style.top = `${below ? r.bottom + 4 : Math.max(8, r.top - 4 - b.height)}px`;
  // open towards the middle of the window: from the anchor's left edge, or its right edge on the right
  const left = r.left + r.width / 2 > window.innerWidth / 2 ? r.right - b.width : r.left;
  box.style.left = `${Math.max(8, Math.min(window.innerWidth - b.width - 8, left))}px`;
  const start = Math.max(0, items.findIndex((it) => it.checked));
  buttons[start]?.focus();
  box.addEventListener("keydown", (e) => {
    const i = buttons.indexOf(/** @type {HTMLButtonElement} */ (document.activeElement));
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      buttons[(i + (e.key === "ArrowDown" ? 1 : -1) + buttons.length) % buttons.length].focus();
    } else if (e.key === "Home" || e.key === "End") {
      e.preventDefault();
      buttons[e.key === "Home" ? 0 : buttons.length - 1].focus();
    } else if (e.key === "Escape" || e.key === "Tab") {
      e.preventDefault();
      closeMenu();
      giveBack();
    }
  });
}

document.addEventListener("pointerdown", (e) => {
  if (openMenu && !openMenu.box.contains(/** @type {Node} */ (e.target)) && !openMenu.anchor.contains(/** @type {Node} */ (e.target))) closeMenu();
});
window.addEventListener("resize", closeMenu);

// ---- segmented buttons (Material 3, single select; WAI-ARIA radio group) ------------------------
/**
 * @typedef {object} Segment
 * @property {string} id
 * @property {string} label
 * @property {string} [tip]
 */

/**
 * Fills a host with a single-select segmented button: one choice of a few, always one chosen,
 * the chosen one tinted (the simulator series' segmented button). Arrow keys, Home and End move the choice.
 * @param {HTMLElement} host
 * @param {string} name the group's screen-reader name
 * @param {Segment[]} segments
 * @param {(id: string) => void} onChange called when the reader chooses another segment
 * @returns {(id: string) => void} sets the choice, without calling onChange
 */
export function segmented(host, name, segments, onChange) {
  host.classList.add("segmented");
  host.setAttribute("role", "radiogroup");
  host.setAttribute("aria-label", name);
  const buttons = segments.map((sg) => {
    const b = el("button", { type: "button", role: "radio", "data-id": sg.id }, [el("span", { text: sg.label })]);
    if (sg.tip) {
      b.setAttribute("data-tip-describes", "");
      setTip(b, sg.tip);
    }
    return b;
  });
  host.replaceChildren(...buttons);
  /** @param {string} id */
  const set = (id) => {
    for (const b of buttons) {
      const on = b.dataset.id === id;
      b.setAttribute("aria-checked", String(on));
      b.tabIndex = on ? 0 : -1;
    }
  };
  /** @param {number} i */
  const choose = (i) => {
    const id = /** @type {string} */ (buttons[i].dataset.id);
    if (buttons[i].getAttribute("aria-checked") === "true") return;
    set(id);
    onChange(id);
  };
  buttons.forEach((b, i) => b.addEventListener("click", () => choose(i)));
  host.addEventListener("keydown", (e) => {
    const i = buttons.indexOf(/** @type {HTMLButtonElement} */ (document.activeElement));
    if (i < 0) return;
    const n = buttons.length;
    const j = { ArrowRight: (i + 1) % n, ArrowDown: (i + 1) % n, ArrowLeft: (i - 1 + n) % n, ArrowUp: (i - 1 + n) % n, Home: 0, End: n - 1 }[e.key];
    if (j === undefined) return;
    e.preventDefault();
    buttons[j].focus();
    choose(j);
  });
  return set;
}

// ---- tabs (WAI-ARIA tabs, automatic activation) -------------------------------------------------
/**
 * @param {HTMLElement} list the role="tablist" element
 * @param {(id: string) => void} onSelect called with the selected tab's id
 * @returns {(id: string) => void} selects a tab by id
 */
export function tabs(list, onSelect) {
  const all = /** @type {HTMLButtonElement[]} */ ([...list.querySelectorAll('[role="tab"]')]);
  /** @param {string} id */
  const select = (id) => {
    for (const tab of all) {
      const on = tab.id === id;
      tab.setAttribute("aria-selected", String(on));
      tab.tabIndex = on ? 0 : -1;
      const panel = document.getElementById(/** @type {string} */ (tab.getAttribute("aria-controls")));
      if (panel) panel.hidden = !on;
    }
    onSelect(id);
  };
  for (const tab of all) tab.addEventListener("click", () => select(tab.id));
  list.addEventListener("keydown", (e) => {
    const i = all.indexOf(/** @type {HTMLButtonElement} */ (document.activeElement));
    if (i < 0) return;
    let j = -1;
    if (e.key === "ArrowRight") j = (i + 1) % all.length;
    else if (e.key === "ArrowLeft") j = (i - 1 + all.length) % all.length;
    else if (e.key === "Home") j = 0;
    else if (e.key === "End") j = all.length - 1;
    if (j < 0) return;
    e.preventDefault();
    all[j].focus();
    select(all[j].id);
  });
  return select;
}

// ---- dialogs (Material 3, on the native <dialog>) ------------------------------------------------
/**
 * Opens a modal dialog with a title band and a body; Escape, the close button or a click on the
 * scrim closes it, and the focus goes back where it was.
 * Actions, if any, are buttons at its foot, right-aligned, as the series' dialogs: each closes the
 * dialog and then runs; the primary one is filled and has the focus.
 * @param {string} title
 * @param {Node[]} body
 * @param {{ label: string, run?: () => void, primary?: boolean }[]} [actions]
 * @returns {HTMLDialogElement}
 */
export function showDialog(title, body, actions = []) {
  const close = el("button", { class: "btn icon-only", type: "button" }, [icon("close")]);
  setTip(close, t("card.close"));
  /** @type {HTMLButtonElement | null} */
  let first = null;
  const foot = el(
    "div",
    { class: "dialog-actions" },
    actions.map((a) => {
      const b = /** @type {HTMLButtonElement} */ (el("button", { class: `btn${a.primary ? " filled" : ""}`, type: "button" }, [el("span", { text: a.label })]));
      b.addEventListener("click", () => {
        d.close();
        a.run?.();
      });
      if (a.primary) first = b;
      return b;
    }),
  );
  const d = el("dialog", { class: "dialog", "aria-label": title }, [
    el("div", { class: "dialog-head" }, [el("h2", { text: title }), close]),
    el("div", { class: "dialog-body" }, [...body, ...(actions.length ? [foot] : [])]),
  ]);
  close.addEventListener("click", () => d.close());
  d.addEventListener("click", (e) => {
    if (e.target === d) d.close();
  });
  d.addEventListener("close", () => d.remove());
  document.body.appendChild(d);
  d.showModal();
  /** @type {HTMLButtonElement | null} */ (first)?.focus();
  return d;
}

/** @returns {boolean} whether a dialog or a menu is open over the page */
export const overlayOpen = () => openMenu !== null || document.querySelector("dialog[open]") !== null;
