// SPDX-License-Identifier: Apache-2.0
//
// The AGT-30 installation in low-poly 3D, built from params/terminal.json: the console with its
// scope, the Teletype, four racks, two tape drives, two disk drives, and the cables between them.
// No .glb: every part is a few boxes, profiles or cylinders, made here from the params, so the
// model and its sizes live in one file (D7). Node builds it too, for the scene checks.
//
// The params' frame: millimeters, +X to the operator's right, +Y away from the operator, +Z up.
// three.js: meters, Y up, the operator looking along -Z (docs/conventions.md).

import { PANEL_SIZE, panelLayout } from "../sim/panel.js";
import { FACE_IN, GLASS_MARGIN_IN } from "../view/crt.js";
import { CONSOLE_KEYS } from "./keyboard.js";
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

/**
 * @typedef {object} PartDef
 * @property {string} name
 * @property {number[]} [box] width, depth, height
 * @property {number[]} [plane] width, height
 * @property {number[]} [cylinder] radius, length; lying along X on what is under it
 * @property {number[]} at bottom center (box), center (plane, cylinder)
 * @property {number} [tilt] degrees back, for the plane
 * @property {number} [radius] a curved face: its sphere's radius (mm)
 * @property {number} [picture] a curved face: the side of the square the picture fills (mm)
 * @property {Gds1} [gds1] the scope's front, measured from NCSU's photographs (R16)
 * @property {number} [wedge] a box whose top slopes down to the front: its height at the front (box[2] is the back's)
 * @property {boolean} [sunk] set into an opening in the top of the part it rests on, its own top level with that part's (the console keyboard in the desk)
 * @property {Desk} [desk] the console desk's frame
 * @property {string} [partOf] a piece of another part: picking it picks that part
 * @property {"front" | "top"} [face] the side its controls are on, which a close look shows (front unless given)
 * @property {number[]} [look] the direction a close look tries first, from the part towards the camera (params frame)
 * @property {[string, number][]} [front] a cabinet's front panels, top to bottom: style and height (mm; the last fills what is left)
 * @property {"asr33" | "asr35"} [model] the Teletype's model, for the tty part (R17)
 * @property {string} material
 * @property {string} confidence
 */

/**
 * The console desk as the 1969 brochure shows it (BRO69; R16): a thin
 * top on slim dark posts that stand on floor runners, and a dark pedestal under the scope.
 * @typedef {object} Desk
 * @property {number} top the top's thickness
 * @property {number} post the posts' square section
 * @property {number} inset the posts' centers in from the top's edges
 * @property {number} rail the rails under the top: their height (sides and back; none at the front, for the knees)
 * @property {number[]} pedestal under the scope: width, depth, back from the top's back edge
 */

/**
 * The scope (NCSU's photographs; R16): a white sheet-metal housing open at the front, split by a
 * partition into an upper section, holding the black CRT module, and a lower one, holding the
 * control panel's black box. Millimeters across from the housing's left edge and down from its
 * top, except where noted.
 * @typedef {object} Gds1
 * @property {number} sheet the housing's sheet thickness
 * @property {number} lip the white flange round the front: its width seen from the front
 * @property {number[]} partition the partition's top, down from the top, and its front border's height
 * @property {number} seam how far behind the housing's front the CRT module's bezel starts
 * @property {number} apex how far behind the bezel's front the glass's apex sits
 * @property {number} module the CRT module's depth
 * @property {number[]} panel the panel box: left, right, top, bottom, setback from the front, depth
 * @property {number[]} knobs the six knobs, across
 * @property {number[]} knob a knob's radius and how far it stands out of the panel
 * @property {number[]} logo the logo's placeholder: center across, width, height
 * @property {number} switch the power switch, across
 * @property {number[]} nameplate the sign on top: length, left (past the cabinet's left), height, gap above the top
 * @property {number[]} vents count, first and last slot back from the front, top and bottom down from the top
 * @property {number} groove a groove down each side, back from the front
 * @property {number} corner the glass's corner radius
 * @property {number[]} tube the tube behind the glass (an illustration, a typical 21-inch magnetic tube): length from the apex to the neck's end, neck radius, neck length, yoke radius, yoke length
 */

/**
 * @typedef {object} CableDef
 * @property {string} name
 * @property {string} from
 * @property {string} to
 * @property {"analog" | "digital"} kind
 * @property {{ from?: number[][]; to?: number[][] }} [lead] where the cable leaves or enters its part (params mm), before it drops to the floor: from the connector outward
 * @property {{ fromX?: number; toX?: number; y?: number }} [lane] its own lane on the floor (params mm), so that no two cables touch: where it drops at either end (x, for an end without a lead) and the depth of its run across
 * @property {string} activity what it glows with (viewer.js): vectors, cpu, convert (the dials' samples), input (keys, pedals, PULSE 1, the console keyboard, S5 read), tty, disk, or none
 */

/** @typedef {{ parts: PartDef[]; cables: CableDef[]; room: { w: number; d: number; at?: number[] } }} TerminalParams */

/** The materials' colors; the page passes the theme's tokens. */
export const DEFAULT_PALETTE = {
  enamel: "#9aa7b3",
  enamel_dark: "#5f6b77",
  panel: "#23272c",
  trim: "#c9ced3",
  bezel: "#0b0c0e",
  metal: "#b4b9bf",
  switchRed: "#c8352b",
  boxBrown: "#3d2f28",
  boxTop: "#8b8d86",
  knobBlack: "#1a1513",
  tty: "#a9a08c",
  deskTop: "#d3d0c6",
  rackBlack: "#1b1d20",
  rackPanel: "#2e3136",
  rackWhite: "#d9d6cc",
  glass: "#9fb4c4",
  ttyCover: "#c4bea9",
  ttyStand: "#8f8c82",
  ttyKey: "#e4e0d2",
  ttyDark: "#2d2f31",
  tty35: "#c9c7bf",
  tty35Dark: "#a7a49b",
  ttyDome: "#d6c07c",
  paper: "#efe8d2",
  packBrown: "#5b3a26",
  packHub: "#2e2a26",
  coverBlack: "#141414",
  boltOrange: "#ff9233",
  lampWhite: "#9d998e",
  solenoid: "#8a5a32",
  bayBowl: "#d8d4c8",
  lockWhite: "#e6e4de",
  motorWhite: "#d6d4cc",
  buttonFace: "#8f8160",
  spindleDark: "#262524",
  kbPlate: "#9b9993",
  kbWell: "#7d7b76",
  kbKey: "#b4b2ac",
  tapeSide: "#4f6189",
  lampRed: "#a8342c",
  lampBlue: "#3f5fa8",
  lampGreen: "#3f9a6a",
  crt: "#050806",
  lampOff: "#4a4033",
  lampOn: "#ffd36b",
  ocpFace: "#5b4a3a",
  ocpGroup: "#d8ccb4",
  ocpUnlit: "#f4f0e6",
  analog: "#ffb86b",
  digital: "#9ecaff",
  floor: "#1b2026",
};

/** @typedef {typeof DEFAULT_PALETTE} Palette */

/**
 * The params' millimeters to three.js meters.
 * @param {number} x
 * @param {number} y
 * @param {number} z
 * @returns {THREE.Vector3}
 */
export const v3 = (x, y, z) => new THREE.Vector3(x / 1000, z / 1000, -y / 1000);

// the disk drive's bays, pack and heads, mm (research/ncsu-tapes.md): the bay's opening, from
// the brochure's and the 1901A's photographs, the shroud round the pack; the pack's cover disc
// 3/4 inch inside it and 1 1/2 inches below its lip (MH26, 2026-12-08), so its discs about 12 3/4
// inches, smaller than the period's 14 (until 2026-12-09 we drew 14-inch discs, 3 mm from the
// shroud); the cover disc, black, a little larger than the discs, with eight notches round its
// edge, seven 3/16 inch square and the track marker's twice as long (MH26); the bolt that holds
// the pack, a black plate 5 inches across under a four-petal head (MH26; the head's size ours); the
// spindle and its lock, the dark center of an empty bay; the pack's hub, a ring at 0.55 of its
// width in the brochure's; the heads' travel, 203 cylinders at 100 to the inch; the head cover
// plate, 55 mm tall as its tip shows in M. Howard's photograph; the seek motor and the box of the
// positioner, measured from it against the bay's outer lip (the motor 0.35 of the lip across, its
// center 1.42 of the lip's radius out and 0.27 below the shaft, in front of all else; the box from
// the bay's rim to 1.9 radii out, its top 0.35 above the shaft); the back's window ends short of
// the motor at the right (BACK_EDGE)
const BAY_R = 184;
const BAY_D = 90;
const PANEL_T = 8;
const PACK_R = 162;
const PACK_T = 45;
/** The cover disc's face, in from the shroud's lip (the bay's panel's outer face). */
const PACK_IN = 38;
const COVER_R = 165;
const COVER_T = 2;
const NOTCH = 4.8;
const SPINDLE_R = 80;
const HUB_R = 89;
const BOLT_R = 64;
const FLOWER_R = 40;
/** The sector counter's place, below the head cover plate (MH26's picture), degrees from it. */
const SENSOR_DEG = 25;
const LOCK_R = 42;
const PLATE_W = 110;
const PLATE_H = 55;
/** The plate's tip from the shaft at cylinder 0, the outermost, and when parked with no pack on. */
const HEADS_OUT = 150;
const HEADS_PARK_R = BAY_R + 6;
const HEADS_TRAVEL = 52;
/** The pawl's tooth, out from the plate's tip (on the carriage); the track's grooves, one a cylinder. */
const PAWL_AT = 104;
/** The track and the pawl at the carriage's front edge (our y, mm). */
const TRACK_Y = -92;
const DISK_GROOVES = 203;
const MOTOR_R = 67;
const MOTOR_FACE_R = 35;
const MOTOR_T = 30;
const MOTOR_OUT = 273;
const MOTOR_DOWN = 52;
/** The motor's drive shaft into the positioner's box. */
const SHAFT_R = 8;
const BOX_IN = BAY_R + 8;
const BOX_OUT = 350;
const BOX_UP = 64;
const BOX_DOWN = 130;
/** The positioner's box reaches this far toward each pack (our y, mm); the motor stands outside drive 1's face, its shaft into the box. */
const BOX_HALF = 110;
/** The block between the bays, behind each bay's back by 4 mm, so that the two do not flicker at a distance (units). */
const BAY_BACK = 74;
/** The window's right edge at the front and at the back (the drawing's units): the back's ends sooner, clear of the motor (ours). */
const FRONT_EDGE = 674;
const BACK_EDGE = 643;


/**
 * The operator's control panel on the processor rack (figure 7; R21). Its meshes are named
 * rack.dpr2.ocp.<control>: br.NN, pri.NN, and the names in js/sim/panel.js CONTROLS, and selector.
 * @typedef {object} Ocp
 * @property {THREE.Object3D[]} pri the 30 PRI switches' levers, each turned at its pivot, bit 0 first
 * @property {Map<string, THREE.Mesh>} controls the buttons, by control name, and the selector
 * @property {THREE.Mesh | null} face the panel's face, for framing it
 */

/**
 * @typedef {object} Built
 * @property {THREE.Group} root
 * @property {Map<string, THREE.Object3D>} parts by name (the params' names)
 * @property {Map<string, THREE.Group>} cables
 * @property {THREE.Mesh[]} lamps the DPR-2 panel's 30 BR lamps, bit 0 first
 * @property {Ocp} ocp the rest of the operator's control panel
 * @property {THREE.Mesh} face the CRT face
 * @property {Map<string, THREE.MeshStandardMaterial>} materials
 * @property {Tube | null} tube the scope's tube, hidden until the cutaway shows it
 */

/**
 * The scope's tube, for the cutaway: where the beam starts, where it bends, where it lands.
 * Positions in three.js meters.
 * @typedef {object} Tube
 * @property {THREE.Group} group
 * @property {THREE.Object3D[]} cut the scope's parts the cutaway removes
 * @property {THREE.Vector3} gun where the beam leaves the gun
 * @property {THREE.Vector3} bend the deflection center, in the yoke
 * @property {(x: number, y: number) => THREE.Vector3} spot a point of the picture (inches from its center) on the glass
 */

/**
 * Builds the installation.
 * @param {TerminalParams} params
 * @param {Palette} [palette]
 * @returns {Built}
 */
export function buildTerminal(params, palette = DEFAULT_PALETTE) {
  const root = new THREE.Group();
  root.name = "agt30";
  /** @type {Map<string, THREE.MeshStandardMaterial>} */
  const materials = new Map();
  /** @param {string} key @returns {THREE.MeshStandardMaterial} */
  const mat = (key) => {
    let m = materials.get(key);
    if (!m) {
      const color = /** @type {Record<string, string>} */ (palette)[key] ?? "#888888";
      m = new THREE.MeshStandardMaterial({ color, roughness: 0.7, metalness: key.startsWith("enamel") ? 0.15 : 0.05 });
      m.name = key;
      materials.set(key, m);
    }
    return m;
  };
  /** @type {Map<string, THREE.Object3D>} */
  const parts = new Map();
  /** @type {THREE.Mesh[]} */
  const lamps = [];
  /** @type {Ocp} */
  const ocp = { pri: [], controls: new Map(), face: null };
  /** @type {THREE.Mesh | null} */
  let face = null;
  /** @type {Tube | null} */
  let tube = null;

  /**
   * A box in the params' millimeters, by its bottom center.
   * @param {THREE.Object3D} parent
   * @param {number[]} size w, d, h
   * @param {number[]} at x, y, z (bottom center, relative to the parent's origin, mm)
   * @param {string} material
   * @param {string} [name]
   * @returns {THREE.Mesh}
   */
  const box = (parent, size, at, material, name) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(size[0] / 1000, size[2] / 1000, size[1] / 1000), mat(material));
    m.position.copy(v3(at[0], at[1], at[2] + size[2] / 2));
    if (name) m.name = name;
    parent.add(m);
    return m;
  };

  for (const p of params.parts) {
    const g = new THREE.Group();
    g.name = p.name;
    g.userData = { confidence: p.confidence, partOf: p.partOf, face: p.face ?? "front", look: p.look ? [p.look[0], p.look[2], -p.look[1]] : undefined };
    root.add(g);
    parts.set(p.name, g);
    const [x, y, z] = p.at;
    if (p.name === "console.desk" && p.box && p.desk) {
      // a thin top on four slim posts standing on floor runners, rails under the top at the
      // sides and back, and a pedestal under the scope; the knees and the pedals go in front of it
      const [w, d, h] = p.box;
      const k = p.desk;
      // the top, round the openings of the parts sunk into it (the console keyboard): a strip in
      // front of and behind each, and the pieces either side
      const holes = params.parts.filter((q) => q.sunk && q.box).map((q) => {
        const [qw, qd] = /** @type {number[]} */ (q.box);
        return { x0: q.at[0] - qw / 2, x1: q.at[0] + qw / 2, y0: q.at[1] - qd / 2, y1: q.at[1] + qd / 2 };
      });
      const tz = z + h - k.top;
      if (holes.length === 0) box(g, [w, d, k.top], [x, y, tz], "deskTop", `${p.name}.top`);
      else {
        const hole = holes[0];
        const [x0, x1, y0, y1] = [x - w / 2, x + w / 2, y - d / 2, y + d / 2];
        /** a piece of the top between two x and two y @param {number} ax @param {number} bx @param {number} ay @param {number} by @param {string} n */
        const piece = (ax, bx, ay, by, n) => box(g, [bx - ax, by - ay, k.top], [(ax + bx) / 2, (ay + by) / 2, tz], "deskTop", `${p.name}.top${n}`);
        piece(x0, x1, hole.y1, y1, "");
        piece(x0, x1, y0, hole.y0, ".front");
        piece(x0, hole.x0, hole.y0, hole.y1, ".left");
        piece(hole.x1, x1, hole.y0, hole.y1, ".right");
      }
      box(g, [w, 3, k.top], [x, y - d / 2 - 1.5, z + h - k.top], "metal", `${p.name}.edge`);
      const under = h - k.top;
      for (const sx of [-1, 1]) {
        const px = x + sx * (w / 2 - k.inset);
        for (const sy of [-1, 1]) box(g, [k.post, k.post, under - 30], [px, y + sy * (d / 2 - k.inset), z + 30], "panel", `${p.name}.post.${sx < 0 ? "l" : "r"}${sy < 0 ? "f" : "b"}`);
        box(g, [k.post, d - 2 * k.inset + 160, 30], [px, y, z], "panel", `${p.name}.runner.${sx < 0 ? "l" : "r"}`);
        box(g, [25, d - 2 * k.inset, k.rail], [px, y, z + under - k.rail], "panel", `${p.name}.rail.${sx < 0 ? "l" : "r"}`);
      }
      box(g, [w - 2 * k.inset, 25, k.rail], [x, y + d / 2 - k.inset, z + under - k.rail], "panel", `${p.name}.rail.back`);
      const [pw, pd, pb] = k.pedestal;
      box(g, [pw, pd, under], [x, y + d / 2 - pb - pd / 2, z], "panel", `${p.name}.pedestal`);
    } else if (p.name === "console.scope" && p.box && p.gds1) {
      scope(p, g);
    } else if ((p.name.startsWith("rack.") || p.name.startsWith("tape.") || p.name.startsWith("disk.")) && p.box) {
      if (p.name.startsWith("rack.")) cabinet(p, g);
      else if (p.name.startsWith("tape.")) tapeDrive(p, g);
      else diskDrive(p, g);
    } else if (p.name === "console.pedals" && p.box) {
      pedals(p, g);
    } else if (p.name.startsWith("tty.") && p.box) {
      // the Teletype: the model the params name (R17); both are kept, to switch or to reuse
      if (p.model === "asr33") asr33(p, g);
      else asr35(p, g);
    } else if (p.box && p.wedge) {
      wedgeBox(p, g);
    } else if (p.box) {
      const body = box(g, p.box, p.at, p.material, `${p.name}.body`);
      details(p, g, body);
    } else if (p.plane && p.radius && p.picture) {
      // the tube's face: a piece of a sphere, the picture filling the middle p.picture mm square.
      // The canvas holds the picture and a margin of dark glass round it, as the Screen's does
      // (GLASS_MARGIN_IN), and its edge is clamped beyond: the beam reaches the picture's edge
      // (AMRMX's text starts there, its prompt line just below the foot), and lit pixels on the
      // canvas's own edge would be smeared across the glass
      const geo = new THREE.PlaneGeometry(p.plane[0] / 1000, p.plane[1] / 1000, 24, 24);
      const pos = geo.getAttribute("position");
      const uv = geo.getAttribute("uv");
      const R = p.radius / 1000;
      const side = (p.picture / 1000) * (1 + (2 * GLASS_MARGIN_IN) / FACE_IN);
      for (let i = 0; i < pos.count; i++) {
        const px = pos.getX(i);
        const py = pos.getY(i);
        pos.setZ(i, -(px * px + py * py) / (2 * R));
        uv.setXY(i, px / side + 0.5, py / side + 0.5);
      }
      geo.computeVertexNormals();
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: palette.crt }));
      m.position.copy(v3(x, y, z));
      m.name = `${p.name}.glass`;
      m.userData = { picture: p.picture };
      g.add(m);
      face = m;
    } else if (p.plane) {
      const geo = new THREE.PlaneGeometry(p.plane[0] / 1000, p.plane[1] / 1000);
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: palette.crt }));
      m.position.copy(v3(x, y, z));
      m.rotation.x = -((p.tilt ?? 0) * Math.PI) / 180;
      m.name = `${p.name}.glass`;
      g.add(m);
      face = m;
    } else if (p.cylinder) {
      // lying on the desk along X, its tip a little thinner
      const [cr, cl] = p.cylinder;
      const c = new THREE.Mesh(new THREE.CylinderGeometry((cr * 0.6) / 1000, cr / 1000, cl / 1000, 12), mat(p.material));
      c.position.copy(v3(x, y, z + cr));
      c.rotation.z = Math.PI / 2;
      c.name = `${p.name}.body`;
      g.add(c);
    }
  }

  /**
   * The GDS1 scope as NCSU's photographs show it (R16): a white sheet-metal housing, open at the front, with a white flange round its
   * front edges and a partition across it. The upper section holds the CRT module, a black box
   * whose front is a bezel sloping in to the curved glass; the lower one, a black panel box on
   * metal feet with six knobs, the logo and a power switch. A nameplate stands on top; vents and a
   * groove run down each side.
   * @param {PartDef} p
   * @param {THREE.Group} g
   */
  function scope(p, g) {
    const [w, d, h] = /** @type {number[]} */ (p.box);
    const [x, y, z] = p.at;
    const s = /** @type {Gds1} */ (p.gds1);
    const faceDef = params.parts.find((q) => q.name === "console.scope.face");
    const [fw, fh] = faceDef?.plane ?? [305, 305];
    const [fx, apexY, fz] = faceDef?.at ?? [x, y - d / 2, z + h / 2];
    const R = faceDef?.radius ?? 1000;
    const front = y - d / 2;
    const back = y + d / 2;
    const left = x - w / 2;
    const right = x + w / 2;
    const top = z + h;
    const t = s.sheet;
    const W = "trim";
    // the housing: four walls and a back, a flange round the front, the partition
    box(g, [t, d, h], [left + t / 2, y, z], W, `${p.name}.body.l`);
    box(g, [t, d, h], [right - t / 2, y, z], W, `${p.name}.body.r`);
    // the top in two pieces: the cutaway removes the back one and keeps a strip at the front, where
    // the nameplate's posts stand
    const strip = 60;
    box(g, [w - 2 * t, strip, t], [x, front + strip / 2, top - t], W, `${p.name}.body.t.front`);
    box(g, [w - 2 * t, d - strip, t], [x, y + strip / 2, top - t], W, `${p.name}.body.t`);
    box(g, [w - 2 * t, d, t], [x, y, z], W, `${p.name}.body.b`);
    box(g, [w - 2 * t, t, h - 2 * t], [x, back - t / 2, z + t], W, `${p.name}.body.back`);
    box(g, [s.lip, t, h], [left + s.lip / 2, front + t / 2, z], W, `${p.name}.flange.l`);
    box(g, [s.lip, t, h], [right - s.lip / 2, front + t / 2, z], W, `${p.name}.flange.r`);
    box(g, [w - 2 * s.lip, t, s.lip], [x, front + t / 2, top - s.lip], W, `${p.name}.flange.t`);
    box(g, [w - 2 * s.lip, t, s.lip], [x, front + t / 2, z], W, `${p.name}.flange.b`);
    const [partTop, partH] = s.partition;
    box(g, [w - 2 * t, d - 2 * t, partH], [x, y, top - partTop - partH], W, `${p.name}.partition`);

    // the CRT module: a black box filling the upper section, its front a bezel sloping in to the glass
    const m0 = front + s.seam;
    const [bl, br, bb, bt] = [left + t, right - t, top - partTop, top - t];
    const B = "bezel";
    box(g, [t, s.module, bt - bb], [bl + t / 2, m0 + s.module / 2, bb], B, `${p.name}.crt.l`);
    box(g, [t, s.module, bt - bb], [br - t / 2, m0 + s.module / 2, bb], B, `${p.name}.crt.r`);
    box(g, [br - bl, s.module, t], [x, m0 + s.module / 2, bt - t], B, `${p.name}.crt.t`);
    box(g, [br - bl, s.module, t], [x, m0 + s.module / 2, bb], B, `${p.name}.crt.b`);
    box(g, [br - bl, t, bt - bb], [x, m0 + s.module - t / 2, bb], B, `${p.name}.crt.back`);
    // the glass's rim: a rounded rectangle; each rim point sits on the sphere, and the bezel meets
    // it there, sloping forward to the bezel's outer edge along the ray from the face's center
    const r = s.corner;
    /** @type {number[][]} */
    const rim = [];
    const ARC = 8;
    for (const [cx, cz, a0] of [[fw / 2 - r, fh / 2 - r, 0], [-(fw / 2 - r), fh / 2 - r, 90], [-(fw / 2 - r), -(fh / 2 - r), 180], [fw / 2 - r, -(fh / 2 - r), 270]])
      for (let i = 0; i <= ARC; i++) {
        const a = ((a0 + (90 * i) / ARC) * Math.PI) / 180;
        rim.push([cx + r * Math.cos(a), cz + r * Math.sin(a)]);
      }
    /** @type {number[]} */
    const verts = [];
    for (const [u, v] of rim) {
      // the inner edge, a hair in front of the glass so the two never fight
      verts.push(fx + u, apexY + (u * u + v * v) / (2 * R) - 0.5, fz + v);
      const k = Math.min(u > 0 ? (br - fx) / u : u < 0 ? (bl - fx) / u : Infinity, v > 0 ? (bt - fz) / v : v < 0 ? (bb - fz) / v : Infinity);
      verts.push(fx + u * k, m0, fz + v * k);
    }
    const n = rim.length;
    /** @type {number[]} */
    const index = [];
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      index.push(2 * i, 2 * j, 2 * i + 1, 2 * j, 2 * j + 1, 2 * i + 1);
    }
    const geo = new THREE.BufferGeometry();
    /** @type {number[]} */
    const xyz = [];
    for (let i = 0; i < verts.length; i += 3) xyz.push(verts[i] / 1000, verts[i + 2] / 1000, -verts[i + 1] / 1000);
    geo.setAttribute("position", new THREE.Float32BufferAttribute(xyz, 3));
    geo.setIndex(index);
    geo.computeVertexNormals();
    const bezelMat = mat(B).clone();
    bezelMat.side = THREE.DoubleSide;
    bezelMat.roughness = 0.45;
    const bezel = new THREE.Mesh(geo, bezelMat);
    bezel.name = `${p.name}.bezel`;
    g.add(bezel);

    // the control panel: a black box on metal feet, set back from the front, its knobs and switch
    // standing out to the housing's front
    const [pl, pr, pt, pb, setback, pd] = s.panel;
    const p0 = front + setback;
    const pz = top - pb;
    const cz = top - (pt + pb) / 2;
    box(g, [pr - pl, pd, pb - pt], [left + (pl + pr) / 2, p0 + pd / 2, pz], "panel", `${p.name}.panel`);
    const floorZ = z + t;
    for (const fxp of [pl + 25, pr - 25]) for (const fyp of [25, pd - 25]) {
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.006, (pz - floorZ) / 1000, 10), mat("metal"));
      foot.position.copy(v3(left + fxp, p0 + fyp, (pz + floorZ) / 2));
      foot.name = `${p.name}.foot`;
      g.add(foot);
    }
    const [kr, kout] = s.knob;
    for (const [i, k] of s.knobs.entries()) {
      const knob = new THREE.Mesh(new THREE.CylinderGeometry(kr / 1000, (kr + 1) / 1000, kout / 1000, 20), mat("metal"));
      knob.rotation.x = Math.PI / 2;
      knob.position.copy(v3(left + k, p0 - kout / 2, cz));
      knob.name = `${p.name}.knob.${i}`;
      g.add(knob);
    }
    const [lx, lw, lh] = s.logo;
    box(g, [lw, 1, lh], [left + lx, p0 - 0.5, cz - lh / 2], "paper", `${p.name}.logo`);
    // the power switch: a red bat-handle lever in the slot of a small upright metal plate
    box(g, [11, 2, 24], [left + s.switch, p0 - 1, cz - 12], "metal", `${p.name}.switch.plate`);
    box(g, [3, 2.2, 14], [left + s.switch, p0 - 1, cz - 7], "panel", `${p.name}.switch.slot`);
    // the bat's profile, pivot to tip (mm): a thin neck swelling to a rounded end
    const bat = [[0, 0], [1.2, 0], [1.3, 5], [2.2, 10.5], [2.7, 12.8], [2.6, 14], [2, 14.8], [1, 15.2], [0, 15.3]].map(([r0, l]) => new THREE.Vector2(r0 / 1000, l / 1000));
    const lever = new THREE.Mesh(new THREE.LatheGeometry(bat, 14), mat("switchRed"));
    // pointing out of the panel, tipped up: switched on
    lever.rotation.x = Math.PI / 2 - 0.3;
    lever.position.copy(v3(left + s.switch, p0, cz + 2));
    lever.name = `${p.name}.switch`;
    g.add(lever);

    // the nameplate, standing on two posts
    const [nl, nx, nh, ngap] = s.nameplate;
    const plateX = left - nx + nl / 2;
    const plate = box(g, [nl, 24, nh], [plateX, front + 14, top + ngap], "panel", `${p.name}.nameplate`);
    const label = nameplateTexture();
    if (label) plate.material = [mat("panel"), mat("panel"), mat("panel"), mat("panel"), new THREE.MeshStandardMaterial({ map: label, roughness: 0.6 }), mat("panel")];
    for (const sgn of [-1, 1]) box(g, [30, 14, ngap], [plateX + sgn * (nl / 2 - 60), front + 14, top], "panel", `${p.name}.post.${sgn < 0 ? "l" : "r"}`);
    // vents and a groove down each side
    const [nv, v0, v1, vt, vb] = s.vents;
    for (const side of [-1, 1]) {
      const sx = x + side * (w / 2 + 1);
      for (let i = 0; i < nv; i++) box(g, [2, 8, vb - vt], [sx, front + v0 + ((v1 - v0) * i) / (nv - 1), top - vb], "panel", `${p.name}.vent.${side < 0 ? "l" : "r"}.${i}`);
      box(g, [2, 3, h], [sx, front + s.groove, z], "panel", `${p.name}.groove.${side < 0 ? "l" : "r"}`);
    }
    // the tube, last: the cutaway removes parts made above
    if (s.tube) tube = crtTube(p, g, s.tube, { fx, fz, apexY, R, rim, m0 });
  }

  /**
   * A console box whose top slopes down to the front (NCSU's photographs; R18): a dark brown body, a metal
   * top plate with a gray panel inset, and what sits on the panel. The function switch box: 16
   * white keys in a 4 x 4 grid, the last column set apart, and the PULSE 1 button alone above the
   * second column. The dial box: six dials in three rows of two, each a silver base under a black
   * knob.
   * @param {PartDef} p
   * @param {THREE.Group} g
   */
  function wedgeBox(p, g) {
    const [w, d, hb] = /** @type {number[]} */ (p.box);
    const hf = /** @type {number} */ (p.wedge);
    const [x, y, z] = p.at;
    // the console keyboard: sunk into the table top at NCSU, its gray keys in a gray plate level
    // with the desk, its case below it in the desk's opening (M. Howard; his photograph of 1978);
    // the dial and switch boxes brown, as NCSU's photographs show them
    const kb = p.name === "console.keyboard";
    // the body: a box with its top front edge lowered; a sunk part's stops under its plate, so
    // that its top and the plate's are not one plane
    const bh = p.sunk ? hb - 3 : hb;
    const geo = new THREE.BoxGeometry(w / 1000, bh / 1000, d / 1000);
    const pos = geo.getAttribute("position");
    for (let i = 0; i < pos.count; i++) if (pos.getY(i) > 0 && pos.getZ(i) > 0) pos.setY(i, (Math.min(hf, bh) - bh / 2) / 1000);
    geo.computeVertexNormals();
    const body = new THREE.Mesh(geo, mat(kb ? "kbPlate" : "boxBrown"));
    body.position.copy(v3(x, y, z + bh / 2));
    body.name = `${p.name}.body`;
    g.add(body);
    // the top: a frame of its own, tilted toward the operator
    const top = new THREE.Group();
    // a sunk part's top plate and panel (3 mm) lie level with the surface it is sunk into
    top.position.copy(v3(x, y, z + (hf + hb) / 2 - (p.sunk ? 3 : 0)));
    top.rotation.x = Math.atan2(hb - hf, d);
    top.name = `${p.name}.top`;
    g.add(top);
    const L = Math.hypot(d, hb - hf);
    box(top, [w, L, 2], [0, 0, 0], kb ? "kbPlate" : "metal", `${p.name}.plate`);
    box(top, [w - 14, L - 14, 1], [0, 0, 2], kb ? "kbWell" : "boxTop", `${p.name}.panel`);
    if (p.name === "console.fns") {
      const cols = [-45, -19, 7, 45];
      const pitch = (L - 50) / 4;
      /** @param {number} cx @param {number} ry @param {string} name */
      const key = (cx, ry, name) => {
        const k = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.006, 0.012, 14), mat("paper"));
        k.position.copy(v3(cx, ry, 3 + 6));
        k.name = name;
        top.add(k);
      };
      key(cols[1], 2 * pitch, `${p.name}.pulse1`);
      for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) key(cols[c], (1 - r) * pitch, `${p.name}.key.${r * 4 + c}`);
    }
    if (p.name === "console.keyboard") consoleKeys(p, top);
    if (p.name === "console.dials") {
      for (let i = 0; i < 6; i++) {
        // three rows of two, front to back
        const cx = ((i % 2) * 2 - 1) * 34;
        const ry = (1 - Math.floor(i / 2)) * 64;
        const base = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.025, 0.01, 24), mat("metal"));
        base.position.copy(v3(cx, ry, 3 + 5));
        base.name = `${p.name}.base.${i}`;
        top.add(base);
        const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.0115, 0.013, 0.018, 18), mat("knobBlack"));
        knob.position.copy(v3(cx, ry, 13 + 9));
        knob.name = `${p.name}.knob.${i}`;
        // its pointer: a white mark across the top, turned with the dial
        const mark = new THREE.Mesh(new THREE.BoxGeometry(0.0022, 0.0012, 0.0095), mat("ttyKey"));
        mark.position.set(0, 0.0095, -0.005);
        mark.name = `${p.name}.knob.${i}.mark`;
        knob.add(mark);
        top.add(knob);
      }
    }
  }

  /**
   * The console keyboard's keys on its top (ANK2; R18): a low box in front of the scope, as NCSU's
   * photographs and the 1969 brochure's show it, a dark sloped case with light keys on a light
   * base. The keys are
   * ours, an ASCII keyboard of about 1970 (keyboard.js): each its own mesh, so that it can be
   * pressed, its legend from one texture, the function keys darker.
   * @param {PartDef} p
   * @param {THREE.Group} top the box's tilted top
   */
  function consoleKeys(p, top) {
    const PITCH = 19;
    const GAP = 4;
    const H = 8;
    const N = 8;
    const atlas = keyLegends(N);
    CONSOLE_KEYS.forEach((k, i) => {
      const w = (k.w ?? 1) * PITCH - GAP;
      const d = PITCH - GAP;
      const geo = new THREE.BoxGeometry(w / 1000, H / 1000, d / 1000);
      if (atlas) {
        // the top (+y) shows the key's cell of the atlas, its legend's top toward the back; the
        // sides, a corner of the cell, the key's plain color
        const uv = geo.getAttribute("uv");
        const pos = geo.getAttribute("position");
        const col = i % N;
        const row = Math.floor(i / N);
        for (let v = 0; v < uv.count; v++) {
          const onTop = v >= 8 && v < 12;
          const u0 = onTop ? 0.5 + pos.getX(v) / (w / 1000) : 0.04;
          const v0 = onTop ? 0.5 - pos.getZ(v) / (d / 1000) : 0.04;
          uv.setXY(v, (col + u0) / N, 1 - (row + 1 - v0) / N);
        }
      }
      const m = atlas ? new THREE.MeshStandardMaterial({ map: atlas, roughness: 0.6, metalness: 0 }) : mat(k.fn ? "tty35Dark" : "ttyKey").clone();
      const key = new THREE.Mesh(geo, m);
      key.position.set((k.x * PITCH) / 1000, (3 + H / 2) / 1000, (-(2 - k.row) * PITCH) / 1000);
      key.name = `${p.name}.key.${k.id}`;
      key.userData.key = k;
      key.userData.own = true;
      top.add(key);
    });
  }

  /**
   * The track's grooves, one a cylinder, light and dark as a triangular groove catches the light;
   * null without a DOM canvas (Node).
   * @returns {THREE.CanvasTexture | null}
   */
  function grooves() {
    if (typeof document === "undefined") return null;
    const groove = document.createElement("canvas");
    groove.width = 2048;
    groove.height = 8;
    const gc = groove.getContext("2d");
    if (gc) {
      const n = DISK_GROOVES;
      for (let i = 0; i < n; i++) {
        const x0 = (i * groove.width) / n;
        const gr = gc.createLinearGradient(x0, 0, x0 + groove.width / n, 0);
        gr.addColorStop(0, "#e2e5e8");
        gr.addColorStop(0.5, "#5d6268");
        gr.addColorStop(1, "#e2e5e8");
        gc.fillStyle = gr;
        gc.fillRect(x0, 0, groove.width / n + 1, groove.height);
      }
    }
    const tex = new THREE.CanvasTexture(groove);
    tex.anisotropy = 8;
    return tex;
  }

  /**
   * The console keyboard's legends, a cell for each key in the order of CONSOLE_KEYS, on its own
   * color: dark on light, light on the darker function keys; null without a DOM canvas (Node).
   * @param {number} n cells a side
   * @returns {THREE.CanvasTexture | null}
   */
  function keyLegends(n) {
    if (typeof document === "undefined") return null;
    const C = 128;
    const c = document.createElement("canvas");
    c.width = c.height = n * C;
    const ctx = c.getContext("2d");
    if (!ctx) return null;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    CONSOLE_KEYS.forEach((k, i) => {
      const x0 = (i % n) * C;
      const y0 = Math.floor(i / n) * C;
      ctx.fillStyle = k.fn ? "#6f6b64" : palette.kbKey;
      ctx.fillRect(x0, y0, C, C);
      ctx.fillStyle = k.fn ? "#f2efe6" : "#26231f";
      ctx.save();
      // a wide key's cell is stretched across it: drawn narrower, its letters come out square
      ctx.translate(x0 + C / 2, y0 + C / 2);
      ctx.scale(1 / (k.w ?? 1), 1);
      const font = (/** @type {number} */ px) => (ctx.font = `bold ${px}px Helvetica, Arial, sans-serif`);
      const words = k.label.split(" ");
      if (k.upper) {
        font(46);
        ctx.fillText(k.upper, 0, -26);
        ctx.fillText(k.label, 0, 28);
      } else if (k.label.length === 1) {
        font(64);
        ctx.fillText(k.label, 0, 4);
      } else if (words.length > 1) {
        font(30);
        ctx.fillText(words[0], 0, -18);
        ctx.fillText(words[1], 0, 20);
      } else {
        font(k.label.length > 4 ? 28 : 34);
        ctx.fillText(k.label, 0, 2);
      }
      ctx.restore();
    });
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }

  /**
   * The tube inside the CRT module, for the cutaway (hidden until shown): the glass funnel from
   * the face's rim to the neck, the electron gun in the neck, the deflection yoke round the neck
   * where it meets the funnel. No GDS1 tube is documented beyond "21-inch rectangular"; this is a
   * typical magnetic-deflection tube of the period, drawn to teach, not measured.
   * @param {PartDef} p
   * @param {THREE.Group} g
   * @param {number[]} t length, neck radius, neck length, yoke radius, yoke length
   * @param {{ fx: number; fz: number; apexY: number; R: number; rim: number[][]; m0: number }} at
   * @returns {Tube}
   */
  function crtTube(p, g, t, at) {
    const [len, nr, nl, yr, yl] = t;
    const { fx, fz, apexY, R, rim } = at;
    const group = new THREE.Group();
    group.name = `${p.name}.tube`;
    group.visible = false;
    g.add(group);
    const neck0 = apexY + len - nl;
    const glass = new THREE.MeshStandardMaterial({ color: "#6f8796", transparent: true, opacity: 0.09, roughness: 0.1, metalness: 0.1, side: THREE.DoubleSide, depthWrite: false });
    const edge = new THREE.LineBasicMaterial({ color: "#9fb6c6", transparent: true, opacity: 0.45 });
    /** @param {THREE.Object3D} o @param {string} name */
    const named = (o, name) => {
      o.name = `${p.name}.tube.${name}`;
      o.userData = { confidence: "est" };
      parts.set(o.name, o);
      return o;
    };
    // the funnel: rings from the face's rounded rim to the neck's circle
    const K = 14;
    /** @type {number[]} */
    const pos = [];
    for (let k = 0; k <= K; k++) {
      const e = k / K;
      for (const [u, v] of rim) {
        const a = Math.atan2(v, u);
        const x = u * (1 - e) + nr * Math.cos(a) * e;
        const z = v * (1 - e) + nr * Math.sin(a) * e;
        const y0 = apexY + (u * u + v * v) / (2 * R) + 4;
        const y = y0 + (neck0 - y0) * (1 - (1 - e) ** 1.4);
        const q = v3(fx + x, y, fz + z);
        pos.push(q.x, q.y, q.z);
      }
    }
    const n = rim.length;
    /** @type {number[]} */
    const idx = [];
    for (let k = 0; k < K; k++)
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        idx.push(k * n + i, (k + 1) * n + i, k * n + j, k * n + j, (k + 1) * n + i, (k + 1) * n + j);
      }
    const fg = new THREE.BufferGeometry();
    fg.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    fg.setIndex(idx);
    fg.computeVertexNormals();
    // its outline: a few rings and the lines from the corners to the neck, so the glass reads as glass
    /** @type {number[]} */
    const lines = [];
    const P = (/** @type {number} */ k, /** @type {number} */ i) => [pos[(k * n + i) * 3], pos[(k * n + i) * 3 + 1], pos[(k * n + i) * 3 + 2]];
    for (const k of [0, 3, 7, K]) for (let i = 0; i < n; i++) lines.push(...P(k, i), ...P(k, (i + 1) % n));
    const ARCN = rim.length / 4;
    for (const i of [0, ARCN / 2, ARCN, ARCN * 1.5, ARCN * 2, ARCN * 2.5, ARCN * 3, ARCN * 3.5].map(Math.round)) for (let k = 0; k < K; k++) lines.push(...P(k, i % n), ...P(k + 1, i % n));
    const lg = new THREE.BufferGeometry();
    lg.setAttribute("position", new THREE.Float32BufferAttribute(lines, 3));
    const outline = new THREE.LineSegments(lg, edge);
    outline.name = `${p.name}.tube.outline`;
    group.add(outline);
    group.add(named(new THREE.Mesh(fg, glass), "funnel"));
    // the neck, the gun in it, and the base with its pins
    /** @param {number} r0 @param {number} r1 @param {number} y0 @param {number} y1 @param {THREE.Material} m @param {number} [segs] */
    const tubeAlong = (r0, r1, y0, y1, m, segs = 20) => {
      const c = new THREE.Mesh(new THREE.CylinderGeometry(r1 / 1000, r0 / 1000, (y1 - y0) / 1000, segs, 1, m === glass), m);
      c.rotation.x = -Math.PI / 2;
      c.position.copy(v3(fx, (y0 + y1) / 2, fz));
      return c;
    };
    group.add(named(tubeAlong(nr, nr, neck0, neck0 + nl, glass), "neck"));
    const metal = mat("metal");
    const gun = new THREE.Group();
    named(gun, "gun");
    const gEnd = neck0 + nl - 12;
    for (const [r0, y0, y1] of [[9, gEnd - 14, gEnd - 4], [10, gEnd - 30, gEnd - 18], [12, gEnd - 75, gEnd - 36], [12, gEnd - 105, gEnd - 82]]) gun.add(tubeAlong(r0, r0, y0, y1, metal, 16));
    const heater = new THREE.Mesh(new THREE.SphereGeometry(0.0035, 10, 8), new THREE.MeshBasicMaterial({ color: "#ff8a3d" }));
    heater.position.copy(v3(fx, gEnd - 2, fz));
    gun.add(heater);
    group.add(gun);
    group.add(named(tubeAlong(nr + 2, nr + 2, neck0 + nl, neck0 + nl + 14, mat("knobBlack")), "base"));
    // the yoke: two pairs of coils in a flared ring round the neck, where the beam bends
    const yokeProfile = [[nr + 2, yl], [nr + 2, 0], [yr * 0.75, 0], [yr, yl * 0.7], [yr, yl]].map(([r0, l]) => new THREE.Vector2(r0 / 1000, l / 1000));
    const yoke = new THREE.Mesh(new THREE.LatheGeometry(yokeProfile, 28), new THREE.MeshStandardMaterial({ color: "#b06a35", roughness: 0.5, metalness: 0.4, side: THREE.DoubleSide }));
    // the lathe's axis is +Y (up); turn it to point back along the tube, its flare toward the face
    yoke.rotation.x = Math.PI / 2;
    const yokeFront = neck0 - yl * 0.55;
    yoke.position.copy(v3(fx, yokeFront + yl, fz));
    group.add(named(yoke, "yoke"));
    const bend = v3(fx, yokeFront + yl * 0.45, fz);
    // the cutaway: the left side, the top (but a strip at the front) and the back, of the housing
    // and of the CRT module
    const cut = ["body.l", "crt.l", "groove.l", "body.t", "body.back", "crt.t", "crt.back"].map((k) => g.getObjectByName(`${p.name}.${k}`)).filter((o) => o !== undefined);
    g.traverse((o) => {
      if (o.name.startsWith(`${p.name}.vent.l.`)) cut.push(o);
    });
    return {
      group,
      cut: /** @type {THREE.Object3D[]} */ (cut),
      gun: v3(fx, gEnd - 105, fz),
      bend,
      spot: (x, y) => {
        const u = x * 25.4;
        const v = y * 25.4;
        return v3(fx + u, apexY + (u * u + v * v) / (2 * R), fz + v);
      },
    };
  }

  /** "ADAGE GRAPHICS TERMINAL", white on black; null without a DOM canvas (Node). */
  function nameplateTexture() {
    if (typeof document === "undefined") return null;
    const c = document.createElement("canvas");
    c.width = 1024;
    c.height = 84;
    const ctx = c.getContext("2d");
    if (!ctx) return null;
    ctx.fillStyle = palette.panel;
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.strokeStyle = palette.trim;
    ctx.lineWidth = 6;
    ctx.strokeRect(3, 3, c.width - 6, c.height - 6);
    // the words centered, as wide as fits inside the border with a margin
    ctx.fillStyle = "#f2f2f2";
    ctx.textBaseline = "middle";
    ctx.textAlign = "center";
    let px = 52;
    ctx.font = `bold ${px}px Helvetica, Arial, sans-serif`;
    const room = c.width - 120;
    const wide = ctx.measureText("ADAGE GRAPHICS TERMINAL").width;
    if (wide > room) {
      px = Math.floor((px * room) / wide);
      ctx.font = `bold ${px}px Helvetica, Arial, sans-serif`;
    }
    ctx.fillText("ADAGE GRAPHICS TERMINAL", c.width / 2, c.height / 2 + 2);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  /**
   * FNS1's two foot pedals. The manuals say only that there are two and that they read like the
   * function keys (SRM5 FNS1): on/off switches, not the continuous levers of a piano or the linked
   * rudder bar of an aircraft. No photo shows them, so they are drawn as the industrial foot
   * switches of the period: each a low housing loose on the floor, with a treadle hinged at the
   * heel that the ball of the foot presses down, and its cord (R18).
   * @param {PartDef} p
   * @param {THREE.Group} g
   */
  function pedals(p, g) {
    const [w, d, h] = /** @type {number[]} */ (p.box);
    const [x, y, z] = p.at;
    const pw = (w - 90) / 2;
    for (const [i, s] of [-1, 1].entries()) {
      const px = x + s * (w - pw) / 2;
      const side = i ? "right" : "left";
      // the housing: a low cast base, a little narrower at the top
      box(g, [pw, d, 22], [px, y, z], "ttyDark", `${p.name}.${side}.base`);
      // the treadle: hinged at the heel (the operator's end), its toe raised, with ribs for grip
      const rise = h - 22 - 6;
      const L = Math.hypot(d - 20, rise);
      const tread = new THREE.Group();
      tread.position.copy(v3(px, y - (d - 20) / 2, z + 22));
      tread.rotation.x = Math.atan2(rise, d - 20);
      tread.name = `${p.name}.${side}.treadle`;
      g.add(tread);
      box(tread, [pw - 16, L, 6], [0, L / 2, 0], "metal", `${p.name}.${side}.plate`);
      for (let r = 0; r < 6; r++) box(tread, [pw - 36, 6, 3], [0, 30 + r * ((L - 60) / 5), 6], "ttyDark", `${p.name}.${side}.rib.${r}`);
      // the hinge, and a guard at the toe so the pedal is not pressed by accident
      box(g, [pw - 10, 14, 10], [px, y - d / 2 + 12, z + 22], "metal", `${p.name}.${side}.hinge`);
      box(g, [pw, 10, h - 22], [px, y + d / 2 - 5, z + 22], "ttyDark", `${p.name}.${side}.guard`);
      // the cord, back toward the desk
      const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.25, 6), mat("ttyDark"));
      cord.rotation.x = Math.PI / 2;
      cord.position.copy(v3(px, y + d / 2 + 125, z + 4));
      cord.name = `${p.name}.${side}.cord`;
      g.add(cord);
    }
  }

  /**
   * The Teletype ASR-35, a console desk (R17). Its overall size is documented: 38.5 in high, 40 in
   * wide and 24 in deep, the paper not counted (TTY35). Its shape is read from photographs of a
   * Model 35 ASR (TTY35P): the front view is near enough to orthographic that its scale is the same
   * across and up (1,016 mm across the top, 978 mm high), so the parts are measured on it; the
   * side view gives the profile. Measured: the body's back 840 mm high and its front edge 662, the
   * cabinet 570; the printer's cover 150 above the slope at its front, its front leaning back 13 degrees. A cabinet set back on two
   * sled feet, its front sloping back to the floor; above it a body that overhangs toward the
   * operator, its top sloping down to a chrome strip at the front edge. On the slope, from the
   * left: the tape tray, a well sunk into the slope; the tape reader just in front of it, a wedge
   * with a level top; the printer's cover (the punch's window at its left) with the dome over the
   * platen on its top, the paper rising up the dome's front curve; the keyboard set into the deck
   * in front of the cover with a knob on each side; a plate at the right. The paper comes in by a
   * slot at the back and hangs from it. Sizes in the params' millimeters.
   * @param {PartDef} p
   * @param {THREE.Group} g
   */
  function asr35(p, g) {
    const [w, d] = /** @type {number[]} */ (p.box);
    const [x, y, z] = p.at;
    const front = y - d / 2;
    const back = y + d / 2;
    /** a depth along the machine: 0 at the back, 1 at the front edge @param {number} t */
    const at = (t) => back - t * d;
    // the deck's top: from the rounded back edge (t 0.1, 840 mm) down to the front edge (662 mm)
    const deckZ = (/** @type {number} */ t) => z + 840 - ((t - 0.1) / 0.9) * 178;
    /**
     * A prism whose side profile (params y, z, mm) runs across x0..x1.
     * @param {number[][]} profile @param {number} x0 @param {number} x1 @param {string} material @param {string} name
     */
    const prism = (profile, x0, x1, material, name) => {
      const shape = new THREE.Shape(profile.map(([py, pz]) => new THREE.Vector2(py / 1000, pz / 1000)));
      const geo = new THREE.ExtrudeGeometry(shape, { depth: (x1 - x0) / 1000, bevelEnabled: false, curveSegments: 8 });
      // turned a quarter about y, the shape's x becomes three.js -z (the params' +y), and it extrudes along x
      geo.rotateY(Math.PI / 2);
      geo.translate(x0 / 1000, 0, 0);
      const mesh = new THREE.Mesh(geo, mat(material));
      mesh.name = `${p.name}.${name}`;
      g.add(mesh);
      return mesh;
    };

    // the sled feet, chrome, one each side, front to back
    for (const sx of [-1, 1]) box(g, [40, at(0.15) - at(0.82), 22], [x + sx * (w / 2 - 55), (at(0.15) + at(0.82)) / 2, z], "metal", `${p.name}.foot.${sx < 0 ? "l" : "r"}`);
    // the cabinet: its back upright, its front sloping back toward the floor
    const cab = 900;
    prism([[back, z + 22], [back, z + 570], [at(0.62), z + 570], [at(0.49), z + 22]], x - cab / 2, x + cab / 2, "tty35", "cabinet");
    // the body above: rounded at the top of its back, sloping down to the front strip, overhanging
    const top = [];
    for (let i = 0; i <= 6; i++) {
      const a = (i / 6) * (Math.PI / 2);
      top.push([back - 60 + 60 * Math.cos(a), z + 780 + 60 * Math.sin(a)]);
    }
    // the body in three widths: the middle one holds the tape tray, a well sunk into the slope like
    // a dustpan, its floor level, its open front meeting the slope, its back wall upright
    const trX = [x - 425, x - 190];
    const trT = [0.13, 0.45];
    const floor = deckZ(trT[1]);
    const under = [[front, z + 662], [front, z + 582], [at(0.62), z + 570]];
    prism([[back, z + 570], ...top, ...under], x - w / 2, trX[0], "tty35", "body.l");
    prism([[back, z + 570], ...top, [at(trT[0]), deckZ(trT[0])], [at(trT[0]), floor], [at(trT[1]), floor], ...under], trX[0], trX[1], "tty35", "body.tray");
    prism([[back, z + 570], ...top, ...under], trX[1], x + w / 2, "tty35", "body.r");
    box(g, [trX[1] - trX[0] - 30, at(trT[0]) - at(trT[1]) - 40, 3], [(trX[0] + trX[1]) / 2, (at(trT[0]) + at(trT[1])) / 2 + 5, floor], "paper", `${p.name}.tray.tape`);
    // the slot at the back that the paper comes in by, under the rounded edge
    box(g, [250, 4, 8], [x + 148, back + 1, z + 768], "ttyDark", `${p.name}.paper.slot`);
    box(g, [w + 4, 5, 40], [x, front - 2.5, z + 610], "metal", `${p.name}.strip`);

    // the slope: a frame lying on the deck, its y up the slope from the front edge, its z out of it
    const run = (0.9 * d);
    const rise = 178;
    const slope = new THREE.Group();
    slope.position.copy(v3(0, front, z + 662));
    slope.rotation.x = Math.atan2(rise, run);
    slope.name = `${p.name}.slope`;
    g.add(slope);
    /** a distance up the slope for a depth t @param {number} t */
    const up = (t) => ((1 - t) / 0.9) * Math.hypot(run, rise);
    // the keyboard, set into the deck in front of the cover, measured on the front photo (TTY35P):
    // its plate 261 mm wide, centered 157 mm right of the middle; keys on a 18.5 mm pitch in four
    // rows of twelve, then a row of red keys, a blank and the space bar
    const kx = x + 157;
    const kb = [up(0.76), up(0.95)];
    /** a distance up the slope, a fraction f of the plate from its back edge @param {number} f */
    const kf = (f) => kb[0] + f * (kb[1] - kb[0]);
    box(slope, [261, kb[0] - kb[1], 4], [kx, (kb[0] + kb[1]) / 2, 0], "ttyKey", `${p.name}.keyboard.plate`);
    /** @type {Record<string, THREE.BufferGeometry[]>} */
    const keys = { ttyKey: [], tty35Dark: [], switchRed: [] };
    /** a key on the plate, by its offset across from the plate's middle @param {number} dx @param {number} f @param {string} m @param {number} [hgt] */
    const key = (dx, f, m, hgt = 14) => {
      const k = new THREE.CylinderGeometry(0.0065, 0.0065, hgt / 1000, 14);
      k.translate((kx + dx) / 1000, (4 + hgt / 2) / 1000, -kf(f) / 1000);
      keys[m].push(k);
    };
    const pitch = 18.5;
    // the digits; Q to LINE FEED with a blank before and RETURN after; CTRL and A to RUB OUT;
    // SHIFT, Z to /, SHIFT
    for (let i = 0; i < 12; i++) key(-99 + i * pitch, 0.1, "ttyKey");
    key(-110.5, 0.275, "ttyKey", 2);
    for (let i = 0; i < 11; i++) key(-91 + i * pitch, 0.275, "ttyKey");
    key(115.5, 0.275, "ttyKey");
    key(-106.5, 0.46, "tty35Dark");
    for (let i = 0; i < 11; i++) key(-88 + i * pitch, 0.46, "ttyKey");
    key(-98, 0.64, "tty35Dark");
    for (let i = 0; i < 10; i++) key(-79 + i * pitch, 0.64, "ttyKey");
    key(115, 0.64, "tty35Dark");
    // the front row: BRK RLS and LOC LF, a blank, the space bar, LOC CR, LOC B SP and REPT
    for (const dx of [-116, -97, 74, 94, 114]) key(dx, 0.825, "switchRed", 18);
    key(-77, 0.825, "ttyKey", 2);
    for (const [m, list] of Object.entries(keys)) {
      const mesh = new THREE.Mesh(mergeGeometries(list), mat(m));
      mesh.name = `${p.name}.keyboard${m === "ttyKey" ? "" : m === "switchRed" ? ".red" : ".gray"}`;
      slope.add(mesh);
    }
    box(slope, [112, 12, 6], [kx, kf(0.825), 12], "tty35Dark", `${p.name}.keyboard.space`);
    /** a round button standing on the slope @param {number} r @param {number} hgt @param {number} px @param {number} py @param {string} material @param {string} name */
    const knob = (r, hgt, px, py, material, name) => {
      const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r / 1000, r / 1000, hgt / 1000, 16), mat(material));
      mesh.position.copy(v3(px, py, hgt / 2));
      mesh.name = `${p.name}.${name}`;
      slope.add(mesh);
    };
    // left of the keyboard, READER START and the mode dial; right of it, a dial and BREAK below it
    knob(4, 10, x - 125, kf(0.42), "switchRed", "reader.start");
    knob(12.5, 20, x - 47, kf(0.42), "ttyKey", "knob.0");
    knob(12.5, 20, x + 334, kf(0.42), "ttyKey", "knob.1");
    knob(7, 14, x + 341, kf(0.76), "ttyKey", "break");
    // the tape reader just in front of the tray: a wedge, its top level, its back meeting the
    // slope, a short upright wall at its front
    const rdT = [0.46, 0.6];
    const rdTop = deckZ(rdT[0]);
    prism([[at(rdT[0]), rdTop], [at(rdT[1]), rdTop], [at(rdT[1]), deckZ(rdT[1])], [at(rdT[0]) + 1, deckZ(rdT[0]) - 1]], x - 445, x - 275, "metal", "reader");
    box(g, [14, 30, 10], [x - 300, at(0.53), rdTop], "switchRed", `${p.name}.reader.lever`);
    // the plate at the right
    box(slope, [125, up(0.15) - up(0.85), 6], [x + 436, (up(0.15) + up(0.85)) / 2, 0], "tty35", `${p.name}.plate`);

    // the printer's cover: upright sides; its front, behind the keyboard, 150 mm high and leaning
    // back 13 degrees, as the side photographs show; its top level for the front third, then
    // falling toward the back to meet the slope
    const cx0 = x - 205;
    const cx1 = x + 350;
    const cf = at(0.72);
    const ct = deckZ(0.72) + 150;
    const lean = Math.atan2(35, 150);
    const flatTo = at(0.56);
    const coverEnd = [at(0.24), deckZ(0.24) + 12];
    /** the cover's top at a depth behind its front (params y) @param {number} py */
    const coverTop = (py) => (py <= flatTo ? ct : ct + ((py - flatTo) / (coverEnd[0] - flatTo)) * (coverEnd[1] - ct));
    // the rounded edge between the leaning front and the top, a quadratic curve
    const crnd = Array.from({ length: 7 }, (_, i) => {
      const u = i / 6;
      const p0 = [cf + 29, ct - 25];
      const p1 = [cf + 35, ct];
      const p2 = [cf + 55, ct];
      return [0, 1].map((k) => (1 - u) ** 2 * p0[k] + 2 * u * (1 - u) * p1[k] + u ** 2 * p2[k]);
    });
    prism([[cf, deckZ(0.72)], ...crnd, [flatTo, ct], coverEnd, [at(0.24), deckZ(0.24)]], cx0, cx1, "tty35", "cover");
    // its front, in a frame leaning with it: the punch's window at the left, the logo, the window
    // over the printing line
    const face = new THREE.Group();
    face.position.copy(v3(0, cf, deckZ(0.72)));
    face.rotation.x = -lean;
    face.name = `${p.name}.cover.front`;
    g.add(face);
    box(face, [80, 3, 72], [x - 158, -1.5, 56], "glass", `${p.name}.cover.punch`);
    box(face, [44, 3, 16], [x - 79, -1.5, 118], "ttyDark", `${p.name}.cover.logo`);
    box(face, [300, 3, 32], [x + 140, -1.5, 30], "ttyDark", `${p.name}.cover.window`);
    // the dome over the platen, on the cover's level top: lower than it is deep, its top flat,
    // its front curved, its back curving down onto the cover's falling top; the paper rises from
    // inside the cover and follows the front curve over the top
    const dx0 = x + 135 - 145;
    const dx1 = x + 135 + 145;
    const dF = cf + 75;
    const dB = dF + 152;
    const dH = 36;
    const fa = 40;
    const ba = 35;
    const backFoot = coverTop(dB);
    /** a quarter ellipse, from its foot at the side up to the top @param {number} cy @param {number} a @param {number} foot @param {number} top @param {number} s */
    const quarter = (cy, a, foot, top, s) => Array.from({ length: 9 }, (_, i) => {
      const th = (i / 8) * (Math.PI / 2);
      return [cy + s * a * Math.cos(th), foot + (top - foot) * Math.sin(th)];
    });
    const fr = quarter(dF + fa, fa, ct, ct + dH, -1);
    const bk = quarter(dB - ba, ba, backFoot, ct + dH, 1).reverse();
    prism([[dF, ct - 10], ...fr, ...bk, [dB, backFoot - 10]], dx0, dx1, "ttyDome", "dome");
    const o = 2;
    const outer = quarter(dF + fa, fa + o + 1.5, ct, ct + dH + o + 1.5, -1);
    const inner = quarter(dF + fa, fa + o, ct, ct + dH + o, -1).reverse();
    prism([...outer, [dF + fa + 30, ct + dH + o + 1.5], [dF + fa + 30, ct + dH + o], ...inner], x + 135 - 120, x + 135 + 120, "paper", "paper");
    // the paper not yet fed in, hanging from the slot at the back
    box(g, [212, 8, 1.5], [x + 148, back + 3, z + 769], "paper", `${p.name}.paper.in`);
    box(g, [212, 1.5, 345], [x + 148, back + 7, z + 425], "paper", `${p.name}.paper.back`);
  }
  /**
   * The Teletype ASR-33 on its stand. The parts and their proportions were measured from a 3D
   * Warehouse model by Comugi ("Teletype ASR-33 (USA:1963)"), used only as a reference: nothing of
   * it is copied. That model is about 1.4 times too big, so each axis is scaled to the documented
   * size on the stand, 22 in wide, 18.5 in deep and 34 in high without the paper (ASR33; R17). The shapes are built in the reference's own millimeters (ASR33_REF), inside a group
   * scaled to the params' box.
   * @param {PartDef} p
   * @param {THREE.Group} g
   */
  function asr33(p, g) {
    const [w, d, h] = /** @type {number[]} */ (p.box);
    const [x, y, z] = p.at;
    const R = ASR33_REF;
    const m = new THREE.Group();
    m.name = `${p.name}.ref`;
    m.position.copy(v3(x, y, z));
    // the params' x, z (up), y (depth) to three.js x, y, z
    m.scale.set(w / R.size[0], h / R.size[2], d / R.size[1]);
    g.add(m);
    // the reference's frame: x from -400 (left) to 400, y from -300 (front) to 300, z up from the floor
    /** @param {number[]} lo @param {number[]} hi @param {string} material @param {string} name */
    const blk = (lo, hi, material, name) => box(m, [hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]], [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, lo[2]], material, `${p.name}.${name}`);
    /**
     * A prism whose side profile (y, z points, the reference's mm) runs across x0..x1.
     * @param {number[][]} profile @param {number} x0 @param {number} x1 @param {string} material @param {string} name
     */
    const prism = (profile, x0, x1, material, name) => {
      const shape = new THREE.Shape(profile.map(([py, pz]) => new THREE.Vector2(py / 1000, pz / 1000)));
      const geo = new THREE.ExtrudeGeometry(shape, { depth: (x1 - x0) / 1000, bevelEnabled: false });
      // turned a quarter about y, the shape's x becomes three.js -z (the params' +y) and the extrusion runs along x
      geo.rotateY(Math.PI / 2);
      geo.translate(x0 / 1000, 0, 0);
      const mesh = new THREE.Mesh(geo, mat(material));
      mesh.name = `${p.name}.${name}`;
      m.add(mesh);
      return mesh;
    };
    /**
     * A cylinder lying along x, or standing (axis "z").
     * @param {number} r @param {number} len @param {number[]} c center @param {string} material @param {string} name @param {"x" | "z" | "y"} [axis]
     */
    const cyl = (r, len, c, material, name, axis = "x") => {
      const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r / 1000, r / 1000, len / 1000, 16), mat(material));
      mesh.position.copy(v3(c[0], c[1], c[2]));
      if (axis === "x") mesh.rotation.z = Math.PI / 2;
      if (axis === "y") mesh.rotation.x = Math.PI / 2;
      mesh.name = `${p.name}.${name}`;
      m.add(mesh);
      return mesh;
    };

    // the stand: two feet reaching forward, a pedestal leaning toward the operator (open between
    // its legs at the bottom), and a top plate
    for (const [i, fx] of R.feet.entries()) blk([fx - 25, -280, 0], [fx + 25, 300, 50], "ttyStand", `stand.foot.${i}`);
    const lean = (/** @type {number} */ zz) => R.pedestal.front0 + ((R.pedestal.front1 - R.pedestal.front0) * (zz - 50)) / (R.pedestal.top - 50);
    const prof = (/** @type {number} */ z0) => [[lean(z0), z0], [R.pedestal.back, z0], [R.pedestal.back, R.pedestal.top], [lean(R.pedestal.top), R.pedestal.top]];
    const [px0, px1] = R.pedestal.x;
    prism(prof(R.pedestal.arch), px0 + 50, px1 - 50, "ttyStand", "stand.pedestal");
    prism(prof(50), px0, px0 + 50, "ttyStand", "stand.leg.l");
    prism(prof(50), px1 - 50, px1, "ttyStand", "stand.leg.r");
    blk([-275, -280, R.pedestal.top], [395, 300, R.base[0]], "ttyStand", "stand.top");

    // the machine: its base, the keyboard's sloping nose, the deck under the type cover, the
    // right shoulder, the paper well behind, the reader and punch deck on the left
    const [b0, b1] = R.base;
    blk([-400, -300, b0], [400, 300, b1], "tty", "base");
    const nose = R.nose;
    prism([[-300, b1], [-300, nose.front], [nose.back, nose.top], [nose.back, b1]], -396, 396, "tty", "keyboard.nose");
    blk([-400, nose.back, b1], [400, 300, R.deck], "tty", "deck");
    blk([R.cover.x[1], nose.back, R.deck], [400, 163, R.shoulder], "tty", "shoulder");
    blk([R.cover.x[1] + 6, nose.back + 20, R.shoulder], [380, 140, R.shoulder + 2], "ttyStand", "shoulder.panel");
    blk([R.cover.x[0], R.cover.y[1], R.deck], [R.cover.x[1], 300, R.well], "tty", "well");
    blk([-300, 246, R.well], [400, 300, R.back], "tty", "back");
    blk([-400, 127, R.deck], [-390, 300, R.shoulder], "tty", "wall.left");
    // the type cover over the printer, its top rounded at the front, with the window over the line
    const [cy0, cy1] = R.cover.y;
    const ct = R.cover.top;
    const round = [];
    for (let i = 0; i <= 6; i++) {
      const a = (i / 6) * (Math.PI / 2);
      round.push([cy0 + 30 - 30 * Math.cos(a), ct - 30 + 30 * Math.sin(a)]);
    }
    prism([[cy0, R.deck], ...round, [cy1, ct], [cy1, R.deck]], R.cover.x[0], R.cover.x[1], "ttyCover", "cover");
    blk([R.cover.x[0] + 70, cy0 + 40, ct], [R.cover.x[1] - 70, cy0 + 150, ct + 1], "ttyDark", "cover.window");
    blk([-226, cy0 - 3, 937], [-142, cy0, 976], "ttyDark", "cover.logo");
    cyl(12, 30, [R.cover.x[0] - 15, -10, 960], "ttyDark", "platen.knob");
    // the paper: the roll behind the cover, the sheet rising from the platen
    cyl(R.roll.r, R.roll.len, R.roll.c, "paper", "paper");
    blk([R.roll.c[0] - 160, 60, R.well], [R.roll.c[0] + 160, 64, 1060], "paper", "paper.sheet");
    // the keyboard: four rows of round keys on the slope, and the space bar
    const keys = [];
    for (const [ky, n, xa, xb, top, dia] of R.keys) {
      // each row stands on the nose's slope
      const under = nose.front + ((nose.top - nose.front) * (ky + 300)) / (nose.back + 300);
      const hgt = Math.max(8, top - under + 6);
      for (let i = 0; i < n; i++) {
        const kx = xa + dia / 2 + ((xb - xa - dia) * i) / (n - 1);
        const k = new THREE.CylinderGeometry(dia / 2000, dia / 2000, hgt / 1000, 12);
        k.translate(kx / 1000, (under + hgt / 2) / 1000, -ky / 1000);
        keys.push(k);
      }
    }
    const kb = new THREE.Mesh(mergeGeometries(keys), mat("ttyKey"));
    kb.name = `${p.name}.keyboard`;
    m.add(kb);
    blk([-70, -278, 846], [40, -266, 856], "ttyKey", "keyboard.space");
    // the tape reader at the front left (its START / STOP / FREE lever), the tape, the punch with
    // its four buttons (ON, OFF, REL, B.SP), and the reel of blank tape at the back
    blk([-380, -265, 856], [-348, -217, 874], "ttyKey", "reader.lever");
    blk([-347, nose.back, R.deck], [-322, 20, R.deck + 3], "paper", "tape");
    blk([-382, -117, R.deck], [-300, 3, 937], "ttyKey", "punch");
    for (let i = 0; i < 4; i++) cyl(5, 10, [-362 + (i % 2) * 40, -85 + Math.floor(i / 2) * 50, 942], "ttyDark", `punch.button.${i}`, "z");
    cyl(52, 25, [-335, 192, 926], "paper", "reel");
    cyl(10, 8, [303, -302, 832], "ttyDark", "knob", "y");
  }

  /**
   * A cabinet of the period (NCSU's photographs; R16): a black frame (sides, top and a recessed plinth)
   * holding a stack of closed front panels with thin dark gaps between them, most of them
   * off-white, a few black, some with vents, drawers on the core's. The DPR-2's has its operator
   * panel, which is documented (R21); what the other racks showed on their fronts is not, so they
   * show nothing but closed panels. A reading of the photographs, not a measurement (R16).
   * @param {PartDef} p
   * @param {THREE.Group} g
   */
  function cabinet(p, g) {
    const [w, d, h] = /** @type {number[]} */ (p.box);
    const [x, y, z] = p.at;
    const front = y - d / 2;
    const plinth = 90;
    const cap = 50;
    // the frame: the body set back a little, the plinth set back more
    box(g, [w, d - 10, h - plinth], [x, y + 5, z + plinth], "rackBlack", `${p.name}.body`);
    box(g, [w - 40, d - 60, plinth], [x, y + 20, z], "rackBlack", `${p.name}.plinth`);
    const fw = w - 50;
    const panels = p.front ?? [["rackWhite", 0]];
    let top = z + h - cap;
    const bottom = z + plinth + 10;
    panels.forEach(([style, ph], i) => {
      const hh = i === panels.length - 1 || !ph ? top - bottom : ph;
      const pz = top - hh;
      frontPanel(g, p.name, i, style, x, front, fw, pz + 2, hh - 4);
      top = pz;
    });
  }

  /**
   * The DPR-2's operator's control panel, drawn from the layout measured on the manual's
   * photograph (SRM5 DPR3 Figure 4; js/sim/panel.js panelLayout): the table of BR's lamps, the
   * PRI switches and the machine's buttons, and the right-hand column, at the photograph's
   * proportions, centered in the rack's panel (R21). The table and the names are painted on the
   * face; the lamps, switches, buttons and selector are meshes.
   * @param {THREE.Group} g @param {string} name @param {number} x @param {number} front the panel's face
   * @param {number} w @param {number} z its bottom @param {number} h
   */
  function operatorPanel(g, name, x, front, w, z, h) {
    const id = `${name}.ocp`;
    const s = Math.min((w - 10) / PANEL_SIZE.w, (h - 6) / PANEL_SIZE.h);
    const fw = PANEL_SIZE.w * s;
    const fh = PANEL_SIZE.h * s;
    const fx0 = x - fw / 2;
    const fz0 = z + (h - fh) / 2;
    const fz1 = fz0 + fh;
    /** the photograph's pixels to the params' x @param {number} px */
    const X = (px) => fx0 + px * s;
    /** and to z @param {number} py */
    const Z = (py) => fz1 - py * s;
    ocp.face = box(g, [fw, 3, fh], [x, front - 1.5, fz0], "ocpFace", `${id}.face`);
    const f = front - 3;
    // the face's paint; without a DOM (Node) the table's cells are blocks and the names are left out
    const K = 2.2 / s;
    const canvas = typeof document === "undefined" ? null : document.createElement("canvas");
    const ctx = canvas?.getContext("2d") ?? null;
    if (canvas && ctx) {
      canvas.width = Math.round(PANEL_SIZE.w * s * K);
      canvas.height = Math.round(PANEL_SIZE.h * s * K);
      ctx.fillStyle = palette.ocpFace;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    const c = s * K;
    /** a lamp-button facing out, with its own material to light @param {number} px @param {number} py @param {number} d @param {string} n */
    const lampButton = (px, py, d, n) => {
      const r = (d * s) / 2000;
      const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.006, 18), new THREE.MeshStandardMaterial({ color: palette.ocpUnlit, emissive: palette.lampOn, emissiveIntensity: 0 }));
      m.rotation.x = Math.PI / 2;
      m.position.copy(v3(X(px), f - 3, Z(py)));
      m.name = `${id}.${n}`;
      g.add(m);
      return m;
    };
    for (const it of panelLayout()) {
      if (it.kind === "cell") {
        if (!ctx) box(g, [it.w * s, 2, it.h * s], [X(it.x + it.w / 2), f - 1, Z(it.y + it.h)], "ocpGroup", `${id}.cell.${it.row}${it.col}`);
        else {
          ctx.fillStyle = palette.ocpGroup;
          ctx.fillRect(it.x * c, it.y * c, it.w * c, it.h * c);
        }
      } else if (it.kind === "text") {
        if (!ctx) continue;
        ctx.fillStyle = it.tone === "ink" ? "#3a2f25" : "#f2eee4";
        ctx.font = `bold ${it.size * c}px Helvetica, Arial, sans-serif`;
        ctx.textAlign = it.align;
        ctx.textBaseline = "middle";
        ctx.fillText(it.text, it.x * c, it.y * c);
      } else if (it.kind === "lamp") {
        lamps.push(lampButton(it.x, it.y, it.d, `br.${it.id.split(".")[1].padStart(2, "0")}`));
      } else if (it.kind === "switch") {
        // a dark round socket, and a lever that stands up when its bit is 1
        const nn = it.id.split(".")[1].padStart(2, "0");
        const r = (it.d * s) / 2000;
        const socket = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.003, 18), mat("rackBlack"));
        socket.rotation.x = Math.PI / 2;
        socket.position.copy(v3(X(it.x), f - 1.5, Z(it.y)));
        socket.name = `${id}.socket.${nn}`;
        g.add(socket);
        // the lever, pivoted at the socket's center: a short block at the root, then a body that
        // tapers to the tip, thinner and narrower; out, square to the panel, for 1; pressed down 45
        // degrees for 0 (the viewer turns it). Its length runs along three.js z, out of the panel.
        const sd = it.d * s / 1000;
        const len = sd * 0.86;
        const root = sd * 0.18;
        const [wb, tb] = [sd * 0.52, sd * 0.38];
        const [wt, tt] = [sd * 0.3, sd * 0.09];
        const block = new THREE.BoxGeometry(wb, tb, root).translate(0, 0, root / 2);
        const body = new THREE.BoxGeometry(wb, tb, len - root).translate(0, 0, root + (len - root) / 2);
        const pos = body.getAttribute("position");
        for (let k = 0; k < pos.count; k++) {
          if (pos.getZ(k) < len - 1e-9) continue;
          pos.setX(k, (Math.sign(pos.getX(k)) * wt) / 2);
          pos.setY(k, (Math.sign(pos.getY(k)) * tt) / 2);
        }
        body.computeVertexNormals();
        const geo = mergeGeometries([block, body]);
        const pivot = new THREE.Group();
        pivot.position.copy(v3(X(it.x), f - 1.5, Z(it.y)));
        pivot.name = `${id}.lever.${nn}`;
        g.add(pivot);
        const lever = new THREE.Mesh(geo, mat("metal"));
        lever.name = `${id}.pri.${nn}`;
        pivot.add(lever);
        ocp.pri.push(pivot);
      } else if (it.kind === "selector") {
        const r = (it.d * s) / 2000;
        const knob = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.012, 20), mat("metal"));
        knob.rotation.x = Math.PI / 2;
        knob.position.copy(v3(X(it.x), f - 6, Z(it.y)));
        knob.name = `${id}.selector`;
        g.add(knob);
        // the pointer on its face: along the knob's own z, which its quarter turn makes "up"
        const ptr = box(knob, [3, r * 1000 * 0.9, 2], [0, 0, 0], "rackBlack", `${id}.selector.pointer`);
        ptr.position.set(0, 0.006, 0);
        ptr.geometry.translate(0, 0, (-r * 0.9) / 2);
        ocp.controls.set("selector", knob);
      } else {
        ocp.controls.set(it.id, lampButton(it.x, it.y, it.d, it.id));
      }
    }
    if (canvas && ocp.face) {
      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      const plain = /** @type {THREE.Material} */ (ocp.face.material);
      // BoxGeometry's faces: +x, -x, +y, -y, +z (the front), -z
      ocp.face.material = [plain, plain, plain, plain, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 }), plain];
    }
  }

  /**
   * One front panel of a cabinet, its bottom at z.
   * @param {THREE.Group} g @param {string} name @param {number} i @param {string} style
   * @param {number} x @param {number} front @param {number} w @param {number} z @param {number} h
   */
  function frontPanel(g, name, i, style, x, front, w, z, h) {
    const id = `${name}.panel.${i}`;
    const dark = style === "black" || style === "lamps";
    box(g, [w, 8, h], [x, front - 4, z], dark ? "rackPanel" : "rackWhite", id);
    const face = front - 8;
    if (style === "vent") for (let k = 0; k < 7; k++) box(g, [w - 120, 2, 8], [x, face - 1, z + h * 0.2 + (k * h * 0.6) / 6], "rackBlack", `${id}.slot.${k}`);
    if (style === "drawer") box(g, [w * 0.35, 18, 14], [x, face - 9, z + h - 40], "metal", `${id}.handle`);
    if (style === "lamps") operatorPanel(g, name, x, face, w, z, h);
  }

  /**
   * A 7-track tape drive as a photograph of a pair at Adage's plant shows it (GCA): a tall cabinet,
   * blue at the sides, its front framed in light gray-blue trim. At the top a black header with a
   * row of square lamps (amber, gray, amber, labels, red, blue, green) and a nameplate under them;
   * below it the tape deck behind a window: two reels side by side, the head's black cover low
   * between them, a roller and an arm under each, a light sill along the bottom; and the lower
   * three fifths a glossy black door, the vacuum columns faint behind it. The heights are read off
   * the photograph; which lamp is which is not known, and the lit ones are as the photograph shows
   * one drive.
   * @param {PartDef} p
   * @param {THREE.Group} g
   */
  function tapeDrive(p, g) {
    const [w, d, h] = /** @type {number[]} */ (p.box);
    const [x, y, z] = p.at;
    const front = y - d / 2;
    const second = p.name.endsWith(".1");
    box(g, [w, d, h - 6], [x, y, z], "tapeSide", `${p.name}.body`);
    box(g, [w, d, 6], [x, y, z + h - 6], "trim", `${p.name}.top`);
    // the front: trim round the deck's opening, the header and the door on it; the deck's wall,
    // reels, frame and window stand out from the cabinet's face, the window outermost
    const T = 20;
    const top = z + h;
    const dTop = top - 225;
    const dBot = top - 689;
    box(g, [w, 6, top - dTop], [x, front - 3, dTop], "trim", `${p.name}.trim.top`);
    box(g, [w, 6, dBot - z], [x, front - 3, z], "trim", `${p.name}.trim.bottom`);
    for (const [n, dx] of /** @type {[string, number][]} */ ([["l", -1], ["r", 1]])) box(g, [T, 6, dTop - dBot], [x + dx * (w / 2 - T / 2), front - 3, dBot], "trim", `${p.name}.trim.${n}`);
    // the header: black, its lamps in a row, the nameplate under them
    box(g, [w - 2 * T, 8, 180], [x, front - 8, top - 26 - 180], "rackBlack", `${p.name}.header`);
    const lampZ = top - 123;
    const lamps = /** @type {[number, string][]} */ ([[-150, "lampOn"], [-110, "metal"], [-70, second ? "lampOn" : "lampOff"], [60, "lampRed"], [100, "lampBlue"], [140, "lampGreen"]]);
    lamps.forEach(([dx, m], n) => box(g, [24, 6, 24], [x + dx, front - 13, lampZ - 12], m, `${p.name}.lamp.${n}`));
    for (const dx of [-25, 0, 25]) box(g, [14, 4, 4], [x + dx, front - 12, lampZ + 4], "paper", `${p.name}.label.${dx}`);
    box(g, [90, 4, 12], [x, front - 12, top - 174], "metal", `${p.name}.nameplate`);
    // the deck: its light wall at the opening, the reels before it, its frame and window outermost
    box(g, [w - 2 * T, 4, dTop - dBot], [x, front - 4, dBot], "metal", `${p.name}.deck`);
    for (const [n, size, at] of /** @type {[string, number[], number[]][]} */ ([
      ["t", [w - 2 * T, 44, 18], [x, front - 28, dTop - 18]],
      ["b", [w - 2 * T, 44, 18], [x, front - 28, dBot]],
      ["l", [18, 44, dTop - dBot], [x - w / 2 + T + 9, front - 28, dBot]],
      ["r", [18, 44, dTop - dBot], [x + w / 2 - T - 9, front - 28, dBot]],
    ])) box(g, size, at, "trim", `${p.name}.deck.frame.${n}`);
    // the sill, lighter, along the deck's bottom
    box(g, [w - 2 * T - 36, 20, 70], [x, front - 16, dBot + 18], "ttyKey", `${p.name}.deck.sill`);
    // the reels: a light flange with a hub, the right one with its tape wound (red on one drive)
    const reelZ = top - 412;
    const R = 85;
    /** @param {number} r @param {number} depth @param {string} m @param {number} dx @param {number} ahead @param {string} name @param {number} [zz] */
    const disc = (r, depth, m, dx, ahead, name, zz = reelZ) => {
      const c = new THREE.Mesh(new THREE.CylinderGeometry(r / 1000, r / 1000, depth / 1000, 40), mat(m));
      c.rotation.x = Math.PI / 2;
      c.position.copy(v3(x + dx, front - 6 - ahead, zz));
      c.name = name;
      g.add(c);
      return c;
    };
    for (const [k, dx] of [[0, -125], [1, 125]]) {
      disc(R, 10, "tty35", dx, 8, `${p.name}.reel.${k}`);
      if (k === 1) disc(0.72 * R, 12, second ? "switchRed" : "tty35Dark", dx, 10, `${p.name}.tape.${k}`);
      disc(0.32 * R, 16, "tty35", dx, 14, `${p.name}.reel.${k}.ring`);
      disc(0.14 * R, 30, "tty35Dark", dx, 22, `${p.name}.hub.${k}`);
      // a roller under each reel, and its arm
      disc(9, 20, "metal", dx + (k ? -20 : 20), 14, `${p.name}.roller.${k}`, top - 600);
    }
    // the left reel's two slots
    for (const dz of [-0.62, 0.62]) box(g, [16, 4, 22], [x - 125, front - 20, reelZ + dz * R - 11], "rackBlack", `${p.name}.reel.slot.${dz}`);
    // the head's black cover, low between the reels
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.04, 20, 12), mat("rackBlack"));
    head.scale.set(1, 0.65, 0.5);
    head.position.copy(v3(x + 10, front - 18, top - 554));
    head.name = `${p.name}.head`;
    g.add(head);
    const glass = new THREE.Mesh(new THREE.BoxGeometry((w - 2 * T - 36) / 1000, (dTop - dBot - 36) / 1000, 0.004), new THREE.MeshStandardMaterial({ color: palette.glass, transparent: true, opacity: 0.12, roughness: 0.1 }));
    glass.position.copy(v3(x, front - 48, (dTop + dBot) / 2));
    glass.name = `${p.name}.glass`;
    // keeps its own transparency when the view highlights or fades parts
    glass.userData.glass = true;
    g.add(glass);
    // the door: glossy black in its frame, two columns faint behind it
    const doorTop = top - 708;
    const doorBot = z + 40;
    const door = box(g, [w - 2 * T - 30, 8, doorTop - doorBot - 30], [x, front - 8, doorBot + 15], "rackBlack", `${p.name}.door`);
    door.material = new THREE.MeshStandardMaterial({ color: palette.rackBlack, roughness: 0.25, metalness: 0.1 });
    for (const dx of [-60, 55]) box(g, [6, 2, doorTop - doorBot - 80], [x + dx, front - 13, doorBot + 40], "rackPanel", `${p.name}.column.${dx}`);
    box(g, [w - 2 * T, 10, 40], [x, front - 4, z], "rackBlack", `${p.name}.base`);
  }


  /**
   * A disk drive as Adage's 1969 brochure shows it (BRO69, the system photograph), in the
   * proportions of a drawing of it made for the simulator from that photograph (U). A cabinet: a
   * white front between black side plates, which stand 100 units lower as its feet. On it a head
   * unit, its profile a trapezoid leaning in at front and back, under a white hood whose sloped
   * front frames three openings: at the left, a black column of six square lamp-buttons between
   * white bars and a red lamp, as the brochure's and the 1901A's show them; in the middle, a vertical white panel with a round bay; at the right, an opaque
   * black panel held by two screws, with Adage's name. The back mirrors the middle and right
   * openings: the two packs' bays on one shaft, drive 0's at the front and drive 1's at the back
   * (PRM1, DSKIO; MH26), each a light bowl behind a clear cover with the spindle and its
   * four-lobed lock at the center (the 1901A's photograph, SMG1901A). Drive 0's pack, two
   * discs, brown (MH26), shows while AMRMX runs, and drive 1's with it, both mounted at once
   * (MH26), its contents lost; each under a notched black cover disc, held by a bolt with an orange
   * head, a sector counter at the cover disc's edge (MH26, 2026-12-08). On the left side, under the
   * hood, two white lamps lit while the packs spin (NCSU's photograph of that side; MH26). One positioner moves the heads of both packs (DSKIO's SEEK takes a
   * unit): its box beside the bays, behind the black panels, the seek motor outside drive 1's face,
   * in front of the rest, as M. Howard's photograph shows them; a dark head cover plate in front of each pack
   * at drive 0's 3 o'clock (drive 1's 9 o'clock), showing where the heads are (MH26), moving in
   * toward the hub with the cylinder (viewer.js). The disc's size is inferred
   * (research/ncsu-tapes.md); the arms, the bays' depth, the back's panels, what the buttons but
   * READY do, the buttons' depth, the pawl's and the track's shapes and the scale are ours: the drive as tall as
   * the scope's top less 10 cm, after the photograph.
   * @param {PartDef} p
   * @param {THREE.Group} g
   */
  function diskDrive(p, g) {
    // built in its own frame, from its foot's center, its front toward -y
    const [, , H] = /** @type {number[]} */ (p.box);
    const unit = new THREE.Group();
    unit.name = `${p.name}.unit`;
    unit.position.copy(v3(p.at[0], p.at[1], p.at[2]));
    g.add(unit);
    // the drawing's units: across from its middle (632), up from the floor (1328), and back from
    // the side view's middle (1678); 1188 units tall in all
    const S = H / 1188;
    const X = (/** @type {number} */ u) => (u - 632) * S;
    const Z = (/** @type {number} */ v) => (1328 - v) * S;
    const Y = (/** @type {number} */ d) => d * S;
    /** a box between two of the drawing's x, two depths (units from the middle) and two heights @param {number[]} xs @param {number[]} ds @param {number[]} vs @param {string} m @param {string} name */
    const ubox = (xs, ds, vs, m, name) =>
      box(unit, [(xs[1] - xs[0]) * S, (ds[1] - ds[0]) * S, (vs[0] - vs[1]) * S], [(X(xs[0]) + X(xs[1])) / 2, (Y(ds[0]) + Y(ds[1])) / 2, Z(vs[0])], m, name);
    // the cabinet: white, black side plates to the floor, the toe space under the front dark
    ubox([132, 1132], [-250, 250], [1228, 528], "rackWhite", `${p.name}.body`);
    ubox([124, 132], [-250, 250], [1328, 528], "rackBlack", `${p.name}.side.l`);
    ubox([1132, 1140], [-250, 250], [1328, 528], "rackBlack", `${p.name}.side.r`);
    ubox([132, 1132], [-252, -246], [1232, 1228], "rackBlack", `${p.name}.base`);
    ubox([132, 1132], [-230, 250], [1328, 1232], "rackBlack", `${p.name}.toe`);
    /**
     * A prism of the head unit's profile, across two of the drawing's x: the trapezoid from depth
     * ±b at height vb to ±t at height vt.
     * @param {number[]} xs @param {number} b @param {number} vb @param {number} t @param {number} vt @param {string | THREE.Material} m @param {string} name
     */
    const prism = (xs, b, vb, t, vt, m, name) => {
      const sh = new THREE.Shape();
      // the shape's x is three.js's z (toward the front), its y up
      sh.moveTo((b * S) / 1000, Z(vb) / 1000);
      sh.lineTo((-b * S) / 1000, Z(vb) / 1000);
      sh.lineTo((-t * S) / 1000, Z(vt) / 1000);
      sh.lineTo((t * S) / 1000, Z(vt) / 1000);
      sh.closePath();
      const mesh = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: ((xs[1] - xs[0]) * S) / 1000, bevelEnabled: false }), typeof m === "string" ? mat(m) : m);
      // extruded along the shape's z, turned to run across: from the right edge to the left
      mesh.rotation.y = -Math.PI / 2;
      mesh.position.x = X(xs[1]) / 1000;
      mesh.name = name;
      unit.add(mesh);
      return mesh;
    };
    // the head unit: the black inner frame under the hood, and the hood, white, over its top, back
    // and sides, its sides stopping 20 units above the cabinet
    prism([130, 240], 242, 528, 162, 148, "rackBlack", `${p.name}.frame.l`);
    prism([682, 1134], 242, 528, 162, 148, "rackBlack", `${p.name}.frame.r`).userData.cutaway = p.name;
    // at the back, between the window (ending sooner, clear of the motor) and the black frame: black,
    // from the bay's panel out to the slope, as the frame's back half; taken away with the panels
    {
      const w = new THREE.Shape();
      w.moveTo((-162 * S) / 1000, Z(148) / 1000);
      w.lineTo((-242 * S) / 1000, Z(528) / 1000);
      w.lineTo((-162 * S) / 1000, Z(528) / 1000);
      w.closePath();
      const wedge = new THREE.Mesh(new THREE.ExtrudeGeometry(w, { depth: ((682 - BACK_EDGE - 8) * S) / 1000, bevelEnabled: false }), mat("rackBlack"));
      wedge.rotation.y = -Math.PI / 2;
      wedge.position.x = X(682) / 1000;
      wedge.name = `${p.name}.frame.back`;
      wedge.userData.cutaway = p.name;
      unit.add(wedge);
    }
    // between the two bays, round the shaft and its motor: black, the bays' backs on it
    ubox([240, 682], [-BAY_BACK, BAY_BACK], [528, 148], "rackBlack", `${p.name}.frame.m`);
    prism([124, 132], 242, 508, 165, 140, "rackWhite", `${p.name}.hood.l`);
    prism([1132, 1140], 242, 508, 165, 140, "rackWhite", `${p.name}.hood.r`);
    prism([124, 1140], 165, 148, 165, 140, "rackWhite", `${p.name}.hood.top`);
    // its back, sloped: a thin prism along the back edge, at the left only, as the front's: the back
    // bay is open as the front's, and the dark panel at its right as at the front (below); stopping
    // a unit short of the black frame's face beside the bay, so that no two faces coincide
    for (const [n, xs] of /** @type {[string, number[]][]} */ ([["l", [124, 239]]])) {
      const back = new THREE.Shape();
      back.moveTo((-242 * S) / 1000, Z(508) / 1000);
      back.lineTo((-232 * S) / 1000, Z(508) / 1000);
      back.lineTo((-157 * S) / 1000, Z(148) / 1000);
      back.lineTo((-165 * S) / 1000, Z(140) / 1000);
      back.closePath();
      const backMesh = new THREE.Mesh(new THREE.ExtrudeGeometry(back, { depth: ((xs[1] - xs[0]) * S) / 1000, bevelEnabled: false }), mat("rackWhite"));
      backMesh.rotation.y = -Math.PI / 2;
      backMesh.position.x = X(xs[1]) / 1000;
      backMesh.name = `${p.name}.hood.back.${n}`;
      unit.add(backMesh);
    }
    // the sloped front: the hood's bars between the openings, and the two black panels
    const lean = Math.atan2(80, 380);
    /** the front's depth (units, negative forward) at a height of the drawing @param {number} v */
    const frontAt = (v) => -(242 - ((528 - v) / 380) * 80);
    /** a thin piece lying on the sloped front (or back), across xs and between heights vs @param {number[]} xs @param {number[]} vs @param {number} out how far out from the slope (units) @param {string | THREE.Material} m @param {string} name @param {number} [thick] @param {number} [side] -1 the front, +1 the back */
    const onSlope = (xs, vs, out, m, name, thick = 2, side = -1) => {
      const h = ((vs[0] - vs[1]) * S) / Math.cos(lean);
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(((xs[1] - xs[0]) * S) / 1000, h / 1000, (thick * S) / 1000), typeof m === "string" ? mat(m) : m);
      const vm = (vs[0] + vs[1]) / 2;
      const d = -side * (frontAt(vm) - out);
      mesh.position.copy(v3((X(xs[0]) + X(xs[1])) / 2, Y(d), Z(vm)));
      mesh.rotation.x = side * lean;
      mesh.name = name;
      unit.add(mesh);
      return mesh;
    };
    for (const [n, xs] of /** @type {[string, number[]][]} */ ([["l", [124, 132]], ["a", [232, 240]], ["b", [682, 690]], ["r", [1132, 1140]]])) onSlope(xs, [528, 148], 1, "rackWhite", `${p.name}.hood.bar.${n}`, 4);
    onSlope([124, 1140], [148, 140], 1, "rackWhite", `${p.name}.hood.lip`, 4);
    for (const [n, xs] of /** @type {[string, number[]][]} */ ([["b", [BACK_EDGE + 8, BACK_EDGE + 15]], ["r", [1132, 1140]]])) onSlope(xs, [528, 148], 1, "rackWhite", `${p.name}.hood.back.bar.${n}`, 4, 1);
    // the control column: six square lamp-buttons between white bars, in groups of one, three, one
    // and one, a red lamp under the first, at the heights the brochure's photograph shows the bars
    // (BRO69), the ICL 1901A's column the same but for the last button (SMG1901A). The first is
    // READY, lit while the packs are up to speed (viewer.js); what the others do is ours, after M.
    // Howard's list (MH26): START, STOP and one unknown, then each pack's write-protect, unlit
    const bars = [[180, 209], [264, 292, 321, 349], [406, 434], [452, 481]];
    const faces = ["lamp.ready", "button.start", "button.stop", "button.2", "button.protect.0", "button.protect.1"];
    let nextFace = 0;
    for (const group of bars) {
      group.forEach((v, k) => {
        onSlope([168, 196], [v + 2, v - 2], 5, "lockWhite", `${p.name}.bar.${v}`, 10);
        if (k > 0) onSlope([169, 195], [v - 3, group[k - 1] + 3], 4, "buttonFace", `${p.name}.${faces[nextFace++]}`, 8);
      });
    }
    {
      // the error lamp, round, unlit (MH26's "an error light"; the 1901A's red lamp)
      const v = 237;
      const r = (4 * S) / 1000;
      const lamp = new THREE.Mesh(new THREE.CylinderGeometry(r, r, (3 * S) / 1000, 16), mat("lampRed"));
      lamp.position.copy(v3(X(182), Y(frontAt(v) - 1.5), Z(v)));
      lamp.rotation.x = Math.PI / 2 - lean;
      lamp.name = `${p.name}.lamp.check`;
      unit.add(lamp);
    }
    // the left side's strip: the black frame showing in the gap between the hood's side and the
    // cabinet's, and on it two white lamps, lit while the packs spin (MH26, 2026-12-08), side by side
    // toward the back, where the lab's photograph of the drive's left side shows them (NCSU,
    // ncsu-PICT0023.JPG; research/ncsu-tapes.md, *The drive's left side*). Which lamp is which pack,
    // their size, and the depths, measured in the photograph without its foreshortening, are ours
    for (const [k, d] of /** @type {[number, number][]} */ ([[0, 65], [1, 160]])) {
      const r = (7 * S) / 1000;
      const w = (5 * S) / 1000;
      const lamp = new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, 20), mat("lampWhite"));
      lamp.rotation.z = Math.PI / 2;
      lamp.position.copy(v3(X(130) - (2.5 * S), Y(d), Z(518)));
      lamp.name = `${p.name}.lamp.spin.${k}`;
      unit.add(lamp);
      const bezel = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.35, r * 1.35, w / 2, 20), mat("metal"));
      bezel.rotation.z = Math.PI / 2;
      bezel.position.copy(v3(X(130) - (1.2 * S), Y(d), Z(518)));
      bezel.name = `${p.name}.lamp.spin.${k}.bezel`;
      unit.add(bezel);
    }
    // the black panel over the heads' mechanism, opaque and held by two screws at its top, as the
    // brochure's and the 1901A's (whose is gray, with vents) show; at the back too, by the same side
    // (ours: no photograph shows the back). Adage's name under the front's. A close look takes the
    // panels away, to show the motor and the carriage
    for (const [side, n] of /** @type {[number, string][]} */ ([[-1, ""], [1, ".back"]]))
      for (const [k, xs] of /** @type {[number, number[]][]} */ ([[0, [791, 801]], [1, [1043, 1053]]])) onSlope(xs, [178, 168], 1, "metal", `${p.name}.screw${n}.${k}`, 3, side).userData.cutaway = p.name;
    onSlope([987, 1067], [487, 467], 2, "metal", `${p.name}.logo`, 2).userData.cutaway = p.name;
    // the two packs' bays, on one shaft: drive 0's at the front, drive 1's at the back, each in a
    // vertical white panel at the slope's top line, framed in gray, over a white recess floor
    const cx = X(461);
    const cz = Z(338);
    const SEG = 48;
    const bowlMat = new THREE.MeshStandardMaterial({ color: palette.bayBowl, side: THREE.BackSide, roughness: 0.8 });
    const coverMat = new THREE.MeshStandardMaterial({ color: "#ffffff", transparent: true, opacity: 0.12, roughness: 0.05, depthWrite: false });
    /**
     * Four rounded lobes on a round center, facing out of a bay, extruded outward: the spindle's lock,
     * and the bolt's flower-shaped head
     * @param {number} side -1 the front, +1 the back @param {number} R the lobes' reach (mm) @param {number} inner where a lobe starts (of R) @param {number} width a lobe's width (of R) @param {number} depth mm @param {string | THREE.Material} m
     */
    const lobes = (side, R, inner, width, depth, m) => {
      const sh = new THREE.Shape();
      const [lo, li, w] = [R / 1000, (inner * R) / 1000, (width * R) / 1000];
      // four rounded lobes on a round center: the outline traced lobe by lobe
      for (let k = 0; k < 4; k++) {
        const t = (k * Math.PI) / 2;
        const c = Math.cos(t);
        const n = Math.sin(t);
        const pt = (/** @type {number} */ a, /** @type {number} */ b) => [a * c - b * n, a * n + b * c];
        const [x0, y0] = pt(li, -w / 2);
        if (k === 0) sh.moveTo(x0, y0);
        else sh.lineTo(x0, y0);
        const [x1, y1] = pt(lo - w / 2, -w / 2);
        sh.lineTo(x1, y1);
        const [xc, yc] = pt(lo - w / 2, 0);
        sh.absarc(xc, yc, w / 2, t - Math.PI / 2, t + Math.PI / 2, false);
        const [x2, y2] = pt(li, w / 2);
        sh.lineTo(x2, y2);
      }
      sh.closePath();
      const mesh = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: depth / 1000, curveSegments: 12, bevelEnabled: false }), typeof m === "string" ? mat(m) : m);
      if (side > 0) mesh.rotation.y = Math.PI;
      return mesh;
    };
    /** the spindle's lock @param {number} side */
    const lock = (side) => lobes(side, LOCK_R, 0.45, 0.42, 4, "lockWhite");
    /** a disc's face (a ring or a circle) facing out of a bay @param {THREE.BufferGeometry} geo @param {string | THREE.Material} m @param {number} side @param {number} y @param {string} name */
    const face = (geo, m, side, y, name) => {
      const mesh = new THREE.Mesh(geo, typeof m === "string" ? mat(m) : m);
      if (side > 0) mesh.rotation.y = Math.PI;
      mesh.position.copy(v3(cx, y, cz));
      mesh.name = name;
      unit.add(mesh);
      return mesh;
    };
    for (const [side, k] of /** @type {[number, number][]} */ ([[-1, 0], [1, 1]])) {
      // the panel's outer face, and the way into the cabinet from it
      const yP = side * Y(162);
      const into = -side;
      const e = side < 0 ? FRONT_EDGE : BACK_EDGE;
      const panel = new THREE.Shape();
      panel.moveTo(X(248) / 1000, Z(520) / 1000);
      panel.lineTo(X(e) / 1000, Z(520) / 1000);
      panel.lineTo(X(e) / 1000, Z(156) / 1000);
      panel.lineTo(X(248) / 1000, Z(156) / 1000);
      panel.closePath();
      const hole = new THREE.Path();
      hole.absarc(cx / 1000, cz / 1000, BAY_R / 1000, 0, Math.PI * 2, true);
      panel.holes.push(hole);
      const pm = new THREE.Mesh(new THREE.ExtrudeGeometry(panel, { depth: PANEL_T / 1000, curveSegments: SEG, bevelEnabled: false }), mat("rackWhite"));
      // the shape lies in x and up, extruded along three.js's z (our -y): its outer face at yP
      pm.position.z = side < 0 ? -(yP + PANEL_T) / 1000 : -yP / 1000;
      pm.name = `${p.name}.drive.panel.${k}`;
      unit.add(pm);
      const pd = side * 162;
      for (const [n, xs, vs] of /** @type {[string, number[], number[]][]} */ ([["t", [240, e + 8], [156, 148]], ["b", [240, e + 8], [528, 520]], ["l", [240, 248], [520, 156]], ["r", [e, e + 8], [520, 156]]])) ubox(xs, side < 0 ? [pd - 1, pd + 7] : [pd - 7, pd + 1], vs, "metal", `${p.name}.drive.frame.${k}.${n}`);
      ubox([240, e + 8], side < 0 ? [frontAt(528), pd] : [pd, -frontAt(528)], [528, 524], "rackWhite", `${p.name}.drive.floor.${k}`);
      // the bay: a light bowl into the cabinet, its back on the block between the bays, its rim gray
      // (the 1901A's and NCSU's photographs, empty; SMG1901A, MH26)
      const Rt = BAY_R - 2;
      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(Rt / 1000, Rt / 1000, BAY_D / 1000, SEG, 1, true), bowlMat);
      bowl.rotation.x = Math.PI / 2;
      bowl.position.copy(v3(cx, yP + (into * BAY_D) / 2, cz));
      bowl.name = `${p.name}.bay.${k}`;
      unit.add(bowl);
      face(new THREE.CircleGeometry(Rt / 1000, SEG), "bayBowl", side, yP + into * BAY_D, `${p.name}.bay.${k}.back`);
      face(new THREE.RingGeometry((BAY_R - 4) / 1000, (BAY_R + 8) / 1000, SEG), "tty35Dark", side, yP + side * 2, `${p.name}.bay.${k}.rim`);
      // the spindle: a dark drum on the shaft from the bay's back, near black as in both photographs
      // (BRO69, SMG1901A), only its lock light, its face just in front of a
      // mounted pack's, the lock on it
      // the pack's oxide face, under the cover disc; the spindle's face just proud of the cover's
      const yF = yP + into * (PACK_IN + COVER_T);
      const yS = yF + side * 3;
      const spindleLen = BAY_D - PACK_IN - COVER_T - 3;
      const spindle = new THREE.Mesh(new THREE.CylinderGeometry(SPINDLE_R / 1000, SPINDLE_R / 1000, spindleLen / 1000, 48), mat("spindleDark"));
      spindle.rotation.x = Math.PI / 2;
      spindle.position.copy(v3(cx, yS + (into * spindleLen) / 2, cz));
      spindle.name = `${p.name}.spindle.${k}`;
      unit.add(spindle);
      const lk = lock(side);
      // extruded from the spindle's face outward (turned round at the back)
      lk.position.copy(v3(cx, yS, cz));
      lk.name = `${p.name}.spindle.${k}.lock`;
      unit.add(lk);
      // the clear plexiglas cover over the panel's opening (MH26)
      const cover = new THREE.Mesh(new THREE.PlaneGeometry(((e - 248) * S) / 1000, ((520 - 156) * S) / 1000), coverMat);
      if (side > 0) cover.rotation.y = Math.PI;
      cover.position.copy(v3((X(248) + X(e)) / 2, yP + side * 4, (Z(520) + Z(156)) / 2));
      cover.name = `${p.name}.cover.${k}`;
      cover.userData.glass = true;
      unit.add(cover);
    }
    // the two packs, mounted while AMRMX runs, both at once, as the shaft required (MH26): drive 0's
    // NCSU's system pack, drive 1's one whose contents do not survive; each two discs, brown oxide
    // (MH26), on a cast-iron hub round the spindle (BRO69, MH26); over them the black cover disc with
    // its notches, which the sector counter reads, and the bolt that holds the pack on the spindle,
    // its black plate and its orange flower of a head (MH26: "orange or lime"; orange ours)
    const boltMat = new THREE.MeshStandardMaterial({ color: palette.boltOrange, emissive: palette.boltOrange, emissiveIntensity: 0.65, roughness: 0.45 });
    boltMat.name = "boltOrange";
    const pack = new THREE.Group();
    pack.name = `${p.name}.pack`;
    unit.add(pack);
    // the cover disc's outline: round, eight notches at its edge, each NOTCH deep, seven NOTCH long
    // and the track marker's (at the top, ours) twice that; the hub through its middle
    const cover = new THREE.Shape();
    {
      const [Ro, Ri] = [COVER_R / 1000, (COVER_R - NOTCH) / 1000];
      /** @type {number[][]} each notch's angles, from and to */
      const notches = [];
      for (let k = 0; k < 8; k++) {
        const mid = Math.PI / 2 + (k * Math.PI) / 4;
        const half = ((k === 0 ? 2 : 1) * NOTCH) / 2 / COVER_R;
        notches.push([mid - half, mid + half]);
      }
      cover.moveTo(Ro * Math.cos(notches[0][1]), Ro * Math.sin(notches[0][1]));
      for (let k = 0; k < 8; k++) {
        const [, b] = notches[k];
        const [a2, b2] = notches[(k + 1) % 8];
        cover.absarc(0, 0, Ro, b, k === 7 ? a2 + Math.PI * 2 : a2, false);
        cover.lineTo(Ri * Math.cos(a2), Ri * Math.sin(a2));
        cover.absarc(0, 0, Ri, a2, b2, false);
        cover.lineTo(Ro * Math.cos(b2), Ro * Math.sin(b2));
      }
      const hole = new THREE.Path();
      hole.absarc(0, 0, HUB_R / 1000, 0, Math.PI * 2, true);
      cover.holes.push(hole);
    }
    for (const [side, k] of /** @type {[number, number][]} */ ([[-1, 0], [1, 1]])) {
      const yF = side * Y(162) - side * (PACK_IN + COVER_T);
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(PACK_R / 1000, PACK_R / 1000, PACK_T / 1000, SEG), [mat("tty35Dark"), mat("packBrown"), mat("packBrown")]);
      disc.rotation.x = Math.PI / 2;
      disc.position.copy(v3(cx, yF - (side * PACK_T) / 2, cz));
      disc.name = `${p.name}.pack.${k}`;
      pack.add(disc);
      const hub = new THREE.Mesh(new THREE.RingGeometry(SPINDLE_R / 1000, HUB_R / 1000, 48), mat("packHub"));
      if (side > 0) hub.rotation.y = Math.PI;
      hub.position.copy(v3(cx, yF + side * (COVER_T + 0.5), cz));
      hub.name = `${p.name}.pack.${k}.hub`;
      pack.add(hub);
      // the cover disc, on the pack's face, extruded outward
      const cd = new THREE.Mesh(new THREE.ExtrudeGeometry(cover, { depth: COVER_T / 1000, curveSegments: 16, bevelEnabled: false }), mat("coverBlack"));
      if (side > 0) cd.rotation.y = Math.PI;
      cd.position.copy(v3(cx, yF, cz));
      cd.name = `${p.name}.pack.${k}.cover`;
      pack.add(cd);
      // the bolt: its plate on the spindle's face, over the lock, and its head on the plate
      const yS = yF + side * 3;
      const plate = new THREE.Mesh(new THREE.CylinderGeometry(BOLT_R / 1000, BOLT_R / 1000, 4 / 1000, 48), mat("coverBlack"));
      plate.rotation.x = Math.PI / 2;
      plate.position.copy(v3(cx, yS + side * 2.5, cz));
      plate.name = `${p.name}.pack.${k}.bolt.plate`;
      pack.add(plate);
      // molded plastic of a loud color: a little of its own light, so that it reads orange in the bay's shade
      const head = lobes(side, FLOWER_R, 0.34, 0.92, 3, boltMat);
      head.position.copy(v3(cx, yS + side * 4.5, cz));
      head.rotation.z = Math.PI / 4;
      head.name = `${p.name}.pack.${k}.bolt.head`;
      head.userData.glow = true;
      pack.add(head);
    }
    // the sector counters, one a pack: a lamp and a photodetector under a small black cover that
    // keeps stray light out, straddling the cover disc's edge below the head cover plate, where its
    // notches pass, the long one marking sector 0 (MH26, 2026-12-08: below the plate in his picture
    // of drive 1's side; drive 0's, the same, ours); fixed to the drive, there with no pack on. Its
    // size is ours. A group turned about the shaft, its x outward along the radius
    for (const [side, k] of /** @type {[number, number][]} */ ([[-1, 0], [1, 1]])) {
      const yFace = side * Y(162) - side * PACK_IN;
      const sensor = new THREE.Group();
      sensor.name = `${p.name}.sensor.${k}`;
      sensor.position.copy(v3(cx, yFace, cz));
      sensor.rotation.z = (-SENSOR_DEG * Math.PI) / 180;
      unit.add(sensor);
      /** a black block of the cover, radially r0 to r1, d0 to d1 out from the cover disc's face @param {number[]} rs @param {number[]} ds @param {string} n */
      const block = (rs, ds, n) => {
        const mesh = new THREE.Mesh(new THREE.BoxGeometry((rs[1] - rs[0]) / 1000, 22 / 1000, (ds[1] - ds[0]) / 1000), mat("rackBlack"));
        // three.js's z is our -y: outward for drive 0, inward for drive 1
        mesh.position.set((rs[0] + rs[1]) / 2000, 0, (-side * (ds[0] + ds[1])) / 2000);
        mesh.name = `${p.name}.sensor.${k}.${n}`;
        sensor.add(mesh);
      };
      block([COVER_R - 12, COVER_R + 12], [0.5, 10], "top");
      block([COVER_R + 4, COVER_R + 12], [-12, 0.5], "back");
      block([COVER_R - 1, COVER_R + 4], [-12, -COVER_T - 3], "under");
    }
    // the heads (research/ncsu-tapes.md): one positioner for both packs, as DSKIO's SEEK takes a
    // unit and M. Howard speaks of one seek motor. Its box stands beside the bays at drive 0's 3
    // o'clock (drive 1's 9 o'clock), from the bays' rim outward, reaching toward both packs; the
    // pancake motor (MH26) outside drive 1's face, in front of all the rest, below the shaft, its
    // axis along the shaft's, as his photograph of drive 1's side shows them. The carriage in the box carries an
    // arm into each pack at its middle, between its two discs, a head for each inner surface (chosen
    // electrically, not moved: DSKIO's track bit), and a dark cover plate with rounded corners in
    // front of each pack, behind the clear cover, which shows where the heads are (MH26). They move
    // in toward the hub with the cylinder, 52 mm over the 203 cylinders (100 to the inch, as IBM's
    // 2311; IBM2311), and with no pack on park outside the bay, the plate clear of a pack being
    // mounted (viewer.js). Built at cylinder 0. The box's and the motor's places and sizes are
    // measured from the photograph; how the motor drives the carriage is not known and not drawn
    const heads = new THREE.Group();
    heads.name = `${p.name}.heads`;
    const home = cx + HEADS_OUT;
    heads.position.x = home / 1000;
    heads.userData.travel = [home, home - HEADS_TRAVEL, cx + HEADS_PARK_R];
    unit.add(heads);
    // the plate's outline, from its tip (x = 0) outward
    const [b, q] = [PLATE_H / 2000, 10 / 1000];
    const [x0, x1] = [0, PLATE_W / 1000];
    const shape = new THREE.Shape();
    shape.moveTo(x0 + q, -b);
    shape.lineTo(x1, -b);
    shape.lineTo(x1, b);
    shape.lineTo(x0 + q, b);
    shape.quadraticCurveTo(x0, b, x0, b - q);
    shape.lineTo(x0, -b + q);
    shape.quadraticCurveTo(x0, -b, x0 + q, -b);
    /** a box of the carriage, from x0 to x1 out from the plate's tip, y0 to y1 (our y), z0 to z1 up @param {number[]} xs @param {number[]} ys @param {number[]} zs @param {string} m @param {string} name */
    const part = (xs, ys, zs, m, name) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry((xs[1] - xs[0]) / 1000, (zs[1] - zs[0]) / 1000, (ys[1] - ys[0]) / 1000), mat(m));
      mesh.position.copy(v3((xs[0] + xs[1]) / 2, (ys[0] + ys[1]) / 2, (zs[0] + zs[1]) / 2));
      mesh.name = name;
      heads.add(mesh);
      return mesh;
    };
    // the carriage, from 100 to 140 mm out from the plate's tip: inside the box at every cylinder
    // and parked
    const [cIn, cOut] = [100, 140];
    for (const [side, k] of /** @type {[number, number][]} */ ([[-1, 0], [1, 1]])) {
      const yP = side * Y(162);
      // the plate, 3 mm thick, between the panel's back and the pack's face
      const yPlate = yP - side * (PANEL_T + 3);
      const plate = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 3 / 1000, bevelEnabled: false }), mat("rackBlack"));
      plate.position.set(0, cz / 1000, (-yPlate - 1.5) / 1000);
      plate.name = `${p.name}.heads.plate.${k}`;
      heads.add(plate);
      // the arm: from the box, out to the pack's middle in depth, then in between its discs, the
      // heads at its tip
      const yMid = yP - side * (PACK_IN + COVER_T + PACK_T / 2);
      const yEdge = side * BOX_HALF;
      part([cIn, cIn + 20], side < 0 ? [yMid - 1.5, yEdge] : [yEdge, yMid + 1.5], [cz - 10, cz + 10], "metal", `${p.name}.heads.strut.${k}`);
      part([4, cIn], [yMid - 1.5, yMid + 1.5], [cz - 10, cz + 10], "metal", `${p.name}.heads.arm.${k}`);
      part([0, 8], [yMid - 4, yMid + 4], [cz - 6, cz + 6], "tty35Dark", `${p.name}.heads.tip.${k}`);
    }
    // the carriage inside the box, seen when the box is: a block on the arms' struts
    part([cIn, cOut], [-BOX_HALF + 2, BOX_HALF - 2], [cz - 25, cz + 25], "metal", `${p.name}.heads.carriage`);
    // what holds the carriage on a cylinder (MH26, 2026-12-08): a pawl under it, which a solenoid
    // lifts for a seek and lets fall, after the move, into one of 203 triangular grooves in a steel
    // track fixed in the box, one a cylinder (viewer.js lifts it while the heads move). Their shapes,
    // sizes and places are ours, at the carriage's front edge, where a close look sees them; the
    // grooves are drawn at their pitch, 100 to the inch (IBM2311)
    const pawl = new THREE.Group();
    pawl.name = `${p.name}.heads.pawl`;
    pawl.position.copy(v3(PAWL_AT + 16, TRACK_Y, cz - 25));
    heads.add(pawl);
    {
      // the lever, from its pivot under the carriage down and back to its tooth on the track
      const lever = new THREE.Mesh(new THREE.BoxGeometry(18 / 1000, 4 / 1000, 8 / 1000), mat("metal"));
      lever.position.set(-8 / 1000, -2.5 / 1000, 0);
      lever.rotation.z = 0.22;
      lever.name = `${p.name}.heads.pawl.lever`;
      pawl.add(lever);
      const tooth = new THREE.Mesh(new THREE.ConeGeometry(2.4 / 1000, 4 / 1000, 4), mat("metal"));
      tooth.rotation.z = Math.PI;
      tooth.position.set(-16 / 1000, -6.5 / 1000, 0);
      tooth.name = `${p.name}.heads.pawl.tooth`;
      pawl.add(tooth);
    }
    part([PAWL_AT + 22, PAWL_AT + 34], [TRACK_Y + 12, TRACK_Y + 24], [cz - 40, cz - 25], "solenoid", `${p.name}.heads.solenoid`);
    {
      // the track: a steel bar under the carriage, its top grooved where the tooth falls; ending 2 mm
      // short of the box's side wall, so that no two faces coincide
      const top = cz - 25 - 8.5;
      const [t0, t1] = [cx + 200, cx + BOX_OUT - 4 - 2];
      box(unit, [t1 - t0, 10, 6], [(t0 + t1) / 2, TRACK_Y, top - 6], "metal", `${p.name}.track`);
      const lo = cx + HEADS_OUT - HEADS_TRAVEL + PAWL_AT;
      const tex = grooves();
      const grooved = new THREE.Mesh(new THREE.PlaneGeometry((HEADS_TRAVEL + 1) / 1000, 10 / 1000), tex ? new THREE.MeshStandardMaterial({ map: tex, roughness: 0.35, metalness: 0.5 }) : mat("metal"));
      grooved.rotation.x = -Math.PI / 2;
      grooved.position.copy(v3(lo + HEADS_TRAVEL / 2, TRACK_Y, top + 0.6));
      grooved.name = `${p.name}.track.grooves`;
      unit.add(grooved);
    }
    // the positioner's box, fixed, dark: its walls, open toward the bays for the arms, so that the
    // carriage inside shows when the panels are taken away
    const bw = 4;
    const [bx0, bx1, bz0, bz1] = [cx + BOX_IN, cx + BOX_OUT, cz - BOX_DOWN, cz + BOX_UP];
    box(unit, [bx1 - bx0, 2 * BOX_HALF, bw], [(bx0 + bx1) / 2, 0, bz1 - bw], "rackBlack", `${p.name}.positioner.top`);
    box(unit, [bx1 - bx0, 2 * BOX_HALF, bw], [(bx0 + bx1) / 2, 0, bz0], "rackBlack", `${p.name}.positioner.bottom`);
    box(unit, [bw, 2 * BOX_HALF, bz1 - bz0 - 2 * bw], [bx1 - bw / 2, 0, bz0 + bw], "rackBlack", `${p.name}.positioner.side`);
    // its front wall taken away by a close look, with the panels, to show the carriage, the pawl
    // and the track
    for (const [side, n] of /** @type {[number, string][]} */ ([[-1, "front"], [1, "back"]])) {
      const wall = box(unit, [bx1 - bx0, bw, bz1 - bz0 - 2 * bw], [(bx0 + bx1) / 2, side * (BOX_HALF + bw / 2), bz0 + bw], "rackBlack", `${p.name}.positioner.${n}`);
      if (side < 0) wall.userData.cutaway = p.name;
    }
    // the seek motor: a flat drum, a light housing round a dark face, outside drive 1's face, in
    // front of the plate, the arm and the box, as the photograph shows nothing before it; its shaft
    // into the box, where it drives the carriage (how, a cam and a solenoid (MH26), not drawn)
    const yIn = Y(162) + 2;
    const yMotor = yIn + MOTOR_T / 2;
    const [mx, mz] = [cx + MOTOR_OUT, cz - MOTOR_DOWN];
    const motor = new THREE.Mesh(new THREE.CylinderGeometry(MOTOR_R / 1000, MOTOR_R / 1000, MOTOR_T / 1000, 40), mat("motorWhite"));
    motor.rotation.x = Math.PI / 2;
    motor.position.copy(v3(mx, yMotor, mz));
    motor.name = `${p.name}.motor`;
    unit.add(motor);
    const motorFace = new THREE.Mesh(new THREE.CircleGeometry(MOTOR_FACE_R / 1000, 32), mat("spindleDark"));
    motorFace.rotation.y = Math.PI;
    motorFace.position.copy(v3(mx, yIn + MOTOR_T + 0.5, mz));
    motorFace.name = `${p.name}.motor.face`;
    unit.add(motorFace);
    const yBox = BOX_HALF + bw;
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(SHAFT_R / 1000, SHAFT_R / 1000, (yIn - yBox) / 1000, 16), mat("metal"));
    shaft.rotation.x = Math.PI / 2;
    shaft.position.copy(v3(mx, (yIn + yBox) / 2, mz));
    shaft.name = `${p.name}.motor.shaft`;
    unit.add(shaft);
  }


  /**
   * The few details that say what a box is.
   * @param {PartDef} p
   * @param {THREE.Group} g
   * @param {THREE.Mesh} body
   */
  function details(p, g, body) {
    const [x, y, z] = p.at;
    if (p.name === "console.joystick") {
      // a low flat box with a thin stick in the middle of its top (NCSU's photographs; R18): the stick
      // stands 1.3 times the box's height, a rod swelling a little to a rounded head
      const [, d, h] = /** @type {number[]} */ (p.box);
      const L = 1.3 * h;
      const sx = x;
      const sy = y + 0.05 * d;
      const boot = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.011, 0.004, 16), mat("knobBlack"));
      boot.position.copy(v3(sx, sy, z + h + 2));
      boot.name = "console.joystick.boot";
      g.add(boot);
      const prof = [[0, 0], [3.4, 0], [3.5, 0.55], [4.4, 0.82], [5, 0.9], [4.9, 0.95], [4, 0.98], [2.2, 0.995], [0, 1]].map(([r, f]) => new THREE.Vector2(r / 1000, (f * L) / 1000));
      const stick = new THREE.Mesh(new THREE.LatheGeometry(prof, 14), mat("metal"));
      stick.position.copy(v3(sx, sy, z + h));
      stick.name = "console.joystick.stick";
      g.add(stick);
    }
    void body;
  }

  /** @type {Map<string, THREE.Group>} */
  const cables = new Map();
  for (const c of params.cables) {
    const a = boxOf(params, c.from);
    const b = boxOf(params, c.to);
    if (!a || !b) continue;
    const pts = route(a, b, c.lead, c.lane);
    const color = c.kind === "analog" ? palette.analog : palette.digital;
    const material = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.05, roughness: 0.6 });
    const g = new THREE.Group();
    g.name = c.name;
    g.userData = { from: c.from, to: c.to, kind: c.kind, activity: c.activity, points: pts, material };
    // one straight piece per run, with a ball at each bend
    for (let i = 0; i + 1 < pts.length; i++) {
      const len = pts[i].distanceTo(pts[i + 1]);
      if (len < 1e-6) continue;
      const piece = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, len, 6), material);
      piece.position.copy(pts[i]).add(pts[i + 1]).multiplyScalar(0.5);
      piece.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), pts[i + 1].clone().sub(pts[i]).normalize());
      piece.name = `${c.name}.run.${i}`;
      g.add(piece);
      const bend = new THREE.Mesh(new THREE.SphereGeometry(0.014, 6, 4), material);
      bend.position.copy(pts[i + 1]);
      bend.name = `${c.name}.bend.${i}`;
      g.add(bend);
    }
    root.add(g);
    cables.set(c.name, g);
  }

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(params.room.w / 1000, params.room.d / 1000), new THREE.MeshStandardMaterial({ color: palette.floor, roughness: 0.95 }));
  floor.rotation.x = -Math.PI / 2;
  // the floor's center, under the installation's middle
  const [fx, fy] = params.room.at ?? [0, 1000];
  floor.position.copy(v3(fx, fy, -1));
  floor.name = "room.floor";
  root.add(floor);

  return { root, parts, cables, lamps, ocp, face: /** @type {THREE.Mesh} */ (/** @type {unknown} */ (face)), materials, tube };
}

/**
 * A part's box in the params' millimeters: [minX, minY, minZ, maxX, maxY, maxZ].
 * @param {TerminalParams} params
 * @param {string} name
 * @returns {number[] | null}
 */
export function boxOf(params, name) {
  const p = params.parts.find((q) => q.name === name);
  if (!p) return null;
  const [x, y, z] = p.at;
  if (p.cylinder) {
    const [r, l] = p.cylinder;
    return [x - l / 2, y - r, z, x + l / 2, y + r, z + 2 * r];
  }
  if (!p.box) return null;
  const [w, d, h] = p.box;
  return [x - w / 2, y - d / 2, z, x + w / 2, y + d / 2, z + h];
}

/**
 * A cable's path between two boxes: from the side of one facing the other, down to the floor,
 * along it in right angles, and up into the other. A lead (params mm) replaces an end: the cable
 * leaves its connector along the lead's points and drops to the floor from the last one. A lane
 * moves an end's drop across its part, and the run across to a depth of its own.
 * @param {number[]} a box: x0, y0, z0, x1, y1, z1
 * @param {number[]} b
 * @param {{ from?: number[][]; to?: number[][] }} [lead]
 * @param {{ fromX?: number; toX?: number; y?: number }} [lane]
 * @returns {THREE.Vector3[]}
 */
export function route(a, b, lead, lane) {
  const floor = 15;
  /** @param {number[]} p @param {number[]} q @returns {number[][]} the end's points, connector first */
  const end = (p, q, /** @type {number | undefined} */ lx) => {
    // leave at the side facing the other part, a little above the floor
    const x = lx ?? (p[0] + p[3]) / 2;
    const yy = Math.min(p[4], Math.max(p[1], (q[1] + q[4]) / 2));
    return [[x, yy, Math.min(p[5], p[2] + 300)]];
  };
  const fa = lead?.from ?? end(a, b, lane?.fromX);
  const fb = lead?.to ?? end(b, a, lane?.toX);
  const [ax, ay] = fa[fa.length - 1];
  const [bx, by] = fb[fb.length - 1];
  const my = lane?.y ?? (ay + by) / 2;
  /** @type {number[][]} */
  const pts = [...fa, [ax, ay, floor], [ax, my, floor], [bx, my, floor], [bx, by, floor], ...[...fb].reverse()];
  return pts.map(([px, py, pz]) => v3(px, py, pz));
}

/**
 * The ASR-33's parts, measured from the reference model (see asr33()), in its own millimeters:
 * x from -400 (left) to 400, y from -300 (front) to 300, z up from the floor. The machine is
 * scaled from `size` to the params' box.
 */
export const ASR33_REF = {
  /** the machine without its paper: 800 wide, 600 deep, 1000 high */
  size: [800, 600, 1000],
  /** the stand's feet, their centers across */
  feet: [-235, 355],
  /** the pedestal: across, its back, its front at the feet and at the top (it leans forward), the top, the arch between the legs */
  pedestal: { x: [-260, 380], back: 280, front0: 93, front1: 5, top: 730, arch: 200 },
  /** the machine's base: bottom and top */
  base: [756, 816],
  /** the keyboard's nose: its top at the front edge and at the back, where the deck starts */
  nose: { front: 845, top: 888, back: -137 },
  /** the deck under the cover, the right shoulder, the paper well, the back edge */
  deck: 888,
  shoulder: 988,
  well: 938,
  back: 954,
  /** the type cover */
  cover: { x: [-259, 229], y: [-137, 153], top: 1000 },
  /** the paper roll: radius, length, center */
  roll: { r: 68, len: 319, c: [-15, 164, 974] },
  /** the key rows, front to back: center y, keys, x from, x to, the keytops' height, diameter */
  keys: [
    [-236, 12, -186, 150, 860, 20],
    [-210, 14, -200, 197, 872, 20],
    [-181, 13, -207, 153, 883, 18],
    [-156, 13, -193, 167, 894, 18],
  ],
};
