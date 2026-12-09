# The Array viewpoint: a spec

**Status:** approved 2026-12-05, for v0.0.9, to be reviewed by M. Howard once released. Once it is approved, the decisions go into [../docs/ui-design.md](../docs/ui-design.md) (a new U entry and a row in the viewpoint table), and changes made while building are marked *(build)* here.

The Tube shows what a vector display is. The Array is meant to show the AGT's other key idea: it turned 3D pictures in real time by doing the matrix arithmetic in analog hardware, between the processor and the beam. A student should come away able to say:

1. **What the array computes.** Every point of the picture is multiplied by a matrix and moved: $`\mathbf{p}' = PS\,(\mathbf{D} + SC\,R\,\mathbf{p})`$ (FJCC68 p. 751).
2. **How.** Each multiplication is a multiplying DAC (MDAC): a stored digital number times a voltage coming in. Sixteen of them are wired in a chain behind PS, which converts a reference voltage, and the point itself enters as digital codes (FJCC68 Fig. 9; [../docs/agt30-overview.md](../docs/agt30-overview.md), Figure 6).
3. **What a coefficient does on the screen.** Changing one number changes the picture: R12 = 0.25 slants text, a rotation turns it, SC scales it, D moves it.
4. **Why hardware.** The array does 16 multiplications and 12 additions in under 4 µs, while the beam draws the previous vector. The processor would need far longer for each point, too long to redraw a picture of any size 40 times a second.

Related: [reconstructions.md](reconstructions.md) (R5, R22), [../docs/ui-design.md](../docs/ui-design.md) (V1–V8, U4, U5).

## 1. Sources, and what is ours

| What | Source | Ours |
|---|---|---|
| The formula, the counts (9 + 7 multiplications, 12 sums), under 4 µs a point | FJCC68 p. 751, eqs. 5–7 | |
| The wiring: PS from a reference, SC and DX–DZ from PS, X, Y, Z from SC, each feeding its column of R's, a summing amplifier a row | FJCC68 Fig. 9 | The layout of the drawing |
| MDACs: a digital code times an incoming voltage | FJCC68 p. 750, which cites Hagan and Treiber, AFIPS 1966, pp. 379–388 (HT66) | |
| Settling to 0.01 % in 2 µs | SRM5 GHA4 (the Model 5's array) | That the AGT-30's settled likewise; the stage-by-stage ripple drawn, a teaching device (§7) |
| Full scale ±10 V at the outputs, ±10 inches on the scope | DSPLY p. 22; SRM5 AVG1 | The inner wires shown as fractions of full scale, their voltages unknown |
| Skewed text through the array | FJCC68 Fig. 11; AMRMX loads 0.25 into R12 (R22) | |
| Depth cueing: z′ sets brightness, up to 10 : 1 | FJCC68 p. 753, Fig. 14; SRM5 AVG1-P2 | |
| The vector generator's limits: 5–39 µs a vector; up to 1,660 3D vectors of 3 inches at 40 frames a second | SRM5 AVG1 pp. 1–2 | |
| The processor's times: MPYU and MPYL 4–10 µs, MPYI 3–9 µs; a memory reference 4 µs | SRM5 DPR3 | The simulator charges 6 µs for a multiply (`js/sim/dpr2.js`) |
| The inside of one MDAC | HT66 Fig. 3: Adage's "hybrid multiplying element" of 1966, binary-weighted resistors (R for the sign, from an inverter; 2R, 4R, 8R, "etc.") switched by the register's bits onto a summing amplifier, e_out = −N e_in, ones' complement | That the AGT-30's 15-bit MDACs were built so; the figure's four branches drawn out to fifteen |
| The array's registers as the DPR-2 sees them | | R22: read from what NCSU's programs do |

The view is one of ours, like the Tube's cutaway (P9): nobody could watch the array work, and it says so.

## 2. Where it sits

- **Name and link:** `array` (`#view=array`), chosen for good (V6).
- **Reached from:** the card of the rack that holds it (`rack.array`, "Hybrid array and vector generator"), by a new action, *Open the array*, which a double-click also does (V1); and from the viewpoint menu, with an icon of a grid of boxes.
- **The way there:** the camera flies to the rack's front, then the 2D surface cross-fades in, as for the Screen (V2). *Back* and Escape return to the Room. Under the 2D surface the 3D scene stops rendering (V8).
- **The picture stays on screen** (V4): the view's own Out pane is the live screen. Clicking it goes to Screen.
- **Its own controls** (V5): the time chip, as in the Tube, and a *Step* button beside it. Leaving the Array puts time back to real time, as leaving the Tube does.
- **The console strip and the dock** stay as in every viewpoint, so the dials can turn the picture while the array is watched.

## 3. The layout

The view reads left to right, the way the signal flows: the point as stored, the array, the point on the screen.

```
┌ Array ▾   [Time 1/100,000 │ 1/1,000 │ Real]  [Step ▸]                        [⌂] [Back] ┐
│                                                                                         │
│  IN: the points going in       THE ARRAY (FJCC68 Fig. 9, live)          OUT: the screen │
│  ┌────────────┐   x 0.31   PS ─▶ SC ─▶ X  Y  Z                         ┌────────────┐   │
│  │     /\     │   y 0.62         │     │  │  │                          │     /\     │   │
│  │    /--\  ● │──────────▶  DX ─┤    R11 R12 R13 ─▶ Σ ─▶ x′ 2.14 V ───▶ │    /--/  ● │   │
│  │   /    \   │             DY ─┤    R21 R22 R23 ─▶ Σ ─▶ y′ 4.60 V     │   /  /     │   │
│  └────────────┘             DZ ─┘    R31 R32 R33 ─▶ Σ ─▶ z′ 0.00 V     └────────────┘   │
│  its coordinates, as codes        R12 = 0.25: x gains a quarter of y: the picture leans │
│                                                                                         │
│  Why hardware ▸            [the frame budget, §6]                                       │
│ ╭ dials ◯◯◯◯◯◯ │ keys ▢▢▢▢ │ pedals │ pen ✎ ╮                                            │
└─────────────────────────────────────────────────────────────────────────────────────────┘
```

- **A desktop** puts the three panes in a row, the array widest (about half the width), In and Out square and the same size, so a point's place in one can be compared with its place in the other.
- **A phone** (P11) stacks them: Out at the top (the picture first), then the array, then In. The array's drawing scrolls sideways within its pane if it must, never the page.
- **Fitting** (U4): the panes are framed in the stage's free area, between the band and the console strip.
- **Colors** (P5, U10): digital codes in the overview figure's blue, voltages in its orange, the same two colors as Figure 6, so that the figure in the docs and the live view teach the same picture.

## 4. The three panes

### In: the points going in

- It plots the input coordinates (x, y; z as brightness, dimmer further back) of the strokes that went through the array under the **current set of coefficients**, that is, since the array's registers last changed. One set of coefficients is one sub-picture, so:
  - the letter A program shows the whole A, as stored;
  - QUBIC shows its board as the program holds it, before the dials turn it;
  - AMRMX shows one character's strokes, the one being drawn: its font stores each letter once, at full size, and the array places, scales and slants it (R22). The pane says so in a line under it.
- The point now in the array is a ring, and the stroke being drawn to it is brighter.
- Under the pane: the point's three codes, in octal and as fractions (`x 12000 = +0.312`), as the Processor tab writes them.

### The array: Figure 9, live

- **The drawing** is Figure 6 of the overview, laid out the same: seventeen MDAC boxes (PS and the sixteen behind it), three summing amplifiers, the wires between.
- **Each box** shows its register's value as a fraction (`R12 +0.250`); hovering or focusing it shows the code in octal and what it multiplies (`R12: 0.250 × the voltage from Y`).
- **Each wire** shows its signal in the orange, as a fraction of full scale (`+0.31`), the line's brightness following its size: only the outputs' scale is documented (±10 V for ±10 inches, DSPLY p. 22), so the inner wires' voltages are not invented. The outputs x′, y′, z′ are written large at the right, as fractions and in volts.
- **Unused parts are dimmed**: a coefficient of zero dims its box and its wire to the Σ, so that the identity matrix reads as three straight paths, x to x′, y to y′, z to z′.
- **A note line** under the drawing names what the coefficients do now, one short clause each, only where they differ from the identity:
  - a rotation: "R11–R33 turn the picture about z by 30°" (when the 3 × 3 is a rotation within a tolerance);
  - *(build, after a manual check)* a rotation in 3D names its three turns, read back from the matrix as RXYZ builds it, Rz·Ry·Rx: "Turn z 27°, x 18°, y −36°", the dials' angles; only those not 0 (`turnAngles`, ARR-7). Until then it said only "Turn in 3D", which dials 1 and 2 left unexplained.
  - a skew: "R12 = 0.25: x gains a quarter of y: the picture leans";
  - SC: "SC = 0.5: half size"; D: "DX = −0.62: moved left"; PS: "PS: the picture scale, 3DPS".
  The rules are ours, written in a small function with tests (§8).
- **Clicking a box** opens the MDAC close-up (§5); *Back* returns.

### Out: the screen

- The live screen, as the Tube's inset draws it, at the pane's size.
- The point just transformed is a ring, the stroke to it brighter, the same marks as In, so a student can follow one corner of the A from In, through the drawing, to Out.

### Following one point (the link between the panes)

At 1/1,000 and slower, a thin line joins the ring in In to the X, Y and Z boxes, and the outputs x′, y′ to the ring in Out. *(build, after the first manual check)* The line from In fans out to all three codes, x, y and z, along a line over them, and x′, y′ and z′ gather on a bar into Out's ring: the point is all three. The lines are drawn over the panes, so that they leave the rings themselves. At real time the rings and lines are hidden (they would flicker); the panes show the whole picture and the drawing shows the coefficients only.

## 5. The MDAC close-up

- One MDAC, the one clicked, drawn after HT66 Fig. 3, Adage's own figure of its multiplying element (found 2026-12-05, which the line below foresaw): the input voltage along the top; the sign's branch from an inverter through R; value bit k through 2^k R, 2R to 2^14 R; each bit's switch closing its branch onto one summing line; an amplifier with R in its feedback, e_out = −N e_in. Each closed branch shows what it adds, and the line under the drawing adds them up.
- The figure draws four branches and "etc."; the close-up draws all fifteen bits the registers hold. Labeled: drawn after the 1966 figure, which FJCC68 cites for the array's MDACs; whether the AGT-30's were built just this way is not documented. M. Howard, who repaired them now and then, remembers them as fairly complex for the time, built on matched pairs of JFETs, more than a simple R-2R summing tree (MH26, 2026-12-08); how they were built has no bearing on what they compute, so the close-up keeps the 1966 figure and says so.
- *(build)* The figure says "1's complement for negative numbers", but its sum, −1 for the sign plus the value bits, comes one step (2⁻¹⁴) below the ones' complement value for a negative code. The close-up shows the figure's sum and says so when the sign is set; the simulator's array keeps the ones' complement value.
- *(build)* The amplifier inverts (−N e_in); the array's drawing shows the products with the formula's signs and leaves the inversions out, and the close-up says so.
- **Try it:** the bits can be clicked to flip them. This changes a copy shown in the close-up, never the machine's register: the view only looks, as the Processor tab does (U15). A *Reset to the register* link puts the copy back.
- The bit count: 15 bits, sign and 14, as the registers hold them. M. Howard remembers the converters as about 14 bits (MH26). With 2^14 R in its last branch, a 15-bit element of Fig. 3's kind needs resistors 16,384 to 1 apart, which is one more reason the AGT-30's may have differed.

## 6. Why hardware: the frame budget

A panel under the panes, folded by default (*Why hardware ▸*), with numbers only. *(build, after the manual checks)* It is part of Explain (ui-design.md U21), shown whole with it, hidden without it; the routine's source keeps a fold. There is no switch to make the processor do the array's work: the real machine had none (decided 2026-12-05).

| | The array | The processor alone |
|---|---|---|
| One point | 16 multiplications, 12 additions, under 4 µs, while the previous vector is drawn (FJCC68 p. 751); about 4.7 µs as M. Howard remembers it (MH26) | *measured* µs: our ADEPT routine on the simulated DPR-2 (below) |
| What limits a frame | the vector generator: 5–39 µs a vector; about 1,660 3D vectors of 3 inches at 40 frames a second (SRM5 AVG1) | the arithmetic: 25 ms a frame ÷ the time a point |
| Points in one 25 ms frame | about 1,660 (the vector generator's limit) | *measured* |

**How the processor's column is found.** We write the transformation as a DPR-2 programmer would have, in ADEPT, in `programs/` (with its source shown, like the others): the processor first combines PS, SC and R into one matrix and PS·D into one offset, once per transform, and then each point takes nine multiplications (MPYU, 4–10 µs each, SRM5 DPR3) and nine additions, with the loads and stores between. The routine is run on the simulated DPR-2, and its time per point, as the simulator charges it, is what the panel shows. A test keeps the number honest if the processor's timing changes. A rough count before measuring: on the order of 100–200 µs a point, which would leave room for about 125–250 points a frame, against the array's 1,660. The panel states that the routine is ours.

*(build)* `programs/XFORM.adept`, on the monitor's store (`ADEPT ("XFORM")!`), holds the registers of the letter A tilted by dial 0 and the A's thirteen points; `js/sim/xform.js` runs it on a DPR-2 and core of its own when the page starts, never the machine's, and the panel, under the drawing, shows its times: 231 µs a point and 493 µs to fold the matrix, so about 108 points a 25 ms frame. A row *Once a picture* was added for the folding. The panel also says that even at the manual's fastest multiply, 4 µs, nine take 36 µs. ARR-8 checks its results against the array's and keeps its time within the claim.

## 7. Time and motion

The time chip has the Tube's three speeds (V5), and *Step* is added.

- **Real time.** Points pass every few microseconds, far too fast to follow. The drawing holds the coefficients (which change at most once a sub-picture) and shows the voltages of the latest point, refreshed about ten times a second, with a line: "Real time: thousands of points a second."
- **1/1,000** (on entry, *build*: at 1/100,000 a dial routine run once a frame answers a dial only after half a minute, so a student turning one saw nothing happen). The picture builds up a stroke at a time in Out, a letter A in about 0.3 s; the drawing follows the points, updating with each.
- **1/100,000.** One point at a time. When a point enters, its codes light the X, Y and Z boxes, and the change spreads along the wires in four steps, PS·SC to X, Y, Z, to the R's, to the Σ's, to the outputs. *(build)* The four take 8 µs of machine time at most, 0.8 s on screen, or 80 % of the stroke if it is shorter, so that the next point never comes mid-ripple: four times the real settling (2 µs to 0.01 %, SRM5 GHA4), which at 1/100,000 left 50 ms a step, too quick to follow. Each wire's value eases from the old to the new. **The ripple is a teaching device, and the view says so:** in the real array every stage settles at once, continuously, the whole in about 2 µs; the four steps show the order in which the signal depends on what, not how the voltages moved.
- **Step ▸** pauses time and moves on to the next point through the array, as the Tube's time stops in slowed time between strokes. Holding it repeats. *(Review of v0.0.10, kept as built.)* The next point is the next conversion: under AMRMX and the lab's games each vector's endpoint goes through the array again, so a vector whose endpoint has the same values as the last, a rare zero-length vector, is a step of its own; the simulator's own programs share one input among the strokes from a point, which Step passes over. While paused, statements still type at the Teletype's pace (`js/app/runner.js`), so that a program chosen from the menu loads.
- Waits in which nothing passes through the array are skipped in slowed time, as in the Tube (V5).

## 8. What the simulator must provide

- **A record of each point through the array**, for both ways a picture is drawn: the simulator's DSPLY (which already keeps `inp` and `regs` with each stroke, `js/sim/dsply.js`) and the vector generator driven by a program, as AMRMX and NCSU's games do (`js/sim/avg1.js`, which does not yet). Each record: the machine time, the three input codes, the registers then (shared until they change, as DSPLY's are), the three outputs, draw or move.
- **The outputs of every box**, not only the rows': a function in `js/sim/array.js` that returns the voltages on every wire of Figure 9 for a point and a set of registers, and whose outputs equal `transform` exactly (tested).
- **Sub-pictures:** the records since the registers last changed, for In.
- **The coefficients' notes:** a small function from the registers to the note line's clauses (§4), with tests: the identity gives none; a rotation about z by 30° gives "turn … by 30°"; AMRMX's set gives the skew and the displacement.

## 9. Programs to show it with

- **The letter A, turned by a dial.** The letter A program gets a dial: dial 0 turns it about z, through a rotation item that reads the dial's word each frame, as the cube's viewer does (`RXYZ'IRL (DIALZ'DIR, …)` in `programs/CUBE.adept`, with the DIALS clock routine), so a student turns the dial and watches R11, R12, R21 and R22 change and the A tilt. DSPLY has no item that loads one register alone (PRM1 DSPLY p. 22), so a skew is not made this way.
- **The skew, from NCSU's own monitor.** Boot AMRMX and open the Array: its text goes through the array with R12 = 0.25, and leans (R22; FJCC68 Fig. 11 shows the same). In shows the upright character; Out, the leaning one.
- **3D and depth cueing:** QUBIC or the perspective cube, where z′ is not zero and the brightness follows it.
- **The cube turned by the dials,** for a full rotation matrix.

The program cards of the letter A and the cube mention the Array viewpoint in their *How to use it*.

## 10. Accessibility, messages, links

- Every text is a message key (U11). The drawing is SVG with a title and a description; each box is focusable, with its value as its accessible name, and Enter opens the close-up.
- The viewpoint is reachable from the menu and the rack's card without pointing into the 3D canvas (V7).
- `#view=array&program=letter-a` opens it with the A loaded.

## 11. Tests (acceptance)

(ARR-1 and ARR-2 were taken already, by the array's formula and RXYZ's order.)

- ARR-3: the signals from §8, wire by wire as Fig. 9 has them, reproduce `transform` exactly. *Built.*
- ARR-4: the counts: 9 + 7 multiplications besides PS, 12 summations (FJCC68 p. 751). *Built.*
- ARR-5: records are kept for DSPLY's strokes and for AVG1's, the registers shared until one changes. *Built.*
- ARR-6: Step pauses time and moves on to the next point, its stroke just begun. *Built.*
- ARR-7: the coefficients' notes (§8). *Built.*
- ARR-8: the processor routine's results equal the array's; nine multiplications a point; its time a point leaves a tenth of the array's points a frame or less. *Built.*
- ARR-9: the close-up's branches, resistors and sums as HT66 Fig. 3 has them; its bits change the copy, never the register. *Built.*
- A scene test that `#view=array` reaches the viewpoint, stops the 3D rendering, and *Back* returns to the Room.

## 12. Phases

1. **The live drawing** (§3, §4 without the notes, §7 at real time and 1/1,000, §8's records and wire voltages, the letter A's dial, §9). The view is usable from here.
2. **One point at a time** (1/100,000, *Step*, the settling), the notes, the links between the panes.
3. **The MDAC close-up** (§5).
4. **Why hardware** (§6, with the ADEPT routine and its test).
5. **The docs:** a U entry and the viewpoint table in ui-design.md; R entries for what is ours (the settling's shape, the ladder, the routine); the README's picture of it; the CHANGELOG.

Each phase is committed on the dev branch and can be shown before the next.

## 13. Open

- **Was NCSU's array wired as Fig. 9?** Held as a question for M. Howard ([../research/correspondence.md](../research/correspondence.md)), with the perspective divide he remembers. If NCSU's array divided by depth, the drawing gains a stage.
- **Hagan and Treiber, 1966:** found (HT66, Fig. 3); phase 3 follows it.
- **Drift** (R5): an estimate, on all seventeen MDACs since v0.0.9, off. It stays out of this view for now; a later "a year since calibration" control would show text losing its slant, as M. Howard saw, said to be ours.
- **The rack's front** is drawn closed (its card says so). The flight goes to it as it is.
