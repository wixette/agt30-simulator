# The NCSU tapes

What survives of the software of NCSU's AGT-30, as far as we have cataloged it. M. Howard kept 7-track tapes from the lab; they were read at the Computer History Museum in 2022 with L. Shustek's readtape (556 BPI, NRZI), and he published the images with tools for Adage's tape and disk formats (MH25). This page lists what is on them and what each find could settle. The images are cited by their path in MH25; none is copied here. Since v0.0.2 the simulator takes its instruction encodings from them, and its assembler reproduces their binaries; no program from them runs in it yet.

Cataloged on 2026-11-11 by reading the tape headers and the pack's volume directory with the formats below; `tools/amos-tape.mjs` lists and extracts a tape's files. File numbers are octal, as AMOS numbers them; lengths are in 30-bit words.

## The formats

- **Tape records.** Each record starts with four words: the record and file numbers (15 bits each); the file's name (five 6-bit characters); the date (year from 1964, month, day) and the record's length; and the file's type, version, revision and origin. A one's-complement checksum follows the data.
- **Characters.** Source text is in AMOS's 6-bit code as the Teletype prints it (ADEPT pp. 23–24): code 00 prints `[` and starts a comment, 07 is `\` (ADEPT's concatenation), and a line ends with 15, its word filled with 15s. A word of two backspaces, an X and two nulls (7777700000) marks a new page and is not part of the text.
- **File types.** SYMS, DATA, RELOC (relocatable binary), ASCII, TEXT, RLSYM (its symbols), PRNTR, ATEXT (ADEPT source in 6-bit characters, five a word), BIN, DUMP (a core image), DISK, MACRO.
- **The disk pack.** 104-word sectors; 8 sectors on each of 2 surfaces make a cylinder; 203 cylinders. A volume directory at the start of the pack names the volumes and the files in each.

## The disk drive: DMS2, not DMS3

Checked on 2026-12-01. NCSU's drive was Adage's DMS2, the disk the AGT-30 was sold with in 1968–70, not the DMS3 of the 1972 manual.

- **DMS2** (PRM1, DSKIO p. 1): "Each unit consists of two removable disk packs; each pack containing two recording surfaces which have 203 concentric tracks", eight 104-word sectors a track, 16 a cylinder; 337,792 words a pack, 675,584 a unit, up to four units on the DMS2-P1 controller. AMRMX's versions 13–16, for the AGT/10, /30 and /50, all require DMS2-P1 (PRM1, AMRMX), and DMS2 is the disk on the DPR-2's block diagram (DPR2BD). The 1968 paper gives 3.1 million characters with one unit, 12.5 million with four (FJCC68). DSKIO selects a pack by a word with the unit in bits 27–28 and the pack in bit 29 (DSKIO, status and seek calls); AMOS's volumes are divisions of a pack, numbered pack × 100 + volume, so volume 130 is volume 30 of pack 1.
- **DMS3** (GIM72, for the DPR4): up to four drives, each with "two disks of equal storage capacity, one fixed and one in a removable cartridge", 6.75 or 13.5 million characters a drive, 35 ms average seek. A later system, with a fixed disk the DMS2 did not have. No Adage document we have names its maker.
- **M. Howard's account fits the DMS2** (MH26: the call of 2026-11-19, the messages of 2026-11-28 and 2026-12-01). The 1969 brochure's drive (BRO69) is "almost exactly what we had", the one "shipped with the machine". Its two packs were mounted on a common horizontal shaft, spinning like the wheels of a railway car, one at the front of the cabinet and one at the back, so both were mounted at once. Each pack had two oxide disks with the heads between them, two active surfaces, which is why a cylinder is eight sectors on one surface and eight on the other. NCSU had one such unit, drives 0 and 1 (packs 0 and 1), and later four drives of the same type donated by Exxon in plain steel cabinets. A "pancake" motor moved the heads, and a toothed cam and a solenoid seated them on a track with an audible whack. The heads' cover plate came in from the middle of the cabinet at 3 o'clock of drive 0's pack (9 o'clock of drive 1's, seen from the other side), under a sliding clear plexiglas cover. He believes the drive was ICT's (later ICL's) "twin disk", of the mid-1960s; not verified.
- **The drive's likely maker: ICT/ICL's Twin Exchangeable Disc Store.** ICL's 2821/1 Twin Exchangeable Disc Store (TEDS), sold with the 1901A from about 1966, held two on-line cartridges a unit, each of two discs, up to four units a system (DP1900), the DMS2's structure; an ICT/ICL history gives its maker as DRI (CCS1900). The Science Museum's ICL 1901A system (SMG1901A, 1982-789, made 1971) has a "Magnetic disc unit" (Pt4) whose photograph shows the brochure's drive in ICL's blue: the head unit's trapezoid on a taller cabinet, a narrow column of lamps and buttons at its left, a round window left of center with an upright pack behind a clear cover and a four-lobed hub, and a separate panel to its right where the heads come in. The unit measures 1283 mm high, 1020 wide and 604 deep; our cabinet, scaled from the brochure's photograph before this was found, is 1275 × 1090 × 537. The same system lists "Two twin 18 inch hard discs" (Pt6, no photograph) and two disks in a box of accessories (Pt12). So Adage very probably bought the same drive as ICT and built its DMS2 round it, and M. Howard's "ICT twin disk" is the name it was known by; that DRI made both, and that the model is the identical one, are not confirmed.
- **Not so:** an account elsewhere had the DMS2's packs multi-platter and top-loading, like IBM's 1311 and 2311 (six disks, ten surfaces); the documents give two surfaces a pack, and M. Howard describes them upright on a horizontal shaft. That the DMS3 used a Diablo Series 30 or 33 mechanism is a guess no Adage document supports.
- **For the simulator:** the pack dumped is pack 0, the front pack of NCSU's unit; pack 1, at its back, holding volume 130 among others (where AMRMX looks for LODE, LD1 and LAG, [amrmx.md](amrmx.md)), does not survive. The 3D drive is the brochure's DMS2 unit, its front pack drive 0.

## What is on them

| Tape (MH25 `magtapes/`) | Written | What it holds |
|---|---|---|
| `tripp_master_library` (`tripp.tape`) | 1970–71 | A library of 31 routines, most as source (ATEXT), relocatable binary (RELOC) and symbols (RLSYM) together: see below |
| `games_1975jan` (`games.tape`) | 1969–75 | QUBIC, LIFE, BROSE and SPCWR (Space War) as core images (DUMP); the display part of 3-D tic-tac-toe (3DTTT, source, October 1971); BCOR and CDAF (source); 9SE (binary); a test file; the set is written twice. The last record is damaged |
| `agt_text_tape_13Jan76` (`agt.tape`) | Dec 1975 | Adage's Extended FORTRAN IV compiler for AMOS/2 disk systems, in six source files (FTN01–FTN06, rev. D, 1 January 1973) |
| `556_howard_sys_pack` (`howard.tape`, `howard.disk`) | Apr 1976 | One file, HPACK: a dump of the whole system pack, 102,336 words |

**The tripp library.** Source with binary: AMLD0 (the monitor loader for disk unit 0, a modification of Henry Kerr's, November 1970), FIDCH (file ID change), ADCR (two versions), DTDHR (disk and tape data handling), SECFH, DTLST, FACTC, FSRR, FPRR, ANKRR, ARJR, CCJR, FSJR, FPJR, ANKJR, OPIOR, DSKWT (disk wait), 4VDCK, 4OMEM (two versions; the empty disk volumes as virtual memory), UPDHR, 4NDEC (decimal input), 4SPLU, DPIIO (the DPI1 data phone interface), DISP2, LOADS, RCD26 (two versions), 4SAT, INDEC, 4DFCR, 4PKRN, RCD (the card reader).

**The system pack.** Cylinders 34 onward hold five user volumes (octal numbers):

| Volume | Files (as the directory names them) |
|---|---|
| 10 | QUBIC, LIFE, SPCWR, BCOR, CDAF, 9SE, BROSE, LSECO |
| 20 | CNFG, LUNAR, SPIRA, SINED, GRID, FTN02, PRNTR |
| 30 | MGRAF, GRAFX, LANDR, LABUL, LUNER, and dozens of routines whose names suggest an aircraft simulation (ACSIM, AERO, ATMOS, PILOT, TRIM, ACTUA, …) |
| 35 | DCOR, DCAF, PFONT, ALPHA, BETA, RPLOT, RECT, AND, OR, and more of the simulation |
| 37 | OPER, PONG |

The cylinders before 34 are not in the volume directory. The pack holds the binary of the operating system, AMRMX, and its symbol table (MH26); M. Howard's message shows the resident monitor, from 74000, as his unpublished disassembler reads it (MH26). Where they are, and what they show, is in [amrmx.md](amrmx.md).

**What the image holds** (read on 2026-11-23). The pack's dump, `howard.tape`, is one file, HPACK, of 123 records numbered 1 to 123 without a gap, each 832 words (8 sectors): 102,336 words, the pack's first 984 sectors in order. No tape mark follows the last record, and the tape's read log shows the data ending 32 seconds in, so the dump either stopped there or was not captured further. `howard.disk` is these words in order, so a word's place in it is cylinder × 1,664 + sector × 104 + word (as M. Howard's tools compute it, `cswToOffset` in MH25). The volume directory gives each volume's first sector and length in sectors, shifted left four bits; a file's ORIGIN is a sector within its volume. Checked: LIFE, at origin 90 of volume 10 (cylinder 34), matches the games tape's LIFE word for word in its code, the two differing only in data areas and in one word in each 513, a check word after every 512 (the files are stored in records of 512 words and a check word). So the image holds the directories, the monitor and its symbol table and overlays (cylinders 0–33), and the first 440 of volume 10's 640 sectors: QUBIC, LIFE, SPCWR, BCOR, CDAF, 9SE and BROSE, the last cut short. The games tape holds BROSE whole, twice, each DUMP record headed with where its words go in core; the simulator loads it from there ([amrmx.md](amrmx.md), BROSE). It lacks LSECO and volumes 20, 30, 35 and 37, among them the lunar lander and Pong.

## What each find bears on

The R numbers are those of [../design/reconstructions.md](../design/reconstructions.md).

- **R1, the instruction encodings.** Every source in the tripp library sits beside its binary: about thirty pairs to check a layout against. They settle it, and it is not ours: [dpr2-encodings.md](dpr2-encodings.md). The disassembly in M. Howard's message (MH26), from an unpublished disassembler, agrees with them.
- **R2 and R3, DSPLY and the image format.** No DSPLY is in the listings above, nor on the pack; AMRMX's own display handler drives AVG1 from the DPR-2 ([amrmx.md](amrmx.md)). DISP2 is "Display routine for AGT10/AVG1" (C. N. Carter, March 1971): the AGT-10's, which had no array, but it drives the AVG1 vector generator and names its interrupt pivots. Whether DSPLY is in the pack's system area is not known yet.
- **R4, the programs.** Real programs of NCSU's AGT-30 survive: the games as core images, and more on the pack. 3DTTT is source, but only the display part; it calls the game itself as `$TTT3D`, which is not among the files cataloged here.
- **R8, ADEPT.** The sources use what v0.0.1's subset lacked: `EXPUNGE`, `ABSOLUTE`, `ENTRY A,B`, `STRING'…'`, `$NAME` for an external, `.` and `.+2`, `!H!B!B`, macros, conditional assembly (`IFPASS1`, `IFZERO`, `ELSE`, `ENDC`), and `TYPEIN` / `TYPEOUT`. Subroutines start with a `JUMP .` or `JUMP 0` word and take their arguments in the words after the `JPSR`. Since v0.0.2 our assembler takes all of them, and all 34 routines assemble to their binaries' words ([dpr2-encodings.md](dpr2-encodings.md)).
- **R10 and R15, interrupts and core.** The sources name the interrupt pivots: 77755 the frame clock, 77756 end of vector, 77757 end of list, 77760 the light pen, 77771 overflow (DISP2); 77776 PULSE 1 and 77720–77726 the disk (AMLD0). AMLD0 reads the monitor from the pack and enters it at 73400. See also [dpr2-block-diagram.md](dpr2-block-diagram.md).

Open questions about the tapes are in [correspondence.md](correspondence.md).
