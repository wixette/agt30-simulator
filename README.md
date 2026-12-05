# AGT-30 Simulator

[![Tests](https://github.com/wixette/agt30-simulator/actions/workflows/test.yml/badge.svg)](https://github.com/wixette/agt30-simulator/actions/workflows/test.yml)

The Adage Graphics Terminal, model 30 (1968), in your browser: a 30-bit processor that walked a structured picture every frame, a hybrid analog array that turned it in three dimensions in under 4 microseconds a point, and a refreshed vector CRT, with its console and its Teletype.

> **A pre-release (v0.0.8).** The simulator is still changing. Its links (`#view=…&program=…`) may change before 1.0.0, and where the documents stop it reconstructs, as listed below. New in v0.0.8, after M. Howard's reply: NCSU's disk drive rebuilt from photographs of it and of the same drive in ICL's 1901A, its two packs on one shaft, the heads' plate and seek motor (Look closer opens it) and its controls, its seeks as slow as the period's; the console keyboard sunk into the desk, as at NCSU ([CHANGELOG.md](CHANGELOG.md)).

**[▶ Try it online](https://wixette.github.io/agt30-simulator/)**: nothing to install. Made for a desktop browser (recent Chrome, Edge, Safari or Firefox), and it works on a phone too.

![The Room: the AGT-30 installation in 3D, a tunnel of squares on the scope, the console keyboard, dials and function keys on the desk, the Teletype at its left, the racks, the two tape drives and the disk drive behind, and the session on the Teletype's paper](./images/readme/room.jpg)

<table>
<tr>
<td width="50%"><b>The Screen</b>: the picture close up, here NCSU's QUBIC in play, 4 × 4 × 4 tic-tac-toe drawn in three dimensions.<br><img src="./images/readme/screen.jpg" alt="The Screen viewpoint: QUBIC's 4 x 4 x 4 board in the white phosphor filling the screen, four levels seen from a little above, an X in a corner of the bottom level and an O in the far corner of the top one, the axes marked X, Y and Z"></td>
<td width="50%"><b>The Tube</b>: the scope cut open, time slowed 100,000 times, the beam drawing the letter A, with its X, Y and Z signals below.<br><img src="./images/readme/tube.jpg" alt="The Tube viewpoint: the scope's cabinet cut away, the electron gun, the yoke and the beam reaching the face, where the letter A is being drawn; the deflection and intensity traces below; the live screen in the corner"></td>
</tr>
<tr>
<td width="50%"><b>The Console</b>: the operator's seat, the scope, the dial box, the function keys, the keyboard, the light pen and the joystick, here a cube turned by the dials.<br><img src="./images/readme/console.jpg" alt="The Console viewpoint: the scope under its ADAGE GRAPHICS TERMINAL nameplate showing a wire-frame cube, the dial box and the function-key box at its left, the keyboard before it, the light pen and the joystick at its right, the racks and tape drives behind"></td>
<td width="50%"><b>The Panel</b>: the processor's control panel, its lamps live, with the Processor tab below: NCSU's LIFE running, each cell of its board an instruction.<br><img src="./images/readme/panel.jpg" alt="The Panel viewpoint: the operator's control panel with the BR lamps lit and RUN on; below, the Processor tab with the registers and the listing following the program, rows of MDIR instructions that are LIFE's cells"></td>
</tr>
</table>

**The Array** *(v0.0.9)*: the AGT's analog matrix multiplier drawn as Adage's 1968 paper wires it, live: the letter A's points going in at the left, every coefficient and signal of the point now in the array in the middle, the screen at the right, the same corner ringed in both. A dial has turned the A by 27°, and the drawing shows how.

![The Array viewpoint: at the left, the upright letter A as the program stores it, one corner ringed; in the middle, the array of sixteen multiplying DACs in rows and columns with their coefficients and the signals on their wires, R11 and R22 at 0.891, R12 at -0.454 and R21 at 0.454, summing amplifiers giving x', y' and z'; under it a note saying the coefficients turn the picture by 27 degrees; at the right, the screen with the A turned, the same corner ringed](./images/readme/array.jpg)

## Quick start

1. **Choose a program** from **Programs** in the top bar, for example *A cube turned by the dials*. The simulator types its statements on the Teletype, as an operator would have, and the picture appears on the scope.
2. **Play with it:** turn the dials in the console strip under the picture (drag one round, or click its small arrows). Each program's card, in the **Program** tab below, says what to try.
3. **Look closer:** the menu at the top left of the picture changes the viewpoint (Room, Console, Screen, Tube). Click any part of the installation for its card.
4. **Run NCSU's own software:** at the top of the Programs menu, the lab's monitor **AMRMX**, typed to on the console keyboard as the lab did or on the Teletype, and **LIFE**, **Space War**, **QUBIC** (4 × 4 × 4 tic-tac-toe) and **BROSE** (rose curves), run unchanged under it from the lab's 1976 system pack and games tape, which M. Howard recovered. Their cards give the keys.
5. **Start again:** **Unload** on the program's card, or at the top of the Programs menu, takes the program out and reboots the terminal; **Reboot** in the top bar does the same at any time.

## The machine in a few minutes

The AGT-30 was a graphics terminal made by Adage, Inc. of Boston in 1968: a room of equipment for drawing and turning three-dimensional pictures in real time, decades before graphics cards. It worked very differently from a computer today. These are the ideas the simulator shows, with the nearest thing today; [docs/agt30-overview.md](docs/agt30-overview.md) explains the whole machine.

![NCSU's AGT-30 console, with Turner Whitted at it running his B-spline surface design program: the scope under its "ADAGE GRAPHICS TERMINAL" nameplate, a figure of lines on its screen and notes taped to its frame, the dial box and the function switch box on the desk in front of it, the console keyboard at the bottom right](./images/readme/ncsu-agt30.jpg)

*The real machine: the console of the AGT-30 at North Carolina State University's graphics lab in the 1970s, the one the simulator models, with Turner Whitted at it running his B-spline surface design program. Photograph: N. England, [graphics-history.org](https://www.graphics-history.org/ncsu/index.htm), used with his permission.*

| Then | What it was | The nearest thing today |
|---|---|---|
| **The vector CRT** (the scope) | A cathode-ray tube whose electron beam draws straight lines from point to point, like a pen, instead of sweeping out rows of pixels. There is no frame buffer: a line glows only for a moment after the beam passes. | An oscilloscope; a laser light show |
| **Refresh** | So every picture is drawn again and again, about 40 times a second. A picture with too many lines no longer fits in one refresh, and flickers. | A game's frame rate |
| **The image** | A picture lives in memory as a structured list: move here, draw a line to there, turn by this angle, draw that sub-picture. | A scene graph, or an SVG file |
| **DSPLY** | The program that walks the image every frame and sends each line to the scope. | A graphics driver |
| **The hybrid array** | An analog computer, built of amplifiers, that rotates, scales and moves each point in under 4 microseconds. It is the AGT's speed. | A GPU's vertex shader |
| **The DPR-2** | The processor: 30-bit words, 32,768 of them in magnetic core memory, about 250,000 instructions a second. Numbers are written in octal (base 8), and negative numbers in one's complement, so there is a −0. | A small microcontroller |
| **The Teletype** (ASR-35) | A printing terminal: a keyboard and a roll of paper, upper case only, 10 characters a second. | A terminal window |
| **The console keyboard** | A keyboard at the scope, on which NCSU's lab typed its statements and its games' moves; the monitor shows the line being typed at the foot of the screen. | A terminal's keyboard |
| **AMOS** (its monitor, AMRMX) | The operating system's command interpreter. A statement ends with `!`, such as `DSPLY (V.CUBE, 2)!`, "display the picture V.CUBE". | A shell, such as bash |
| **ADEPT** | The assembler, which turns a program's source into the processor's instructions. | An assembler |
| **The dials, keys and light pen** | Six knobs, sixteen function keys, and a pen that sees the beam pass under it to pick what is drawn there. | Sliders, buttons and a touch screen |

## Using the simulator

**The stage** is the installation in 3D. Its viewpoints:
- **Room:** the whole installation: the desk and scope, the Teletype, the racks, the two tape drives and the disk drive, and the cables between them.
- **Console:** from the operator's seat.
- **Screen:** the picture close up. This is where the light pen works.
- **Tube:** the scope cut open, the beam drawing in time slowed up to 100,000 times, with its X, Y and Z signals traced.
- **Panel:** the processor's operator's control panel, on its rack.

**The console strip**, under the picture, holds the dials, the function keys, the two foot pedals (F1, F2) and the light pen.

**The dock** below has five tabs. Drag the handle above it to make it taller or shorter; it remembers its tab and height.
- **Program:** the program loaded: what it rebuilds, how to use it, its switches, what in it is ours, and its statements and source.
- **Teletype:** the paper. Type statements yourself, each ended with `!`: your keys go to the device the running monitor reads, wherever you are in the page, and the status bar says which, at its right. Under the simulator's own monitor that is the Teletype. Some to try:
  - `DSPLY (V.A)!` shows the letter A; `HALT!` stops the display.
  - `V!` asks the monitor its version.
  - `LIST (, RVCD, RVCD+5)!` lists six words of memory in octal.
- **Processor:** a look inside the processor as it runs: its registers, and memory read as instructions, as picture items or as plain words. A view the real AGT never had.
- **Panel:** the operator's control panel, to run, halt and step the processor. **Boot AMRMX** there runs NCSU's monitor alone, as the Programs menu's AMRMX does: type the date it asks for, for example `11/23/76`, then Return.
- **References:** where to read more: the history of the NCSU lab, Adage's documents, the tapes of the NCSU lab, and the simulator's own research. About's References button opens it too.

**Six programs of ours**, from the Programs menu:
- the letter A, the 1968 paper's first picture;
- a cube turned by the dials, and the same cube in perspective, worked out by the processor;
- the tunnel, with and without depth cueing;
- a town built from one house;
- 1,000 random lines, the paper's measure of the array, which you can push until the picture no longer fits a frame.

**NCSU's**, from the lab's system pack and games tape: its monitor AMRMX, twice, for the console keyboard and for the Teletype (the same binary, started with a different BR); LIFE, Conway's game on a 128 × 128 board; Space War, two ships around a star; QUBIC, tic-tac-toe on a 4 × 4 × 4 board drawn in three dimensions, its moves typed on the console keyboard; and BROSE, rose curves, typed as a statement of the monitor, `BROSE(7,500,3)!`.

**A link** opens a viewpoint and a program: for example [`#view=screen&program=qubic`](https://wixette.github.io/agt30-simulator/#view=screen&program=qubic), [`#program=space-war`](https://wixette.github.io/agt30-simulator/#program=space-war) or [`#program=amrmx`](https://wixette.github.io/agt30-simulator/#program=amrmx).

## Run it on your own machine

There is nothing to build. Serve the repository's folder over HTTP:

```
git clone https://github.com/wixette/agt30-simulator.git
cd agt30-simulator
python3 -m http.server 8000
```

Then open <http://localhost:8000/>. (Opening `index.html` from disk does not work: browsers do not load its modules from `file://`.)

## What is reconstructed

Much of the AGT is documented, but not all of it. Where the documents stop, the simulator chooses, and each choice is listed here; [design/reconstructions.md](design/reconstructions.md) gives the sources, the reasons, and what would settle each. Since v0.0.2 the processor follows Adage's own manual for it, and real software from North Carolina State University's AGT-30, which M. Howard recovered from tape, bears it out ([research/](research/)).

- **R1.** Settled: the DPR-2's instruction encodings and what each instruction does are the processor's manual's, which the NCSU tapes bear out.
- **R2.** DSPLY is JavaScript, charged at the documented processor time; some of its times are estimates.
- **R3.** Three gaps in the image format are filled our way.
- **R4.** The programs are ours, written before we knew of the NCSU tapes.
- **R5.** The array's analog drift is modeled but off.
- **R6.** Settled: the multiply unit's results are as the processor's manual gives them.
- **R7.** A dial is read through the array's input selector and converter, as on the AGT/30; how the selector's word chooses the dial is ours.
- **R8.** The assembler is ADEPT as its manual describes it, without action operators or relocatable output, and with our syntax for display items' arguments.
- **R9.** What the simulator's own monitor types back is ours: echoes, results and ?; with it, the Teletype takes a whole character at a time. Under AMRMX the line works a bit at a time (R23).
- **R10.** Interrupts: under the simulator's own monitor the pen, the Teletype and the frame clock are served directly; under AMRMX the devices interrupt as its code expects. The program interrupt's pivot, 77743, is AMRMX's.
- **R11.** The pen-hit table's layout and PENHT's code are ours.
- **R12.** Dash mode draws about ten dashes an inch.
- **R13.** The tunnel's perspective routine is JavaScript, charged an estimated time.
- **R14.** The phosphor: P7-like, a cool white flash fading to a long yellow-green afterglow, as M. Howard remembers it; the times are ours, and the GDS1's phosphor is not documented.
- **R15.** Core at start holds the paper's pictures and the resident routines; 32K words, as NCSU's.
- **R16.** Sizes: the scope measured from photographs, its picture 12 × 12 in as Adage documents it; the tape drives after photographs at Adage's plant, the disk drive after the 1969 brochure, a photograph of the same drive in ICL's 1901A and M. Howard's of NCSU's, the disc's size inferred and its mechanism partly ours; the racks estimated, their fronts closed where nothing is documented.
- **R17.** The Teletype is an ASR-35 at its documented size, shaped from photographs; the ASR-33 is kept as an option.
- **R18.** The console's devices: shapes from photographs; the pedals as the period's foot switches; the console keyboard sunk into the desk, its keys gray, as at NCSU, its layout ours. The keys and pedals reach the processor as Adage's own switch routines read them, and the console keyboard as AMRMX reads it, chosen by BR when AMRMX starts.
- **R19.** The cables are a diagram of the signal paths, not the real cabling.
- **R20.** The cutaway and the visible beam are views the real AGT never had.
- **R21.** The operator's panel works on the simulated machine; under the simulator's own monitor, which is JavaScript, PULSE 1's pivot leads to a trap; under AMRMX the panel acts on its code.
- **R22.** AVG1 and the array at register level, for programs that drive the display themselves (AMRMX, LIFE, Space War, QUBIC, BROSE), with the three-dimensional mode QUBIC uses; which register number is which is ours, from what those programs do with them.
- **R23.** The Teletype's line at bit level, for AMRMX: one interrupt a bit, OPTY sending BR[22], S4[14] receiving; the rate (110 baud) and the clock's timing are ours.
- **R24.** The disk and the bootstrap: DMS2 as AMRMX drives it, from AMLD0's source; our bootstrap loads the monitor, and our loader restores the games, from the pack or the games tape, without NCSU's code for either; BROSE is then called by AMRMX itself; the disk's seek times shaped as IBM's 2311's, a drive of the same 203 cylinders.
- **R25.** The Array viewpoint is a view the real AGT never had: its inner signals as fractions of full scale, a new point's slowed spread through it, the MDAC close-up drawn out from Adage's 1966 figure, and the processor routine that times the array's work, are ours.

## More

- [CHANGELOG.md](CHANGELOG.md): what changed in each release.
- [docs/agt30-overview.md](docs/agt30-overview.md): the AGT-30 for today's engineers: the processor, the picture, the array, the panel, the disks and the software, in about an hour's reading.
- [docs/development.md](docs/development.md): how to run the checks, change the simulator and release it.
- [research/](research/): what we have learned from the sources, and our correspondence with people who knew the machine.

## Sources and credits

The simulator rests on T. G. Hagan, R. J. Nixon and L. J. Schaefer's paper "The Adage graphics terminal" (AFIPS Fall Joint Computer Conference, 1968); Adage's manuals and brochures, kept by [bitsavers.org](http://www.bitsavers.org/pdf/adage/agt/); N. England's [history of the NCSU graphics lab](https://www.graphics-history.org/ncsu/index.htm); and M. Howard's recollections and [the NCSU tapes he recovered](https://github.com/cramcram/AGT-30). Every source is listed in [research/bibliography.md](research/bibliography.md).

The NCSU tapes and disk image: recovered by Marc Howard and read at the Computer History Museum ([github.com/cramcram/AGT-30](https://github.com/cramcram/AGT-30)). The programs on them by Adage, Inc. and the NCSU graphics lab; authors credited by the initials in their sources, and with them the programmers of whom no record survives. NCSU's system pack is included in [`packs/`](packs/NOTICE) with his permission, as historical software outside this repository's licenses.

It is built with [three.js](https://threejs.org/), [Roboto Flex](https://github.com/googlefonts/roboto-flex) and [Material Symbols](https://github.com/google/material-design-icons).

## License

The code is under the [Apache License 2.0](LICENSE); the documents, data and pictures of our own under [CC BY-SA 4.0](LICENSES/CC-BY-SA-4.0.txt). three.js is MIT, Roboto Flex is under the SIL Open Font License 1.1, and Material Symbols is Apache-2.0. NCSU's system pack in `packs/` is historical software under no license of ours; [packs/NOTICE](packs/NOTICE) says where it came from. The photograph of NCSU's console is N. England's, used with his permission ([LICENSES/LicenseRef-UsedWithPermission.txt](LICENSES/LicenseRef-UsedWithPermission.txt)). Each file's license is declared by [REUSE](https://reuse.software); see [docs/licensing.md](docs/licensing.md).
