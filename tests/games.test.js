// SPDX-License-Identifier: Apache-2.0
//
// NCSU's games, run from the repository's copies of the system pack and the games tape
// (packs/NOTICE): what each shows when it runs as the lab ran it (U19, R22, R24).

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { dumpOf, readTape } from "../js/sim/amostape.js";
import { ANK_CHANNEL, assembled, IC_ANK, readPack } from "../js/sim/bare.js";
import { SECTOR_WORDS, sessionPack } from "../js/sim/dms2.js";
import { boot } from "./boot.js";

const ROOT = new URL("../", import.meta.url);
const pack = readPack(readFileSync(new URL("packs/howard.disk", ROOT)).buffer);
const tape = readTape(new Uint8Array(readFileSync(new URL("packs/games.tape", ROOT))));

/**
 * A game started as the Programs menu starts it, with what the Teletype prints and the vectors
 * AVG1 draws, and a clock to run it by.
 * @param {import("../js/sim/bare.js").GameId} id
 * @param {object} [from]
 */
function start(id, from, agt = boot()) {
  agt.startGame(id, pack, from);
  const bare = /** @type {import("../js/sim/bare.js").Bare} */ (agt.bare);
  /** @type {number[]} */
  const out = [];
  const printed = bare.line.printed;
  bare.line.printed = (c) => {
    out.push(c & 0o177);
    printed(c);
  };
  let t = agt.now;
  const run = (/** @type {number} */ ms) => {
    for (const end = t + ms * 1000; t < end; ) agt.advanceTo((t += 10000));
  };
  const text = () => String.fromCharCode(...out).replace(/\r/g, "");
  return { agt, bare, run, text };
}

/**
 * AMRMX booted from the pack, with what the Teletype prints and a clock to run it by.
 * @param {{ keyboard?: boolean }} [opts]
 */
function bootAmrmx(opts) {
  const agt = boot();
  agt.bootPack(pack, opts);
  const bare = /** @type {import("../js/sim/bare.js").Bare} */ (agt.bare);
  /** @type {number[]} */
  const out = [];
  const printed = bare.line.printed;
  bare.line.printed = (c) => {
    out.push(c & 0o177);
    printed(c);
  };
  let t = agt.now;
  const run = (/** @type {number} */ ms) => {
    for (const end = t + ms * 1000; t < end; ) agt.advanceTo((t += 10000));
  };
  return { agt, bare, run, text: () => String.fromCharCode(...out).replace(/\r/g, "") };
}

describe("AMRMX's console keyboard (R18)", () => {
  it("with BR bit 14 set at its start AMRMX reads keyboard 1: ANKFG 1, channel 6 enabled, statements typed there", () => {
    const { agt, bare, run, text } = bootAmrmx();
    run(3000);
    assert.equal(agt.core.read(0o76273), 1, "ANKFG: keyboard 1");
    assert.equal(Math.floor(agt.cpu.IC / 2 ** (29 - IC_ANK)) % 2, 1, "IC bit 15: the keyboard enabled");
    let served = 0;
    const request = agt.cpu.request.bind(agt.cpu);
    agt.cpu.request = (ch, w) => {
      if (ch === ANK_CHANNEL) served++;
      return request(ch, w);
    };
    agt.type("11/29/76\r");
    run(3000);
    agt.type("FOO!\r");
    run(4000);
    assert.equal(served, "11/29/76\rFOO!\r".length, "a channel 6 request for each key");
    assert.equal(bare.ank.keys.length, 0, "every key taken");
    assert.match(text(), /PROGRAM NOT IN MEMORY/, "AMRMX answers on the Teletype, its listing device");
  });

  it("keys typed while AMRMX starts wait for its banner: AMRMX turns the display on and takes the date", () => {
    const { agt, bare, run } = bootAmrmx();
    agt.type("11/29/76\r");
    run(3000);
    assert.ok(bare.avg.on, "the display on");
    assert.equal(agt.core.read(0o77776), 0o0002074000, "the date taken: AMRMX's abort in PULSE 1's pivot");
    // AMRMX refreshes its screen console as fast as it can draw it, about 30 times a second: the
    // eye sums whole frames of that period (R14), not DSPLY's
    const p = bare.avg.periodUs ?? 0;
    assert.ok(p > 25000 && p < 40000, `the picture's period, ${p} us`);
  });

  it("the panel's restart (BTSP, RUN) starts AMRMX afresh: keys typed during it wait for its banner again, and a game the earlier start was to enter is not entered", () => {
    const { agt, bare, run } = start("qubic");
    // rebooted before QUBIC was entered
    agt.panel.bootstrap();
    agt.panel.run();
    agt.type("11/29/76\r");
    run(4000);
    assert.ok(bare.avg.on, "the display came on: the date waited for the banner");
    assert.equal(agt.core.read(0o77776), 0o0002074000, "the date taken");
    assert.ok(agt.cpu.LC >= 0o70000, `AMRMX runs, not QUBIC (at ${agt.cpu.LC.toString(8)})`);
  });

  it("in slowed time the clock runs on to AMRMX's next stroke and stops just after it (untilStroke)", () => {
    const { agt, run } = bootAmrmx();
    run(2000);
    const last = agt.segs.at(-1);
    const from = agt.now;
    agt.untilStroke(from + 25000);
    assert.notEqual(agt.segs.at(-1), last, "a new stroke");
    assert.ok(agt.now < from + 25000, `stopped at it, ${agt.now - from} us on, not at the limit`);
  });

  it("a key's 7-bit code shows in S5[1-7] with IC bit 9 clear while it is held (ANKRR)", () => {
    const { agt, bare } = bootAmrmx();
    bare.ank.code = "A".charCodeAt(0);
    assert.equal(Math.floor(agt.cpu.devices.switches(0) / 2 ** 22) & 0o177, 0o101);
  });

  it("the operator chooses on the panel: RESET BR, BTSP and RUN boot AMRMX again, which then reads the Teletype", () => {
    const { agt, bare, run, text } = bootAmrmx();
    run(2000);
    assert.equal(bare.keyboard, true);
    agt.panel.resetBR();
    assert.equal(agt.panel.bootstrap(), "booted");
    agt.panel.run();
    run(3000);
    assert.equal(agt.core.read(0o76273), 0, "ANKFG: no keyboard");
    assert.equal(bare.keyboard, false, "typing goes to the Teletype");
    agt.type("11/29/76\r");
    run(5000);
    agt.type("FOO!\r");
    run(5000);
    assert.match(text(), /PROGRAM NOT IN MEMORY/);
  });

  it("a whole pack given is the session's copy, written in place and kept from one boot to the next; a dump given is copied", () => {
    const session = sessionPack(pack);
    const agt = boot();
    agt.bootPack(session);
    assert.equal(agt.bare?.disk.pack, session, "the session's copy itself");
    agt.bootPack(pack);
    assert.notEqual(agt.bare?.disk.pack, pack, "the dump copied");
    assert.ok((agt.bare?.disk.pack.length ?? 0) > pack.length, "to the whole pack");
  });

  it("with BR bit 14 clear AMRMX reads the Teletype, as the simulator's own monitor does", () => {
    const { agt, run, text } = bootAmrmx({ keyboard: false });
    run(3000);
    assert.equal(agt.core.read(0o76273), 0, "ANKFG: no keyboard");
    agt.type("11/29/76\r");
    run(5000);
    agt.type("FOO!\r");
    run(5000);
    assert.match(text(), /PROGRAM NOT IN MEMORY/);
  });
});

describe("NCSU's games", () => {
  it("BROSE, restored from the games tape and called by AMRMX, draws its rose, pauses, and ends on PULSE 1", () => {
    const f = tape.find((x) => x.name === "BROSE" && x.type === "DUMP");
    assert.ok(f, "BROSE on the tape");
    const { agt, bare, run, text } = start("brose", { tape: dumpOf(f), date: "11/29/76" });
    run(15000);
    assert.match(text(), /PAUSE/, "it pauses");
    assert.ok(bare.avg.vectors > 1000, `it draws (${bare.avg.vectors} vectors)`);
    assert.equal(agt.cpu.stopped ?? null, null, "nothing unknown executed");
    // the rose stays on the screen while BROSE waits: restored after AMRMX's start, the dump's
    // monitor state is kept (Bare.then)
    const v0 = bare.avg.vectors;
    run(1000);
    assert.ok(bare.avg.vectors - v0 > 5000, `refreshed during the pause (${bare.avg.vectors - v0} vectors a second)`);
    const atPause = agt.cpu.LC;
    agt.setPulse1(true);
    run(100);
    agt.setPulse1(false);
    run(3000);
    assert.notEqual(agt.cpu.LC, atPause, "PULSE 1 ended the pause");
  });

  it("BROSE's pause: the console keyboard is not read, and keys typed wait; PULSE 1 ends the pause and discards them, PULSE 1 again brings AMRMX's prompt back, and a new statement draws a new rose", () => {
    const f = tape.find((x) => x.name === "BROSE" && x.type === "DUMP");
    assert.ok(f);
    const { agt, bare, run, text } = start("brose", { tape: dumpOf(f), date: "11/29/76" });
    for (let i = 0; i < 40 && !/PAUSE/.test(text()); i++) run(500);
    assert.equal(bare.keyboardRead, false, "not read during the pause (IC bit 15 clear)");
    agt.press("XYZ");
    assert.equal(bare.ank.keys.length, 3, "the keys wait");
    const pulse = () => {
      agt.setPulse1(true);
      run(100);
      agt.setPulse1(false);
      run(2000);
    };
    pulse();
    assert.equal(bare.keyboardRead, true, "read again once BROSE has ended");
    assert.equal(bare.ank.keys.length, 0, "PULSE 1 discarded the keys typed into BROSE");
    pulse();
    const pauses = text().split("PAUSE").length;
    agt.press("BROSE(5,100,2)!\r");
    for (let i = 0; i < 40 && text().split("PAUSE").length === pauses; i++) run(500);
    assert.equal(text().split("PAUSE").length, pauses + 1, "the new rose drawn, and paused");
    assert.doesNotMatch(text(), /PROGRAM NOT IN MEMORY/, "no statement garbled by keys typed during the pause");
  });

  it("QUBIC asks for a move on the Teletype and draws its board in three dimensions", () => {
    const { agt, bare, run, text } = start("qubic");
    run(4000);
    assert.match(text(), /TYPE YOUR MOVE/);
    assert.ok(bare.avg.vectors > 500, `the board drawn (${bare.avg.vectors} vectors)`);
    agt.type("111\r");
    run(5000);
    agt.type("YES\r");
    run(8000);
    assert.match(text(), /MY MOVE IS \d\d\d/, "it answers with its own move");
  });

  it("with the console keyboard, a game is entered once AMRMX has the date and its Teletype line is quiet", () => {
    const agt = boot();
    agt.startGame("qubic", pack, { date: "11/29/76" });
    const bare = /** @type {import("../js/sim/bare.js").Bare} */ (agt.bare);
    /** @type {{ pivot: number; line: unknown }[]} */
    const entered = [];
    const startDump = bare.startDump.bind(bare);
    bare.startDump = (s, e) => {
      entered.push({ pivot: agt.core.read(0o77776), line: bare.line.char });
      return startDump(s, e);
    };
    let t = agt.now;
    for (const end = t + 3e6; t < end; ) agt.advanceTo((t += 10000));
    assert.equal(entered.length, 1, "QUBIC entered once");
    assert.equal(entered[0].pivot, 0o0002074000, "after AMRMX took the date: its abort in PULSE 1's pivot");
    assert.equal(entered[0].line, null, "with nothing on the Teletype's line");
  });

  it("QUBIC takes moves typed ahead, while it prints its question and does not read the keyboard, and answers each", () => {
    const { agt, run, text } = start("qubic");
    run(4000);
    agt.press("111\r");
    // YES typed at once, while QUBIC is still printing TYPE YES OR NO, the keyboard not read
    run(300);
    agt.press("YES\r");
    for (let i = 0; i < 150 && !/MY MOVE IS \d\d\d/.test(text()); i++) run(100);
    assert.match(text(), /MY MOVE IS \d\d\d/, `it answered: ${JSON.stringify(text().slice(-80))}`);
  });

  it("Space War is called by AMRMX with no arguments, so it keeps its own gravity: the ships fall round the star, and a torpedo leaves the nose without a ship blowing up (R24)", () => {
    const { agt, run } = start("spcwr", { date: "11/29/76" });
    run(1500);
    const w = agt.core.words;
    assert.deepEqual([w[0o120], w[0o125], w[0o150]], [0o40, 0o141, 0o200], "its own settings, not AMRMX's instructions");
    // restart: the ships at (-13000, 0) and (13000, 0)
    agt.setKey(1, true);
    run(40);
    agt.setKey(1, false);
    const s15 = (/** @type {number} */ h) => (h & 0o40000 ? -(~h & 0o77777) : h);
    const r = () => Math.hypot(s15(w[0o1047] & 0o77777), s15(w[0o1050] & 0o77777));
    const r0 = r();
    run(1000);
    assert.ok(r() < r0, `ship 1 falls toward the star: ${Math.round(r0)} -> ${Math.round(r())}`);
    // fire, player 1: a torpedo is spent, and neither ship explodes
    const left = w[0o171];
    agt.setKey(12, true);
    run(40);
    agt.setKey(12, false);
    run(300);
    assert.notEqual(w[0o171], left, "a torpedo is fired");
    assert.equal(w[0o352], 0, "ship 2 is not hit across the screen");
  });

  it("Space War, played, never seems to wait for a statement: its code runs, not AMRMX's", () => {
    const { agt, bare, run } = start("spcwr", { date: "11/29/76" });
    let asked = false;
    for (let i = 0; i < 40; i++) {
      run(500);
      if (bare.programRan) asked ||= bare.asking;
      agt.setKey(i % 2 ? 1 : 6, i % 4 < 2);
    }
    assert.ok(bare.programRan, "the game ran");
    assert.equal(asked, false);
  });

  it("A torpedo far from the other ship does not hit it: |dx| + |dy| overflows AR, the overflow interrupt runs Space War's handler through 77771, and the test sees its flag (R10)", () => {
    const { agt, run } = start("spcwr", { date: "11/29/76" });
    // the ships on the diagonal of their orbit, 2.2 s after the start, where the reader saw it
    run(2200);
    const w = agt.core.words;
    agt.setKey(12, true);
    run(80);
    agt.setKey(12, false);
    run(1200);
    assert.equal(w[0o352], 0, "ship 2 is not hit");
    assert.equal(w[0o155], 0, "nor ship 1");
  });

  it("LIFE saves a figure to the pack, past the dump's end, and loads it back elsewhere (function keys 3 and 2; R24)", () => {
    const { agt, bare, run, text } = start("life");
    run(8000);
    const key = (/** @type {number} */ n) => {
      agt.setKey(n, true);
      run(150);
      agt.setKey(n, false);
      run(300);
    };
    // the boxes drawn in the last frame, where the strokes start, in sixteenths of an inch
    const boxes = () => {
      const now = agt.now;
      return new Set(agt.segs.filter((g) => g.vis && g.t1 > now - 25000).map((g) => `${Math.round(g.x0 * 16)},${Math.round(g.y0 * 16)}`));
    };
    const until = (/** @type {() => boolean} */ done, /** @type {number} */ ms) => {
      for (let i = 0; i < ms / 500 && !done(); i++) run(500);
    };
    // the Teletype done printing: a key typed while it prints can spoil a character (research/amrmx.md)
    const quiet = () => {
      for (let n = -1, i = 0; i < 120 && n !== text().length; i++) {
        n = text().length;
        run(3000);
      }
    };
    // three cells: set one, move, and so on
    for (const k of [7, 10, 7, 10, 7]) key(k);
    run(500);
    const before = boxes();
    assert.equal(bare.asking, false, "on its board LIFE asks for nothing");
    key(3);
    quiet();
    assert.equal(bare.asking, true, "waiting for the name, LIFE waits on AMRMX: it asks (the keys switch to Typing)");
    assert.match(text(), /NAME\(NAME,PVV\)/, "LIFE asks for the figure's name and pack-volume");
    agt.type("NAME(TEST,10)\r");
    const sector = 1018 * SECTOR_WORDS;
    until(() => bare.disk.pack.slice(sector, sector + SECTOR_WORDS).some((w) => w !== 0), 20000);
    assert.ok(sector >= pack.length, "the sector lies past the dump's end");
    // the figure: its number of cells, then each cell's x and y, 0-127, in a word's halves
    assert.deepEqual([...bare.disk.pack.slice(sector, sector + 4)], [3, 0o7700077, 0o7700075, 0o7700073], "the figure written to sector 1018");
    // the directory's entry is written after the figure
    run(3000);
    // the save's overlay ran through 73400, AMRMX's start, which it lends on: not a restart, and
    // typing still goes to the console keyboard
    assert.equal(bare.keyboard, true, "typing still goes to the console keyboard");
    assert.equal(bare.asking, false, "answered, LIFE is back on its board");
    key(2);
    quiet();
    assert.match(text(), /PARAM\(NAME,PVV,XLOC,YLOC,ROTVAL\)/, "LIFE asks for the figure, where, and how turned");
    agt.type("PARAM(TEST,10,30,30,0)\r");
    // the figure is read and placed a few seconds after the statement, which shows meanwhile at
    // the foot of the screen; (30, 30) of the 128-cell board is about 3.2 inches left and down
    const placed = () => [...boxes()].filter((b) => !before.has(b) && b.split(",").every((v) => Math.abs(Number(v) + 51) < 8));
    until(() => placed().length >= 12, 30000);
    assert.equal(placed().length, 12, `the three cells loaded at (30, 30), each a square of four corners: ${placed().join(" ")}`);
  });

  it("QUBIC after Space War, which leaves AMRMX's pivots overwritten, still runs: every game gets a fresh AMRMX", () => {
    const sw = start("spcwr");
    sw.run(3000);
    const { run, text } = start("qubic", undefined, sw.agt);
    run(4000);
    assert.match(text(), /TYPE YOUR MOVE/);
  });

  for (const id of /** @type {const} */ (["life", "spcwr", "qubic"])) {
    it(`PULSE 1 in ${id} returns to AMRMX, which then answers statements: the game is started at AMRMX's prompt, its abort routine in PULSE 1's pivot`, () => {
      const { agt, run, text } = start(id, { date: "11/29/76" });
      run(6000);
      assert.equal(agt.core.read(0o77776), 0o0002074000, "JPSR 74000, AMRMX's abort, in the pivot");
      agt.setPulse1(true);
      run(100);
      agt.setPulse1(false);
      run(2000);
      assert.equal(agt.cpu.stopped ?? null, null, "nothing unknown executed");
      assert.ok(agt.cpu.LC >= 0o70000, `AMRMX runs again (at ${agt.cpu.LC.toString(8)})`);
      // and answers a statement: it looks the name up in the game's symbol table, which it reads
      // from the pack (Bare.restore)
      agt.type("FOO!\r");
      run(5000);
      assert.match(text(), /PROGRAM NOT IN MEMORY/);
    });
  }
});

describe("The light pen, our program under AMRMX (R26)", () => {
  /** A word of LPEN's by its name, and CX or CY in inches. */
  const at = (/** @type {import("../js/sim/agt.js").Agt30} */ agt, /** @type {string} */ name) => agt.core.read(/** @type {number} */ (agt.core.symbols.get(name)));
  const inches = (/** @type {number} */ w) => {
    const lo = w & 0o77777;
    return (lo & 0o40000 ? -(0o77777 - lo) : lo) / 1638.4;
  };

  it("draws its six lists a tick of the display clock; the pen picks a shape and drags the cross, which leaves a trail; key 0 clears it; PULSE 1 returns to AMRMX", () => {
    const { agt, bare, run } = start("lpen");
    run(3000);
    assert.equal(agt.cpu.stopped ?? null, null, "nothing unknown executed");
    assert.equal((bare.avg.mode >> 4) & 1, 1, "pen 1 enabled: D10 bit 10");
    const v0 = bare.avg.vectors;
    run(1000);
    assert.ok(Math.abs(bare.avg.vectors - v0 - 5760) < 100, `48 vectors a frame, 120 frames a second (${bare.avg.vectors - v0})`);
    // the triangle's right edge, from (-4, 0.7) to (-3.4, -0.5)
    agt.pen(-3.7, 0.1, true);
    run(100);
    agt.pen(0, 0, false);
    assert.equal(at(agt, "SEL"), 3, "the triangle picked: list 3");
    const drawn = () => {
      const n = bare.avg.vectors;
      run(300);
      return bare.avg.vectors - n;
    };
    // over 1.2 s, the triangle's four vectors missing a quarter of the time
    const lit = drawn() + drawn() + drawn() + drawn();
    assert.ok(Math.abs(5760 * 1.2 - lit - 4 * 120 * 1.2 * 0.25) < 30, `and blinking: dark a quarter of the time (${5760 * 1.2 - lit} vectors fewer)`);
    // the pen held on it: still picked, though it blinks
    agt.pen(-3.7, 0.1, true);
    run(100);
    const seen = new Set();
    for (let k = 0; k < 30; k++) {
      run(50);
      seen.add(at(agt, "SEL"));
    }
    agt.pen(0, 0, false);
    run(300);
    assert.deepEqual([...seen], [7], "a new press on the picked shape dropped it, and holding the pen there did not pick it again");
    const click = (/** @type {number} */ x, /** @type {number} */ y) => {
      agt.pen(x, y, true);
      run(60);
      agt.pen(0, 0, false);
      run(300);
      return at(agt, "SEL");
    };
    assert.equal(click(-3.7, 0.1), 3, "a quick click picks it again");
    assert.equal(click(-4.6, 2.5), 2, "a click on the square picks it instead");
    assert.equal(click(-4.6, 2.5), 7, "and another drops it");
    // the cross, at (2, 0), dragged to (3, 1) on its arm
    for (let k = 0; k <= 40; k++) {
      agt.pen(2.2 + k * 0.02, k * 0.025, true);
      run(20);
    }
    agt.pen(0, 0, false);
    assert.ok(Math.hypot(inches(at(agt, "CX")) - 3, inches(at(agt, "CY")) - 1) < 0.25, `the cross followed the pen (${inches(at(agt, "CX")).toFixed(2)}, ${inches(at(agt, "CY")).toFixed(2)})`);
    assert.ok(at(agt, "TN") > 10, `and left a trail (${at(agt, "TN")} words)`);
    agt.setKey(0, true);
    run(50);
    agt.setKey(0, false);
    run(50);
    assert.equal(at(agt, "TN"), 1, "key 0 cleared the trail");
    assert.equal(at(agt, "SEL"), 7, "and the pick");
    agt.setPulse1(true);
    run(100);
    agt.setPulse1(false);
    run(2000);
    assert.ok(bare.ready(), "PULSE 1: AMRMX waits for a statement");
    assert.equal((bare.avg.mode >> 4) & 1, 0, "and the pen is off");
  });

  it("the cross keeps up with a pen moved 30 inches a second along an arm, 10 between two arms (60 positions a second, as a mouse reports them)", () => {
    for (const [deg, speed] of [[0, 30], [45, 30], [22.5, 10]]) {
      const { agt, run } = start("lpen");
      run(3000);
      let t = agt.now;
      const a = (deg * Math.PI) / 180;
      let worst = 0;
      for (let d = 0; d <= 3; d += speed / 60) {
        const [px, py] = [2 - d * Math.cos(a), d * Math.sin(a)];
        agt.pen(px, py, true);
        agt.advanceTo((t += 1e6 / 60));
        worst = Math.max(worst, Math.hypot(inches(at(agt, "CX")) - px, inches(at(agt, "CY")) - py));
      }
      assert.ok(worst < 0.8, `${speed} in/s at ${deg} degrees: the pen stays on the cross (${worst.toFixed(2)} in at most)`);
    }
  });

  it("the cross stays on the screen, follows a pen that turns back over its own trail, and the trail, full, drops its oldest points and goes on", () => {
    const { agt, run } = start("lpen");
    run(3000);
    let t = agt.now;
    const step = (/** @type {number} */ x, /** @type {number} */ y) => {
      agt.pen(x, y, true);
      agt.advanceTo((t += 1e6 / 60));
    };
    // to the right edge and held there: the arms past it would push the cross out
    for (let k = 0; k <= 60; k++) step(2 + (k / 60) * 4, 0);
    for (let k = 0; k < 60; k++) step(6, 0);
    assert.ok(Math.abs(inches(at(agt, "CX")) - 5.3) < 0.01, `held at 5.3 in (${inches(at(agt, "CX")).toFixed(2)})`);
    const held = at(agt, "TN");
    for (let k = 0; k < 60; k++) step(6, 0);
    assert.equal(at(agt, "TN"), held, "and no points added where it stands");
    // back and forth along the axis, 3 in/s, 14 s: turning back over the trail, and more than it holds
    let x = 5.3;
    for (let k = 0; k < 60 * 14; k++) {
      const ph = ((k / 60) * 3) % 6;
      x = 5.3 - (ph < 3 ? ph : 6 - ph);
      step(x, 0);
      assert.ok(Math.abs(inches(at(agt, "CX")) - x) < 0.5, `with the pen at ${x.toFixed(2)} in, ${(k / 60).toFixed(2)} s in`);
    }
    const n = at(agt, "TN");
    assert.ok(n > 200 && n <= 300, `the trail full and making room (${n} words)`);
    const first = agt.core.read(/** @type {number} */ (agt.core.symbols.get("TRL")));
    assert.equal(first & 1, 0, "its first word a move");
  });
});

describe("The session's pack and what each boot reads (R24)", () => {
  it("a game's symbol table, which our loader writes to sector 150, does not reach the next boot of AMRMX; the pack's other writes last", () => {
    const session = sessionPack(pack);
    const table = 0o150 * SECTOR_WORDS;
    const agt = boot();
    agt.startGame("qubic", session);
    let t = agt.now;
    for (const end = t + 3e6; t < end; ) agt.advanceTo((t += 10000));
    assert.notDeepEqual(session.slice(table, table + SECTOR_WORDS), pack.slice(table, table + SECTOR_WORDS), "QUBIC's table written");
    session[2000 * SECTOR_WORDS] = 0o1234;
    agt.bootPack(session);
    assert.deepEqual(session.slice(table, table + SECTOR_WORDS), pack.slice(table, table + SECTOR_WORDS), "the table as fetched again");
    assert.equal(session[2000 * SECTOR_WORDS], 0o1234, "what else was written stays");
  });

  it("a program of ours that does not assemble fails when it is chosen, inside the page's error handling", () => {
    assert.throws(() => assembled("        FOO BAR\n", 0o1000), /line 1/);
  });
});
