// SPDX-License-Identifier: Apache-2.0
//
// The release screenshots, `pnpm shots`: the README's pictures and a set for posts.
//
//     pnpm shots                     (into ~/Downloads/agt30-v<version>-media/shots/)
//     pnpm shots --out ~/Pictures/x  (elsewhere)
//     pnpm shots --only tube         (the shots whose name contains "tube")
//     pnpm shots --readme            (also write the README's pictures, images/readme/*.jpg)
//
// It drives headless Chrome (tools/headless.mjs) and writes JPEGs. Each shot loads the page afresh
// with a link (#view=...&program=...) in a window of its own size, with the dock as a reader could
// leave it (a tab, a height, or folded), sets the dials, and may zoom with the stage's buttons. The
// README's pictures give the viewpoint's subject most of the frame: the Room wide, with a short
// Teletype; the Screen, the Tube and the Console square, the dock folded; the Panel square, with
// the Processor tab under it. Release media are never kept in the repository; the README's
// pictures are the exception, committed.

import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { mediaDir, openBrowser, ROOT, sleep } from "./headless.mjs";

const WIDTH = 1600;
const HEIGHT = 900;
const QUALITY = 88;
/** The README's square pictures, px: two side by side on GitHub's page. */
const SQUARE = 1200;

/**
 * A shot: its file name, the window's size (1600 x 900 if not given), the link it loads, the dock
 * as it is left (its tab and height, px; fold: folded once the program has loaded, which unfolds
 * it), the dials (0-2) it sets, JavaScript run in the page once it has loaded (awaited), how long
 * to wait then, zoom: presses of the stage's zoom-in button (0.8 each, fractions allowed),
 * JavaScript awaited just before it is taken (a scene that must be caught: the beam drawing), and,
 * for the README's pictures, its file there.
 * @typedef {{ name: string; size?: [number, number]; hash: string; dock?: { tab?: string; height?: number; fold?: boolean }; dials?: number[]; setup?: string; wait?: number; zoom?: number; ready?: string; readme?: string }} Shot
 */

/** Folds the dock to its tab bar, with its own button, if a program's loading has unfolded it. */
const FOLD = `{ if (!document.getElementById("dock").classList.contains("folded")) document.getElementById("dock-fold").click(); }`;

/** Plays a move each in QUBIC, typed on the Teletype, once the pack has booted. */
const PLAY = `(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  for (let i = 0; i < 60 && !agt.bare; i++) await sleep(500);
  await sleep(2000);
  agt.type("111\\r");
  await sleep(4000);
  agt.type("YES\\r");
  await sleep(9000);
})()`;

/** Runs LIFE's generations (key 1) once AMRMX has started it, and shows the Processor tab. */
const LIFE_RUN = `(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  for (let i = 0; i < 60 && !agt.bare; i++) await sleep(500);
  await sleep(3000);
  agt.setKey(1, true);
  await sleep(200);
  agt.setKey(1, false);
  await sleep(1500);
  document.getElementById("tab-proc").click();
})()`;

/** Waits until the Tube's beam is drawing, so that it is caught on its way to the face. */
const BEAM = `(async () => { for (let i = 0; i < 100 && !stage.view3d.beam[0].core.visible; i++) await new Promise((r) => setTimeout(r, 30)); })()`;

/** Pauses the Array with Step, a few points into the turned letter A, so its rings and links show. */
const STEP = `(async () => {
  // first the dials' clock routine reads the dial and loads the array (a frame takes 25 s at 1/1,000)
  await new Promise((r) => setTimeout(r, 2500));
  for (let i = 0; i < 3; i++) {
    document.getElementById("array-step").click();
    await new Promise((r) => setTimeout(r, 300));
  }
})()`;

/** @type {Shot[]} */
const SHOTS = [
  // the README's: the Room wide, the viewpoints square
  { name: "room", size: [1600, 1000], hash: "#program=tunnel", dock: { tab: "tty", height: 190 }, dials: [0.3, 0, 0], zoom: 1, readme: "room.jpg" },
  { name: "screen-qubic", size: [SQUARE, SQUARE], hash: "#view=screen&program=qubic", dock: { tab: "tty", fold: true }, setup: PLAY, readme: "screen.jpg" },
  { name: "tube-letter-a", size: [SQUARE, SQUARE], hash: "#view=tube&program=letter-a", dock: { fold: true }, wait: 5000, ready: BEAM, readme: "tube.jpg" },
  { name: "console", size: [SQUARE, SQUARE], hash: "#view=console&program=cube", dock: { fold: true }, dials: [0.2, 0.25, 0.3], readme: "console.jpg" },
  // "then and now": the Console at the 3:2 of N. England's photograph of NCSU's console, beside it
  { name: "console-now", size: [1600, 1067], hash: "#view=console&program=cube", dock: { fold: true }, dials: [0.2, 0.25, 0.3], zoom: 1, readme: "now.jpg" },
  { name: "panel-life", size: [SQUARE, SQUARE], hash: "#view=panel&program=life", dock: { tab: "proc", height: 470 }, setup: LIFE_RUN, readme: "panel.jpg" },
  { name: "array-letter-a", size: [1600, 1000], hash: "#view=array&program=letter-a", dock: { fold: true }, dials: [0.15, 0, 0], setup: STEP, wait: 1000, readme: "array.jpg" },
  // for posts
  { name: "screen-perspective-cube", hash: "#view=screen&program=perspective-cube", dock: { fold: true }, dials: [0.1, 0.15, 0.2] },
  { name: "screen-tunnel", hash: "#view=screen&program=tunnel", dock: { fold: true }, dials: [0.3, 0, 0] },
  { name: "screen-random-lines", hash: "#view=screen&program=random-lines", dock: { fold: true }, dials: [0, 0.2, 0.3] },
  { name: "teletype-bump", hash: "#program=random-lines", setup: `document.getElementById("tab-tty").click(); [...document.querySelectorAll(".program-card button")].find((b) => b.textContent.startsWith("4,000"))?.click()`, wait: 6000 },
];

const { values } = parseArgs({ options: { out: { type: "string" }, only: { type: "string" }, readme: { type: "boolean" } } });
const out = values.out ? resolve(values.out) : mediaDir("shots");
mkdirSync(out, { recursive: true });
if (values.readme) mkdirSync(join(ROOT, "images", "readme"), { recursive: true });

const browser = await openBrowser({ width: WIDTH, height: HEIGHT });
try {
  // the page's own origin, for its storage: the dock is set before each shot's page is loaded
  await browser.load("", "");
  for (const shot of SHOTS.filter((s) => !values.only || s.name.includes(values.only))) {
    const [width, height] = shot.size ?? [WIDTH, HEIGHT];
    await browser.send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: false });
    // the page saves its dock when the window resizes: the resize is let through before the dock is set
    await sleep(300);
    const { fold, ...dock } = shot.dock ?? {};
    await browser.evaluate(`localStorage.setItem("agt30.dock", ${JSON.stringify(JSON.stringify({ tab: "program", ...dock }))})`);
    await browser.load("", shot.hash);
    await sleep(2500);
    if (shot.dials) await browser.evaluate(`${JSON.stringify(shot.dials)}.forEach((v, n) => agt.setDial(n, v))`);
    if (shot.setup) await browser.evaluate(shot.setup);
    if (fold) await browser.evaluate(FOLD);
    await sleep(shot.wait ?? 2500);
    if (shot.zoom) await browser.evaluate(`stage.view3d.zoom(${0.8 ** shot.zoom})`);
    if (shot.zoom) await sleep(500);
    if (shot.ready) await browser.evaluate(shot.ready);
    const r = await browser.send("Page.captureScreenshot", { format: "jpeg", quality: QUALITY });
    const jpeg = Buffer.from(r.result.data, "base64");
    writeFileSync(join(out, `${shot.name}.jpg`), jpeg);
    if (values.readme && shot.readme) writeFileSync(join(ROOT, "images", "readme", shot.readme), jpeg);
    if (browser.errors.length) throw new Error(`${shot.name}: ${browser.errors.join("; ")}`);
    process.stdout.write(`${shot.name}.jpg\n`);
  }
} finally {
  await browser.close();
}
process.stdout.write(`shots: ${out}\n`);
