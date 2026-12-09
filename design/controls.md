# The controls layer: the machine's inputs from a PC's keyboard

**Status:** approved 2026-12-08, for v0.0.10; phase 1 built (docs/ui-design.md, U22, U5, U20); phase 2 built 2026-12-09 (U22 items 8 and 9, U5). In the build, the strip folds by blocks, not groups: the function keys and the pedals, one block between the separators, fold as one (the reader, 2026-12-09); any block may be folded by hand, by a ‹ at its top right, until the program changes. Folded blocks keep their height (the strip never changes height, as the reader asked on 2026-12-08), and the dialog's dials 4 and 5 take keys though none are bound by default. Decided in review: PULSE 1 on Backspace; phase 2 in v0.0.10; folding the strip's unused groups. Once approved, its decisions go into [../docs/ui-design.md](../docs/ui-design.md) (U5, U20 and a new U entry) and it stays here as the build's record, as [array-view.md](array-view.md) does.

**Why.** M. Howard asked for two people to play Space War from one keyboard (2026-12-08, [../research/correspondence.md](../research/correspondence.md)). Today a reader can press the machine's controls (the sixteen function keys, PULSE 1, the two foot pedals, the six dials) only with the pointer, one at a time, and a player of Space War holds three at once: a turn, fire and thrust. The real operator had both hands and both feet on them.

**What it is.** A layer of ours between the PC's input devices and the console's controls: a key held on the PC holds a control on the console. It is not a reconstruction: no program on the AGT mapped the typewriter keyboard to the function keys, and Space War reads only the box and the pedals (S5, [../research/amrmx.md](../research/amrmx.md), *Space War's keys*). Like dragging a dial with the mouse, it is a way to the machine's controls, said to be ours (P9). The machine and the programs are unchanged.

## 1. Goals

1. **Any program.** One layer for every program, the simulator's and NCSU's: whatever reads the function keys, the pedals or the dials gets them from the keyboard, with no code of its own.
2. **No clash with typing, and never a lost key.** The keyboard already types to the machine, to the Teletype or the console keyboard (U20). At any moment it does one thing, and the reader sees which before typing and where each key went after it, where the eyes are: in the strip, at the destination, and when it changes (§3.1–§3.4). This answers an older trouble too: since v0.0.7 the only sign of where typing goes is a small label at the status bar's right, easily missed.
3. **Easy to learn and to follow.** The controls show their keys on themselves while the keyboard drives them; a key held shows its control down, in the strip and in 3D, as a click does now.
4. **Configurable** *(phase 2)*: the reader may bind any key to any control, and choose how each program starts.
5. **All the inputs.** The function keys, PULSE 1, the pedals and the dials from the keyboard; the light pen stays on the pointer; gamepads *(phase 3)* for the dials, the joystick and the keys.

*Not for:* a phone or tablet without a keyboard (P11); multi-touch on the strip is a design of its own, much later.

## 2. Two modes: Typing and Controls

At any moment the keyboard is in one of two modes:

| Mode | Where keys go | Icon |
|---|---|---|
| **Typing** | to the device the running monitor reads, the Teletype or the console keyboard, as today (U20) | `keyboard` |
| **Controls** | to the console's controls, by the layout in §4 | `sports_esports` |

**Why a mode, not one layer that catches only its own keys.** A partial layer looks convenient but cannot be trusted: under AMRMX the reader types `QUIT!` and presses the function keys Q, U and I stand for. Every key would need the reader to know which layer it falls in. A mode is one fact, shown in one place.

### Rules

1. **Each program starts in its own mode.** The manifest says which (`"keys": "controls"`); the default is Typing. Space War and LIFE start in Controls: they are played on the function keys and read no typing. AMRMX, QUBIC (moves typed on the console keyboard), BROSE (a statement) and the simulator's programs (statements on the Teletype, dials by the pointer) start in Typing. Unload and Reboot return to Typing. *(phase 2: the reader may change a program's start, remembered.)*
2. **One key switches:** `` ` `` (the key left of 1, below Escape; by its position, `Backquote`, whatever the layout). It is the key games use for their console, and the only key left of the number row on most keyboards. It is not a character of the Teletype's or the console keyboard's: the ASR-35 has the 64 upper-case characters, `` ` `` not among them (until now it reached the machine as a code no program reads). It works in both modes, in every viewpoint, except in a text field or an open menu or dialog (U20, rule 3).
3. **One click switches:** the switch in the strip's Keys group (§3.1).
4. **What still types in Controls.** A text field with the focus takes its keys (U20, rule 3). The Teletype's paper, clicked or reached with Tab, is the Teletype (U20, rule 2): a click on the paper is a plain wish to type there, so it types there whatever the mode, and the Keys group says *→ Teletype*; a click on the machine's controls or the stage gives the keys back to the mode.
5. **What still belongs to the page in Controls.** Tab and Shift-Tab, Escape, and keys with Cmd, Ctrl or Alt are the page's and the browser's, as in Typing (U20, rule 3): Ctrl-W would close the tab, and nothing of ours can stop it. So no default binding uses Ctrl, Alt or Cmd.
6. **A key not bound in Controls** does nothing to the machine, and the status line says so the first time in a while: *In Controls, keys press the console's controls; `` ` `` to type.* A reader who forgot the mode learns it at the first key, not after a lost statement.
7. **Nothing is left held.** A key auto-repeat is ignored; a control is released when its last key goes up, and every held control is released when the mode changes, the program changes, the page loses the focus (a click into another window, Cmd-Tab) or a dialog opens. A control held by a key and by the pointer at once is down until both let go.
8. **Shift is a control in Controls.** The pedals are the two Shift keys (§4); a key's binding does not change while Shift is held (keys are read by position, `KeyboardEvent.code`, not by the character Shift would make).
9. **A program played in Controls that asks for a statement gets Typing until it is answered** *(v0.0.10)*. LIFE saves and loads figures through AMRMX (function keys 3 and 2): it prints its instructions on the Teletype and waits for a statement on the console keyboard. While it waits, the processor runs AMRMX's code, not LIFE's, which on its board it never does: more than nine instructions in ten in AMRMX's code over 0.3 s, once the program's own code has run, is a program waiting (ours, `Bare.watchAsking`). Then the keys switch to Typing, and back to Controls once it runs its own code again, unless the reader switched meanwhile; each switch is announced as §3.4 has it. Space War, played, never trips it.

## 3. The UI

### 3.1 Where your keys go: the Keys group, in the strip

**The problem it solves.** Since v0.0.7 typing goes to the device the running monitor reads, the Teletype or the console keyboard (U20), and the only sign of it is *Keys: …* at the right of the status bar. Readers do not look there when a key seems lost: they look at the picture, the paper and the controls. With Controls a third destination comes, and the question "where does my key go?" has to be answered where the eyes already are, before the key, and at the key.

Three answers, one in each place the reader looks:
1. **The Keys group** in the strip, its first group: the one home of the keyboard's state and its switch (this section).
2. **The destination itself** shows that it receives, as a text editor's caret does (§3.2, §3.3).
3. **A change the reader did not make is announced** at the moment it happens (§3.4).

The strip is on screen in every viewpoint (but the Tube on a phone, P11), it is the home of the console's controls (U5, P2), and the mode decides what the keyboard does to them: so the group is there, leftmost, before the dials: it governs everything to its right, and is read first.

```
╭ Keys ──── ` ─────────────╮ ╭ Dials ─────────────────╮ ╭ Function keys ─╮ ╭ Pedals ─╮ ╭ Light pen ─╮
│ [ ⌨ Typing | 🕹 Controls ] │ │  ◯   ◯   ◯   ◯   ◯   ◯ │ │      [P1]      │ │ [F1][F2] │ │ ✎ Screen   │
│  → Console keyboard       │ │ ‹0› ‹1› ‹2› ‹3› ‹4› ‹5› │ │ ▢ ▢ ▢   ▢      │ │          │ │   only     │
│    111▏                   │ │                        │ │ ▢ ▢ ▢   ▢  …   │ │          │ │            │
╰──────────────────────────╯ ╰────────────────────────╯ ╰────────────────╯ ╰──────────╯ ╰────────────╯
```

- **The switch:** a two-way segmented button, *⌨ Typing* and *🕹 Controls*, the current one filled (the theme's selected state). Its labels never change: it is the reader's choice. The label line shows the key that switches, a keycap *`` ` ``*.
- **The destination line**, under it, in the strip's body type, not the labels' small type: an arrow and the name of what receives the keys now, as the console names it. It is the machine's answer, not the reader's choice, so it is text, not a button:

| Situation | Switch | Destination line | Color |
|---|---|---|---|
| Typing, the monitor reads the Teletype (the simulator's monitor, AMRMX on the Teletype) | Typing | → Teletype | normal |
| Typing, AMRMX on the console keyboard, and NCSU's games under it | Typing | → Console keyboard | normal |
| Typing, AMRMX not reading it (IC bit 15 clear: BROSE's pause) | Typing | → Console keyboard, *not read now* under it | amber |
| The paper has the focus, the monitor reading the console keyboard (U20, rule 2) | Typing or Controls | → Teletype · not read | amber |
| A text field has the focus | (dimmed) | → Text field | dim |
| Controls | Controls | → Console controls | accent |
| Controls, keys held | Controls | → Console controls · 4 12 F1 | accent |

- **The keys, at the key.** For three seconds after a key, the destination line shows the last keys typed (*→ Console keyboard · 111*), Return clearing them, as the status bar does today (U20, rule 6), and the line flashes softly with each key (honoring `prefers-reduced-motion`): the reader's eye, drawn to the strip by the key, finds where it went. In Controls it shows what is held, by the console's names, as long as it is held: the key tester for everyday use, where a keyboard that loses a third key held shows it at once (§6).
- **Amber means "it went, but nobody listens."** A key typed while the line is amber flashes it amber, and the status line says why once (*AMRMX reads the console keyboard; keys on the paper go to the Teletype, which it does not read*, as today).
- **The tooltip** of the group says the rules in two lines: *Your keyboard types to the device the program reads, or, in Controls, presses the console's controls (ours). `` ` `` switches.*
- **The status bar's *Keys: …* moves here** (U20, rule 6, amended): one home for the keyboard's state (P2). The status line keeps its sentences for what happens (P7).
- **For a screen reader,** the destination line is a live region, polite, announcing a change of destination or mode, but not each key.
- *(phase 2)* **A small button** on the group's label line, *Edit keys* (icon `tune`), opens the bindings dialog (§5), as the Dials group's label line holds its reset button (U5).
- **On a phone** the group is icons only, as the strip's other labels shrink there: the switch's two icons and the destination's icon (⌨ with a small *T* or *C*, 🕹), the destination in its tooltip; it stays, for a phone with a keyboard.

### 3.2 Typing: the device shows that it receives

The device that receives the keys shows it, where the reader looks for the text:

- **The Teletype's paper** has a print position already (the cell after the last character, `tty-cursor`). It becomes a caret that says so: **solid and blinking** while keys go to the Teletype and the monitor reads it; **hollow** while keys go to it unread (amber, as the line); **dim and still** while keys go elsewhere: the print head is there, but your keys are not.
- **The Teletype's tab** in the dock, while the Teletype receives the keys and its paper is not on screen (another tab chosen, or the dock folded), carries a small keyboard badge that flashes with each key: the keys are printing where the reader cannot see. A click on the tab shows the paper, as now. The dock is not opened for the reader (P3).
- **The console keyboard** on the desk in 3D: a key typed goes down there, as a function key pressed in the strip goes down on the desk (U5, P2), and the keyboard is lit softly while it receives. On the Screen, nothing is drawn over the picture (P1, P9): what AMRMX echoes is the machine's answer, and the destination line says the rest.
- **A text field** has its own caret, the browser's.

### 3.3 Controls: the controls wear their keys

While the keyboard drives them, the controls wear their keys, like a game's on-screen key hints:

```
Typing                                Controls
╭ Function keys ──────╮               ╭ Function keys ─────────────╮  (the switch's Controls
│        [P1]         │               │         [P1 ⌫]             │   segment amber)
│  0   1   2     3    │               │  0 1   1 5   2 6     3 -   │
│  4   5   6     7    │               │  4 Q   5 T   6 Y     7 P   │  each key's binding a small
│  8   9   10    11   │               │  8 A   9 G  10 H    11 L   │  keycap in its corner
│  12  13  14    15   │               │ 12 Z  13 B  14 N    15 ,   │
╰─────────────────────╯               ╰────────────────────────────╯
 Pedals  F1  F2                         Pedals  F1 ⇧L   F2 ⇧R
 Dials ‹0› ‹1›                          Dials  ‹← 0 →›  ‹↓ 1 ↑›  ‹[ 2 ]›  ‹; 3 '›
```

- **Keycaps.** Each bound control shows its key in a small keycap, in its corner (a key, a pedal) or on its arrows (a dial). The keycap shows the character of the reader's own layout where the browser tells it (`navigator.keyboard.getLayoutMap()`, in Chromium), else the US one. In Typing the keycaps are gone, and a control's tooltip still names its key (*Key 4 · Q in Controls*).
- **The Controls segment** of the switch is amber while it is chosen: the mode shown in one place, the keycaps on the controls saying the rest. *(Built at first as an accent outline round the whole strip; dropped on 2026-12-09, the reader finding a frame always on distracting, and doubled by the Keys group's ring.)*
- **Held keys** press their controls visibly, as a click does: down in the strip, down and amber on the desk in 3D (U5, P2).

### 3.4 When the destination changes by itself

The lost keys come mostly from a change the reader did not make: AMRMX booting and taking the console keyboard, a program loading in Controls, LIFE asking for a figure's name (§2, rule 9), BROSE pausing, Unload returning to the simulator's monitor. Each such change is announced where it is made visible:
- **The thing that changed pulses once** (honoring `prefers-reduced-motion`): the switch, when a program sets the mode; the destination line, when the machine's destination changes. *(Built at first as a ring round the whole Keys group; changed on 2026-12-09.)*
- **The status line** says it in a sentence that teaches: *Keys now go to the console keyboard: AMRMX reads it.* *Space War is played on the function keys: your keyboard presses them now (1 Q A Z, - P L , and the Shift keys). `` ` `` to type.* *Keys go to the Teletype again: the simulator's monitor reads it.*
- A change the reader made (the switch, `` ` ``, a click on the paper) is not announced in the status line: the reader saw it happen.

### 3.5 A shorter strip: compact groups, and the ones a program does not use folded

The Keys group adds about 150 px to a strip of 744 (at a desktop's size; a phone's scrolls today, 640 px in 374). Measured on a mock in the page itself (2026-12-08):

| Strip | Width |
|---|---|
| Today: Dials, Function keys, Pedals, Light pen | 744 px |
| With Keys, and the dials and the pen made compact | 730 px |
| Then, the cube: Function keys and Pedals folded | 640 px |
| Then, Space War: Dials folded | 580 px |

1. **Compact groups, always.**
   - **The light pen** becomes an icon (40 px, not 140 of text): grayed off the Screen, its reason in its tooltip and, when used, in the status line, as now (P6). *Since v0.0.10* a small mouse or hand beside it says what plays the pen on this device (the primary pointer, then the last one pressed), and pressing or tapping it says how in the status line, which a touch screen shows where it shows no tooltip.
   - **The dials**: knobs of 34 px, not 42, their step arrows narrower; the six still in a row (308 → about 250 px).
2. **A group the running program does not use is folded** to its label over a small chip (the group's outline, ›), by the manifest's `controls` (it already lists them: the cube `dials`, Space War `keys`, LIFE `keys` and `dial0`). A click on the chip unfolds it, until the program changes; a program that lists none (AMRMX, BROSE) folds nothing. Folded is not hidden (P6): the group is where it was, labeled, one click away, and its keys still work in Controls.
3. **The Keys group on a phone** shows the switch's two icons and the destination's icon, its name in the tooltip (§3.1); the strip still scrolls sideways there when it must (P11).

*Why folding by the program:* the standard ways to shorten a long toolbar are an overflow menu (Material's toolbars), wrapping to a second row, collapsible panels (Figma's, Blender's), and contextual toolbars that show what the task uses (a ribbon's contextual tabs, an editor's options bar). An overflow menu cannot hold a key down; a second row covers more of the machine (P1). Folding by context keeps the controls direct and puts what the program reads in front: the strip of the cube is its dials, the strip of Space War its keys and pedals, as the operator's hands went to them.
*Rejected:* folding by the window's width (priority+): the same program's strip would change with the window, and the groups dropped first would be the ones a program needs.

### 3.6 The program card

Its *How to use* names keys as the console has them, as today, and a line under it, generated from the bindings, gives the PC's keys for the controls the program uses (the manifest's `controls`):

> **On your keyboard** (Controls, `` ` `` switches): player 1, 1 Q A Z and left Shift; player 2, - P L , and right Shift; the game's keys, the middle columns, 5 T G B and 6 Y H N.

Generated, so that it follows the reader's own bindings *(phase 2)*.

## 4. The standard layout

One layout for every program, so that a reader learns it once: **the function-key box laid across the keyboard**, column by column, as M. Howard proposed for Space War's two players, and the rest where the hands fall.

| Console control | Keys (US positions) | Why |
|---|---|---|
| Function keys, column 1 (0, 4, 8, 12) | `1` `Q` `A` `Z` | the keyboard's left column; M. Howard's player 1 |
| Column 2 (1, 5, 9, 13) | `5` `T` `G` `B` | the middle of the keyboard |
| Column 3 (2, 6, 10, 14) | `6` `Y` `H` `N` | beside it |
| Column 4 (3, 7, 11, 15) | `-` `P` `L` `,` | the keyboard's right column; M. Howard's player 2 |
| PULSE 1 | `Backspace` | above column 4's top; PULSE 1 is the machine's abort, and Backspace no character in Controls |
| Foot pedals F1, F2 | left and right `Shift` | a player's pedal under each hand's little finger; modifiers are reported apart from other keys, so they are seldom lost (§6) |
| Dial 0 | `←` `→` | the dials programs use most come first: the letter A's and the cube's 0, 1 and 2; LIFE's speed, 0 |
| Dial 1 | `↓` `↑` | |
| Dial 2 | `[` `]` | |
| Dial 3 | `;` `'` | |
| Dials 4 and 5 | none by default | no program here reads them; bindable in phase 2 |

- **The columns keep their order** left to right, and each its rows top to bottom, so the box's shape is the keys' shape: Space War's player 1 turns with 1 and Q, fires with Z, thrusts with left Shift; player 2 turns with , and L, fires with -, thrusts with right Shift.
- **A dial** turns while its key is held, a full travel in about 4 s, from its position (absolute, the knob in the strip following); a tap steps it 1/32, as the strip's arrows (U5). Down first, up second, as the strip's arrows.
- **No key is bound twice**, and no binding uses Ctrl, Alt, Cmd, Tab, Escape, Return, Space or `` ` `` (§2).

## 5. The bindings dialog *(phase 2)*

Opened by *Edit keys* in the strip's Keys group.

```
┌ Keyboard: the console's controls ──────────────────────────────────────── ✕ ┐
│  Click a control, then press the key for it.            [Reset to standard]  │
│                                                                              │
│   Function keys              Pedals        Dials                             │
│        [P1 ⌫]                F1 ⇧L         0  ← →    3  ; '                  │
│   0 1   1 5   2 6    3 -     F2 ⇧R         1  ↓ ↑    4  — —                  │
│   4 Q   5 T   6 Y    7 P                   2  [ ]    5  — —                  │
│   8 A   9 G  10 H   11 L                                                     │
│  12 Z  13 B  14 N   15 ,                                                     │
│                                                                              │
│  Try your keys: hold them; the controls they press light here.               │
│  Your keyboard reports now: Q Z ⇧L                                           │
│                                                                              │
│  Start in Controls for:  ☑ Space War  ☑ LIFE  ☐ QUBIC  ☐ AMRMX  …            │
└──────────────────────────────────────────────────────────────────────────────┘
```

- **Binding by pressing**, as games do: a control clicked waits for a key (*Press a key…*, Escape cancels); a key already bound elsewhere moves here, and the status line in the dialog says from where.
- **The key tester** is the same drawing: held keys light their controls, and the line below lists what the keyboard reports, so a reader finds which combinations their keyboard loses before a game does.
- **Each program's start**, Typing or Controls.
- **Kept in the browser** (`localStorage`, `agt30.controls`), with the layout's version, so that a later standard layout does not mix with an old one.

## 6. Several keys at once

Space War's players hold at most a turn, fire and thrust each: two keys and a Shift a player, four keys and both Shifts for two. A USB keyboard reports up to six keys besides its modifiers, and most report Shift apart from the matrix of the other keys, so the pedals on Shift are safe. Many keyboards, laptops' most, lose some combinations of three or four keys held together ("ghosting"), which depends on the keyboard; keys at opposite ends, as the two players' columns, collide least. The simulator cannot know a keyboard's limits, so it shows them (the Keys group's held keys, §3.1; the dialog's tester, §5) and lets the reader move a key (§5). Gamepads (§7) are the real answer for two players, as for PC games.

Windows opens its Sticky Keys prompt when Shift is pressed five times in a row; a pedal tapped so may bring it up. The card for Space War says how to turn the shortcut off (Windows' Accessibility settings) *(to verify on Windows)*.

## 7. Gamepads *(phase 3)*

The same layer, a second source: through the browser's Gamepad API, each pad a player. Its standard mapping: the face and shoulder buttons a column of function keys and the player's pedal (a trigger), the left stick dial 0 and 1 (or the joystick, once it is in the strip), the right stick dials 2 and 3. The Keys group shows *🎮 2* when pads are connected. A design of its own when it comes.

## 8. The light pen and the joystick

**The light pen** stays on the pointer: on the Screen the pointer is the pen, and its button the fingertip switch (U5); on a touch screen the finger is the pen, touching closes the switch and lifting opens it. While the switch is down a ring on the picture shows the pen's field of view, to scale (since v0.0.10). This release takes it to register level; the layer only lists it in the dialog, unbound. **The joystick** is drawn in 3D but not in the strip (U5); it waits for a program that reads it, then for gamepads.

## 9. Phases

1. **v0.0.10, phase 1:** the Keys group (switch, `` ` ``, destination line with the last keys and the held controls), the destination shown at the device (the paper's caret, the Teletype tab's badge, the 3D keyboard's keys), changes announced, the status bar's *Keys:* moved to the strip; the two modes, each program's start in its manifest, the standard layout fixed, the keycaps and the strip's outline, the card's keyboard line, release on blur; U5 and U20 amended, a new U entry.
2. **v0.0.10, phase 2** (decided 2026-12-08): the bindings dialog, the tester, each program's start chosen by the reader; the strip made compact and folded by the program (§3.5).
3. **Phase 3:** gamepads.

## 10. Checks

- A key held in Controls holds its control on the machine (S5's bit, a dial's value moving), shows it down in the strip and in 3D, and lets it go on key-up; auto-repeat changes nothing.
- Two players' keys at once (1, Z, left Shift; `,`, `-`, right Shift) hold 0, 12, F1, 15, 3, F2 together.
- In Controls nothing reaches the Teletype or the console keyboard, but a focused text field or the paper still types; `` ` `` switches back and forth and never reaches the machine.
- Loading Space War or LIFE starts Controls; Unload, Reboot and the other programs start Typing.
- Blur, a mode change, a program change and an open dialog release every held control.
- No binding uses a key the page or the browser keeps (Tab, Escape, Ctrl, Alt, Cmd, `` ` ``).
- The Keys group's destination line names the receiver in every row of §3.1's table, with the last keys typed and the controls held; the status bar no longer has *Keys:*.
- The paper's caret is solid, hollow or dim as §3.2 says; the Teletype's tab carries the badge while it receives unseen; a key typed on the console keyboard goes down on the desk in 3D.
- Booting AMRMX, loading Space War, BROSE's pause and Unload each announce the new destination once; the switch and `` ` `` do not.

## 11. Rejected

- **A partial layer** that catches only its own keys and lets the rest type: a statement typed under AMRMX would press function keys (§2).
- **Switching by what the program reads.** Every program that reads S5 would need watching, and AMRMX's own frame may read it too: the mode would change under the reader's hands. The program's manifest says how it starts; the reader changes it.
- **Where keys go only in the status bar** (since v0.0.7): at the screen's edge, in small type, after the reader's sentences, it is not where a reader looks when a key seems lost. Moved to the strip (§3.1).
- **The switch in the status bar:** far from the controls it changes.
- **An overlay on the stage** naming the destination: it covers the machine (P1).
- **The Teletype's tab opened for the reader** when keys go to it unseen: it changes a layout the reader chose (P3); the tab's badge says it instead.
- **A choice of device for typing** (Teletype or console keyboard, by hand): the device is the monitor's, as at the machine, and a key to a device no one reads is never what a reader wants; the paper's focus is the one exception, as at the machine (U20, rule 2).
- **A held modifier as the switch** (Controls while Alt is held): two hands cannot play and hold it, and Alt is the browser's.
- **One layout per program.** Space War's and LIFE's columns would differ, and a reader would learn each; one layout, the box across the keyboard, serves both, and M. Howard's two players fall out of it.
- **Ctrl or Alt as pedals:** Ctrl with W closes the tab, and Alt opens Windows' menus.
- **Escape as the switch.** It is the more familiar key for leaving a game, but it is taken: it climbs a viewpoint (U3), closes a menu or a dialog, cancels a binding (§5), and leaves full screen, where browsers keep it. As a two-way switch it would do two things at once; as a way out of Controls only, the reader would need a second key in. `` ` `` is free on every layout by position (`Backquote`), and is the games' console key.
