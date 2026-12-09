// SPDX-License-Identifier: Apache-2.0
//
// The page's entry point: it reads the programs, boots the AGT-30, builds the top bar, the
// stage, the console strip, the dock and the status line, and runs the main loop. Every view
// reads the one machine (D1); Reset replaces it with a new one, powered on afresh (U3).

import params from "../../params/terminal.json" with { type: "json" };
import pkg from "../../package.json" with { type: "json" };
import { GAMES, readPack } from "../sim/bare.js";
import { sessionPack } from "../sim/dms2.js";
import { PACK_URL, TAPE_URL } from "./aboutData.js";
import { dumpOf, readTape } from "../sim/amostape.js";
import { Agt30, FAST_US_PER_CHAR } from "../sim/agt.js";
import { tickUs } from "../sim/frameclock.js";
import { fromPack, readPrograms } from "../sim/programs.js";
import { timeXform } from "../sim/xform.js";
import { Controls, STORAGE_KEY } from "./controls.js";
import { openBindings } from "./bindings.js";
import { wireKeys } from "./keys.js";
import { applyIcons, applyL10n, showMenu } from "../ui/components.js";
import { num, t } from "../l10n/l10n.js";
import { eyeWindowUs } from "../view/phosphor.js";
import { openAbout } from "./about.js";
import { buildDock } from "./dock.js";
import { formatLink, parseLink } from "./link.js";
import { renderProgramCard, syncSwitches } from "./programCard.js";
import { Runner } from "./runner.js";
import { selftestRequested, runSelftest } from "./selftest.js";
import { Stage } from "./stage.js";
import { buildStrip, pressKey } from "./strip.js";
import { buildPanel } from "./panel.js";
import { buildProcessor } from "./processor.js";
import { buildReferences } from "./references.js";
import { buildTeletype } from "./teletype.js";

/** @typedef {import("../sim/programs.js").Program} Program */
/** @typedef {import("./link.js").View} View */

const query = new URLSearchParams(location.search);
const status = /** @type {HTMLElement} */ (document.getElementById("status-text"));
const fpsEl = /** @type {HTMLElement} */ (document.getElementById("fps"));
/** @param {string} msg */
const say = (msg) => (status.textContent = msg);

applyIcons(document);
applyL10n(document);

/** How long one try at fetching the pack may take, ms, and how many tries are made (U19). */
const PACK_TIMEOUT_MS = 20000;
const PACK_TRIES = 3;

// the programs, from programs/ beside this page, with this release's version in their names
const version = new URL(import.meta.url).searchParams.get("v");
/** @param {string} name */
const read = async (name) => {
  const url = new URL(`../../programs/${name}`, import.meta.url);
  url.search = version ? `?v=${version}` : "";
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${name}: ${r.status}`);
  return r.text();
};

try {
  await start();
} catch (e) {
  say(t("app.loadFailed", { error: /** @type {Error} */ (e).message }));
  throw e;
}

async function start() {
  const { manifest, sources } = await readPrograms(read);
  let agt = Agt30.boot(sources);
  const machine = () => agt;
  if (query.has("debug")) Object.defineProperty(window, "agt", { get: machine });

  /** @type {Program | null} */
  let program = null;
  let wasBusy = false;
  // a program played in Controls that waits on AMRMX for a statement (LIFE's figures) gets
  // Typing until it is answered, then Controls back, unless the reader switched meanwhile
  // (design/controls.md §2, rule 9)
  let asked = false;
  let typingForAsk = false;
  /** @type {View} */
  let view = "room";

  const runner = new Runner(machine);
  // the keyboard's mode, Typing or Controls, and the controls it holds (design/controls.md)
  const controls = new Controls({
    press: (id, down) => pressKey(agt, id, down, say),
    getDial: (n) => agt.dev.dials[n],
    setDial: (n, v) => {
      agt.setDial(n, v);
      say(t("status.dial", { n, v: agt.dev.dials[n].toFixed(3) }));
    },
  });
  controls.listeners.push((_mode, by) => {
    if (by === "reader") typingForAsk = false;
  });
  // the reader's bindings and each program's start, kept in the browser (design/controls.md §5)
  try {
    controls.restore(localStorage.getItem(STORAGE_KEY));
  } catch {
    // storage refused (a private window): the standard layout
  }
  /** @type {Map<string, string> | undefined} the reader's keyboard layout, once the browser tells it */
  let keyLayout;
  // typing goes to the machine, to the device its monitor reads, wherever the focus is (U20);
  // in Controls the keys hold the console's controls; the strip's Keys group says which (U22)
  const keys = wireKeys({
    machine,
    paper: /** @type {HTMLElement} */ (document.getElementById("tty-paper")),
    say,
    controls,
    ttyTab: /** @type {HTMLElement} */ (document.getElementById("tab-tty")),
    ttyShown: () => dock.ttyShown(),
    onEdit: () => openBindings({ controls, programs: manifest.programs, layout: () => keyLayout }),
  });
  const strip = buildStrip(/** @type {HTMLElement} */ (document.getElementById("strip")), machine, say, controls, keys.group);
  strip.setCaps();
  // the keycaps in the reader's own layout, where the browser tells it (Chromium)
  /** @type {any} */ (navigator).keyboard?.getLayoutMap?.().then((/** @type {Map<string, string>} */ m) => {
    keyLayout = m;
    strip.setCaps(m);
  }, () => {});
  controls.changed.push(() => {
    try {
      localStorage.setItem(STORAGE_KEY, controls.save());
    } catch {
      // not kept: this visit only
    }
    drawCard();
  });
  const stage = new Stage(/** @type {any} */ (params), {
    machine,
    say,
    onView: (v) => {
      view = v;
      runner.fine = v === "array";
      writeLink();
    },
    setScale: (s) => {
      runner.scale = s;
      runner.paused = false;
    },
    step: () => runner.step(),
    setPen: (on) => strip.setPen(on),
  }, query.get("phosphor"));
  if (query.has("debug")) Object.defineProperty(window, "stage", { value: stage });
  /** @type {{ render: (force?: boolean) => void } | null} */
  let proc = null;
  /** @type {{ render: (force?: boolean) => void } | null} */
  let panel = null;
  buildReferences(/** @type {HTMLElement} */ (document.getElementById("pane-refs")));
  const dock = buildDock(() => stage.refit(), (id) => {
    if (id === "proc") proc?.render(true);
    if (id === "panel") panel?.render(true);
  });
  // the frame budget's processor column: XFORM timed on a DPR-2 of its own (design/array-view.md §6)
  if (sources.XFORM) stage.arrayView.setWhy(timeXform(sources.XFORM), sources.XFORM, t);

  const tty = buildTeletype(
    machine,
    () => {
      if (!dock.ttyShown()) dock.mark("tty");
    },
  );
  proc = buildProcessor(machine, say, () => dock.procShown());
  // ---- the real monitor (U19): NCSU's system pack, loaded once, when asked for ----
  /** @type {Promise<Uint32Array> | null} the session's copy of the pack, the whole pack: what
   * AMRMX writes to it (LIFE's figures) lasts until the page is reloaded, through every boot */
  let pack = null;
  /** @type {Promise<import("../sim/amostape.js").TapeFile[]> | null} the games tape's files */
  let tape = null;
  /**
   * Loads a file of packs/ from the site: each try given PACK_TIMEOUT_MS, PACK_TRIES tries, since
   * a stalled connection would otherwise leave the page loading for ever. A short read fails the
   * reader's checks and is tried again too.
   * @template T
   * @param {string} url
   * @param {(buf: ArrayBuffer) => T} read
   * @returns {Promise<T>}
   */
  const fetchPacked = async (url, read) => {
    for (let n = 1; ; n++) {
      say(n === 1 ? t("status.pack.fetching") : t("status.pack.retrying", { n, of: PACK_TRIES }));
      const abort = new AbortController();
      const timer = setTimeout(() => abort.abort(), PACK_TIMEOUT_MS);
      try {
        const r = await fetch(url, { signal: abort.signal });
        if (!r.ok) throw new Error(`${r.status}`);
        return read(await r.arrayBuffer());
      } catch (e) {
        if (n >= PACK_TRIES) throw abort.signal.aborted ? new Error(t("status.pack.timeout")) : e;
      } finally {
        clearTimeout(timer);
      }
    }
  };
  /**
   * @param {import("../sim/bare.js").GameId} [game] a game to start once booted
   * @param {boolean} [keyboard] AMRMX alone: started for the console keyboard (BR bit 14), else the Teletype
   */
  const bootPack = async (game, keyboard = true) => {
    try {
      if (!pack) pack = fetchPacked(PACK_URL, (b) => sessionPack(readPack(b)));
      const words = await pack;
      const g = game ? GAMES[game] : undefined;
      if (g?.tape && !tape) tape = fetchPacked(TAPE_URL, (b) => readTape(new Uint8Array(b)));
      const files = g?.tape ? await /** @type {Promise<import("../sim/amostape.js").TapeFile[]>} */ (tape) : [];
      const f = files.find((x) => x.name === g?.file && x.type === "DUMP");
      if (g?.tape && !f) throw new Error(`${g.file}?`);
      // AMRMX takes a year of its own time (DATE ERROR for 26): today, in 1976, the pack's year,
      // a leap year like any (ours)
      const d = new Date();
      const date = `${d.getMonth() + 1}/${d.getDate()}/76`;
      if (game) agt.startGame(game, words, { tape: f ? dumpOf(f) : undefined, date });
      else agt.bootPack(words, { keyboard });
      proc?.render(true);
      panel?.render(true);
      say(game ? t(`status.game.${game}`) : keyboard ? t("status.pack.booted") : t("status.pack.booted.tty"));
      // AMRMX keeps the viewpoint, as the games and the simulator's own programs do (U19): typing
      // goes to the device it reads wherever the focus is (U20), and its picture is on screen in
      // every viewpoint (V4); on the Teletype, its tab opens, to show the paper
      if (!game && !keyboard) dock.show("tty");
    } catch (e) {
      pack = null;
      tape = null;
      say(t("status.pack.failed", { error: /** @type {Error} */ (e).message }));
    }
  };
  // the Panel tab's Boot AMRMX is the Programs menu's AMRMX, with the console keyboard
  panel = buildPanel(/** @type {HTMLElement} */ (document.getElementById("pane-panel")), machine, say, () => dock.panelShown(), () => {
    const p = manifest.programs.find((q) => q.monitor === "keyboard");
    if (p) load(p);
  });

  const programCard = /** @type {HTMLElement} */ (document.getElementById("pane-program"));
  // the Programs button names the program loaded, in every viewpoint, as the viewpoint menu
  // names the viewpoint; with none loaded it says Programs
  const programsLabel = /** @type {HTMLElement} */ (document.getElementById("programs-label"));
  const programsBtn = /** @type {HTMLElement} */ (document.getElementById("programs"));
  const nameProgram = () => {
    const title = program ? t(`program.${program.id}.title`) : null;
    programsLabel.textContent = title ?? t("bar.programs");
    programsBtn.setAttribute("aria-label", title ? t("bar.programs.loaded", { title }) : t("bar.programs"));
  };
  const drawCard = () => {
    nameProgram();
    renderProgramCard(programCard, program, sources, {
      busy: agt.typing,
      programs: manifest.programs,
      codeFor: (what) => controls.codeFor(what),
      load: (p) => load(p),
      unload: () => reboot(),
      type: (statement, label) => {
        agt.type(statement, FAST_US_PER_CHAR);
        say(t("status.action", { statement: label }));
      },
    });
  };
  drawCard();

  // the address bar keeps the viewpoint only: a link copied from it opens the app as it starts,
  // not in whatever program was tried last; #program= is still read, for links made on purpose (U13)
  const writeLink = () => history.replaceState(null, "", `${location.pathname}${location.search}${formatLink({ view })}`);

  /**
   * Loads a program as the Programs menu does: types its statements (U8). Typing still under
   * way is stopped first.
   * @param {Program} p
   */
  const load = (p) => {
    typingForAsk = false;
    // each program starts the keyboard in its own mode: Controls for a game played on the
    // function keys, Typing for the rest (design/controls.md §2, rule 1)
    // the reader may choose another, kept with the bindings (§5)
    const mode = controls.startFor(p.id, p.keys === "controls" ? "controls" : "typing");
    strip.setUses(p.controls);
    if (fromPack(p)) {
      controls.setMode(mode, "program");
      // AMRMX, or one of NCSU's games under it: the pack fetched if need be, AMRMX booted, the
      // game started (U19)
      agt.cancelTyping();
      program = p;
      drawCard();
      if (dock.isFolded()) dock.show("program");
      dock.mark("program");
      writeLink();
      void bootPack(p.game, p.monitor !== "teletype");
      return;
    }
    // the programs are the simulator's monitor's: back to it from the real one
    if (agt.bare) reboot();
    controls.setMode(mode, "program");
    agt.cancelTyping();
    program = p;
    agt.type(p.statements.join(""), FAST_US_PER_CHAR);
    drawCard();
    // the reader's choice of tab stands: a folded dock opens on the new card, an open one stays
    // where it is, and the tab not in view gets its dot
    if (dock.isFolded()) dock.show("program");
    dock.mark("program");
    dock.mark("tty");
    writeLink();
    say(t("status.typing", { title: t(`program.${p.id}.title`) }));
  };

  // ---- the top bar (U3) ----
  /**
   * Reboots the terminal: core as at start, the display dark, the paper torn off, no program
   * loaded. Unloading a program is this (U17): the machine had no other way to forget one.
   */
  const reboot = () => {
    const was = program;
    typingForAsk = false;
    // the keys were going elsewhere than the simulator's monitor's Teletype: say they are back
    const back = Boolean(agt.bare?.keyboard) || controls.mode === "controls";
    controls.setMode("typing", "program");
    strip.setUses(null);
    agt = Agt30.boot(sources);
    program = null;
    drawCard();
    tty.render();
    proc?.render(true);
    panel?.render(true);
    writeLink();
    const said = was ? t("status.unloaded", { title: t(`program.${was.id}.title`) }) : t("status.reset");
    say(back ? `${said} ${t("status.keys.back")}` : said);
  };
  // the menu ticks the program loaded; Unload, the way back, comes first, in view however short
  // the window, and stays there, grayed, with none loaded (U17)
  programsBtn.addEventListener("click", () =>
    showMenu(programsBtn, [
      { label: t("bar.programs.unload"), icon: /** @type {const} */ ("eject"), disabled: !program, run: () => (program ? reboot() : say(t("status.unload.none"))) },
      // NCSU's software first, AMRMX at its head, then the simulator's own, each group headed
      ...manifest.programs.map((p, i, all) => ({
        label: t(`program.${p.id}.title`),
        checked: p === program,
        run: () => load(p),
        divider: i === 0 || fromPack(all[i - 1]) !== fromPack(p) ? t(fromPack(p) ? "programs.group.ncsu" : "programs.group.ours") : undefined,
      })),
    ]),
  );
  /** @type {HTMLElement} */ (document.getElementById("reset")).addEventListener("click", reboot);
  /** @type {HTMLElement} */ (document.getElementById("about")).addEventListener("click", () => openAbout(pkg.version, () => dock.show("refs")));
  document.addEventListener("keydown", (e) => {
    // an Escape already used, as the one that leaves the Teletype's paper (keys.js), climbs nothing
    if (e.key !== "Escape" || e.defaultPrevented || document.querySelector("dialog[open], .menu")) return;
    if (document.activeElement?.id === "tty-paper") return;
    stage.up();
  });

  // ---- the main loop ----
  runner.listeners.push(() => {
    // the picture's frame period: DSPLY's, or, for a program that drives the display itself,
    // the one it keeps (AVG1's periodUs), so that the eye sums whole frames of it (R14)
    const period = (agt.bare && agt.bare.avg.periodUs) || tickUs(agt.rate);
    stage.paint(agt, eyeWindowUs(period, runner.scale), runner.scale < 0.05);
    strip.update();
    syncSwitches(programCard, agt);
    tty.render();
    const asking = Boolean(agt.bare?.asking);
    if (asking !== asked) {
      asked = asking;
      const title = program ? t(`program.${program.id}.title`) : "";
      if (asking && controls.mode === "controls") {
        controls.setMode("typing", "program");
        typingForAsk = true;
        say(t("status.keys.asking", { title }));
      } else if (!asking && typingForAsk) {
        typingForAsk = false;
        if (controls.mode === "typing") {
          controls.setMode("controls", "program");
          say(t("status.keys.answered", { title }));
        }
      }
    }
    stage.setKeysHere(keys.render() === "console");
    proc?.render();
    panel?.render();
    if (agt.typing !== wasBusy) {
      wasBusy = agt.typing;
      drawCard();
      // NCSU's software keeps the status bootPack gave, how to use it, once the date is typed
      if (!wasBusy && program && !fromPack(program)) say(t("status.loaded", { title: t(`program.${program.id}.title`) }));
    }
    const p = agt.panel;
    fpsEl.textContent = !p.power ? t("status.powerOff") : !p.running ? t(`status.cpu.${p.mode}`) : agt.bare ? t("status.amrmx") : agt.image === null ? t("status.halted") : runner.scale < 1 ? t("status.slowed", { rate: agt.rate }) : t("status.fps", { fps: num(Math.round(agt.stats().fps)), rate: agt.rate });
  });

  // ---- the link (U13): a viewpoint and a program ----
  const link = parseLink(location.hash, manifest.programs.map((p) => p.id));
  say(t("status.ready"));
  runner.start();
  stage.go("room", false);
  if (link.view && link.view !== "room") stage.go(link.view);
  const linked = manifest.programs.find((p) => p.id === link.program);
  if (linked) load(linked);

  if (selftestRequested()) runSelftest({ boot: () => Agt30.boot(sources), manifest, sources });
}
