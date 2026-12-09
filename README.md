# AGT-30 Simulator

[![Tests](https://github.com/wixette/agt30-simulator/actions/workflows/test.yml/badge.svg)](https://github.com/wixette/agt30-simulator/actions/workflows/test.yml)

**A 1968 graphics computer that turned three-dimensional pictures in real time, with an analog calculating machine at its heart, rebuilt in your browser.**

**[▶ Try it online](https://wixette.github.io/agt30-simulator/)**: nothing to install. Made for a desktop browser (recent Chrome, Edge, Safari or Firefox); it works on a phone too.

<table>
<tr>
<td width="50%"><b>Then</b>: the AGT-30 at North Carolina State University's graphics lab in the 1970s, Turner Whitted at its console.<br><img src="./images/readme/ncsu-agt30.jpg" alt="NCSU's AGT-30 console, with Turner Whitted at it running his B-spline surface design program: the scope under its ADAGE GRAPHICS TERMINAL nameplate, a figure of lines on its screen and notes taped to its frame, the dial box and the function switch box on the desk in front of it, the keyboard at the bottom right"></td>
<td width="50%"><b>Now</b>: the same console in the simulator, a cube on its scope turned by the dials.<br><img src="./images/readme/now.jpg" alt="The simulator's Console viewpoint: the scope under its ADAGE GRAPHICS TERMINAL nameplate showing a wire-frame cube, the dial box and the function-key box on the desk at its left, the keyboard before it, the joystick at its right, the racks and tape drives behind, and the simulator's strip of dials and keys at the foot"></td>
</tr>
</table>

*Photograph: Nick England, [graphics-history.org](https://www.graphics-history.org/ncsu/index.htm), used with his permission.*

> **A pre-release (v0.0.10).** The simulator is still changing, and its links may change before 1.0.0. What is new in each release: [CHANGELOG.md](CHANGELOG.md).

## The story

In December 1968, at the Fall Joint Computer Conference in San Francisco, Adage, Inc., of Boston presented its new machine in a paper, "The Adage graphics terminal". Its pictures were simple: a letter A, a cube that turned as the operator twisted a dial, a thousand random lines turning smoothly. What was new was that it all happened in real time, under the operator's hands.

The machine did it by dividing the work. A 30-bit processor walked a picture stored in memory as a structured list, about forty times a second. Each point went to the *hybrid array*, an analog calculating machine built of amplifiers and multiplying converters, which turned, scaled and moved it in three dimensions in under 4 microseconds. A vector CRT then drew the lines with its beam, like a pen, with no frame buffer to hold them. A graphics card divides the work the same way today: the processor walks the scene, and hardware of its own transforms every point.

One of these machines, an AGT-30, was the main machine of the computer graphics group that Prof. John Staudhammer started at North Carolina State University around 1970. Its students, among them Turner Whitted, Mary Whitton and Nick England, built modeling programs, games and new kinds of displays around it; in 1977–78 Nick England's programmable raster display drew pictures whose display lists the AGT-30 had transformed. He remembers the AGT-30 as "a marvelous machine for its day", "one of the earliest machines with software that assumed the user had an interactive display with interactive devices as standard equipment" ([his history of the lab](https://www.graphics-history.org/ncsu/index.htm)).

The machine is long gone, but Marc Howard, also of the lab, kept its tapes, and in 2022 they were read at the Computer History Museum. This simulator rebuilds the AGT-30 from Adage's 1968 paper and manuals, and runs the lab's own monitor and games from those tapes, unchanged: Conway's LIFE, Space War, and QUBIC, tic-tac-toe on a 4 × 4 × 4 board drawn in three dimensions.

## What it looked like

An AGT-30 filled a room: four racks of electronics, two 7-track tape drives, disk drives, a Teletype, and the console desk with the scope, a keyboard, a box of six dials, a box of function keys, a light pen and foot pedals.

<table>
<tr>
<td width="50%"><img src="./images/readme/ncsu-lab.jpg" alt="The NCSU graphics lab: the AGT-30's racks along the back wall; in front, the AGT's scope at the left, a plotter, a tablet and a raster display on the desks"><br>The lab: the AGT-30's racks behind; in front, its scope at the left, then plotters, a tablet and a raster display.</td>
<td width="50%"><img src="./images/readme/ncsu-lab-1978.jpg" alt="Marc Howard in 1978, seated at the AGT-30's console in the NCSU lab: the scope under its nameplate at the left, the console keyboard sunk into the desk in front of it, the racks behind, and a drum plotter behind him at the right"><br>Marc Howard at the console in 1978, the console keyboard sunk into the desk, the racks behind him.</td>
</tr>
<tr>
<td width="50%"><img src="./images/readme/ncsu-console-wooten.jpg" alt="Dave Wooten typing at the AGT-30's console, lines of text on its scope, the dial box and the function switch box beside it, tape reels behind"><br>Dave Wooten at the console, the dial box and the function keys beside him.</td>
<td width="50%"><img src="./images/readme/ncsu-tape-drive.jpg" alt="Ed Tripp leaning on one of the AGT-30's 7-track tape drives, its door marked 0, a reel behind the glass"><br>Ed Tripp and one of the AGT-30's 7-track tape drives.</td>
</tr>
</table>

*Photographs: Nick England, [graphics-history.org](https://www.graphics-history.org/ncsu/index.htm); top right, Marc Howard. Used with their permission.*

The simulator rebuilds the installation in 3D, after these photographs and Adage's brochures:

![The Room: the AGT-30 installation in 3D, a tunnel of squares on the scope, the console keyboard, dials and function keys on the desk, the Teletype at its left, the racks, the two tape drives and the disk drive behind, and the session on the Teletype's paper](./images/readme/room.jpg)

More pictures: [Nick England's history of the NCSU lab](https://www.graphics-history.org/ncsu/index.htm), with its videos; Adage's [1968](http://www.bitsavers.org/pdf/adage/agt/1968_Adage_AGT_Brochure.pdf) and [1969](http://www.bitsavers.org/pdf/adage/agt/1969_Adage_AGT_Brochure.pdf) brochures; and [color photographs of AGTs at Adage's plant](http://www.bitsavers.org/pdf/adage/agt/george_clark_adage/), all on bitsavers.org.

## How it worked

![The AGT-30's units and the signals between them: the processor with its core memory and arithmetic unit, the hybrid array, the vector generator and the scope, the dials, keys and light pen, the Teletype, tapes and disk](docs/overview/system.svg)

| Then | What it was | The nearest thing today |
|---|---|---|
| **The vector CRT** (the scope) | A cathode-ray tube whose beam draws straight lines from point to point, like a pen, instead of sweeping out rows of pixels. A line glows only for a moment after the beam passes. | An oscilloscope; a laser light show |
| **Refresh** | So the whole picture is drawn again about forty times a second. A picture with too many lines no longer fits in a refresh, and flickers. | A game's frame rate |
| **The picture** | A structured list in memory: move here, draw a line to there, turn by this angle, draw that sub-picture. A program called DSPLY walks it every frame. | A scene graph, or an SVG file |
| **The hybrid array** | An analog computer that multiplies each point by a 3 × 3 matrix, scales it and moves it, in under 4 microseconds. It is the AGT's speed. | A GPU's vertex shader |
| **The DPR-2** | The processor: 30-bit words, 32,768 of them in magnetic core memory, about 250,000 instructions a second. Numbers in octal; negative numbers in one's complement, so there is a −0. | A small microcontroller |
| **The dials, keys and light pen** | Six knobs, sixteen function keys, foot pedals, and a pen that sees the beam pass under it to pick what is drawn there. | Sliders, buttons and a touch screen |

In the simulator's Array viewpoint you can watch the array do its arithmetic: the program's points go in at the left, every coefficient and signal of the point in the array shows in the middle, and the point lands on the screen at the right.

![The Array viewpoint: at the left, the upright letter A as the program stores it, one corner ringed; in the middle, the array of seventeen multiplying DACs in rows and columns with their coefficients and the signals on their wires, summing amplifiers giving x', y' and z'; under it a note saying the coefficients turn the picture by 27 degrees; at the right, the screen with the A turned, the same corner ringed](./images/readme/array.jpg)

**The whole machine, for today's engineers**, in about an hour's reading: [docs/agt30-overview.md](docs/agt30-overview.md). It covers the processor and its instructions, the picture, the array, interrupts, the operator's panel, the disks and tapes, and the software.

## Try it in five minutes

1. **[The letter A](https://wixette.github.io/agt30-simulator/#program=letter-a)**, the 1968 paper's first picture. Turn dial 0 in the strip under the picture (drag it round, or click its small arrows): the A turns.
2. **[Watch the beam draw it](https://wixette.github.io/agt30-simulator/#view=tube&program=letter-a)**: the scope cut open, its beam drawing the A line by line in slowed time, with its X, Y and Z signals traced below.
3. **[See the array turn it](https://wixette.github.io/agt30-simulator/#view=array&program=letter-a)**: turn dial 0 again and watch the coefficients change; the note under the drawing says what they do. Click a box for a close-up of one multiplying converter, bit by bit.
4. **Type to the machine**: open the **Teletype** tab below the picture and type `DSPLY (V.A)!` (every statement ends with `!`), then `HALT!` to stop the display.
5. **Play the lab's games**, from its own tapes: **[Space War](https://wixette.github.io/agt30-simulator/#program=space-war)**, two ships around a star; **[QUBIC](https://wixette.github.io/agt30-simulator/#view=screen&program=qubic)**, 4 × 4 × 4 tic-tac-toe; **[LIFE](https://wixette.github.io/agt30-simulator/#program=life)**. Each program's card, in the **Program** tab, gives its keys.

## Using the simulator

**Programs.** Choose one from **Programs** in the top bar. The simulator types its statements on the Teletype, as an operator would have, and the picture appears on the scope. The program's card, in the **Program** tab, says what it rebuilds, what to try, and what in it is ours. **Unload**, on the card or at the top of the Programs menu, takes it out and reboots the terminal; **Reboot**, in the top bar, does the same at any time.
- **NCSU's**, from the lab's 1976 system pack and games tape, run unchanged under its monitor: **AMRMX**, the monitor itself, typed to on the console keyboard as the lab did, or on the Teletype; **LIFE**, Conway's game on a 128 × 128 board; **Space War**; **QUBIC**, its moves typed on the console keyboard; and **BROSE**, rose curves, typed as a statement of the monitor, `BROSE(7,500,3)!`.
- **Seven of ours**: six after the 1968 paper's pictures, the letter A; a cube turned by the dials, and the same cube in perspective, worked out by the processor; the tunnel, with and without depth cueing; a town built from one house; and 1,000 random lines, the paper's measure of the array, which you can push until the picture no longer fits a frame. And **the light pen**, written in Adage's assembly language and run under AMRMX as the games are: pick shapes and drag a tracking cross with the pen, on the Screen viewpoint.

**Viewpoints.** The menu at the top left of the picture moves you around the installation, and clicking any part of it opens its card.
- **Room**: the whole installation, with the cables between its units.
- **Console**: from the operator's seat.
- **Screen**: the picture close up. This is where the light pen works.
- **Tube**: the scope cut open, the beam drawing in time slowed up to 100,000 times.
- **Panel**: the processor's control panel, its lamps live.
- **Array**: the hybrid array at work, point by point.

<table>
<tr>
<td width="50%"><b>The Screen</b>: NCSU's QUBIC in play, 4 × 4 × 4 tic-tac-toe drawn in three dimensions.<br><img src="./images/readme/screen.jpg" alt="The Screen viewpoint: QUBIC's 4 x 4 x 4 board in the white phosphor filling the screen, four levels seen from a little above, an X in a corner of the bottom level and an O in the far corner of the top one, the axes marked X, Y and Z"></td>
<td width="50%"><b>The Tube</b>: time slowed 100,000 times, the beam drawing the letter A, its signals below.<br><img src="./images/readme/tube.jpg" alt="The Tube viewpoint: the scope's cabinet cut away, the electron gun, the yoke and the beam reaching the face, where the letter A is being drawn; the deflection and intensity traces below; the live screen in the corner"></td>
</tr>
<tr>
<td width="50%"><b>The Console</b>: the scope, the dial box, the function keys, the keyboard, the light pen and the joystick.<br><img src="./images/readme/console.jpg" alt="The Console viewpoint: the scope under its ADAGE GRAPHICS TERMINAL nameplate showing a wire-frame cube, the dial box and the function-key box at its left, the keyboard before it, the light pen and the joystick at its right, the racks and tape drives behind"></td>
<td width="50%"><b>The Panel</b>: the control panel with NCSU's LIFE running, and the Processor tab below, each cell of its board an instruction.<br><img src="./images/readme/panel.jpg" alt="The Panel viewpoint: the operator's control panel with the BR lamps lit and RUN on; below, the Processor tab with the registers and the listing following the program, rows of MDIR instructions that are LIFE's cells"></td>
</tr>
</table>

**The console strip**, under the picture, holds the dials, the function keys, the two foot pedals and the light pen: drag a dial round or click its arrows, click a key, and, in the Screen viewpoint, point the pen at what is drawn.

**The dock**, below, has five tabs. Drag the handle above it to make it taller or shorter.
- **Program**: the program loaded, its card, its switches, and its statements and source.
- **Teletype**: the paper. Type statements yourself, each ended with `!`; your keys go to the device the running monitor reads, wherever you are in the page, and the status bar says which. Besides `DSPLY (V.A)!` and `HALT!`, try `V!`, which asks the monitor its version, or `LIST (, RVCD, RVCD+5)!`, which lists six words of memory in octal.
- **Processor**: a look inside the processor as it runs: its registers, and memory read as instructions, as picture items or as plain words.
- **Panel**: the operator's control panel, to run, halt and step the processor. **Boot AMRMX** there starts NCSU's monitor: type the date it asks for, for example `11/23/76`, then Return.
- **References**: where to read more: the history of the NCSU lab, Adage's documents, the lab's tapes, and the simulator's own research.

**Links** open a viewpoint and a program, as in the steps above: `#view=screen&program=qubic`, `#program=space-war`, `#program=amrmx`.

## How faithful is it?

Adage documented the AGT well, but not everything. The simulator follows the documents as far as they go, and says where it goes beyond them.

- **From the sources.** The processor follows Adage's own manual for it, instruction by instruction, at its documented speeds, and the lab's software, which runs on it unchanged, bears it out. The picture format, the array's arithmetic, the monitor's statements and the assembler are those of Adage's paper and manuals.
- **Reconstructed.** Where the documents stop, we chose, from the best evidence we had: the 3D models, measured from photographs and brochures; some timings, such as the phosphor's glow, the disk's seeks and the Teletype's line; how some devices are wired to the processor; and the six programs of ours, written after the paper's pictures.
- **Ours, and shown as such.** Views the real machine never had: the Tube's cutaway and visible beam, the Array viewpoint, and the Processor tab.

Each of these choices, twenty-five so far, is listed with its sources, its reasons and what would settle it in [design/reconstructions.md](design/reconstructions.md#at-a-glance), and each program's card says what in it is ours. Some questions are still open with people who knew the machine; [research/correspondence.md](research/correspondence.md) keeps them, with the answers so far.

## For developers

The page is plain JavaScript modules with [three.js](https://threejs.org/): there is nothing to build. To run it on your own machine, serve the repository's folder over HTTP:

```
git clone https://github.com/wixette/agt30-simulator.git
cd agt30-simulator
python3 -m http.server 8000
```

Then open <http://localhost:8000/>. (Opening `index.html` from disk does not work: browsers do not load its modules from `file://`.)

The checks need Node.js and pnpm: `corepack enable`, `pnpm install`, then `pnpm check`. [docs/development.md](docs/development.md) explains how to run, check, change and release the simulator, and how to contribute; [design/architecture.md](design/architecture.md) explains the model, [docs/conventions.md](docs/conventions.md) the rules the code follows, and [docs/ui-design.md](docs/ui-design.md) the page.

## Learn more

- [docs/agt30-overview.md](docs/agt30-overview.md): the AGT-30 for today's engineers.
- [research/](research/): what we have learned from the sources, and our correspondence with people who knew the machine.
- [CHANGELOG.md](CHANGELOG.md): what changed in each release.

**Sources.** The simulator rests on:
- T. G. Hagan, R. J. Nixon and L. J. Schaefer, "The Adage graphics terminal", *AFIPS Fall Joint Computer Conference*, 1968: the machine as Adage introduced it;
- Adage's manuals and brochures, kept by [bitsavers.org](http://www.bitsavers.org/pdf/adage/agt/), and those in Marc Howard's collection;
- Nick England's [history of the NCSU graphics lab](https://www.graphics-history.org/ncsu/index.htm);
- Marc Howard's recollections, and [the NCSU tapes he recovered](https://github.com/cramcram/AGT-30), read with Len Shustek's [readtape](https://github.com/LenShustek/readtape).

Every source is listed in [research/bibliography.md](research/bibliography.md).

## Credits and license

**Thanks** to Nick England, for his history of the NCSU lab and his photographs, and to Marc Howard, for the lab's tapes and disk image, his documents and his memories of the machine; to the Computer History Museum, which read the tapes; and to the programmers of Adage, Inc. and of the NCSU graphics lab, credited by the initials in their sources, and with them those of whom no record survives.

NCSU's system pack is included in [`packs/`](packs/NOTICE) with Marc Howard's permission, as historical software outside this repository's licenses. The simulator is built with [three.js](https://threejs.org/), [Roboto Flex](https://github.com/googlefonts/roboto-flex) and [Material Symbols](https://github.com/google/material-design-icons).

**License.** The code is under the [Apache License 2.0](LICENSE); the documents, data and pictures of our own under [CC BY-SA 4.0](LICENSES/CC-BY-SA-4.0.txt). three.js is MIT, Roboto Flex is under the SIL Open Font License 1.1, and Material Symbols is Apache-2.0. NCSU's system pack in `packs/` is historical software under no license of ours; [packs/NOTICE](packs/NOTICE) says where it came from. The photographs of NCSU's lab are Nick England's and Marc Howard's, used with their permission ([LICENSES/LicenseRef-UsedWithPermission.txt](LICENSES/LicenseRef-UsedWithPermission.txt)). Each file's license is declared by [REUSE](https://reuse.software); see [docs/licensing.md](docs/licensing.md).
