# What the simulator reconstructs

Every place where the documents stop and we chose. Each entry gives four things:
- what the sources say;
- what the simulator does;
- why;
- what would settle it.

The README lists a short form of each entry, and each program's card those it rests on (U14 in [../docs/ui-design.md](../docs/ui-design.md)).

Sources are cited by key ([../research/bibliography.md](../research/bibliography.md)). **Status:** draft for v0.0.1, 2026-11-09. Ids are permanent: an entry that is settled stays here, marked *settled*, with what settled it.

## The processor and its software

**R1. The DPR-2's instruction encodings.** *Settled* (v0.0.2).
- *Sources:* the processor's manual gives the layout, the registers' numbers, the special instructions' codes and what each does (DPR2SPI pp. 19–46; [../research/dpr2-manual.md](../research/dpr2-manual.md)); ADEPT71 p. 41 lists the same codes. The routines on the NCSU tapes that survive as both source and binary show the same layout and codes (MH25; [../research/dpr2-encodings.md](../research/dpr2-encodings.md)), and so do AMRMX on the system pack ([../research/amrmx.md](../research/amrmx.md)) and M. Howard's disassembly (MH26).
- *We:* follow the manual: the layout (the instruction mode in bits 0–1, the destination in 2–5, the source in 6–8, rotation, logic, 'X, 'I); the codes; AN as AR[0] set and LS as AR[15–29] not +0, so that −0 is both; the conditional transfers; AS adding the operand's lower half, its sign extended, to all of AR; 'F's operand being the instruction itself; indirect chains, with 'X incrementing each word before it is read; JPSR keeping the upper half of the word it writes.

  A word sent to IR is the next instruction, with no return, so a chain of them costs nothing more: LIFE runs its board as one chain of 16,384 (since v0.0.5; CPU-12).

  A store to memory with 'O sets the word to −0, all ones, whatever the source holds (since v0.0.5; CPU-13). The manual describes 'O as an OR with the destination (DPR2SPI pp. 21–22), and to registers it is one. But Adage's and NCSU's own sources use `ARMD'O` only to set a flag: "SET BUSY FLAG" in DISP2, where AR holds the flag itself and is not negative; "SET DISK FLAG", the instruction a disk interrupt runs in whatever program it finds; FORTRAN's "SET END OF LABEL BUFFER", whose buffer ends with a word written `-0`. AMRMX's statement reader starts its character count with `ARMD'O` and finds the statement only if the count is −0, and LIFE marks each frame drawn with `ARMD'O`, OR-ing in nothing it controls. Read as an OR, AMRMX answered every statement `?` and LIFE drew one frame; read so, both work, and AMRMX's banner prints its numbers with their leading zeros suppressed, as its code intends ([../research/amrmx.md](../research/amrmx.md)). What a store with 'A does is still the manual's AND: no code on the pack tells it from a plain store.

  A special instruction's bits 2–5, a transfer's destination, are ignored except where they mean something: the conditional transfers send their word there, and destinations 15–17 select the arithmetic unit's operations, as the manual's codes for MPYU to ERAR show (since v0.0.7; CPU-15). The manual lists every other special instruction with the field clear, and the simulator took any other value as no instruction. But NCSU's linking loader stores each symbol as `JPSR` to its address with destination 01 (`0102 0xxxxx`), and QUBIC's FORTRAN I/O library calls its device routines by executing such words; read so, QUBIC runs ([../research/amrmx.md](../research/amrmx.md)). The arithmetic unit's multiply and divide take 'N in bits 11–12, as a transfer does, the operand complemented: QUBIC's and BROSE's rotations compute `B·S − A·C` with `MPYL'N` (15434), which the manual's list lacks.

  Until v0.0.1 the layout and codes were ours. v0.0.2 first took them from the tapes, then from the manual: SKAN and SKLS are not DPR-2 instructions, and OPTY (00160) and OPTI (00460) had codes of ours that were wrong. Our programs' sources changed where the semantics did: 'X increments before the read, 'F gives the whole instruction, and −0 counts for LS.

**R2. DSPLY is JavaScript.**
- *Sources:* DSPLY was a DPR-2 program, defined item by item (DSPLY pp. 7–41); its code has not been found.
- *We:* interpret the format in JavaScript, and charge the documented processor time where it is documented. The estimates are: 12 µs a MOVE or DRAW item, 8 µs to dispatch any item, 3 µs an array register, 64 µs to save or restore a transform. With these, the documented vector counts per frame come out right.
- *Settled by:* a DSPLY listing.
- *Since v0.0.1:* no DSPLY is among the files cataloged on the NCSU tapes. DISP2, the AGT-10's display routine (1971), survives as source and binary, and the pack's system area has no DSPLY either. AMRMX's handler that puts text on the screen drives AVG1 from the DPR-2 through destinations 05, 06, 07 and 10 and the vector interrupts, as DSPLY would ([../research/ncsu-tapes.md](../research/ncsu-tapes.md), [../research/amrmx.md](../research/amrmx.md)).

**R3. Gaps in the image format.**
- *Sources:* the command word, opcodes, data types and address modes are documented to the bit (DSPLY pp. 12–41).
- *We chose three things:*
  - a word in an indirect chain marks itself with address mode I in its bits 12–14;
  - the structured mode's second word is an address with its own mode;
  - a 2D table's end-of-list word is itself a vector.
- *Settled by:* a DSPLY listing, or an image dump.

**R4. The programs are ours.**
- *Sources:* when v0.0.1 was written, we knew of no complete AGT program surviving in public. Volume I gives calling sequences and fragments only. Tapes from NCSU's AGT-30 were last reported unread (CCT20).
- *We:* every v0.0.1 program does a job the manuals describe, written the way the manuals write. Each program's card says what is ours:
  - the letter's proportions;
  - the tunnel's grid and proportions;
  - the house, the town, and the random lines;
  - the game, after D. Ogden's at NCSU (NCSU).
  
  RVCD (reading a dial) is Adage's routine name, with our code and calling sequence. RANDN, which ends Fig. 12's picture after NLINES lines, is ours.
- *Settled by:* the tapes, or any listing.
- *Since v0.0.1:* NCSU's programs survive: games as core images, more on a system pack, and the display part of 3-D tic-tac-toe as source (MH25; [../research/ncsu-tapes.md](../research/ncsu-tapes.md)). The v0.0.1 programs were written before we knew of them.

**R5. The array's analog error.**
- *Sources:* 15-bit inputs; settling to 0.01 % in 2 µs (SRM5 GHA4); "about once a year it had to be re-calibrated" (CCT20).
- *We:* quantize to 15 bits. Drift is modeled as a gain error of up to ± 1.2 % per multiplier and an offset of up to ± 0.4 % per row after a year, but it is not shown in v0.0.1.
- *Settled by:* calibration records, or the memories of people who did the calibration.

**R6. The EAU's product.** *Settled* (v0.0.2).
- *Sources:* the instructions and their times (SRM5 DPR3 p. 5); their results, with worked examples (DPR2SPI pp. 43–46).
- *We:* as the manual: a product of two 15-bit fractions in AR[0–28], AR[29] repeating its sign; a quotient in AR[15–29] and the remainder, in absolute value, in AR[0–14]. Five of the manual's examples are checked to the bit (CPU-9; [../research/dpr2-manual.md](../research/dpr2-manual.md)).
- *Until v0.0.2:* the product was the 30-bit integer product, and the quotient AR's whole value over the divisor.
- *Since v0.0.5:* ARLS shifts as NORM does (DPR2SPI p. 46, which describes NORM's shift only): each place moves all 30 bits left, a bit passing into AR[0], and AR[29] takes the sign of the moment. AMRMX's display handler packs a character into AR[0–6] with `ARLS 23`; until v0.0.5 ARLS kept the sign and dropped that bit, and the screen's letters lost theirs.

**R7. Reading a dial.** *Mostly settled* (v0.0.2).
- *Sources:* on the AGT/30, selecting a multiplexer channel starts an analog-to-digital conversion, and CNVT starts one too (DPR2SPI p. 41); GDD1, destination 07, selects the array's input, and ADC5 converts it to S5[15–29], its overflow on sense line 29; the six dials are channel 1 of the inputs (DPR2BD; [../research/dpr2-block-diagram.md](../research/dpr2-block-diagram.md)).
- *We:* do so: RVCD sends the dial's number to destination 07 and reads S5. Ours: which bits of GDD1's word choose the input (we take the low four as its number; the programs on NCSU's pack select it otherwise, through D07's register 01, one bit a channel, which the simulator also takes, R22); the conversion is done at once; the function switches in S5's upper half share bit 15 with the converter's sign.
- *Until v0.0.2:* the AGT/5's way (SRM5 GHA4): the dial compared with the array's X register, sense line 24, by successive approximation.
- *Settled by:* GDD1's documentation (the DPR2 Subsystem Programming Specification).

**R8. ADEPT.** *Mostly settled* (v0.0.2).
- *Sources:* the manual (ADEPT, Revision G); the NCSU sources and their binaries (MH25).
- *We implement:* what the manual describes for programs: statements, tags, comments, radix, decimal points, `+ − & * / //`, a space between terms as `+`, `!H !K !B` (rotations), `.`, `$` externals, LOC, OCTAL, DECIMAL, TEXT, STRING, ASCII, ENTRY, TITLE, EXPUNGE, ABSOLUTE, TERMINATE, `=`; string substitution: macros (MACRO, MACRO1, MACRO2, `"…"`, `\`, `%`), REPEAT, IREPEAT, IFZERO, IFNEGATIVE, IFPASS1, IFSAME, ELSE, ENDC, STOP; TYPEOUT, TYPEOCT, TYPEDEC; LINKAGE, from the NCSU sources; the DPR-2 mnemonics, and the display codes. The NCSU routines assemble to their binaries' words, all 34 of them ([../research/dpr2-encodings.md](../research/dpr2-encodings.md)).
- *We do not implement:* action operators (DEFINE), COMMON, TYPEIN, the `#` operators, relocatable output (externals resolve from the monitor's symbols, or are chained as a binary holds them, for the check).
- *Our own syntax:* how a display item's arguments are written (`DRAW (Z, X, Y)`); `'DIR` on an IRL argument; fractions written with a point (`.5`) and angles in degrees (`30DEG`).
- *Since v0.0.1:* TEXT fills only the words it needs, as the manual says; an image's two-word name is written `TEXT /A/; 0` where it is short.

**R9. What AMOS types.**
- *Sources:* the statements (DSPLY pp. 7–11; AMRMX); a later revision of the monitor's manual, with its messages (AMRMX71 pp. 11–13).
- *We:* type only echoes, results, `?` and `*`, with no prompt. At start the monitor asks the date, `MO/DA/YR = `, in the words AMRMX on the NCSU pack uses ([../research/amrmx.md](../research/amrmx.md)), and the simulator answers it with today's date at once, so that a new reader never waits on it. From AMRMX71 (since v0.0.2): `V!` (its version number, 5, is ours), `CORE!` and `CORE(ARG)!`, `DEC!` and `OCT!`, `MARK!` and `RLSE`, `*` for an argument that does not evaluate, and `?` for a symbol DELETE cannot find or bounds out of order. OPEN and LIST type a cell as AMRMX pp. 8–9 describe (its address in octal, a colon, its contents in the current MODE); the MODE at start is O, octal, our choice. RESET! returns core, the symbols, DSPLY's settings and the CLOCK chain to their state at start, which is how we read "logically equivalent to that immediately after loading the Monitor" (AMRMX p. 11).
- *The Teletype:* the real OPTY strobes BR[22] out to the Teletype a bit at a time, and the monitor takes the keyboard's bits from S4[14] under interrupts (DPR2SPI p. 43). Ours types a whole character from AR[24–29] and skips when the Teletype takes it, and the monitor reads the keyboard directly.
- *Settled by:* anyone who used the monitor; the DPR2 Subsystem Programming Specification for the Teletype's timing.

**R10. Interrupts.**
- *Sources:* the priority interrupt system (SRM5 DPR3 pp. 7–9).
- *We:* run PULSE 1 as the hardware did. The light pen, the Teletype and the frame clock are served by the simulator directly. (In v0.0.1 PULSE 1 is on the strip and the desk and goes down when pressed, but requests no interrupt: no program of v0.0.1 uses it, and the status line says so.)
- *Since v0.0.5:* PULSE 1, on the console and on the operator's panel, requests channel 1 with the PRI switches' instruction (R21).
- *Since v0.0.1:* the AGT-30's fifteen channels are known (PULSE 1 is 1, the Teletype 5, the frame clock 8, the light pen 10, AVG1 11; DPR2BD; MHN), and so are the pivots the software uses (77755 the frame clock, 77760 the light pen, 77776 PULSE 1, 77771 AR overflow; [../research/ncsu-tapes.md](../research/ncsu-tapes.md)). Not yet applied to the devices. Since v0.0.2 PINT requests channel 14, which executes `JPSR'I PIPVT` (DPR2SPI p. 40); since v0.0.5 the pivot is at 77743, where AMRMX on NCSU's pack keeps it (until then ours, 77770), and a Jump Subroutine service ends at its first Jump Indirect only, as AMRMX needs, not also at a successful conditional jump as the Model 5 manual says ([../research/amrmx.md](../research/amrmx.md)).

**R11. The pen-hit table and PENHT.**
- *Sources:* DSPLY keeps "a circular table with 16 entries" of pen hits, and PENHT reads it (DSPLY p. 30).
- *We:* chose the table's layout: a count of hits, then two words per entry, at 77600 octal, named PHT. PENHT's code is ours.

**R12. Dash mode's spacing.**
- *Sources:* the mode is documented (DSPLY p. 28).
- *We:* draw about ten dashes an inch.

**R13. JavaScript stand-ins for two subroutines.**
- *Sources:* DSPLY's JSR item calls machine code.
- *We:* TUNSUB, which recomputes the tunnel's perspective for the viewer's place every frame (the array cannot divide), is JavaScript, charged an estimated 30 µs a point.

**R14. The phosphor.**
- *Sources:* the GDS1's phosphor is not documented (SRM5 GDS1). M. Howard remembers NCSU's as "P7 or P30": a cool white that decays towards green, with a very long afterglow; text was hard to read beyond five or six lines, and the room was darkened to watch it (MH26).
- *We:* a P7-like phosphor in two parts. A cool white flash fades in τ = 0.1 ms; the face shows what an eye sums of it over about 33 ms, a whole number of frame periods when the picture refreshes at least that often. A yellow-green afterglow fades in τ = 150 ms, a third as bright as the flash under a steady picture, so a moving picture leaves a trail. The times and colors are ours. To 0.0.5 the default was a green, medium-short, P31-like phosphor (τ = 1.5 ms), the usual choice for refreshed stroke displays; it and a P4-like white can still be chosen with `?phosphor=` (a developer option; [../docs/development.md](../docs/development.md)).
- *Settled by:* anyone who saw the scope lit; M. Howard's judgment of the two side by side (asked).

**R15. Core at start.**
- *We:*
  - The paper's pictures, DIALS, RVCD and the monitor's routines are in core when the terminal starts, as if loaded from disk.
  - The simulated machine has 32K words, as NCSU's had after its upgrade (NCSU); the standard AGT-30 had 8K (BRO69).
  - User programs are assembled after the pictures, from 40000 octal; the resident routines are at 60000, the monitor's work area at 67700.
- *Since v0.0.1:* the real monitor sits higher: AMLD0 enters it at 73400, its resident part starts at 74000, and the disk's pivots are 77720–77726 (MH25, MH26). Not yet applied.

## The installation in 3D

**R16. Sizes.**
- *Sources:* the scope's picture is documented twice, 12 × 12 in. Adage's 1968 brochure, for every model: "The scope display area measures 12 x 12 inches. Pictures are bright and clear, with resolution better than 100 lines per inch" (BRO68), beside its "1000 ten-inch lines". The Model 5 manual gives the same for GDS1 (SRM5), the scope DPR2BD also names for the DPR-2's systems. Photographs of AGTs at Adage's plant (GCA) show lines piled against the straight edges of a square drawn inside darker glass, and the lit glass about 70 % of the cabinet's front, some 370 mm.
- *We:* measured the scope's cabinet from photographs of NCSU's (NCSU) and checked it against Adage's brochures (BRO68, BRO69): 545 × 635 × 870 mm, ± 6 %. The face's curvature (radius 1 m) and the tube inside (640 mm long) are typical of a 21-inch tube of the period. The desk follows the 1969 brochure's photograph. The racks, the tape drives and the disk drives are estimates from NCSU's photographs and the common sizes of the period. Each part's card gives its confidence.
  - *Checked on 2026-11-29:* M. Howard remembers NCSU's picture as about 15 × 15 in (MH26); that is the glass, about 14.5 in across, and the picture drawn on it was the brochure's 12 × 12. AMRMX's screen console fits it edge to edge: its text starts 6.00 in left of the center, at the edge, and its prompt line's lowest stroke falls 0.03 in below the foot, within the error of our analog scale (10 in at full scale, and the picture scale AMRMX sets in register 20). The 21-inch tube is our estimate from the cabinet, not a source. For a day v0.0.7's work showed 14 × 14; it was taken back on this evidence. The page shows 0.4 in of dark glass round the face (ours), so that line, and the first letter of each line at the left edge, are not clipped by the page's rounded corners.

**R17. The Teletype.**
- *Sources:* Adage's 1969 brochure lists an ASR-33 as the AGT-30's standard Teletype (BRO69). The Model 5 manual shows the heavy-duty ASR-35 (SRM5 DPR3 Figure 3), and M. Howard remembers AGTs using the ASR-35, rarely the ASR-33 (MH26). The ASR-35's overall size is documented: 38.5 in high, 40 in wide and 24 in deep, without the paper (TTY35). The two models print alike: 72 columns, 10 characters a second, upper case.
- *We:* show an ASR-35 at its documented size, its shape and the places of its parts measured on photographs of a Model 35 ASR from the front and the side (TTY35P): a console desk on two sled feet, the body overhanging the cabinet, its top sloping to the front edge; the tape tray and reader at the left, the printer's cover with the punch's window, the dome over the paper, the keyboard in the deck. The photographs were used as references only; none is in the repository. *(v0.0.5.)*
- *Also kept:* the ASR-33 on its stand, shown until v0.0.5, its parts' proportions measured from a third-party 3D model used only as a reference (Comugi's "Teletype ASR-33 (USA:1963)" in 3D Warehouse), scaled to its documented size (ASR33). A part's `model` in `params/terminal.json` chooses which is built, so either can be shown, or taken for another project.

**R18. The console's devices.**
- *Sources:* six dials (SRM5 VCD1); sixteen function keys and PULSE 1 (SRM5 FNS1); two foot pedals that act as function keys (SRM5 FNS1); a joystick (BRO69).
- *We:* read their boxes' shapes and places from NCSU's photographs. The pedals, never photographed, are drawn as the industrial foot switches of the period (confidence `design`).
- *Since v0.0.5:* the keys and pedals reach S5 as Adage's switch routines read them (FSRR, FPBS, the tripp library, MH25): with IC bit 9 set, FNS 1–15 at bits 0–14; with it clear, pedal 2, pedal 1 and FNS 16 at bits 12, 13 and 14. The strip has the two pedals, since v0.0.7 in a group of their own, PULSE 1 alone on its row above the keys as M. Howard recalls it (MH26) ([../research/amrmx.md](../research/amrmx.md)). Until then the simulator put the sixteen keys on S5 by number, so the sixteenth key and the pedals could not be read.
- *Since v0.0.7:* the console keyboard, ANK2, one of up to four on GAI1 and on channel 6 (DPR2BD), is modeled for AMRMX: a key's 7-bit code in S5's bits 1–7 with IC bit 9 clear, as ANKRR reads it (the tripp library, MH25), and a request on channel 6 through the pivot at 77742 once AMRMX sets IC bit 15. AMRMX is booted with BR bit 14 set, keyboard 1, so that it reads statements there and shows them at the foot of the screen, as M. Howard remembers (MH26); its answers stay on the Teletype ([../research/amrmx.md](../research/amrmx.md)). Ours: a key held 20 ms, and 60 ms from one key to the next, when typed ahead; the keys typed on the Screen viewpoint, or by the Programs menu, are the keyboard's. The keyboard is not yet shown in 3D.

**R19. The cables** are a diagram of the documented signal paths: one tube per link, routed on the floor, colored blue for digital words and orange for analog voltages. They are not the real cabling, which is undocumented. They glow with their traffic, a view the real AGT never had.

**R20. The cutaway and the beam.** The Tube viewpoint hides the cabinet's side, top and back. The beam is drawn straight from the yoke's deflection center to the spot, only while it draws: blanked, for a move or between frames, no electrons flow, and none is drawn; the Tube's note says which. A real beam is invisible and curves through the field. Both are views the real AGT never had.

**R21. The operator's control panel.**
- *Sources:* the panel's controls and what each does (SRM5 DPR3 pp. 12–14; figure 7 of [../docs/agt30-overview.md](../docs/agt30-overview.md)); the PRI switches' usual setting, 24000 77776, `MDIR 77776`, and PULSE 1 returning to the monitor (MH26).
- *We:* the panel works on the simulated machine, in the Panel tab and on the processor rack in 3D. Since this version's monitor is JavaScript, not code in core, what "the processor runs" means is the display's frames, the CLOCK chain, a foreground program, and the monitor answering the Teletype:
  - **HALT** stops all of them: no frame is drawn, so the picture fades; characters typed wait until **RUN**. **RUN** goes on from the next tick, without catching up the frames missed. **PAUSE** is HALT that still serves PULSE 1.
  - **STEP** obeys one instruction of a foreground program, or a waiting PULSE 1. **CYCLE**, one machine cycle, is the same here: the simulator works at instruction level.
  - **PULSE 1**'s pivot, 77776, holds `JUMP 67775`, a trap where the processor stops and the monitor takes over: the program stops and the display halts, as AMRMX's HALT! does to the display. Another instruction on the switches is obeyed as it is (`MDBR X` shows a word in BR, `BRMD X` stores BR's buttons); one that jumps while no program runs starts one there.
  - BR's buttons only set their bits, and RESET BR clears all 30, as the manual has it (SRM5 DPR3 p. 12); a word is entered more easily on the PRI switches, which toggle, and loaded with PULSE 1 (`MDBR` and an address). PULSE 1 pressed while its lamp is lit withdraws the request (p. 13).
  - **RESET** clears AR, BR, IC, ER, LC and the interrupts, stops the program and the display, and halts; **RUN** then goes back to the monitor. **OFF** takes both buttons within two seconds; **ON** powers up in HALT with core kept.
  - **BTSP** sets PAUSE and IC bit 28, but no bootstrap tape is fitted yet. **TE** never lights, since the Teletype is served at once. The selector's **HUB 1** and **HUB 2** have nothing connected.
  - Both the Panel tab and the panel on the processor rack in 3D are drawn from one layout measured on the manual's photograph of the panel (SRM5 DPR3 Figure 4): its 2.9 : 1 proportions, a table of five columns in three rows, and the right-hand column. On the rack the panel's center is at 1.26 m, chest height for a standing operator, so every control is in reach and the lamps are read without looking up; where it sat on the real rack is not documented. In 3D each PRI switch is a lever, a short block, then a body tapering to its tip, narrower and thinner, standing straight out for 1 and pressed down 45 degrees for 0, as the photograph shows the usual setting; its controls take clicks in the Panel viewpoint only, where a click or a quick run of clicks on the panel never selects the rack, and the rack's double-click reframes the panel.
- *Since v0.0.5:* with AMRMX booted from the pack (U19), the panel acts on the real monitor: RUN, HALT and STEP on its processor, PULSE 1 through its own pivot, BTSP and RUN boot it again (R24). The trap above is for the simulator's own monitor only.
- *Settled by:* AMRMX booted from the pack, for the real monitor; for the simulator's own, nothing: it is ours.

## The processor's subsystems

**R22. AVG1 and the array at register level.**
- *Sources:* AVG1 takes its flags from D05[14, 29], its command from D06[0–14], its mode and enable from D10[0–13], and raises channels 8, 10 and 11; GDD1 is loaded from D07 under IC bit 10 (DPR2BD). Scopes A–D are unblanked by D10 bits 6–9 (SRM5 GDS1). DISP2 names the pivots (77755 the display clock, 77756 end of vector, 77757 end of list), turns AVG1 on with D10 bits 0, 1 and 6, the display clock with bit 5, and starts a list by putting `MD05` and its address in 77756 (MH25). AMRMX's display handler and LIFE load the array through D07 with IC bit 10 clear, a register's number in the upper half and its value in the lower ([../research/amrmx.md](../research/amrmx.md)). QUBIC's display package, GRAFX, sets D10 bit 2 and sends its lists as pairs, D06 then D05, through 77756 used as a pointer (`MD06'X'I 77756`, `MDXY'X'I 77756`); its dials turn the board through the run of sixteen words it loads from 03.
- *We:* model AVG1 and the array as the DPR-2 sees them (`js/sim/avg1.js`), for programs that drive the display themselves, as AMRMX does; the simulator's DSPLY still draws through the array directly (R2). A word to D05 is a vector: X in bits 0–13, end of list in 14, Y in 15–28, draw in 29, the layout of DSPLY's tables; it goes through the array to the beam and takes as long as R16's vector times. At its end AVG1 requests channel 11 with `MDIR'X 77756`, which steps the pivot and executes it, sending the next word; after a word with the end-of-list flag, with `JPSR'I 77757`. The display clock interrupts on channel 8 through 77755, 120 times a second, while D10 bit 5 is set.
  - Ours: the instruction AVG1 supplies at a vector's end. AMRMX's characters need it to be the pivot itself, executed after the step: some lists are rotated ('K in the pivot), and every word must be.
  - Ours: the array's register numbers. *Since v0.0.7* the matrix is read from what QUBIC's dials do to its run of 03–22, a quarter turn of each: about x, 07, 10, 11 and 12 change; about y, 06, 10, 13 and 14; about z, 03, 04, 06 and 07. So 06, 07 and 10 are the diagonal R11, R22 and R33; 03 and 04 R12 and R21; 11 and 12 R23 and R32; 13 and 14 R13 and R31 (which of each pair is which, a transpose, is ours). Dial 3 sets 05, SC, the board's size. 15, 16 and 17 are DX, DY and DZ, signed (Space War's ships and star stand symmetric about the center, AMRMX's text starts at the left edge at −0.62); 20 is PS; 01 the converter's input selector, one bit a channel, which starts a conversion (LIFE reads its speed dial so, QUBIC and BROSE the six dials). D06's lower half is z: LIFE sets it to −0.5 and 11 and 13 to 1.0, and so moves its 0–127 board, at 0 to +1.0 in DX and DY, to the center. 21 and 22 are kept but change nothing. AMRMX sets 03, R12, to 0.25 for its characters: they lean, as M. Howard remembers them (MH26). Until v0.0.6, 11 and 13 were taken as R13 and R23, and 03, 04, 12 and 14 changed nothing.
  - Ours: the upper half of a D07 word names its register in its low five bits; 100 resets the array to the identity first; 200 starts a run, in which the following words load this register and the next ones from their lower halves, whatever their upper halves hold, until the program writes IC or another of AVG1's registers, the run passes 22, or a word starts a run again: 200 and nothing above 377 in its upper half (AVG-4, AVG-5, AVG-6). QUBIC loads 03–22 so in sixteen words, whose upper halves keep its products' low bits (one in 540 could pass for a new run while the dials turn: a rare flicker, if the hardware did otherwise); LIFE loads each cell's 15 and 16, one run after another; AMRMX loads 06 and 07, then writes IC. Until v0.0.6 a word naming a register ended a run, which cut QUBIC's matrix short.
  - Ours: the three-dimensional mode, from what QUBIC's GRAFX does (*since v0.0.7*, AVG-7). With D10 bit 2 set, D06's upper half is a command: 0100 move, 0200 draw; D05 takes x and y as whole 15-bit halves, AVG1's flags in bits 14 and 29 being their lowest bits. AVG1 asks for each word on channel 11: after a vector, `MD06'X'I 77756`, the next command; after a command that moves or draws, `MDXY'X'I 77756`, its x and y. A command that neither moves nor draws ends the list, and AVG1 calls `JPSR'I 77757`; a word the program sends itself answers AVG1's request for it. QUBIC's frame sends a move to the center and then the word 1, which ends the list and calls its drawing routine; its board's lists end with such a word.
  - Ours: a word sent to D05 while a vector is drawn waits for it to end; D06's lower half is the array's z, and outside the three-dimensional mode its command is kept and does nothing; the light pen (channel 10) is not yet modeled.
- *Settled by:* AVG1's and GHA2's documentation (the DPR2 Subsystem Programming Specification), or the font of AMRMX drawn right with another reading.

**R23. The Teletype's line at bit level.**
- *Sources:* OPTY strobes BR[22] for serial output; input comes through S4[14] and interrupts (DPR2SPI p. 43); the Teletype is channel 5 (DPR2BD). AMRMX's routines send and take a character a bit at a time, one interrupt a bit: the first seven through 77750, the eighth through 77751, a bit clock run by IC bit 29, reception enabled by IC bits 28 and 29 ([../research/amrmx.md](../research/amrmx.md)).
- *We:* model the line so (`js/sim/ttyline.js`), for AMRMX; the simulator's own monitor still types a whole character on OPTY (R9). Ours: 110 baud, so a character of eleven bits (start, eight data, two stop) takes 100 ms, the ten a second of SRM5 DPR3 p. 11; with bit 28 set, the clock waits for a character's start bit and ticks in the middle of each data bit; the line idles at 1; the keyboard sends the eighth bit as 1; the Teletype is set to half duplex, printing its own keys, since AMRMX does not echo them; *since v0.0.7* each key prints as it starts down the line, so keys typed ahead print after the prompt they answer.
- *Settled by:* the DPR2 Subsystem Programming Specification, which the manual cites for the Teletype's timing.

**R24. The disk and the bootstrap.**
- *Sources:* AMLD0, NCSU's monitor loader (source and binary, MH25): it drives the disk through 77720–77727 and IC bit 5, with the ready line on S4 bit 5, reads the resident monitor from cylinders 2 and 3 of the pack into 73400–77677, and enters it at 73400. AMRMX's disk driver on the pack uses the same words, and the overlays it reads at start show how a sector is addressed ([../research/amrmx.md](../research/amrmx.md)). M. Howard's dump of the pack (MH25, `howard.disk`), and his image of the games tape (`games.tape`), copied unchanged into `packs/` ([../packs/NOTICE](../packs/NOTICE)).
- *We:* model DMS2 as AMRMX drives it (`js/sim/dms2.js`): seek home, seek by a number of cylinders either way, read a count of words from a sector counted from the start of the pack, each ending on channel 3 through its pivot. The bootstrap (`js/sim/bare.js`) is ours: it does what AMLD0 does, loading the two cylinders and entering the monitor with BR as the operator's buttons left it; AMLD0's code is not copied. Ours: the times (a seek 15 ms, home 20 ms, a transfer 2 ms and 20 µs a word); 04000 and 05000 both write (the driver checks a protect bit before them and names its errors 4 and 5 after them), and 07000, taken as a check of what was written, finds no fault. Writes change this session's copy of the pack only.
  - A program's core image is loaded from its DUMP file by our own code too, LIFE and Space War from the Programs menu (U19), since AMRMX's statement for a DUMP file is not yet found (its START loads relocatable files only): the records but the descriptor, the program entered at the word after its entry word, which is given the return to the monitor ([../research/amrmx.md](../research/amrmx.md)).
  - *Since v0.0.7* a game the loader enters (LIFE, Space War, QUBIC) is entered once AMRMX has the date and waits at its prompt, as an operator would have started it, and the bootstrap clears core first. Until then the game was entered while AMRMX was still starting, before it set PULSE 1's pivot to its abort routine (`JPSR 74000`): PULSE 1 then jumped into whatever the pack had left there and stopped the machine. The bootstrap's clearing of core is ours; it was taken at first for the cure of a second fault, AMRMX's silence after PULSE 1, whose cause is in the next note, and is kept so that nothing the simulator's own programs left in core lies under NCSU's.
  - *Since v0.0.7* the loader also writes a restored game's records that fall in AMRMX's first overlay area (71252–72523) into the pack's sector 150, in this session's copy: the area holds the program's symbol table from 71422, and AMRMX keeps the table in that sector while overlays use the area and reads it back to look up a statement. With the table in core only, AMRMX read the table of the program loaded when the pack was dumped, walked past its end after QUBIC and Space War, and called its own statement instead of answering. Which sector AMRMX's own load writes is read from the pack's use of it, not from the loader's code, which is not on the surviving part of the pack ([../research/amrmx.md](../research/amrmx.md)).
  - *Since v0.0.7* every game from the Programs menu starts from a freshly booted AMRMX, as an operator would reboot after a game that does not return to the monitor: Space War overwrites AMRMX's Teletype and PINT pivots, and a FORTRAN program loaded after it, QUBIC, could not print.
  - *Since v0.0.7* BROSE, a FORTRAN subroutine of three arguments, is restored the same way from the games tape, whose copy is whole (the pack's is cut short), each tape record going where its header says. It is not entered: the dump carries the loader's symbol table, and AMRMX calls BROSE by name when the statement is typed, `BROSE(7,500,3)!`, its arguments after the call, as the 1971 manual says of any name it does not know. The simulator types the date and that statement on the Teletype as an operator would, and restores the dump only once AMRMX has the date, as the statement starts: restored earlier, AMRMX's own start overwrites the monitor state the dump carries, and BROSE pauses with nothing on the screen. The date's year, 76, and the statement are ours.
- *Settled by:* DMS2's documentation, or AMLD0 run on the simulator from a tape image.
