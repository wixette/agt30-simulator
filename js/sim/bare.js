// SPDX-License-Identifier: Apache-2.0
//
// The real monitor: the AGT-30 run as the bare machine, with AMRMX booted from NCSU's system
// pack (M. Howard's dump, MH25) in place of the simulator's own JavaScript monitor and DSPLY.
// The processor runs all the time, as it did; the vector generator, the Teletype's line and the
// disk are modeled at register level (avg1.js R22, ttyline.js R23, dms2.js R24), and every
// picture and every character is AMRMX's own doing.
//
// The bootstrap is ours (R24): it puts the resident monitor in core as AMLD0, NCSU's monitor
// loader, leaves it (the pack's cylinder 2 at 73400, the start of cylinder 3 at 76600), and
// enters it at 73400 with BR as the operator's buttons left it. AMLD0 itself is not copied.

import { Avg1 } from "./avg1.js";
import { asFetched, CYLINDER_SECTORS, Dms2, PACK_FULL_WORDS, SECTOR_WORDS, sessionPack } from "./dms2.js";
import { TtyLine } from "./ttyline.js";
import { assemble } from "./adept.js";
import { Core } from "./image.js";
import { assembleOp } from "./dpr2.js";

/** The console's alphanumeric keyboard (ANK2), channel 6, through its pivot (DPR2BD; AMRMX). */
export const ANK_CHANNEL = 6;
export const ANK_PIVOT = 0o77742;
const ANK_PIW = assembleOp("JPSR", ANK_PIVOT, { I: true });
/** IC bit 15: AMRMX enables the keyboard so (research/amrmx.md). */
export const IC_ANK = 15;
/** BR bit 14 at the monitor's start: keyboard 1, in place of the Teletype (AMRMX's ANKFG). */
export const BR_KEYBOARD = 2 ** 15;
/** PULSE 1's pivot, and what AMRMX puts there once it has the date: a call of its abort (research/amrmx.md). */
const PULSE1_PIVOT = 0o77776;
const AMRMX_ABORT = assembleOp("JPSR", 0o74000);
/** A key held down, and the time from one key to the next, us (ours: a quick typist). */
const KEY_DOWN_US = 20000;
const KEY_GAP_US = 60000;

/** Where AMRMX's code lies, resident and overlays: a program's lies below. */
const MONITOR_CODE = 0o70000;
/** How long the processor is watched to tell whether a program waits on AMRMX for a statement, us. */
const ASK_WINDOW_US = 300000;

/** The pack's size in words: 61.5 cylinders of 1,664 (research/amrmx.md). */
export const PACK_WORDS = 102336;
/** Where AMLD0 puts the resident monitor and enters it (MH25; research/amrmx.md). */
export const MONITOR_START = 0o73400;
export const MONITOR_HIGH = 0o76600;
const CYLINDER_WORDS = SECTOR_WORDS * CYLINDER_SECTORS;
/** Words read from the start of cylinder 3, to 77677. */
const HIGH_WORDS = 0o77700 - MONITOR_HIGH;
/** Where AMRMX's commands continue after a program returns: MON9, its main loop (research/amrmx.md). */
export const MONITOR_RETURN = 0o76377;
/** LIFE on the pack: volume 10 (cylinder 34), origin 90 (research/ncsu-tapes.md). */
export const LIFE_SECTOR = 34 * CYLINDER_SECTORS + 90;
/**
 * The games on the pack the simulator can start, each a DUMP file of volume 10: its first sector
 * (volume 10's directory) and its entry, the symbol named after the file (research/amrmx.md).
 * AMRMX's own statement for a DUMP file is not yet found, so our loader restores them (R24).
 * Dials set when a game starts are ours: QUBIC sizes its board by dial 3, nothing at the center,
 * and seen square on its levels are lines, so it starts sized and a little turned.
 * BROSE is a FORTRAN subroutine of three arguments, run as a statement: its dump, whole on the
 * games tape, is restored, and AMRMX calls it by its name in the dump's symbol table, as the lab
 * typed it; the statement typed is ours, an example (research/amrmx.md).
 * Space War is run as a statement too, `SPCWR!`, its dump restored from the pack: it reads its
 * arguments after the call, and with none (a +0 word there) keeps its own gravity, torpedo and
 * the like. Entered by our loader, with the return into AMRMX's main loop, it took three of
 * AMRMX's instructions for them, and its star pushed the ships away (2026-12-08).
 * @typedef {{ file: string; sector?: number; entry?: number; tape?: boolean; call?: string; dials?: Record<number, number>; source?: boolean; origin?: number }} Game
 * @type {Record<string, Game>}
 */
export const GAMES = {
  life: { file: "LIFE", sector: LIFE_SECTOR, entry: 0o120 },
  spcwr: { file: "SPCWR", sector: 0o1451, entry: 0o1266, call: "SPCWR!" },
  qubic: { file: "QUBIC", sector: 0o1040, entry: 0o222, dials: { 0: 0.12, 1: 0.08, 3: 0.6 } },
  brose: { file: "BROSE", tape: true, call: "BROSE(7,500,3)!" },
  // ours, not NCSU's: assembled from programs/ by our ADEPT and entered as the dumps are (R26)
  lpen: { file: "LPEN", source: true, origin: 0o1000 },
};
/** @typedef {"life" | "spcwr" | "qubic" | "brose" | "lpen"} GameId */
/** A dump's first record is its descriptor (two words at 70730, and the name and bounds at 70732), not core to load. */
const DESCRIPTOR = [0o70730, 0o70732];
/**
 * AMRMX's first overlay area, 71252-72523, which also holds the loaded program's symbol table
 * from 71422, and the sector the table is kept in while overlays use the area: AMRMX reads it
 * back there to look up a statement's name (research/amrmx.md, R24).
 */
const AREA1 = 0o71252;
const AREA_WORDS = 0o1252;
const TABLE_SECTOR = 0o150;

/**
 * A DUMP file's records, as AMRMX writes a core image to the pack: each a word with the address
 * in its upper half and the count in its lower, then that many words; a zero word ends the file.
 * @param {Uint32Array} pack
 * @param {number} sector where the file starts
 * @returns {{ addr: number; words: Uint32Array }[]}
 */
export function dumpRecords(pack, sector) {
  const out = [];
  for (let p = sector * SECTOR_WORDS; p < pack.length; ) {
    const h = pack[p];
    const count = h & 0o77777;
    if (count === 0 || count > 0o1000) break;
    out.push({ addr: Math.floor(h / 0o100000) & 0o77777, words: pack.slice(p + 1, p + 1 + count) });
    p += 1 + count;
  }
  return out;
}

/** How long a frame record covers, us: for the views that count frames. */
const FRAME_US = 25000;
/** Steps given at most to one call of advance(): a stopped clock cannot hang the page. */
const MAX_STEPS = 2_000_000;

/**
 * The pack's image as the dump stores it: each word in four bytes, low byte first.
 * @param {ArrayBuffer} buf
 * @returns {Uint32Array} 30-bit words
 */
export function readPack(buf) {
  if (buf.byteLength !== PACK_WORDS * 4) throw new Error(`a pack image is ${PACK_WORDS * 4} bytes, not ${buf.byteLength}`);
  const v = new DataView(buf);
  const w = new Uint32Array(PACK_WORDS);
  for (let i = 0; i < PACK_WORDS; i++) w[i] = v.getUint32(i * 4, true) & 0x3fffffff;
  return w;
}

/**
 * The bootstrap (ours, R24): the resident monitor into core, as AMLD0 leaves it.
 * @param {import("./image.js").Core} core
 * @param {Uint32Array} pack
 */
export function loadMonitor(core, pack) {
  for (let i = 0; i < CYLINDER_WORDS; i++) core.write(MONITOR_START + i, pack[2 * CYLINDER_WORDS + i]);
  for (let i = 0; i < HIGH_WORDS; i++) core.write(MONITOR_HIGH + i, pack[3 * CYLINDER_WORDS + i]);
}

export class Bare {
  /**
   * Boots AMRMX on a machine: its display and programs stop, the monitor is loaded and entered.
   * @param {import("./agt.js").Agt30} agt
   * @param {Uint32Array} pack
   */
  constructor(agt, pack) {
    this.agt = agt;
    const cpu = agt.cpu;
    this.avg = new Avg1(cpu, agt.array);
    this.avg.clear();
    // the machine's one light pen, pointed by the page: AVG1 sees the pen DSPLY sees (R26)
    this.avg.pen = agt.dsply.pen;
    /** The console keyboard: keys waiting, the one held down (7 bits, 0 for none), when it is let
     * go and when the next may be pressed; and whether typing goes to it (AMRMX started with
     * keyboard 1 in BR) or to the Teletype. */
    this.ank = { keys: /** @type {(number | (() => void))[]} */ ([]), code: 0, release: 0, next: 0, lit: false };
    this.keyboard = false;
    /** Whether a program's own code has run since AMRMX started: its code lies below AMRMX's. */
    this.programRan = false;
    /** Whether the program waits on AMRMX for a statement (watchAsking). */
    this.asking = false;
    /** The processor watched since `from`: instructions in AMRMX's code, and all. */
    this.askWatch = { from: 0, monitor: 0, all: 0 };
    /** @type {(() => void)[]} done once AMRMX waits for a statement (atPrompt) */
    this.whenReady = [];
    this.line = new TtyLine(cpu, (code) => this.printed(code), (c) => this.keyed(c));
    // the session's copy, the whole pack, which AMRMX writes to: a whole pack given is that copy,
    // kept by the page from one boot to the next, so that what is saved lasts until the page is
    // reloaded (LIFE's figures); a dump given is copied, and stays as it came
    this.disk = new Dms2(cpu, pack.length >= PACK_FULL_WORDS ? pack : sessionPack(pack));
    cpu.devices.write = (d, v, l) => this.avg.write(d, v, l);
    cpu.devices.icWritten = () => this.avg.endRun();
    cpu.devices.strobe = (b) => this.line.strobe(b);
    /** Simulated time less the processor's: it grows while the processor is stopped. */
    this.off = agt.now - cpu.time;
    this.frameStart = agt.now;
    this.frameVectors = 0;
    this.frameDrawn = 0;
    /** The pack as fetched: the monitor's image and the games' dumps are read from it, as each
     * boot had them before the session's copy lasted from one boot to the next. */
    this.pack = asFetched(this.disk.pack);
    this.boot();
  }

  /**
   * The bootstrap: core cleared, the monitor loaded from the pack and entered at its start, BR as
   * the operator left it, the interrupts clear, the processor's clock on (R24). Clearing core is
   * ours, so that nothing the simulator's own programs left lies under NCSU's. BR bit 14 chooses
   * AMRMX's input, the console keyboard or the Teletype (step).
   */
  boot() {
    const cpu = this.agt.cpu;
    this.keyboard = Math.floor(cpu.BR / BR_KEYBOARD) % 2 === 1;
    // nothing carried over from before: keys waiting or held, what was to be done at a prompt or
    // between keys (a game the previous start was to enter), the Teletype's keys, and the names
    // of the simulator's own programs, whose words go with core
    this.ank = { keys: [], code: 0, release: 0, next: 0, lit: false };
    this.whenReady = [];
    this.line.keys = [];
    this.line.char = null;
    this.resetAsking();
    const core = this.agt.core;
    core.words.fill(0);
    core.symbols = new Map();
    core.version++;
    loadMonitor(core, this.pack);
    // our loader's symbol table (restore) as the pack had it: a game's, left by the last boot,
    // would be read by an AMRMX that never loaded it
    const table = TABLE_SECTOR * SECTOR_WORDS;
    if (this.pack !== this.disk.pack) this.disk.pack.set(this.pack.subarray(table, table + SECTOR_WORDS), table);
    cpu.LC = MONITOR_START;
    cpu.IC = 0;
    cpu.pri.pending.clear();
    cpu.pri.service = [];
    cpu.pri.frozen = false;
    cpu.stopped = null;
    this.avg.clear();
  }

  /**
   * Loads a program's core image from the pack and starts it, as AMRMX's START would (ours, R24):
   * every record but the descriptor into core, the program's entry word given the return to the
   * monitor, and the processor on at the word after it. For LIFE until AMRMX takes its commands.
   * @param {number} sector the DUMP file's first sector
   * @param {number} entry the program's entry word, a JPSR target (LIFE's is 120)
   * @returns {number} the records loaded
   */
  startDump(sector, entry) {
    const n = this.restore(dumpRecords(this.pack, sector));
    this.enter(entry);
    return n;
  }

  /**
   * Starts one of the simulator's own programs under AMRMX as startDump starts a game: its words,
   * assembled by our ADEPT (assembled), put in core and entered at its first word, which is given
   * the return to the monitor (LPEN, R26).
   * @param {Image} image
   */
  startImage(image) {
    const core = this.agt.core;
    image.words.forEach((w, k) => core.write(image.origin + k, w));
    // its names, for the views that name what runs, as the restored games bring their table
    for (const [name, at] of image.symbols) core.symbols.set(name, at);
    core.version++;
    this.enter(image.origin);
  }

  /**
   * Enters a program in core as AMRMX calls one: its entry word given the return to the monitor,
   * the processor on at the word after it, no interrupt pending or open.
   * @param {number} entry
   */
  enter(entry) {
    const cpu = this.agt.cpu;
    const core = this.agt.core;
    core.write(entry, (Math.floor(core.read(entry) / 0o100000) & 0o77777) * 0o100000 + MONITOR_RETURN);
    // entered with no arguments: a FORTRAN main program, QUBIC's, reports ARGUMENT ERROR if AR's
    // lower half is not +0 (its run-time library, 4EROR)
    cpu.AR = 0;
    cpu.LC = (entry + 1) & 0o77777;
    cpu.pri.pending.clear();
    cpu.pri.service = [];
    cpu.pri.frozen = false;
  }

  /**
   * Puts a core image in core, every record but the descriptor (ours, R24), and leaves AMRMX
   * running: it then knows the program's names from the loader's symbol table, which the image
   * carries (71422-72441), and calls one when its name is typed as a statement. The table goes
   * to the pack as well, to the sector AMRMX keeps it in (ours): AMRMX reads the table from there
   * when a statement is typed, and from the pack as it was dumped it would read another
   * program's, with the end this one's (76332), and walk past it.
   * @param {{ addr: number; words: ArrayLike<number> }[]} records
   * @returns {number} the records loaded
   */
  restore(records) {
    const core = this.agt.core;
    const pack = this.disk.pack;
    const recs = records.filter((r) => !DESCRIPTOR.includes(r.addr));
    for (const r of recs) {
      Array.from(r.words).forEach((w, k) => {
        const a = (r.addr + k) & 0o77777;
        core.write(a, w);
        if (a >= AREA1 && a < AREA1 + AREA_WORDS) pack[TABLE_SECTOR * SECTOR_WORDS + a - AREA1] = w;
      });
    }
    return recs.length;
  }

  /**
   * A character the Teletype received from the computer: printed at once, the line having paced it.
   * @param {number} code 8 bits
   */
  printed(code) {
    const c = code & 0o177;
    if (c === 0o15) this.agt.paper.writeText("\r");
    else if (c === 0o12) this.agt.paper.writeText("\n");
    else if (c >= 0o40 && c < 0o177) this.agt.paper.writeText(String.fromCharCode(c));
  }

  /**
   * Keys pressed, upper case: on the console keyboard if AMRMX was started with it, else on the
   * Teletype, sent down its line at its pace.
   * @param {string} text
   * @param {"keyboard" | "teletype"} [device]
   */
  type(text, device = this.keyboard ? "keyboard" : "teletype") {
    for (const ch of text.toUpperCase()) {
      if (ch === "\n") continue;
      const c = ch === "\r" ? 0o15 : ch.charCodeAt(0);
      // the console keyboard sends its 7 bits; the Teletype's line adds the eighth (R23)
      if (device === "keyboard") this.ank.keys.push(c & 0o177);
      // the Teletype, half duplex, prints its own keys; with AMRMX reading the console keyboard
      // nothing listens on its line, and they are lost (U20)
      else if (this.keyboard) this.keyed(c);
      else this.line.key(c);
    }
  }

  /**
   * A key pressed by the reader on the console keyboard itself, its 7-bit code (on the desk in 3D,
   * or typed on the reader's own keyboard): taken if AMRMX reads the keyboard; if it reads the
   * Teletype, nothing does. Keys pressed while the keyboard is not read (IC bit 15 clear, as while
   * QUBIC prints its question or BROSE pauses) wait for it, as the Programs menu's do (ours, R18):
   * the keyboard of the period held one key, and a reader who types ahead would lose the rest
   * unseen. PULSE 1 discards the keys not yet taken (clearKeys).
   * @param {number} code
   * @returns {boolean} whether anything reads it
   */
  pressConsoleKey(code) {
    if (!this.keyboard) return false;
    this.ank.keys.push(code & 0o177);
    return true;
  }

  /** PULSE 1: the keys not yet taken are discarded, so that none typed into a program that has
   * ended reach AMRMX's next statement; what was to be done at AMRMX's prompt is kept (ours, R18). */
  clearKeys() {
    this.ank.keys = this.ank.keys.filter((k) => typeof k === "function");
  }

  /** Whether AMRMX reads the console keyboard now: enabled (IC bit 15) and its banner up. */
  get keyboardRead() {
    return Math.floor(this.agt.cpu.IC / 2 ** (29 - IC_ANK)) % 2 === 1 && this.ank.lit;
  }

  /**
   * Something to do when the keys typed so far have gone down the line: BROSE is restored after
   * AMRMX has taken the date, as the operator's statement starts, since AMRMX's start would
   * overwrite the monitor's state the dump restores.
   * @param {() => void} fn
   */
  then(fn) {
    if (this.keyboard) this.ank.keys.push(/** @type {any} */ (fn));
    else this.line.keys.push(fn);
  }

  /**
   * A key's character as it goes down the line: the Teletype at half duplex prints its own keys,
   * as each is sent, and AMRMX does not echo them (R23). Keys typed ahead wait, and print, in turn.
   * @param {number} c 7 bits
   */
  keyed(c) {
    if (c === 0o15) this.agt.paper.writeText("\r\n");
    else if (c >= 0o40 && c < 0o177) this.agt.paper.writeText(String.fromCharCode(c));
  }

  /** Forgets whether a program has run and asks: AMRMX starts afresh. */
  resetAsking() {
    this.programRan = false;
    this.asking = false;
    this.askWatch = { from: this.agt.cpu.time, monitor: 0, all: 0 };
  }

  /**
   * Watches where the processor runs: a program that has run and now waits on AMRMX for a
   * statement, as LIFE does for a figure's name (function keys 2 and 3), spends its time in
   * AMRMX's code, where on its board it spends none (ours; research/amrmx.md). Over each 0.3 s
   * of the processor's time, more than nine instructions in ten in AMRMX's code is asking.
   */
  watchAsking() {
    const cpu = this.agt.cpu;
    const w = this.askWatch;
    const inMonitor = cpu.LC >= MONITOR_CODE;
    if (!inMonitor) this.programRan = true;
    w.all++;
    if (inMonitor) w.monitor++;
    if (cpu.time - w.from >= ASK_WINDOW_US) {
      this.asking = this.programRan && w.monitor > 0.9 * w.all;
      this.askWatch = { from: cpu.time, monitor: 0, all: 0 };
    }
  }

  /** Whether AMRMX's first words are at 73400, not an overlay's: its first is 0, as many are. */
  monitorThere() {
    const core = this.agt.core;
    for (let k = 0; k < 4; k++) if (core.read(MONITOR_START + k) !== this.pack[2 * CYLINDER_WORDS + k]) return false;
    return true;
  }

  /** Polls the devices and obeys one instruction. @returns {number} us */
  step() {
    const cpu = this.agt.cpu;
    this.watchAsking();
    this.avg.poll();
    this.line.poll();
    this.disk.poll();
    this.pollKeyboard();
    if (this.whenReady.length && this.ready()) /** @type {() => void} */ (this.whenReady.shift())();
    // AMRMX reads BR as it starts, and takes its statements from keyboard 1 if bit 14 is set, else
    // from the Teletype (ANKFG): typing follows what it will read. Only its start: once started,
    // AMRMX lends 73400 on to overlays, whose code may run through it (LIFE's save and load)
    if (cpu.LC === MONITOR_START && this.monitorThere()) this.keyboard = Math.floor(cpu.BR / BR_KEYBOARD) % 2 === 1;
    cpu.stopped = null;
    return cpu.step();
  }

  /**
   * The console keyboard (ANK2): a key's code shows in S5[1-7] with IC bit 9 clear (ANKRR, the
   * tripp library) while it is held, and its press requests channel 6, once AMRMX has enabled
   * the keyboard with IC bit 15; until then the keys wait.
   */
  pollKeyboard() {
    const cpu = this.agt.cpu;
    const k = this.ank;
    if (k.code && cpu.time >= k.release) k.code = 0;
    // something to do between keys, once AMRMX has taken the keys before it and waits for the next
    // (then): BROSE's restore, after the date
    while (typeof k.keys[0] === "function" && this.keyWaiting()) /** @type {() => void} */ (/** @type {unknown} */ (k.keys.shift()))();
    const enabled = Math.floor(cpu.IC / 2 ** (29 - IC_ANK)) % 2 === 1;
    // the operator types once AMRMX's banner is up (ours): a key taken before AMRMX has turned the
    // display on, 0.2 s into its start, leaves the screen dark, though the statements still run
    if (this.avg.on) k.lit = true;
    if (!k.code && k.keys.length && enabled && k.lit && cpu.time >= k.next) {
      k.code = /** @type {number} */ (k.keys.shift());
      k.release = cpu.time + KEY_DOWN_US;
      k.next = cpu.time + KEY_GAP_US;
      cpu.request(ANK_CHANNEL, ANK_PIW);
    }
  }

  /**
   * Whether AMRMX waits for a statement: nothing left to type, and, reading the Teletype, its line
   * set to receive (IC bits 28 and 29), as when it has printed its prompt; reading the console
   * keyboard, the keyboard enabled (IC bit 15) and AMRMX having the date (keyWaiting).
   * @returns {boolean}
   */
  ready() {
    const ic = this.agt.cpu.IC;
    if (this.keyboard) return this.ank.keys.length === 0 && this.keyWaiting() && Math.floor(ic / 2 ** (29 - IC_ANK)) % 2 === 1;
    return this.line.keys.length === 0 && !this.line.char && ic % 2 === 1 && Math.floor(ic / 2) % 2 === 1;
  }

  /**
   * Whether AMRMX, reading the console keyboard, has the date and waits for what comes next: no
   * key held, its abort in PULSE 1's pivot (which it puts there once it has the date), and the
   * Teletype's line quiet, so that nothing it is printing is cut off (research/amrmx.md).
   * @returns {boolean}
   */
  keyWaiting() {
    return !this.ank.code && this.agt.core.read(PULSE1_PIVOT) === AMRMX_ABORT && !this.line.char;
  }

  /**
   * Something to do once AMRMX waits for a statement: a game the simulator starts itself, as the
   * operator would have once the date was taken, so that AMRMX has set PULSE 1's pivot to its
   * abort routine (JPSR 74000) and PULSE 1 returns to its prompt.
   * @param {() => void} fn
   */
  atPrompt(fn) {
    this.whenReady.push(fn);
  }

  /**
   * Runs the machine to a simulated time: the processor while the panel lets it run.
   * @param {number} until
   */
  advance(until) {
    const agt = this.agt;
    const cpu = agt.cpu;
    if (agt.panel.running) {
      const target = until - this.off;
      for (let n = 0; cpu.time < target && n < MAX_STEPS; n++) {
        this.step();
        if (cpu.stopped) {
          agt.panel.halt();
          agt.print(`${cpu.stopped.toUpperCase()}\r\n`);
          break;
        }
      }
      // stopped early (a halt, or too many steps): the time left passes without the processor
      if (cpu.time < target) this.off += target - cpu.time;
    } else {
      this.off += until - agt.now;
    }
    for (const s of this.avg.take()) {
      agt.segs.push({ ...s, t0: s.t0 + this.off, t1: s.t1 + this.off });
      this.frameVectors++;
      if (s.vis) this.frameDrawn++;
    }
    while (until - this.frameStart >= FRAME_US) {
      agt.frames.push({ start: this.frameStart, end: this.frameStart + FRAME_US, vectors: this.frameVectors, drawn: this.frameDrawn, items: 0, cpu: FRAME_US, cut: false, late: false, rate: agt.rate });
      if (agt.frames.length > 240) agt.frames.shift();
      this.frameStart += FRAME_US;
      this.frameVectors = this.frameDrawn = 0;
    }
  }
}

/**
 * One of the simulator's own programs assembled by our ADEPT, apart from core, so that an error
 * is found when the program is chosen, not once AMRMX is at its prompt (LPEN).
 * @param {string} src ADEPT
 * @param {number} origin
 * @returns {Image}
 */
export function assembled(src, origin) {
  const scratch = new Core();
  const r = assemble(scratch, src, origin);
  if (r.errors.length) throw new Error(r.errors.map((e) => `line ${e.line}: ${e.message}`).join("; "));
  return { origin, words: scratch.words.slice(origin, r.end), symbols: new Map(scratch.symbols) };
}

/** @typedef {{ origin: number; words: Uint32Array; symbols: Map<string, number> }} Image an assembled program, apart from core */
