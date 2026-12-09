// SPDX-License-Identifier: Apache-2.0
//
// The programs: ADEPT source files in programs/ and their manifest, programs/index.json (D6).
// The same files are read in the browser (by fetch) and in Node (from disk); the caller
// supplies the reading, so this module needs neither.

/**
 * A card action: a statement it types (U8).
 * @typedef {{ id: string; type: string }} Action
 */

/**
 * A card switch: the statement it types to turn a setting on, and to turn it off; the page shows
 * the machine's own state of that setting (depth: VIEW's DIM is not 0).
 * @typedef {{ id: "depth"; on: string; off: string }} Toggle
 */

/**
 * @typedef {object} Program
 * @property {string} id the link's program= (U13)
 * @property {string} source what it rebuilds, by bibliography key
 * @property {string[]} statements what the Programs menu types, in order
 * @property {string[]} controls what the visitor works: "dials", "dial0", "keys", "pen"
 * @property {"controls"} [keys] the keyboard starts in Controls when it is loaded, its keys holding the console's controls; else in Typing (design/controls.md §2)
 * @property {Action[]} actions the card's buttons
 * @property {Toggle[]} toggles the card's switches
 * @property {string[]} files the source files its card shows, first its own
 * @property {string[]} reconstructions the R entries it rests on
 * @property {import("./bare.js").GameId} [game] one of NCSU's games on the system pack, started under AMRMX instead of typed (U19)
 * @property {boolean} [by] its author named by someone who was there, in their words (program.<id>.by), cited on its card (NE26)
 * @property {boolean} [ours] one of the simulator's own programs, though run under AMRMX as a game is (LPEN)
 * @property {"keyboard" | "teletype"} [monitor] AMRMX itself, booted from the system pack, reading its statements from the console keyboard or the Teletype as BR bit 14 chooses (U19)
 */

/**
 * @typedef {object} Manifest
 * @property {string[]} resident files assembled into core at start (R15)
 * @property {string[]} store files in the monitor's store, for ADEPT ("NAME")!
 * @property {string[]} amrmx the simulator's own programs that run under AMRMX, as NCSU's games do (LPEN)
 * @property {Program[]} programs
 */

/**
 * Reads the manifest and every source file it names.
 * @param {(path: string) => Promise<string>} read reads a file of programs/ by name
 * @returns {Promise<{ manifest: Manifest; sources: Record<string, string> }>}
 */
export async function readPrograms(read) {
  const manifest = /** @type {Manifest} */ (JSON.parse(await read("index.json")));
  /** @type {Record<string, string>} */
  const sources = {};
  const names = [...manifest.resident, ...manifest.store, ...manifest.amrmx];
  const texts = await Promise.all(names.map((n) => read(`${n}.adept`)));
  names.forEach((n, i) => (sources[n] = texts[i]));
  return { manifest, sources };
}

/**
 * Whether a program runs from the system pack under AMRMX (or is AMRMX itself), rather than typed
 * to the simulator's own monitor: NCSU's, or one of ours written for AMRMX (LPEN).
 * @param {Program} p
 * @returns {boolean}
 */
export const fromPack = (p) => Boolean(p.game || p.monitor);

/**
 * Whether a program is NCSU's, for the Programs menu's groups.
 * @param {Program} p
 * @returns {boolean}
 */
export const ncsu = (p) => fromPack(p) && !p.ours;
