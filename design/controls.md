# The controls layer: the machine's inputs from a PC's keyboard

**Status:** draft for review, 2026-12-08, for v0.0.10. Once approved, its decisions go into [../docs/ui-design.md](../docs/ui-design.md) (U5, U20 and a new U entry) and it stays here as the build's record, as [array-view.md](array-view.md) does.

**Why.** M. Howard asked for two people to play Space War from one keyboard (2026-12-08, [../research/correspondence.md](../research/correspondence.md)). Today a reader can press the machine's controls (the sixteen function keys, PULSE 1, the two foot pedals, the six dials) only with the pointer, one at a time, and a player of Space War holds three at once: a turn, fire and thrust. The real operator had both hands and both feet on them.

**What it is.** A layer of ours between the PC's input devices and the console's controls: a key held on the PC holds a control on the console. It is not a reconstruction: no program on the AGT mapped the typewriter keyboard to the function keys, and Space War reads only the box and the pedals (S5, [../research/amrmx.md](../research/amrmx.md), *Space War's keys*). Like dragging a dial with the mouse, it is a way to the machine's controls, said to be ours (P9). The machine and the programs are unchanged.

## 1. Goals

1. **Any program.** One layer for every program, the simulator's and NCSU's: whatever reads the function keys, the pedals or the dials gets them from the keyboard, with no code of its own.
2. **No clash with typing.** The keyboard already types to the machine, to the Teletype or the console keyboard (U20). At any moment it does one or the other, and the reader always sees which, and changes it with one key or one click.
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
3. **One click switches:** the switch in the strip (§3).
4. **What still types in Controls.** A text field with the focus takes its keys (U20, rule 3). The Teletype's paper, clicked or reached with Tab, is the Teletype (U20, rule 2): a click on the paper is a plain wish to type there, so it types there whatever the mode, and the status bar says *Keys: Teletype*; a click on the machine's controls or the stage gives the keys back to the mode.
5. **What still belongs to the page in Controls.** Tab and Shift-Tab, Escape, and keys with Cmd, Ctrl or Alt are the page's and the browser's, as in Typing (U20, rule 3): Ctrl-W would close the tab, and nothing of ours can stop it. So no default binding uses Ctrl, Alt or Cmd.
6. **A key not bound in Controls** does nothing to the machine, and the status line says so the first time in a while: *In Controls, keys press the console's controls; `` ` `` to type.* A reader who forgot the mode learns it at the first key, not after a lost statement.
7. **Nothing is left held.** A key auto-repeat is ignored; a control is released when its last key goes up, and every held control is released when the mode changes, the program changes, the page loses the focus (a click into another window, Cmd-Tab) or a dialog opens. A control held by a key and by the pointer at once is down until both let go.
8. **Shift is a control in Controls.** The pedals are the two Shift keys (§4); a key's binding does not change while Shift is held (keys are read by position, `KeyboardEvent.code`, not by the character Shift would make).

## 3. The UI

### 3.1 The switch, in the strip

The strip is the home of the console's controls (U5, P2), and the mode decides what the keyboard does to them, so the switch is in the strip, its first group, at the left, before the dials: it governs everything to its right, and is read first.

```
╭ Keyboard ────────╮ ╭ Dials ──────────────────────╮ ╭ Function keys ─╮ ╭ Pedals ─╮ ╭ Light pen ──╮
│ [⌨ Typing     ]  │ │  ◯    ◯    ◯    ◯    ◯    ◯ │ │      [P1]      │ │ [F1][F2] │ │ ✎ Screen    │
│ [🕹 Controls   ]  │ │ ‹0›  ‹1›  ‹2›  ‹3›  ‹4›  ‹5› │ │ ▢ ▢ ▢   ▢      │ │          │ │   only      │
│  ` switches      │ │                             │ │ ▢ ▢ ▢   ▢  …   │ │          │ │             │
╰──────────────────╯ ╰─────────────────────────────╯ ╰────────────────╯ ╰──────────╯ ╰─────────────╯
```

- **A two-way segmented button, stacked:** *Typing* and *Controls*, each with its icon, the current one filled (the theme's selected state). Under it, in the label's small type, *`` ` `` switches*. The group's label is **Keyboard**, the PC's: it is the one group of the strip that is not a console device, and it says so in its tooltip: *Your keyboard: typing to the machine, or pressing the console's controls (ours).*
- *(phase 2)* **A small button** on the group's label line, *Edit keys* (icon `tune`), opens the bindings dialog (§5), as the Dials group's label line holds its reset button (U5).
- **On a phone** the group is icons only, as the strip's other labels shrink there; it stays, for a phone with a keyboard.

### 3.2 Controls mode is seen on the controls themselves

While the keyboard drives them, the controls wear their keys, like a game's on-screen key hints:

```
Typing                                Controls
╭ Function keys ──────╮               ╭ Function keys ─────────────╮  (the strip's outline in the
│        [P1]         │               │         [P1 ⌫]             │   accent color)
│  0   1   2     3    │               │  0 1   1 5   2 6     3 -   │
│  4   5   6     7    │               │  4 Q   5 T   6 Y     7 P   │  each key's binding a small
│  8   9   10    11   │               │  8 A   9 G  10 H    11 L   │  keycap in its corner
│  12  13  14    15   │               │ 12 Z  13 B  14 N    15 ,   │
╰─────────────────────╯               ╰────────────────────────────╯
 Pedals  F1  F2                         Pedals  F1 ⇧L   F2 ⇧R
 Dials ‹0› ‹1›                          Dials  ‹← 0 →›  ‹↓ 1 ↑›  ‹[ 2 ]›  ‹; 3 '›
```

- **Keycaps.** Each bound control shows its key in a small keycap, in its corner (a key, a pedal) or on its arrows (a dial). The keycap shows the character of the reader's own layout where the browser tells it (`navigator.keyboard.getLayoutMap()`, in Chromium), else the US one. In Typing the keycaps are gone, and a control's tooltip still names its key (*Key 4 · Q in Controls*).
- **The strip's outline** takes the accent color in Controls, a quiet frame that says "the keyboard is here" without covering anything (P1).
- **Held keys** press their controls visibly, as a click does: down in the strip, down and amber on the desk in 3D (U5, P2).

### 3.3 The status bar

It already says where typing goes (U20, rule 6). It gains:
- **Keys: controls**, and while keys are held, what they hold, by the console's names: *Keys: controls · held: 4, 12, F1*. This is the key tester for everyday use: a reader whose keyboard drops a third key held sees it here at once.
- **Keys: Teletype** when the paper has the focus, whatever the mode (§2, rule 4).

The status bar only reports: the switch has one home, in the strip (P2).

### 3.4 When a program starts in Controls

Loading Space War or LIFE switches to Controls, and the status line says so once, in a sentence that teaches the mode: *Space War is played on the function keys: your keyboard presses them now (1 Q A Z, - P L , and the Shift keys). `` ` `` to type.* The switch's new state is shown with a short highlight of the group (honoring `prefers-reduced-motion`).

### 3.5 The program card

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

Opened by *Edit keys* in the strip's Keyboard group.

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

Space War's players hold at most a turn, fire and thrust each: two keys and a Shift a player, four keys and both Shifts for two. A USB keyboard reports up to six keys besides its modifiers, and most report Shift apart from the matrix of the other keys, so the pedals on Shift are safe. Many keyboards, laptops' most, lose some combinations of three or four keys held together ("ghosting"), which depends on the keyboard; keys at opposite ends, as the two players' columns, collide least. The simulator cannot know a keyboard's limits, so it shows them (the status bar's *held*, §3.3; the dialog's tester, §5) and lets the reader move a key (§5). Gamepads (§7) are the real answer for two players, as for PC games.

Windows opens its Sticky Keys prompt when Shift is pressed five times in a row; a pedal tapped so may bring it up. The card for Space War says how to turn the shortcut off (Windows' Accessibility settings) *(to verify on Windows)*.

## 7. Gamepads *(phase 3)*

The same layer, a second source: through the browser's Gamepad API, each pad a player. Its standard mapping: the face and shoulder buttons a column of function keys and the player's pedal (a trigger), the left stick dial 0 and 1 (or the joystick, once it is in the strip), the right stick dials 2 and 3. The Keyboard group shows *🎮 2* when pads are connected. A design of its own when it comes.

## 8. The light pen and the joystick

**The light pen** stays on the pointer: on the Screen the pointer is the pen, and its button the fingertip switch (U5). This release takes it to register level; the layer only lists it in the dialog, unbound. **The joystick** is drawn in 3D but not in the strip (U5); it waits for a program that reads it, then for gamepads.

## 9. Phases

1. **v0.0.10, phase 1:** the two modes, the switch and `` ` ``, each program's start in its manifest, the standard layout fixed, the keycaps and the strip's outline, the status bar's *Keys: controls · held*, the card's keyboard line, release on blur; U5 and U20 amended, a new U entry.
2. **Phase 2** (v0.0.10 if time allows, else after): the bindings dialog, the tester, each program's start chosen by the reader.
3. **Phase 3:** gamepads.

## 10. Checks

- A key held in Controls holds its control on the machine (S5's bit, a dial's value moving), shows it down in the strip and in 3D, and lets it go on key-up; auto-repeat changes nothing.
- Two players' keys at once (1, Z, left Shift; `,`, `-`, right Shift) hold 0, 12, F1, 15, 3, F2 together.
- In Controls nothing reaches the Teletype or the console keyboard, but a focused text field or the paper still types; `` ` `` switches back and forth and never reaches the machine.
- Loading Space War or LIFE starts Controls; Unload, Reboot and the other programs start Typing.
- Blur, a mode change, a program change and an open dialog release every held control.
- No binding uses a key the page or the browser keeps (Tab, Escape, Ctrl, Alt, Cmd, `` ` ``).
- The status bar says *Keys: controls* and what is held.

## 11. Rejected

- **A partial layer** that catches only its own keys and lets the rest type: a statement typed under AMRMX would press function keys (§2).
- **Switching by what the program reads.** Every program that reads S5 would need watching, and AMRMX's own frame may read it too: the mode would change under the reader's hands. The program's manifest says how it starts; the reader changes it.
- **The switch in the status bar**, where the mode is shown: far from the controls it changes, and a second home for one control (P2). The status bar reports; the strip switches.
- **A held modifier as the switch** (Controls while Alt is held): two hands cannot play and hold it, and Alt is the browser's.
- **One layout per program.** Space War's and LIFE's columns would differ, and a reader would learn each; one layout, the box across the keyboard, serves both, and M. Howard's two players fall out of it.
- **Ctrl or Alt as pedals:** Ctrl with W closes the tab, and Alt opens Windows' menus.
