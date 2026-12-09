// SPDX-License-Identifier: Apache-2.0
//
// DMS2, the disk, as AMRMX drives it (R24): a pack image in, transfers to and from core, and the
// interrupts that end each operation. What the controller does is read from AMLD0's source and
// AMRMX's driver on M. Howard's pack (research/amrmx.md):
// - the command word is in 77720 and the transfer word in 77721; setting IC bit 5 starts the
//   controller, and S4 bit 5 is its ready line;
// - the command's upper half names the operation in its 07000 bits: 03000 seeks home; 02000 seeks
//   by the lower half's number of cylinders times 16, toward cylinder 0 when its bit 0 (40000)
//   is set; 06000 reads from the sector the lower half gives, counted from the start of the pack;
//   04000 and 05000 write there (the driver checks a protect bit before them, and its error
//   codes 4 and 5 name them); 07000, the table's last, is taken as a check of what was written;
// - the transfer word gives the count in bits 0-12 and, in its lower half, the address before
//   the first word, which the controller steps as it goes;
// - the status word, 77722, is 0 when all went well;
// - an operation ends with a request on channel 3 through its pivot: 77723 a transfer's normal
//   end, 77725 a seek's.
//
// Ours (R24): the times. A seek takes longer the farther it goes, shaped as IBM's 2311's, a drive
// of the same 203 cylinders on 14-inch discs (IBM2311): 30 ms to the next cylinder, 145 ms across
// all 202, about 85 ms over a third of them (M. Howard: the drive "was not the fastest", its seeks
// heard in a rhythm); a seek home takes as long as one from where the heads are. A transfer takes
// 2 ms and 20 us a word. That 04000 and 05000 both write and 07000 checks and finds no fault. Writes go to this session's copy of
// the pack, never back to its source.

import { assembleOp } from "./dpr2.js";
import { hi, lo, word } from "./words.js";

/** The disk's channel (DPR2BD). */
export const DISK_CHANNEL = 3;
/** The controller's words in core (AMLD0). */
export const COMMAND = 0o77720;
export const TRANSFER = 0o77721;
export const STATUS = 0o77722;
/** The end pivots (AMLD0). */
export const END_PIVOT = 0o77723;
export const ERROR_PIVOT = 0o77724;
export const SEEK_PIVOT = 0o77725;
/** IC bit 5 starts the controller; S4 bit 5 is its ready line. */
export const IC_START = 5;
export const SENSE_READY = 5;
/** A pack's geometry: 104 words a sector, 16 sectors a cylinder (research/amrmx.md). */
export const SECTOR_WORDS = 104;
export const CYLINDER_SECTORS = 16;
/** The operations, in the command's upper half. */
export const OP = { SEEK: 0o02000, HOME: 0o03000, WRITE: 0o04000, WRITE2: 0o05000, READ: 0o06000, CHECK: 0o07000 };
/** Times, us (R24): a seek's to the next cylinder and across all 202, a seek of none, a transfer's and a word's. */
export const TIME = { seekNext: 30000, seekFull: 145000, seekNone: 1000, transfer: 2000, word: 20 };
/** The last cylinder. */
const LAST = 202;
/** A whole pack's words, 203 cylinders (R24). */
export const PACK_FULL_WORDS = (LAST + 1) * CYLINDER_SECTORS * SECTOR_WORDS;

/**
 * This session's copy of a pack, the whole pack: the dump's words, then blank words for the
 * cylinders it does not reach (ours, R24). AMRMX's allocation table counts that space as free, and
 * writes there: LIFE saves a figure in sector 1018, past the dump's 984.
 * @param {Uint32Array} dump
 * @returns {Uint32Array}
 */
export function sessionPack(dump) {
  const w = new Uint32Array(Math.max(PACK_FULL_WORDS, dump.length));
  w.set(dump);
  FETCHED.set(w, dump);
  return w;
}

/** Each session's copy's pack as fetched, which nothing writes. */
/** @type {WeakMap<Uint32Array, Uint32Array>} */
const FETCHED = new WeakMap();

/**
 * The pack as fetched, for what must not carry over from one boot to the next: the monitor's
 * image, the games' dumps, our loader's symbol table (Bare); a pack that is not a session's copy
 * is its own.
 * @param {Uint32Array} pack
 * @returns {Uint32Array}
 */
export const asFetched = (pack) => FETCHED.get(pack) ?? pack;

/**
 * How long a seek of n cylinders takes, us: from 30 ms for one to 145 ms for all 202, rising
 * steeply at first, as IBM's 2311's curve does (IBM2311, Figure 13).
 * @param {number} n
 * @returns {number}
 */
export function seekTime(n) {
  if (n <= 0) return TIME.seekNone;
  const f = Math.min(1, (n - 1) / (LAST - 1));
  return Math.round(TIME.seekNext + (TIME.seekFull - TIME.seekNext) * f ** 0.7);
}

/** @param {number} w @param {number} b @returns {boolean} */
const icBit = (w, b) => Math.floor(w / 2 ** (29 - b)) % 2 === 1;

export class Dms2 {
  /**
   * @param {import("./dpr2.js").Dpr2} cpu
   * @param {Uint32Array} pack the pack's words, 30 bits each: this session's copy, which writes change
   */
  constructor(cpu, pack) {
    this.cpu = cpu;
    this.pack = pack;
    this.cylinder = 0;
    /** @type {{ end: number; pivot: number } | null} the operation under way */
    this.busy = null;
    /** Whether IC bit 5 was set at the last poll: the controller starts on its rise. */
    this.started = false;
    /** Operations done, for the Processor tab. */
    this.operations = 0;
    cpu.setSense(SENSE_READY, true);
  }

  /** Starts an operation when IC bit 5 rises, and ends it when its time is up. */
  poll() {
    const cpu = this.cpu;
    const start = icBit(cpu.IC, IC_START);
    if (start && !this.started && !this.busy) this.begin();
    this.started = start;
    const b = this.busy;
    if (b && cpu.time >= b.end) {
      this.busy = null;
      cpu.setSense(SENSE_READY, true);
      cpu.request(DISK_CHANNEL, assembleOp("JPSR", b.pivot, { I: true }));
    }
  }

  /** Reads the command and does the operation; its end comes later. */
  begin() {
    const cpu = this.cpu;
    const core = cpu.core;
    const cw = core.read(COMMAND);
    const tw = core.read(TRANSFER);
    const op = hi(cw) & 0o7000;
    let us = TIME.transfer;
    let pivot = END_PIVOT;
    if (op === OP.HOME) {
      us = seekTime(this.cylinder);
      this.cylinder = 0;
      pivot = SEEK_PIVOT;
    } else if (op === OP.SEEK) {
      const n = lo(cw) >> 4;
      const to = Math.max(0, this.cylinder + (hi(cw) & 0o40000 ? -n : n));
      us = seekTime(Math.abs(to - this.cylinder));
      this.cylinder = to;
      pivot = SEEK_PIVOT;
    } else if (op === OP.READ || op === OP.WRITE || op === OP.WRITE2) {
      const count = hi(tw) >> 2;
      let at = lo(tw);
      const from = lo(cw) * SECTOR_WORDS;
      for (let k = 0; k < count; k++) {
        at = (at + 1) & 0o77777;
        if (op === OP.READ) core.write(at, this.pack[from + k] ?? 0);
        else if (from + k < this.pack.length) this.pack[from + k] = core.read(at);
      }
      core.write(TRANSFER, word(hi(tw), at));
      us += count * TIME.word;
    }
    core.write(STATUS, 0);
    this.operations++;
    this.busy = { end: cpu.time + us, pivot };
    cpu.setSense(SENSE_READY, false);
  }
}
