// SPDX-License-Identifier: Apache-2.0
//
// How the reader points, for the light pen's words: with a mouse (or a trackpad), or with a finger
// (a touch screen, or a stylus, which presses as a finger does). First from the device's primary
// pointer, then from the last pointer pressed on the page, so that a laptop with a touch screen
// speaks of the one in use.

/** @typedef {"mouse" | "touch"} Hand */

/** @type {Hand} */
let hand = typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches ? "touch" : "mouse";
/** @type {((h: Hand) => void)[]} */
const watchers = [];

if (typeof addEventListener === "function")
  addEventListener(
    "pointerdown",
    (e) => {
      const h = e.pointerType === "mouse" ? "mouse" : "touch";
      if (h === hand) return;
      hand = h;
      for (const w of watchers) w(h);
    },
    { capture: true, passive: true },
  );

/** @returns {Hand} how the reader points now */
export const currentHand = () => hand;

/**
 * Calls back when the reader points another way.
 * @param {(h: Hand) => void} w
 */
export const watchHand = (w) => void watchers.push(w);
