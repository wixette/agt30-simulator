# Changelog

What changed in each release. Versions follow `package.json` and are tagged `vX.Y.Z` ([docs/development.md](docs/development.md), *Branches, versions and releases*). Versions 0.0.x are pre-releases. The decisions cited (D1, U8, R14, …) are in [docs/ui-design.md](docs/ui-design.md), [design/architecture.md](design/architecture.md) and [design/reconstructions.md](design/reconstructions.md).

## Unreleased

## 0.0.10

What M. Howard's reply of December 8 asked for, and what could be finished without more from him: your keyboard plays the console's controls, so two can play Space War at one keyboard, whose star pulls again and whose torpedoes no longer strike from across the screen; the disk drive redrawn after his account; LIFE saves and loads figures; the light pen at register level, with a program of ours to try it with a mouse or a finger; and his 1978 photograph at the console. The FORTRAN compiler waits for the part of its tape that was never read.

- **The light pen at register level, and a program to try it** (R26; research/amrmx.md). Under AMRMX the pen now works as Adage's manual gives it: enabled by a bit in D10, it sees the beam pass, sets its hit bit and interrupts through 77760, and the program reads which word was being drawn. No program of NCSU's that survives reads the pen, so **The light pen**, in the simulator's programs, is ours: written in Adage's assembly language, assembled by the simulator's ADEPT and run under AMRMX as the games are. Point at a shape and it is picked, and blinks; drag the tracking cross and it follows the pen, leaving a trail (function key 0 clears it, 1 turns it on or off). The simulator's own DSPLY sees the same pen (R11). A press on a picked shape drops the pick; the cross is drawn first, so the trail it leaves cannot take the pen's hit, stays on the screen, and keeps up with a brisk hand; the trail keeps the last ten seconds or so.
- **The light pen says how to hold it, on a mouse and on a touch screen** (design/controls.md §8). Your finger was already the pen on a touch screen, but every word spoke of a pointer and a button. The strip's pen now shows a mouse or a hand beside it, as you point, and pressing or tapping it says how in the status line; its tooltip, the program card and the console's card name both.
- **Space War's star pulls again, and Fire fires** (research/amrmx.md; R24). Started by our loader, the game read three of AMRMX's instructions as its arguments, gravity among them: its star pushed the ships away, faster and faster, and with the ships far apart a torpedo "hit" the other ship the moment it was fired. Space War is now started as the lab started it, `SPCWR!` typed to AMRMX, and keeps its own settings: the ships fall round the star, and a torpedo leaves the nose.
- **The Teletype's tab no longer takes your keys** (U20). Choosing it to read QUBIC's printout sent the moves to the Teletype, where nothing read them. The keys now stay with the machine; a click on the paper types on the Teletype, and while they print there the switch is dimmed and the Keys group offers the way back, *Esc leave the paper*, as Escape and `` ` `` do.
- **The array's time and the MDACs, after M. Howard** (docs and the Array view's notes): he remembers about 4.7 µs a point, against the paper's "under 4 µs", the reference DACs doubling the conversion time; and a vector taking 4.7 to 15 µs, its slew rate chosen from its 2D length, against the manual's 5 to 39 µs, which the simulator keeps. The MDAC close-up's note adds that the real MDACs were built on matched pairs of JFETs.
- **Our ADEPT assembler reads Adage's FORTRAN IV compiler** (research/ncsu-tapes.md, *The FORTRAN IV compiler*): the 1971 manual's `'` and `^` (exclusive and inclusive OR), `]C` and `@C` (a character's codes), `$$NAME`, TYPEIN, conditions written on one line, and expressions evaluated strictly left to right, as the manual has it. The compiler cannot be built yet, and running it is postponed: its first overlay is not on the tape as read. Every one of M. Howard's tape captures stops 32 seconds in, so the tapes, the pack's dump among them, may hold more than was read; the question is held for him.
- **LIFE saves and loads figures** (function keys 3 and 2), as its code on the pack does: the figure goes to a sector past the end of M. Howard's dump, which the simulator had dropped; the session's pack now has all 203 cylinders, blank past the dump. Typing no longer moves to the Teletype after a save, when AMRMX's overlay code ran through the address where AMRMX starts. While LIFE waits for the figure's name, your keys switch to Typing by themselves, and back to Controls once it is answered; LIFE's card says how, and that figures are kept until the page is reloaded, through every restart of LIFE or AMRMX: the page keeps one copy of the pack.
- **The Array view's text can be selected and copied:** its notes, the MDAC close-up's and the frame budget; the frame budget's array time adds M. Howard's 4.7 µs.
- **Look closer can be undone from the card:** while a part is looked at, its card's button reads *Step back*, and closing the card steps back too; before, only Back and Escape did, and the disk drive's cutaway stayed until then.
- **The disk drive redrawn after M. Howard's account** (R16): each pack under a black cover disc with eight notches at its edge, the track marker's twice as long, 1 1/2 inches below the shroud's lip and 3/4 inch inside it, so its discs about 12 3/4 inches rather than 14; the bolt that holds it, a black plate under an orange four-petal head; the sector counter's small black cover at the cover disc's edge; on the drive's left side, under the hood, two white lamps lit while the packs spin, as the lab's photograph of that side shows; and in Look closer the pawl that a solenoid lifts for a seek and drops into a grooved track.
- **No amber frames:** in Controls only the switch's Controls segment is amber, not an outline round the whole strip, and a change the reader did not make pulses the switch or the destination line, not a ring round the Keys group.
- **The strip keeps its size** whatever the Keys group says: its two lines no longer wrap (*not read now* has a line of its own); the group is laid out the same in every state, its second line a dim hint when nothing else is to be said.
- **An AR overflow interrupts** (R10): it asks for priority channel 0, the arithmetic unit's, which executes the instruction its pivot, 77771, holds. Space War relies on it: its torpedo test adds the distances to a ship, the sum overflows when the two are far apart, and the overflow routine tells the test to ignore it. Without it, a torpedo fired about 2 s after the start blew up the other ship from across the screen.
- **Edit keys** (U22; design/controls.md §5): a dialog, from the Keys group, to bind any key to any control (a key bound elsewhere moves; *Reset to standard*), to try your keys (the controls they press light up, and the keys your keyboard reports are listed, to find the combinations it loses), and to choose which programs start in Controls. Kept in your browser; the keycaps and the program card follow your keys.
- **A shorter strip** (U5; design/controls.md §3.5): compact dials, the light pen an icon, and the blocks the program does not use folded to a chip that unfolds them, Space War's dials, the cube's function keys and pedals (one block, folded as one). Any block can be folded by hand by the ‹ at its top right. The strip keeps its height.
- **Your keyboard can play the console's controls** (design/controls.md; U22; asked by M. Howard for two players of Space War). Two modes: *Typing*, to the Teletype or the console keyboard as before, and *Controls*, where a key held holds a function key, PULSE 1, a pedal, or turns a dial, laid out as the function-key box across the keyboard: `1 Q A Z`, `5 T G B`, `6 Y H N`, `- P L ,`, Backspace for PULSE 1, the Shift keys for the pedals, arrows and `[ ] ; '` for dials 0 to 3. Space War and LIFE start in Controls; `` ` `` switches, as does the new **Keys** group at the strip's left.
- **Where your keys go is shown where you look**: in the Keys group (the destination, the keys just typed or held, amber when nothing reads them), at the Teletype's print position and on its tab, on the console keyboard in 3D, and in the status line when it changes by itself. The status bar's *Keys:* label is gone.
- **The README shows Marc Howard at the AGT-30's console in 1978**, his photograph, used with his permission: the lab in color, the console keyboard sunk into the desk, the racks behind.

## 0.0.9

The array at work: a new viewpoint draws the hybrid array as Adage's 1968 paper wires it, live, between the points going in and the screen, with a close-up of one multiplying DAC as Adage drew it in 1966, and the frame budget that made it worth building. And a README for newcomers, with N. England's photographs of NCSU's lab.

- **The Array viewpoint** (`#view=array`; the array rack's card, *Open the array*; design/array-view.md). Three panes read as the signal flows: In, the points going in as the program stores them; the array as FJCC68's Fig. 9 wires it, live, every coefficient in its MDAC and every signal on its wire, as fractions of full scale; Out, the screen. The point now in the array is ringed in In and Out. Its time: 1/1,000 on entry, 1/100,000 (where a new point spreads through the drawing step by step, a teaching device, said so), real time, and *Step*. The simulator now computes the array in Fig. 9's order and keeps, with every stroke drawn by a program driving AVG1 (AMRMX, NCSU's games), the codes that went in and the registers then, as it did for DSPLY's. The letter A turns with the dials, as the cube does. Under the drawing, a line says what the coefficients do now (a turn and its angle, AMRMX's lean, a scale, a displacement). Clicking a box opens that MDAC's close-up, drawn after Adage's own 1966 figure of its multiplying element (Hagan and Treiber, Fig. 3, which FJCC68 cites; research/ht66.md): the register's fifteen bits as switches on weighted resistors, live, and flippable on a copy only. A panel, *Why hardware*, sets the array against the processor alone, in numbers: XFORM, an ADEPT routine of ours doing the array's sums (`ADEPT ("XFORM")!`), run on a DPR-2 of its own, takes 231 µs a point, about 108 points a frame against the array's 1,660. The view is quiet by default: *Explain*, beside *Step*, shows its explanations, units, sources and the frame budget when wanted; on a narrow screen In and Out sit side by side over the drawing.
- **The array drawn as Adage drew it.** The overview's figure of the hybrid array follows FJCC68's Fig. 9: PS and a chain of sixteen multiplying DACs behind it, the point entering as codes, so that converting it is already a multiplication, and the paper's count of nine multiplications to rotate, seven to scale and twelve sums. It had shown the scale, displacement and picture scale after the sums.
- **The README's pictures show their subject large.** The Room in a taller window with a short Teletype, zoomed in a step; the Screen and the Tube square, the dock folded, so that the picture, the cut-open scope and the beam's signals fill the frame; and two more viewpoints, the Console and the Panel (with LIFE running in the Processor tab). `pnpm shots` gives each shot its own window size, dock and zoom.
- **The README rewritten for newcomers**: the machine's story first, then the machine "then and now" (N. England's photograph of NCSU's console beside the simulator's), the room in three more of his photographs, how it worked, a first five minutes in the simulator, how to use it, how faithful it is, and for developers last. The list of reconstructions, R1–R25, moved from the README to *At a glance* in design/reconstructions.md, where About now links; docs/development.md says how to contribute.
- **The README's photograph of NCSU's console correctly captioned**: on N. England's page it shows Turner Whitted running his B-spline surface design program, undated; 0.0.7's README had taken it for the page's "3D modeling & display (1973-74?)" pictures.
- **QUBIC's and LIFE's cards say who wrote them**, in N. England's words on his history of the NCSU lab, quoted and linked: D. Ogden's 3-D tic-tac-toe for an AI class, and LIFE, as he thinks, D. Wooten's.

## 0.0.8

What M. Howard's reply of December 1 showed us: NCSU's disk drive rebuilt from his photographs of it, the 1969 brochure's and the same drive's in ICL's 1901A at the Science Museum, its two packs on one shaft, the heads' plate, the seek motor and the controls where they were, and its seeks as slow as the period's; the console keyboard sunk into the desk, as at NCSU. QUBIC's thinking time, which he had wondered at, and the display's refresh, were measured against the manual's speeds and kept.

**The disk drive**
- **The disk drive has a bay at the front and the back on one shaft**, as M. Howard describes it and photographs of the same drive in ICL's 1901A and of NCSU's in 1978 show: a light bowl behind a clear cover with a spindle and its four-lobed lock at the center, and, while AMRMX runs, a pack of two 14-inch discs in each, both on at once as the shaft required. A dark plate in front of each pack shows where the heads are, moving in toward the hub as AMRMX seeks; one positioner moves the heads of both packs, its box and its pancake seek motor where M. Howard's photograph shows them, the motor outside the drive's back face in front of the rest, and Look closer takes the opaque black panels away to show them. v0.0.7 moved a plate behind a dark window.
- **The disk drive's controls are six square lamp-buttons between white bars and a red lamp**, in groups of one, three, one and one, as the brochure's photograph shows them read beside the ICL 1901A's; READY, the top one, lights while the packs are on. v0.0.7 had read the bars as buttons, a lamp and eight, and lit one during a transfer.
- **The disk drive's spindles are near black**, only their locks light, as both photographs show.
- **A disk seek takes longer the farther it goes**, 30 to 145 ms, as on IBM's 2311 of the same 203 cylinders; it took 15 ms however far.

**The installation in 3D**
- **The console keyboard is sunk into the desk**, its keys gray, as M. Howard says it was at NCSU and his photograph of the lab in 1978 shows; v0.0.7 had drawn the dark sloped case of Adage's 1969 brochure.
- **No two cables touch**: each runs in a lane of its own on the floor; some shared a run, and two flickered where they lay side by side.

**The page**
- **Loading AMRMX keeps the viewpoint**, as the games and the simulator's programs do: its keys go to the console keyboard from any viewpoint. It went to the Screen.

## 0.0.7

What M. Howard asked for in his reply: NCSU's monitor AMRMX as the lab used it, its banner at the top of the screen and its command line at the foot, typed to on the console keyboard, and PULSE 1 back to its prompt from a running game; QUBIC's full board; PULSE 1 on its own row; the disk drive of the 1969 brochure, its head plate moving. With them, two more of NCSU's programs, QUBIC and BROSE, run from the lab's pack and games tape, and the installation in 3D follows photographs of the period.

**NCSU's software**
- **AMRMX is in the Programs menu**, at the head of a group of NCSU's software above the simulator's own programs, twice: with the console keyboard, as the lab used it, and on the Teletype (`#program=amrmx`, `#program=amrmx-tty`). The Panel tab's Boot AMRMX loads the first.
- **AMRMX takes the console keyboard**, as at NCSU, where the lab typed at the scope: it shows the line being typed at the foot of the screen, under its banner and the date, and prints its answers on the Teletype. It chooses between the keyboard and the Teletype itself, from BR as it starts: RESET BR, BTSP and RUN on the panel start it with the Teletype, as an operator could. The keyboard is modeled as AMRMX reads it, a key's code in S5 and a request on channel 6 (R18).
- **PULSE 1 returns to AMRMX** in LIFE, Space War and QUBIC: games are started once AMRMX has the date, its abort routine then in PULSE 1's pivot. **AMRMX answers statements after a game**: it reads the loaded program's symbol table back from the pack, so our loader now writes a restored game's table there too (R24). **Every game starts from a fresh AMRMX**, as an operator rebooted after a game that overwrites the monitor.
- **QUBIC plays**, NCSU's 4 × 4 × 4 tic-tac-toe (`#program=qubic`), its full board drawn in three dimensions and turned by the dials, its moves typed on the console keyboard; it may think for most of a minute, at the processor's speed. Getting it to run settled three things in the model (R1, R22): special instructions ignore their destination bits except for the conditional transfers and the arithmetic unit, whose multiply and divide take 'N; AVG1 has a three-dimensional mode; and the array's runs take every word in turn, which gives the matrix's layout. Our 3-D tic-tac-toe is gone.
- **BROSE draws roses** (`#program=brose`): restored whole from the lab's games tape, now in `packs/` beside the pack, and run as the lab ran it, a statement typed to AMRMX, `BROSE(7,500,3)!`. It pauses until PULSE 1, as FORTRAN's PAUSE did; a second PULSE 1 brings AMRMX's prompt back for another rose.
- **NCSU's system pack is in the repository** (`packs/`, with its NOTICE), copied unchanged from M. Howard's repository with his agreement and credited as agreed with him, so that it loads from the simulator's own site. It is historical software outside the repository's licenses ([docs/licensing.md](docs/licensing.md)).
- **NCSU's programs keep the viewpoint** when loaded, as the simulator's own do, and show in the Tube, which now runs on to their next stroke. Our programs' titles end in *(simulator, 2026)*, as NCSU's end in *(NCSU, 1975)*.

**Typing**
- **Typing goes to the machine wherever you clicked** (U20): to the device the running monitor reads, the console keyboard under AMRMX, the Teletype otherwise, in every viewpoint, with no click on the screen first. Clicking PULSE 1, a key, a dial, a tab or the 3D view no longer takes the keyboard away, and Return after picking a program no longer opens the Programs menu again. The Teletype's paper is the Teletype: keys typed there go to it, and while AMRMX reads the console keyboard it prints them and nothing answers, as at the machine.
- **The status bar says where keys go**, shows the keys just typed in amber, since QUBIC does not echo moves, and says when the keyboard is not read. Keys typed ahead wait; PULSE 1 discards those not yet taken, so that none typed into a program that has ended reach AMRMX.

**The machine**
- **The picture stays 12 × 12 inches**, as Adage documents it for every AGT, now with a thin margin of dark glass round it, on the Screen and on the scope's face in 3D, so that AMRMX's first letters and its command line are neither clipped nor smeared (R16).
- **AMRMX's text is evenly bright**: the eye's window now follows the frame period of a program that drives the display itself, about 33 ms for AMRMX, not DSPLY's 25 ms (R14). AMRMX's characters lean, from the slant it sets, as M. Howard remembers them.
- **The cables glow with their real traffic under AMRMX too**: the disk's as AMRMX reads the pack, the console's as keys and dials are read, the Teletype's as characters pass (R19).

**The installation in 3D**
- **The console keyboard is on the desk, and works**: a dark sloped case with light keys in front of the scope, where NCSU's photographs and the 1969 brochure show one, its layout ours, an ASCII keyboard of about 1970. Press its keys to type to AMRMX; keys typed on your own keyboard go down on it too. The desk is deeper, the scope further back.
- **The disk drive is the 1969 brochure's**, as M. Howard advised: the brown pack upright in a round bay, and a plate with rounded corners that moves with the heads as AMRMX reads the pack. One drive, beside the desk. **The tape drives are the ones in the photographs of Adage's plant**, two side by side. The array's and the interfaces' racks are closed panels, their invented fronts gone. The Room viewpoint is centered on the scope again.
- **PULSE 1 has its own row** above the function keys, in the strip and on the desk, as M. Howard recalls the box; the pedals are a group of their own, and tilt in 3D when pressed.
- **A part selected in 3D is let go by clicking it again**, or by Escape; a double-click still flies to it, and presses on keys, knobs and pedals never select.

**The page**
- **The README shows the real machine**: N. England's photograph of NCSU's console, about 1973–74, used with his permission.
- **Unload comes first in the Programs menu**, always in the same place, grayed while no program is loaded. Status messages fit on one line of a desktop window.
- `pnpm game-shots` also takes AMRMX's screen console, the console desk and the disk drive, for posts and letters.

## 0.0.6

The scope's phosphor is now the white one M. Howard remembers, and links to NCSU's games load reliably on a slow line.

- **The phosphor is white** (R14): a P7-like cool white flash with a long yellow-green afterglow, as M. Howard remembers NCSU's scope, in place of the P31-like green. Moving pictures leave a fading trail, and busy text is harder to read, as he recalls. The green is kept as `?phosphor=p31`.
- The pack's download gives up a stalled try after 20 seconds and tries three times, so a link to LIFE or Space War no longer waits for ever at "Fetching…" on a slow line (U19).
- LIFE's card no longer speaks of a zoom the Screen viewpoint does not have.
- `pnpm game-shots` (tools/game-shots.mjs) takes pictures of the panel, LIFE with a glider gun and Space War, for posts and letters.

## 0.0.5

The lab's own software runs. NCSU's monitor, AMRMX (1976), boots from M. Howard's dump of the lab's system pack, and two of its games, LIFE and Space War, play from the Programs menu. Getting there settled several of the processor's details from the lab's and Adage's own code.

**NCSU's software**
- **LIFE** and **Space War** in the Programs menu run unchanged from the pack under AMRMX, each with its card and link (`#program=life`, `#program=space-war`): Conway's Life on a 128 × 128 board, and the two-ship Space War with a foot pedal each for thrust (U19).
- **Boot AMRMX**, in the Panel tab, runs the monitor alone: it draws its banner on the scope with its own font, asks the date and takes statements typed on the Teletype (`LISTV(10)!` lists a volume). The pack (400 KB) is fetched from M. Howard's repository at a fixed commit, only when asked.
- For them, the vector generator and the array (R22), the Teletype's line (R23) and the disk (R24) are modeled at register level, from what DISP2, AMLD0 and the pack's programs show ([research/amrmx.md](research/amrmx.md)). The games are started by our own loader: AMRMX's statement for a core-image file is not on the surviving part of the pack.

**The processor**
- A store with 'O sets the word to −0, as every commented use in Adage's and NCSU's sources does; ARLS shifts through the sign as NORM does; the program interrupt's pivot is 77743; a priority service ends at its Jump Indirect only; a word sent to IR is the next instruction, so LIFE's 16,384-instruction chain runs (R1, R6, R10).
- The function keys and pedals reach S5 as Adage's switch routines read them: IC bit 9 selects keys 1–15, or the pedals and key 16 (R18). The strip has the two pedals.

**The installation**
- The Teletype is an ASR-35, the console desk AGTs used, at its documented size and in the shape photographs show (R17); the ASR-33 is kept as an option.
- The operator's control panel works, in a Panel tab and on the processor rack in 3D, with a Panel viewpoint: BR's lamp-buttons, the PRI switches, PULSE 1 (pressed again, it withdraws its request), RUN, HALT, PAUSE, STEP, CYCLE, RESET, ON and OFF, BTSP, IC 0 and IC 1 (R21).
- The Screen viewpoint's scope stays square in any window.
- The address bar keeps only the viewpoint, so a copied link opens the app as it starts; links with `#program=` made on purpose still work (U13).

**Also**
- The pack image is understood: the dump on tape is the pack's first 984 sectors, with the monitor and the games LIFE, QUBIC, Space War and BROSE ([research/ncsu-tapes.md](research/ncsu-tapes.md)).
- The overview: the array's size, a 19-inch rack of multiplying DACs (CCT21c); the function keys' layout.

## 0.0.4

The machine explained. A new document, written for engineers who know today's computers, explains the AGT-30 as a whole, so that what the simulator does, and what the manuals say, can be followed without the scans. It is shared now so that people who knew the machine can review it.

**The overview**
- [docs/agt30-overview.md](docs/agt30-overview.md): the AGT-30 for today's engineers, in ten sections and nine figures of our own: the machine at a glance, words and numbers, the DPR-2 processor, interrupts, the picture and the hybrid array, the input devices, the operator's panel and how the machine started, disks and tapes, the software, and what is known and what is not.
- Appendices: a glossary of Adage's names, every instruction with its code, the monitor's and DSPLY's statements and the picture items, and the sources.

**Also**
- The call with M. Howard of 2026-11-19 is summarized in [research/correspondence.md](research/correspondence.md): what he confirmed (PULSE 1's setting, PINT, booting with BTSP, the ASR-35, the phosphor's color, the disk), and the questions still open.
- US spelling throughout the documents and the page: color, center, license.

## 0.0.3

The simulator series' look, and phones. While the machine waits on M. Howard's answers, this release is about the page: it now looks and works like the series' other simulators (the Altair 8800 and the TRS-80), and it works on a phone.

**The look**
- The series' theme (U10): neutral grays round an amber primary, and the series' controls: top-bar tool buttons, tabs with icons, the segmented button (now also the Tube's time), fields, menus, tooltips, dialogs and the status line.
- The dock's handle is a row of its own, lit while dragged; dragging keeps the dock's foot where it is; the dock remembers its tab, height and fold (U1).
- The top bar keeps only the name, the tools and About: the tagline is gone, and its items share one center line.
- The Program tab's choices: the cards in a row are the same height.

**Phones** (P11, U2)
- The same app, packed down in steps; the console strip scrolls sideways; the notice that the page was made for a desktop is gone.
- The Tube on a phone: the overlays pack down to the top and the foot, the traces to a slim box, and the view is framed between them; the strip is left to the other viewpoints. The note and the traces let touches through to the 3D view, at every size.
- The Teletype's hint on empty paper sits under the date line, as wide as the paper in view.

**Finding your way**
- A way back (U17): the Programs menu ticks the program loaded and ends with Unload the program; the program card has Unload beside its title. Both reboot the terminal and show the list of programs again.
- About has References and Close buttons at its foot, as in the series; a new References tab lists the history, Adage's documents, M. Howard's tapes and documents, and the simulator's source and research (U16).

**Fixed**
- The Tube's traces sit just above the console strip, however tall it is; they had been partly covered.

## 0.0.2

The processor becomes the real DPR-2. Since v0.0.1, M. Howard's images of NCSU's tapes, with real ADEPT source and binaries, and Adage's own manual for the processor have come to light; the simulator now follows both, and a new tab shows the processor at work.

**The machine**
- The DPR-2 follows its manual (DPR2SPI; [research/dpr2-manual.md](research/dpr2-manual.md)), which the NCSU tapes bear out ([research/dpr2-encodings.md](research/dpr2-encodings.md)): the instruction layout and every code (R1, settled); AN and LS as defined, so −0 is negative and has lower significance; AS adding a sign-extended lower half to all of AR; 'F's operand the instruction itself; 'L, the operand in the next word; indirect chains, and 'X incrementing a word before it is read; JPSR keeping its word's upper half; the EAU's product and quotient as fractions, checked against the manual's examples (R6, settled); PINT on channel 14 (R10). The octal words in core are now the real machine's.
- A dial is read as on the AGT/30: GDD1 selects it, and the converter ADC5 puts it in S5 (R7).
- The assembler is ADEPT as its manual describes it (R8): macros, REPEAT and IREPEAT, conditional translation, STRING and ASCII, `.`, `$` externals, a space between terms as `+`, rotations, mnemonics as values, and the NCSU sources' instructions. All 34 routines of the NCSU tripp tape assemble to their binaries' words. TEXT fills only the words it needs.
- The monitor follows the 1971 AMRMX manual (R9): at start it asks the date, `MO/DA/YR = `, and the simulator answers it at once, so nothing waits on a new reader; it takes `V!`, `CORE!`, `DEC!`, `OCT!`, `MARK!` and `RLSE`, and answers `*` for an argument that does not evaluate.
- The programs' sources follow the real instruction set: a routine takes its arguments with `MDAR'I S`, then `MDAR'I'X S`, and returns with `JUMP'I'X S`; whole constants are loaded with 'L; loops count up, since 1 − 1 is −0.

**The page**
- A third dock tab, **Processor** (U15): the DPR-2's registers and interrupts, and core listed with the programs' symbols, read as instructions, display items or words; Go to an address or a symbol, places to go chosen from what runs and what is shown, and Follow, which keeps the processor's last instruction in view. It only looks. A view the real AGT never had.
- The dock starts at a share of the window's height, so the Teletype shows a dozen lines or more.
- The README is written for new users: a quick start, the machine's ideas beside the nearest thing today, and a guide to the page.

**Research and tools**
- Notes on the NCSU tapes, the DPR-2's block diagram and manual, and AMRMX on NCSU's system pack ([research/](research/)), and a log of our correspondence.
- `tools/amos-tape.mjs` reads the NCSU tape images; `tools/dpr2-pairs.mjs` pairs their source with their binaries; `tools/adept-check.mjs` assembles their sources and compares. The tapes themselves are not in the repository.
- `pnpm check` runs 113 tests, among them CPU-5 to CPU-10 and MON-5 to MON-6 for the above. The headless launcher never leaves Chrome running.

## 0.0.1

The first pre-release: small, honest about what it reconstructs, and good enough to show people who know the machine. It is public from the first commit, so nothing in it is there only to collect feedback (U12).

**The machine**
- One model in simulated time drives every view (D1, D2): the DPR-2 processor at instruction level, with its 30-bit one's-complement words and documented times; the hybrid array, x' = PS [D + SC (R x)], exact on its 15-bit inputs; the AVG1 vector generator; DSPLY walking the image every frame at 120 / (RATE + 1) a second, with ALL, CUT and BUMP; depth cueing, 10 : 1; the light pen and its hit table; the ASR-33 at 10 characters a second; the AMOS monitor and a subset of the ADEPT assembler.
- The DSPLY code tables are read from the manual's scan (DSPLY pp. 39-41); the instruction encodings, which no source found gives, are one table (R1). Everything else reconstructed is listed in the README and in [design/reconstructions.md](design/reconstructions.md), R1 to R20.

**Seven programs**, each typed on the Teletype by the Programs menu (U8): the letter A (FJCC68 Fig. 4); a cube turned by the dials (Fig. 7); a cube in perspective, its depth divided out by the processor and its rotation left to the array; the tunnel, with and without depth cueing (Figs. 15-16); a town from one house (p. 749); 3-D tic-tac-toe, after D. Ogden's game at NCSU, played with the light pen; and 1,000 random lines (Fig. 12), up to 4,000, when BUMP raises RATE and types it.

**The page**
- The installation in 3D, built from parameters with sizes measured from photographs or estimated (R16-R19): the desk and scope, the console's devices, the Teletype, four racks, two tape drives, two disk drives and the cables. Every part has a card and a close look.
- Four viewpoints, chosen from one menu: Room, Console, Screen (the picture close up, where the light pen works) and Tube (the scope cut open, the beam drawing in time slowed up to 100,000 times, with its X, Y and Z signals).
- The console strip: six dials, turned around their center or by small arrows; sixteen function keys and PULSE 1, in step with the desk in 3D; the light pen's state.
- The dock: the program's card, with its actions, a depth cueing switch, what is ours, its statements and source (with no program loaded, the list of programs to choose from); and the Teletype's paper and keyboard.
- The top bar: the Programs menu, its button naming the program loaded; Reboot; About.
- English only, every text a message (U11); desktop browsers only (U2).
- `?selftest` runs the acceptance checks in the page; `?phosphor=p4` or `p7` tries another phosphor (R14); `?debug` exposes the machine.

**Tools**
- `pnpm check` runs the reference check (forbidden names held only as digests), the strict JSDoc type check and 84 tests, among them the acceptance checks by area (WRD, IMG, ARR, VG, DSP, CRT, CPU, MON, ASM, TTY, PRG, SCN, APP).
- `pnpm shots` takes the release screenshots and the README's three pictures.
- CI runs the checks and REUSE on every push; GitHub Pages deploys `main` once they pass.
