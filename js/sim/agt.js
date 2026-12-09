// SPDX-License-Identifier: Apache-2.0
//
// The AGT-30 as a whole: the display terminal (DSPLY, the array, the vector generator, the
// frame clock) with its DPR-2 processor running programs, the console's devices, the Teletype
// and the AMOS monitor that listens to it.
//
// One processor does everything, as on the real machine (D4):
// - DSPLY's work each frame comes first (the display has the higher interrupt priority,
//   FJCC68 Fig. 17);
// - the CLOCK chain runs at the tick (DSPLY p. 10);
// - a foreground program started from the monitor gets the time that is left.
// A heavy picture therefore slows a running program, and a busy program never slows the
// picture.
//
// Every view reads this one object (D1). Inputs come in as calls: setDial, setKey, pen, type.

import { assemble } from "./adept.js";
import { TTY } from "./amoscode.js";
import { assembled, Bare, BR_KEYBOARD, dumpRecords, GAMES } from "./bare.js";
import { asFetched } from "./dms2.js";

import { assembleOp, Dpr2 } from "./dpr2.js";
import { loadFigures } from "./figures.js";
import { CALL_AREA, Monitor } from "./amos.js";
import { MONITOR_ENTRY, Panel, PULSE1_PIVOT } from "./panel.js";
import { Terminal } from "./terminal.js";
import { Teletype } from "./teletype.js";
import { word } from "./words.js";

/** How far untilStroke runs at a time, us: a few instructions (the waits it skips are milliseconds). */
const STROKE_STEP_US = 20;

/** The Teletype prints, and sends, 10 characters a second (SRM5 DPR3 p. 11). */
export const TTY_US_PER_CHAR = 100000;
/**
 * How fast the page's menus send statements: as fast as the monitor takes them, 1 ms a
 * character (U8). Their echo, and the monitor's replies to them, print at once; what the
 * machine types on its own (a program's output, BUMP's RATE) prints at 10 a second.
 */
export const FAST_US_PER_CHAR = 1000;
/** Where the resident programs are assembled at start (R15). */
export const RESIDENT_AT = 0o60000;
/** Where the operator's programs are assembled: above the pictures (R15). */
export const USER_AT = 0o40000;
/** A word the processor returns to when DSPLY's JSR item or the monitor calls a routine. */
export const RETURN_TRAP = 0o67776;
/** The longest a CLOCK routine or a JSR routine may run before it is given up, us. */
const ROUTINE_LIMIT_US = 20000;
/** The resident programs, assembled at start in this order (R15): files in programs/. */
export const RESIDENT = ["RVCD", "DIALS", "PENHT", "A", "CUBE", "TUND", "RAND"];
/** The function keys (FNS1), and the dials (VCD1). */
export const KEYS = 16;
export const DIALS = 6;

/**
 * A routine on the CLOCK chain: DPR-2 code from ROUTINE until EXIT (DSPLY p. 9).
 * @typedef {{ routine: number; exit: number }} ClockRoutine
 */

/** @typedef {Record<string, string>} Sources ADEPT source files by name (programs/NAME.adept) */

export class Agt30 extends Terminal {
  constructor() {
    super();
    /** The console's devices. */
    this.dev = {
      /** six variable control dials (VCD1), -1..1 */
      dials: new Float64Array(DIALS),
      /** sixteen function keys (FNS1) on S5, key n as bit n in Adage's numbering from the left */
      switches: 0,
      /** the two foot pedals (FNS1), pedal 1 and pedal 2, down while pressed */
      pedals: [false, false],
      /** PULSE 1, the manual interrupt, held down: the console's button and the panel's are one (R10) */
      pulse1: false,
    };
    /** The paper. */
    this.paper = new Teletype();
    /** @type {{ ch: string; at: number }[]} characters waiting to print, with when each starts */
    this.printQueue = [];
    /** When the printer is free again. */
    this.printFree = 0;
    /** Print at once, not at 10 characters a second: while a menu's fast typing is taken (U8). */
    this.printAtOnce = false;
    /** @type {{ ch: string; gapUs: number }[]} characters waiting to be sent from the keyboard, each with the time until the next */
    this.sending = [];
    this.sendNext = 0;
    this.cpu = new Dpr2(this.core, {
      type: (code) => {
        if (this.timeNow() < this.printFree) return false;
        this.print(code === 0o15 ? "\r\n" : (TTY[code] ?? ""));
        return true;
      },
      // IC bit 9 selects what S5's upper half shows: set, FNS 1-15 at bits 0-14; clear, pedal 2,
      // pedal 1 and FNS 16 at bits 12, 13 and 14 (FSRR and FPRR, the tripp library, MH25; R18)
      switches: (ic) => {
        if (Math.floor(ic / 2 ** (29 - 9)) % 2 === 1) return this.dev.switches - (this.keyDown(15) ? 2 ** 14 : 0);
        // and the console keyboard's key held down at bits 1-7 (ANKRR, the tripp library)
        return (this.bare?.ank.code ?? 0) * 2 ** 22 + (this.dev.pedals[1] ? 2 ** 17 : 0) + (this.dev.pedals[0] ? 2 ** 16 : 0) + (this.keyDown(15) ? 2 ** 15 : 0);
      },
      analog: (ch) => (ch < DIALS ? this.dev.dials[ch] : 0),
    });
    /** @type {ClockRoutine[]} DPR-2 routines on the CLOCK chain */
    this.clockCode = [];
    /** @type {{ until: number; name: string } | null} the foreground program: it runs until it returns to `until` */
    this.program = null;
    /** Processor time given to programs and the CLOCK chain, us. */
    this.programUs = 0;
    this.clockUs = 0;
    /** When the current run of the processor started, in simulated time and in processor time. */
    this.runBase = 0;
    this.runCpu = 0;
    /** @type {{ words: Uint32Array; symbols: Map<string, number> } | null} core as it was at start, for RESET! */
    this.startCore = null;
    this.monitor = new Monitor(this);
    this.typeout = (/** @type {string} */ text) => this.print(text);
    this.dsply.machine = (addr) => this.callRoutine(addr);
    /** The processor's operator's control panel (R21). */
    this.panel = new Panel(this);
    /** @type {Bare | null} the real monitor booted from the pack, with the devices it drives; null for the simulator's own (U19) */
    this.bare = null;
    /** @type {Sources} every file in programs/, by name (boot) */
    this.sources = {};
    this.cpu.breakAt = MONITOR_ENTRY;
  }

  /**
   * A new AGT-30 as it starts (R15): the generated pictures and the resident programs in core,
   * the operator's source files in the monitor's store, the monitor listening.
   * @param {Sources} sources every file in programs/, by name
   * @param {Date} [date] the date the operator answers the monitor's prompt with (AMRMX71 p. 13)
   * @returns {Agt30}
   */
  static boot(sources, date = new Date()) {
    const agt = new Agt30();
    const end = loadFigures(agt);
    if (end > USER_AT) throw new Error(`the pictures run into the operator's area (${end.toString(8)})`);
    let at = RESIDENT_AT;
    for (const name of RESIDENT) {
      const src = sources[name];
      if (src === undefined) throw new Error(`no resident program ${name}`);
      const r = assemble(agt.core, src, at);
      if (r.errors.length) throw new Error(`${name}: ${r.errors.map((e) => `line ${e.line}: ${e.message}`).join("; ")}`);
      at = r.end;
    }
    if (at > CALL_AREA) throw new Error("the resident programs run into the monitor");
    // the programs run under AMRMX (LPEN) are kept for startGame, not put in the monitor's store
    agt.sources = sources;
    const underAmrmx = new Set(Object.values(GAMES).flatMap((g) => (g.source ? [g.file] : [])));
    for (const [name, src] of Object.entries(sources)) if (!RESIDENT.includes(name) && !underAmrmx.has(name)) agt.monitor.files.set(name, src);
    // PULSE 1's pivot leads back to the monitor, so the PRI switches' usual MDIR 77776 does (R21)
    agt.core.write(PULSE1_PIVOT, assembleOp("JUMP", MONITOR_ENTRY));
    agt.monitor.loadAt = USER_AT;
    agt.startCore = { words: agt.core.words.slice(), symbols: new Map(agt.core.symbols) };
    agt.monitor.greet(date);
    return agt;
  }

  /**
   * Boots AMRMX from NCSU's system pack (U19, R24): the display and any program stop, the
   * simulator's monitor stands aside, and the processor runs the real one.
   * @param {Uint32Array} pack
   * @param {{ keyboard?: boolean }} [opts] keyboard: BR bit 14 set, so that AMRMX reads the
   * console keyboard (the default, as the lab started it); else BR clear, and it reads the Teletype
   */
  bootPack(pack, { keyboard = true } = {}) {
    this.stopProgram();
    this.halt();
    this.clockCode = [];
    this.sending = [];
    // the paper torn off: what is on it was the simulator's monitor's
    this.printQueue = [];
    this.paper.clear();
    // the panel's BR buttons as the operator set them for the console keyboard, keyboard 1,
    // which AMRMX reads at its start (ANKFG); the lab typed there, not on the Teletype (MH26)
    this.cpu.BR = keyboard ? BR_KEYBOARD : 0;
    this.bare = new Bare(this, pack);
    this.panel.btsp = false;
    this.panel.mode = "run";
    this.panel.sync();
  }

  /**
   * Starts a game from the pack under AMRMX (U19, R24): AMRMX booted afresh with the console
   * keyboard, the date typed on it, then, once AMRMX has the date, the game's core image restored
   * by our loader and entered; or, for a game run as a statement (BROSE), restored from the games
   * tape and called by AMRMX, the statement typed on the keyboard as the operator would.
   * @param {import("./bare.js").GameId} id
   * @param {Uint32Array} pack
   * @param {{ tape?: { addr: number; words: ArrayLike<number> }[]; date?: string }} [from] the game's records from the tape; the date to answer AMRMX with, MO/DA/YR
   */
  startGame(id, pack, from = {}) {
    const g = GAMES[id];
    // AMRMX booted afresh for every game, as the operator would after a game that does not return
    // to it: Space War overwrites the monitor's Teletype and PINT pivots, and QUBIC's FORTRAN I/O,
    // which goes through them, would never print
    this.bootPack(pack);
    const bare = /** @type {Bare} */ (this.bare);
    if (g.source) {
      // ours, assembled from programs/ (LPEN): started as a dump is, once AMRMX has the date
      const src = this.sources[g.file];
      if (src === undefined) throw new Error(`${g.file}: no source`);
      const image = assembled(src, /** @type {number} */ (g.origin));
      this.type(`${from.date ?? "1/1/76"}\r`);
      bare.atPrompt(() => bare.startImage(image));
    } else if (g.call) {
      // from the games tape (BROSE), or from the pack (Space War)
      const records = g.tape ? from.tape : g.sector !== undefined ? dumpRecords(asFetched(pack), g.sector) : undefined;
      if (!records) throw new Error(`${g.file}: no tape`);
      this.type(`${from.date ?? "1/1/76"}\r`);
      // restored once AMRMX has its date and is ready for the statement (Bare.then)
      bare.then(() => bare.restore(records));
      this.type(`${g.call}\r`);
    } else {
      // started once AMRMX has the date and waits at its prompt: before that, PULSE 1's pivot
      // still holds what the pack left there, and PULSE 1 wandered off into the game's core
      this.type(`${from.date ?? "1/1/76"}\r`);
      bare.atPrompt(() => {
        bare.startDump(/** @type {number} */ (g.sector), /** @type {number} */ (g.entry));
        for (const [n, v] of Object.entries(g.dials ?? {})) this.setDial(Number(n), v);
      });
    }
    this.panel.mode = "run";
    this.panel.sync();
  }

  /**
   * RESET! (AMRMX p. 11): "logically equivalent to that immediately after loading the Monitor":
   * the operator's programs and symbols are released, the display halts, and core, DSPLY and
   * the CLOCK chain are as they were at start (R9).
   */
  reset() {
    this.halt();
    this.stopProgram();
    this.clockCode = [];
    if (this.startCore) {
      this.core.words.set(this.startCore.words);
      this.core.symbols = new Map(this.startCore.symbols);
      this.core.version++;
    }
    this.rate = 2;
    this.errort = "ALL";
    this.dsply.reset();
    this.monitor.loadAt = USER_AT;
    this.monitor.marks = [];
  }

  // ---- inputs (architecture §4) ----

  /**
   * Turns a dial.
   * @param {number} n 0-5
   * @param {number} value -1..1
   */
  setDial(n, value) {
    this.dev.dials[n] = Math.max(-1, Math.min(1, value));
  }

  /**
   * Presses or releases a function key. They are momentary: down while pressed.
   * @param {number} n 0-15
   * @param {boolean} down
   */
  setKey(n, down) {
    const bit = 2 ** (29 - n);
    const on = Math.floor(this.dev.switches / bit) % 2 === 1;
    if (on !== down) this.dev.switches += down ? bit : -bit;
  }

  /**
   * Presses or releases a foot pedal.
   * @param {0 | 1} n pedal 1 or pedal 2
   * @param {boolean} down
   */
  setPedal(n, down) {
    this.dev.pedals[n] = down;
  }

  /**
   * Whether a function key is down.
   * @param {number} n 0-15
   * @returns {boolean}
   */
  keyDown(n) {
    return Math.floor(this.dev.switches / 2 ** (29 - n)) % 2 === 1;
  }

  /**
   * Presses or releases PULSE 1, on the console or the panel: pressed, it asks for the PRI
   * switches' instruction on channel 1 (R10, R21).
   * @param {boolean} down
   * @returns {import("./panel.js").Outcome | null} what the press did; null for a release
   */
  setPulse1(down) {
    const was = this.dev.pulse1;
    this.dev.pulse1 = down;
    if (down && !was) this.bare?.clearKeys();
    return down && !was ? this.panel.pulse1() : null;
  }

  /**
   * Back to the monitor, as PULSE 1 at its usual setting returns there: the foreground program
   * stops and the display halts (AMRMX's HALT! does the same to the display).
   */
  abort() {
    this.stopProgram();
    this.halt();
  }

  /**
   * Points the light pen at the screen.
   * @param {number} x inches from the center
   * @param {number} y
   * @param {boolean} pressed its fingertip switch
   */
  pen(x, y, pressed) {
    Object.assign(this.dsply.pen, { x, y, pressed });
  }

  /**
   * Types on the Teletype's keyboard. Characters go out at the Teletype's 10 a second, each
   * reaching the monitor in its turn; the page's menus send faster (FAST_US_PER_CHAR, U8).
   * @param {string} text
   * @param {number} [usPerChar]
   */
  type(text, usPerChar = TTY_US_PER_CHAR) {
    // AMRMX takes the keys from the console keyboard, or a bit at a time from the Teletype's line
    // (R23), whichever it was started with
    if (this.bare) return this.bare.type(text);
    for (const ch of text) this.sending.push({ ch, gapUs: usPerChar });
  }

  /**
   * Keys pressed by the reader's own hands, on the device the running monitor reads: under AMRMX
   * reading the console keyboard, that keyboard (Bare.pressConsoleKey); otherwise as type.
   * @param {string} text
   */
  press(text) {
    const bare = this.bare;
    if (!bare?.keyboard) return this.type(text);
    for (const ch of text.toUpperCase()) if (ch !== "\n") bare.pressConsoleKey(ch === "\r" ? 0o15 : ch.charCodeAt(0));
  }

  /**
   * Keys typed on the Teletype itself: down its line, which AMRMX does not read while it takes
   * statements from the console keyboard.
   * @param {string} text
   */
  typeTeletype(text) {
    if (this.bare) return this.bare.type(text, "teletype");
    return this.type(text);
  }

  /** Whether characters are still waiting to be sent. */
  get typing() {
    return this.bare ? this.bare.line.typing || this.bare.ank.keys.length > 0 : this.sending.length > 0;
  }

  /** Throws away what has not been sent yet. */
  cancelTyping() {
    this.sending = [];
    // under AMRMX, the keys waiting for the Teletype's line and for the console keyboard
    if (this.bare) {
      this.bare.line.keys = [];
      this.bare.ank.keys = [];
    }
  }

  /** Whether the keyboard or the printer is still busy. */
  get busy() {
    return this.typing || this.printQueue.length > 0;
  }

  // ---- the processor's time ----

  /**
   * The simulated time now, also while the processor runs between two calls of advance(): the
   * start of the run plus the processor time it has used.
   * @returns {number}
   */
  timeNow() {
    return this.runBase + (this.cpu.time - this.runCpu);
  }

  /**
   * Queues text for the printer, printed at 10 characters a second in simulated time.
   * @param {string} text
   */
  print(text) {
    for (const ch of text) {
      if (this.printAtOnce) {
        // the echo of a menu's fast typing, and the monitor's replies to it: at once, after
        // whatever is already waiting to print (U8)
        const at = Math.max(this.timeNow(), this.printQueue.at(-1)?.at ?? 0);
        this.printQueue.push({ ch, at });
        this.printFree = Math.max(this.printFree, at);
        continue;
      }
      const at = Math.max(this.timeNow(), this.printFree);
      this.printQueue.push({ ch, at });
      this.printFree = at + (ch === "\n" ? 0 : TTY_US_PER_CHAR);
    }
  }

  /**
   * One character reaches the computer from the keyboard. The monitor always listens (it runs
   * in the background, AMRMX p. 1).
   * @param {string} ch
   */
  key(ch) {
    this.monitor.input(ch);
  }

  /** @param {number} until */
  advance(until) {
    if (!this.sending.length) this.sendNext = Math.max(this.sendNext, this.now);
    // the monitor is the processor's: halted, it takes nothing, and the keyboard's characters wait
    while (this.panel.running && this.sending.length && this.sendNext <= until) {
      this.advanceTo(Math.max(this.sendNext, this.now));
      const c = /** @type {{ ch: string; gapUs: number }} */ (this.sending.shift());
      this.printAtOnce = c.gapUs < TTY_US_PER_CHAR;
      this.key(c.ch);
      this.printAtOnce = false;
      this.sendNext += c.gapUs;
    }
    this.advanceTo(until);
  }

  /** Whether a picture is being shown: DSPLY's image, or AMRMX and its programs driving AVG1. */
  get displaying() {
    return this.image !== null || this.bare !== null;
  }

  /**
   * Runs on, in small steps, until the beam starts a new stroke or the time is up: in slowed time
   * the page skips the waits in which the beam draws nothing, and a program driving AVG1 itself
   * makes its strokes only as it runs, so the next one cannot be looked up ahead as DSPLY's can.
   * @param {number} limit us
   * @param {number} [stepUs] how far it runs at a time, us
   */
  untilStroke(limit, stepUs = STROKE_STEP_US) {
    // the newest stroke, not the count: an advance that adds a stroke may drop an old one too
    const last = this.segs.at(-1);
    while (this.now < limit && this.segs.at(-1) === last) this.advance(Math.min(limit, this.now + stepUs));
  }

  /** @param {number} until */
  advanceTo(until) {
    // the real monitor: the processor runs it and its devices all the time
    if (this.bare) this.bare.advance(until);
    // with the display halted, the foreground program has the processor to itself
    else if (this.image === null && this.program && this.panel.running) {
      this.runBase = this.now;
      this.runCpu = this.cpu.time;
      this.runProgram(until - this.now);
    }
    super.advance(until);
    while (this.printQueue.length && this.printQueue[0].at <= until) {
      const c = /** @type {{ ch: string }} */ (this.printQueue.shift());
      this.paper.writeText(c.ch);
    }
  }

  /**
   * Runs a DPR-2 routine as JPSR would enter it, saving and restoring the registers of
   * whatever the processor was doing: for DSPLY's JSR items (D4).
   * @param {number} addr the routine's entry: the word that takes the return address
   * @returns {number | null} its time in us, or null if it did not return
   */
  callRoutine(addr) {
    const cpu = this.cpu;
    const saved = { AR: cpu.AR, BR: cpu.BR, IC: cpu.IC, ER: cpu.ER, LC: cpu.LC };
    this.core.write(addr, word(0, RETURN_TRAP));
    cpu.pri.hold = true;
    const r = cpu.run((addr + 1) & 0o77777, RETURN_TRAP, ROUTINE_LIMIT_US);
    cpu.pri.hold = false;
    Object.assign(cpu, saved);
    return r.done && !cpu.stopped ? r.us : null;
  }

  runClock() {
    const start = this.nextTick;
    this.runBase = start;
    this.runCpu = this.cpu.time;
    // the CLOCK chain's routines, at the tick; the registers are saved and restored (p. 10)
    const cpu = this.cpu;
    cpu.pri.hold = true;
    for (const c of this.clockCode) {
      const saved = { AR: cpu.AR, BR: cpu.BR, IC: cpu.IC, ER: cpu.ER, LC: cpu.LC };
      const r = cpu.run(c.routine, c.exit, ROUTINE_LIMIT_US);
      this.clockUs += r.us;
      if (!r.done) this.print(`CLOCK ROUTINE AT ${c.routine.toString(8)} DID NOT RETURN\r\n`);
      Object.assign(cpu, saved);
    }
    cpu.pri.hold = false;
  }

  runFrame() {
    const start = this.nextTick;
    super.runFrame();
    const last = this.frames.at(-1);
    if (last && last.start === start && this.program) {
      // the time to the next tick, less DSPLY's
      const free = Math.max(0, this.nextTick - start - last.cpu);
      this.runBase = start + last.cpu;
      this.runCpu = this.cpu.time;
      this.runProgram(free);
    }
  }

  /**
   * Gives the foreground program some processor time.
   * @param {number} us
   */
  runProgram(us) {
    if (!this.program || us <= 0) return;
    const r = this.cpu.resume(this.program.until, us);
    this.programUs += r.us;
    if (r.done) {
      if (this.cpu.LC === MONITOR_ENTRY && this.program.until !== MONITOR_ENTRY) {
        this.abort();
        return;
      }
      if (this.cpu.stopped) this.print(`${this.cpu.stopped.toUpperCase()}\r\n`);
      this.program = null;
    }
  }

  /**
   * Starts a foreground program at an address: it runs until it jumps to `until`.
   * @param {number} addr
   * @param {number} until
   * @param {string} name
   */
  startProgram(addr, until, name) {
    this.cpu.LC = addr;
    this.program = { until, name };
  }

  /** STOP!: suspends the foreground program. */
  stopProgram() {
    this.program = null;
    this.cpu.pri.service = [];
  }
}
