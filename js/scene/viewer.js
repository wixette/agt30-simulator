// SPDX-License-Identifier: Apache-2.0
//
// The 3D view of the installation: renderer, camera and controls; lights that travel with the
// camera, so the subject is lit as on a dark stage; framing a subject into the stage's free area
// (U4) and flying there (V2); picking (V1); the live scope face, the lamps, the cables' traffic
// and the Tube's beam, all read from the machine (D1). It renders only while it is shown (V8).

import { codeOf, keyOf } from "./keyboard.js";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { beamAt } from "../view/beam.js";
import { token } from "../view/theme.js";
import { buildTerminal } from "./terminal3d.js";
import { LAMPED as PANEL_LAMPS } from "../sim/panel.js";

/** @typedef {import("./terminal3d.js").TerminalParams} TerminalParams */
/** @typedef {import("../sim/agt.js").Agt30} Agt30 */

/** A subject fills this much of whichever side of the free area runs out first (U4). */
export const FILL = 0.9;
/** A flight's length, ms (V2). */
const FLIGHT_MS = 900;
/** A pointer that moves farther than this between down and up is a drag, not a click (V1). */
const CLICK_PX = 5;
/**
 * The directions a close look tries, in order, from the part towards the camera (three.js: +Z
 * is the operator's side of the room, where every part's front faces): from the front and a
 * little above, then turned left and right, then higher, then from the sides. The first from
 * which nothing hides the part is used, so a part is always seen from the same place (V1a).
 */
const LOOK_DIRECTIONS = {
  front: [
    [0, 0.35, 1], [-0.45, 0.35, 1], [0.45, 0.35, 1],
    [0, 0.8, 1], [-0.6, 0.8, 1], [0.6, 0.8, 1],
    [-1, 0.5, 0.4], [1, 0.5, 0.4], [0, 1.6, 1],
  ],
  // a part whose controls are on its top (the dial box, the function switches): from above,
  // a little in front, so the controls face the reader the way the operator saw them
  top: [
    [0, 2, 1], [-0.5, 2, 1], [0.5, 2, 1],
    [0, 1.2, 1], [-0.6, 1.2, 1], [0.6, 1.2, 1],
    [0, 0.6, 1], [-1, 1.2, 0.4], [1, 1.2, 0.4],
  ],
};
/**
 * Points of the part a close look must see, as fractions of its box from the center: the
 * corners of the face its controls are on (the front, +Z, the operator's side; or the top), 5 %
 * in, and the face's middle.
 */
const LOOK_SAMPLES = {
  front: [[0, 0, 0.45], [-0.45, -0.45, 0.45], [0.45, -0.45, 0.45], [-0.45, 0.45, 0.45], [0.45, 0.45, 0.45], [0, 0.45, 0]],
  top: [[0, 0.45, 0], [-0.45, 0.45, -0.45], [0.45, 0.45, -0.45], [-0.45, 0.45, 0.45], [0.45, 0.45, 0.45], [0, 0, 0.45]],
};

/** How near a knob, in pixels, a press on the dial box grabs it. */
const GRAB_PX = 16;
/** How near a key, in pixels, a press on the function switch box's top presses it. */
const KEY_GRAB_PX = 10;
/** How long a click on the part selected waits, ms, before it lets the part go: a double-click's
 * second click comes sooner, and keeps it. */
const LET_GO_MS = 350;
/** A pack's cylinders, the heads' plate traveling across them (PRM1, DSKIO p. 1). */
const DISK_CYLINDERS = 203;
/** How far a function key goes down when pressed, meters (est). */
const KEY_TRAVEL_M = 0.0035;
/** How far a foot pedal's treadle turns down about its heel when pressed, radians: most of its rise. */
const PEDAL_TRAVEL_RAD = 0.16;

/** The pawl's lift for a seek, radians (ours). */
const PAWL_LIFT = -0.2;
const BLACK = new THREE.Color(0, 0, 0);
/** A dial's travel each side of its center, degrees: a potentiometer's 300 degrees in all. */
export const DIAL_TRAVEL_DEG = 150;

/**
 * The free area of the stage: what the band, the strip and an open card leave, in CSS pixels
 * from the stage's top left.
 * @typedef {{ left: number; top: number; width: number; height: number }} Rect
 */

/**
 * Where the camera looks from and at.
 * @typedef {{ pos: THREE.Vector3; target: THREE.Vector3 }} Pose
 */

export class TerminalView {
  /**
   * @param {HTMLElement} host
   * @param {TerminalParams} params
   * @param {HTMLCanvasElement} faceCanvas the canvas the CRT is painted on
   */
  constructor(host, params, faceCanvas) {
    this.host = host;
    this.built = buildTerminal(params, palette());
    this.scene = new THREE.Scene();
    this.scene.add(this.built.root);
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(2, globalThis.devicePixelRatio || 1));
    host.append(this.renderer.domElement);
    this.camera = new THREE.PerspectiveCamera(36, 1, 0.02, 60);
    this.camera.position.set(2.4, 2.8, 6);
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(0, 0.8, -0.6);
    this.controls.enableDamping = true;
    this.controls.maxDistance = 16;
    this.controls.minDistance = 0.15;
    this.scene.add(new THREE.HemisphereLight(0xdde6f0, 0x20262e, 1.2));
    const key = new THREE.DirectionalLight(0xffffff, 1.6);
    key.position.set(0.6, 1, 0.8);
    this.camera.add(key);
    this.scene.add(this.camera);
    // the scope's face shows the CRT canvas; both sides, so that from inside the tube (the
    // cutaway) the picture shows too, mirrored, where the beam lands
    this.faceTexture = new THREE.CanvasTexture(faceCanvas);
    this.faceTexture.colorSpace = THREE.SRGBColorSpace;
    this.built.face.material = new THREE.MeshBasicMaterial({ map: this.faceTexture, toneMapped: false, side: THREE.DoubleSide });
    /** Whether it is shown and rendering (V8). */
    this.active = true;
    /** @type {THREE.Object3D | null} */
    this.selected = null;
    /** @type {ReturnType<typeof setTimeout> | undefined} a click on the part selected, letting it go */
    this.letGo = undefined;
    /** @type {Rect | null} */
    this.free = null;
    /** The reader has moved the camera: refitting stops until a viewpoint is chosen (U4). */
    this.userMoved = false;
    /** @type {(() => Pose) | null} the pose the current viewpoint frames, for refits */
    this.framing = null;
    /** @type {{ from: Pose; to: Pose; t0: number; done: () => void; fromOffset: { x: number; y: number }; toOffset: { x: number; y: number } } | null} */
    this.flight = null;
    /** The view offset applied now (applyOffset). */
    this.offset = { x: 0, y: 0 };
    /** @type {(name: string | null) => void} */
    this.onPick = () => {};
    /** @type {(name: string) => void} */
    this.onActivate = () => {};
    /** @type {(n: number, x: number, y: number, start: boolean) => void} a dial on the desk being turned, the pointer at x, y (U5, P2) */
    this.onDial = () => {};
    /** @type {(id: import("../app/strip.js").KeyId, down: boolean) => void} a key of the function switch box on the desk, or a foot pedal on the floor, pressed or released (P2) */
    this.onKey = () => {};
    /** @type {(code: number) => void} a key of the console keyboard on the desk pressed: the 7-bit code it sends (R18) */
    this.onConsoleKey = () => {};
    /** @type {(id: string, down: boolean) => void} a control of the operator's panel on the rack pressed or released (R21) */
    this.onPanel = () => {};
    this.raycaster = new THREE.Raycaster();
    const canvas = this.renderer.domElement;
    /** @type {{ x: number; y: number } | null} */
    let down = null;
    /** @type {{ n: number } | null} a dial being turned on the desk */
    let dial = null;
    /** @type {import("../app/strip.js").KeyId | null} a key held down on the desk, or a pedal on the floor */
    let heldKey = null;
    /** @type {string | null} a control of the panel held down */
    let heldControl = null;
    /** @type {THREE.Object3D | null} a key of the console keyboard held down */
    let heldConsole = null;
    canvas.addEventListener("pointerdown", (e) => {
      down = { x: e.clientX, y: e.clientY };
      heldControl = this.panelAt(e);
      if (heldControl !== null) {
        this.controls.enabled = false;
        canvas.setPointerCapture(e.pointerId);
        this.onPanel(heldControl, true);
        return;
      }
      heldConsole = this.consoleKeyAt(e);
      if (heldConsole !== null) {
        this.controls.enabled = false;
        canvas.setPointerCapture(e.pointerId);
        this.pressConsoleKey(heldConsole);
        return;
      }
      heldKey = this.keyAt(e);
      if (heldKey !== null) {
        this.controls.enabled = false;
        canvas.setPointerCapture(e.pointerId);
        this.onKey(heldKey, true);
        return;
      }
      const n = this.dialAt(e);
      if (n !== null) {
        dial = { n };
        this.controls.enabled = false;
        canvas.setPointerCapture(e.pointerId);
        this.onDial(dial.n, e.clientX, e.clientY, true);
      }
    });
    canvas.addEventListener("pointermove", (e) => {
      if (dial) this.onDial(dial.n, e.clientX, e.clientY, false);
    });
    const release = () => {
      if (heldConsole !== null) {
        heldConsole = null;
        this.consolePressed = null;
        this.controls.enabled = true;
        return;
      }
      if (heldControl !== null) {
        this.onPanel(heldControl, false);
        heldControl = null;
        this.controls.enabled = true;
        return;
      }
      if (heldKey === null) return;
      this.onKey(heldKey, false);
      heldKey = null;
      this.controls.enabled = true;
    };
    canvas.addEventListener("pointercancel", release);
    canvas.addEventListener("pointerup", (e) => {
      if (heldKey !== null || heldControl !== null || heldConsole !== null) release();
      else if (dial) {
        dial = null;
        this.controls.enabled = true;
      } else if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) <= CLICK_PX) this.pick(e);
      down = null;
    });
    canvas.addEventListener("dblclick", (e) => {
      // quick presses on the panel, or on a key on the desk, are presses, not a double-click on
      // the part
      if (this.onPanelFace(e) || this.consoleKeyAt(e) !== null || this.keyAt(e) !== null) return;
      const name = this.hit(e);
      // the second click of a double-click does not let the part go: it stays selected
      clearTimeout(this.letGo);
      this.letGo = undefined;
      if (name && this.selected?.name !== name) {
        this.select(name);
        this.onPick(name);
      }
      if (name) this.onActivate(name);
    });
    // the reader takes the camera: a flight under way ends where it is, and counts as arrived
    this.controls.addEventListener("start", () => {
      this.userMoved = true;
      const f = this.flight;
      this.flight = null;
      if (f) this.applyOffset(f.toOffset);
      f?.done();
    });
    // the Tube's beam: from the gun to the yoke, then bent to the spot; faint while blanked
    const beamColor = token("--phosphor", "#e6eeff");
    const unit = new THREE.CylinderGeometry(1, 1, 1, 10, 1, true);
    /** @param {number} opacity */
    const beamMat = (opacity) => new THREE.MeshBasicMaterial({ color: beamColor, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
    this.beam = [0, 1].map(() => ({ core: new THREE.Mesh(unit, beamMat(1)), glow: new THREE.Mesh(unit, beamMat(0.25)) }));
    for (const b of this.beam) {
      b.core.name = "beam.core";
      b.glow.name = "beam.glow";
      this.scene.add(b.core, b.glow);
      b.core.visible = b.glow.visible = false;
    }
    this.inside = false;
    /** @type {{ direction: number[]; seen: number; of: number } | null} */
    this.lastLook = null;
    /** The six knobs on the desk, turned as the dials are. */
    this.knobs = Array.from({ length: 6 }, (_, n) => this.built.root.getObjectByName(`console.dials.knob.${n}`));
    /** Whether the panel's controls on the rack take clicks: in the Panel viewpoint (R21). */
    this.panelLive = false;
    /** A pressed key's color (U10). */
    this.amber = new THREE.Color(token("--attention", "#ffb74d"));
    /** The function switch box's keys on the desk, by name, and where each rests when up. */
    /** @type {Map<string, THREE.Object3D>} */
    this.fnKeys = new Map();
    for (const name of ["console.fns.pulse1", ...Array.from({ length: 16 }, (_, n) => `console.fns.key.${n}`)]) {
      const k = this.built.root.getObjectByName(name);
      if (k) {
        k.userData.restY = k.position.y;
        // its own material, so that it can light up alone when pressed
        const m = /** @type {THREE.MeshStandardMaterial} */ (/** @type {THREE.Mesh} */ (k).material).clone();
        /** @type {THREE.Mesh} */ (k).material = m;
        k.userData.own = true;
        k.userData.restColor = m.color.clone();
        this.fnKeys.set(name, k);
      }
    }
    /** The foot pedals' treadles, left (pedal 1) and right (pedal 2), each with its plate, which
     * lights up alone when pressed, and its angle when up. */
    this.treadles = ["left", "right"].map((side) => {
      const tread = this.built.root.getObjectByName(`console.pedals.${side}.treadle`);
      const plate = /** @type {THREE.Mesh | undefined} */ (this.built.root.getObjectByName(`console.pedals.${side}.plate`));
      if (!tread || !plate) return null;
      const m = /** @type {THREE.MeshStandardMaterial} */ (plate.material).clone();
      plate.material = m;
      plate.userData.own = true;
      return { tread, plate, restRot: tread.rotation.x, restColor: m.color.clone() };
    });
    /** The console keyboard's keys on the desk, each with where it rests and its color (R18). */
    /** @type {THREE.Mesh[]} */
    this.consoleKeys = [];
    this.built.root.traverse((o) => {
      if (o instanceof THREE.Mesh && o.userData.key && o.name.startsWith("console.keyboard.key.")) {
        o.userData.restY = o.position.y;
        o.userData.restColor = /** @type {THREE.MeshStandardMaterial} */ (o.material).color.clone();
        this.consoleKeys.push(o);
      }
    });
    /** The disk drives: each one's heads' plate, where it is drawn now, its pack and its READY
     * button-lamp (R16; BRO69, MH26). */
    this.drives = ["disk.0"].map((name) => {
      const root = this.built.root;
      const own = (/** @type {string} */ n) => {
        const m = /** @type {THREE.Mesh | undefined} */ (root.getObjectByName(n));
        if (!m) return null;
        m.material = /** @type {THREE.MeshStandardMaterial} */ (m.material).clone();
        m.userData.own = true;
        return { mesh: m, off: /** @type {THREE.MeshStandardMaterial} */ (m.material).color.clone() };
      };
      const heads = root.getObjectByName(`${name}.heads`) ?? null;
      return {
        heads,
        at: heads?.userData.travel?.[0] ?? 0,
        pack: root.getObjectByName(`${name}.pack`) ?? null,
        ready: own(`${name}.lamp.ready`),
        spin: [own(`${name}.lamp.spin.0`), own(`${name}.lamp.spin.1`)],
        pawl: root.getObjectByName(`${name}.heads.pawl`) ?? null,
      };
    });
    this.lampOn = new THREE.Color(token("--lamp-on", "#ffd36b"));
    this.lampWhiteOn = new THREE.Color(token("--lamp-white-on", "#fff3dc"));
    /** @type {Record<string, { n: number; at: number }>} the counts the cables' traffic is read from */
    this.traffic = { convert: { n: 0, at: 0 }, input: { n: 0, at: 0 }, disk: { n: 0, at: 0 } };
    this.lastFrame = performance.now();
    /** SHIFT and CTRL, pressed on the desk, held for the next key. */
    this.consoleHeld = { shift: false, ctrl: false };
    /** @type {THREE.Object3D | null} the key the pointer holds down */
    this.consolePressed = null;
    /** A key typed on the reader's keyboard to the console keyboard, shown going down a moment. */
    this.consoleEcho = { code: 0, until: 0 };
    /** Whether the reader's keys go to the console keyboard: its well lit softly (ours, design/controls.md §3.2). */
    this.keysHere = false;
    this.kbWell = /** @type {THREE.Mesh | undefined} */ (this.built.root.getObjectByName("console.keyboard.panel"));
    if (this.kbWell) {
      this.kbWell.material = /** @type {THREE.MeshStandardMaterial} */ (this.kbWell.material).clone();
      this.kbWell.userData.own = true;
    }
    new ResizeObserver(() => this.resize()).observe(host);
    this.resize();
  }

  /**
   * The key of the console keyboard a press lands on: the key under the pointer, or the nearest
   * within KEY_GRAB_PX of a press on the box's top.
   * @param {MouseEvent} e
   * @returns {THREE.Object3D | null}
   */
  consoleKeyAt(e) {
    const o = this.meshAt(e);
    if (!o) return null;
    if (o.name.startsWith("console.keyboard.key.")) return o;
    if (!/^console\.keyboard\.(panel|plate)$/.test(o.name)) return null;
    let best = null;
    let near = KEY_GRAB_PX;
    const r = this.renderer.domElement.getBoundingClientRect();
    for (const k of this.consoleKeys) {
      const p = k.getWorldPosition(new THREE.Vector3()).project(this.camera);
      const d = Math.hypot(e.clientX - (r.left + ((p.x + 1) / 2) * r.width), e.clientY - (r.top + ((1 - p.y) / 2) * r.height));
      if (d < near) {
        near = d;
        best = k;
      }
    }
    return best;
  }

  /**
   * A key of the console keyboard pressed on the desk: SHIFT or CTRL held for the next key, as the
   * reader cannot hold two keys with one pointer; any other key sends its code.
   * @param {THREE.Object3D} k
   */
  pressConsoleKey(k) {
    const key = /** @type {import("./keyboard.js").ConsoleKey} */ (k.userData.key);
    this.consolePressed = k;
    if (key.mod) {
      this.consoleHeld[key.mod] = !this.consoleHeld[key.mod];
      return;
    }
    const code = codeOf(key, this.consoleHeld);
    this.consoleHeld = { shift: false, ctrl: false };
    this.onConsoleKey(code);
  }

  resize() {
    const r = this.host.getBoundingClientRect();
    const w = Math.max(100, r.width);
    const h = Math.max(100, r.height);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.applyFree();
    if (this.framing && !this.userMoved && !this.flight) this.jump(this.framing());
  }

  /**
   * Sets the free area, and moves the projection's center to its center.
   * @param {Rect} rect
   */
  setFree(rect) {
    this.free = rect;
    this.applyFree();
    if (this.framing && !this.userMoved && !this.flight) this.jump(this.framing());
  }

  /**
   * Sets the free area for the next flight without moving the picture now: the flight moves the
   * picture's center there in step with the camera, so nothing jumps before it starts.
   * @param {Rect} rect
   */
  setFreeForFlight(rect) {
    this.free = rect;
  }

  /** @returns {{ x: number; y: number }} the view offset that centers the projection on the free area */
  offsetFor() {
    const W = this.host.clientWidth || 1;
    const H = this.host.clientHeight || 1;
    const f = this.free ?? { left: 0, top: 0, width: W, height: H };
    return { x: W / 2 - (f.left + f.width / 2), y: H / 2 - (f.top + f.height / 2) };
  }

  /** @param {{ x: number; y: number }} o */
  applyOffset(o) {
    const W = this.host.clientWidth || 1;
    const H = this.host.clientHeight || 1;
    this.offset = o;
    this.camera.setViewOffset(W, H, o.x, o.y, W, H);
    this.camera.updateProjectionMatrix();
  }

  applyFree() {
    if (this.flight) this.flight.toOffset = this.offsetFor();
    else this.applyOffset(this.offsetFor());
  }

  /**
   * The pose that frames a box seen from a direction, filling the free area (U4).
   * @param {THREE.Box3} box
   * @param {THREE.Vector3} dir from the subject towards the camera
   * @returns {Pose}
   */
  frame(box, dir) {
    const W = this.host.clientWidth || 1;
    const H = this.host.clientHeight || 1;
    const f = this.free ?? { left: 0, top: 0, width: W, height: H };
    const center = box.getCenter(new THREE.Vector3());
    const back = dir.clone().normalize();
    const right = new THREE.Vector3(0, 1, 0).cross(back).normalize();
    const up = back.clone().cross(right).normalize();
    // each corner, at its own depth, must fall inside the free area: at distance D a meter is
    // H / (2 D tan) pixels, and a corner nearer the camera by b is at D = d - b
    const tan = Math.tan(THREE.MathUtils.degToRad(this.camera.fov) / 2);
    let d = 0;
    for (const x of [box.min.x, box.max.x])
      for (const y of [box.min.y, box.max.y])
        for (const z of [box.min.z, box.max.z]) {
          const c = new THREE.Vector3(x, y, z).sub(center);
          const b = c.dot(back);
          d = Math.max(d, b + (Math.abs(c.dot(right)) * H) / (FILL * f.width * tan), b + (Math.abs(c.dot(up)) * H) / (FILL * f.height * tan));
        }
    return { pos: center.clone().addScaledVector(back, d), target: center };
  }

  /**
   * The pose of a close look at a part (V1a): the first of LOOK_DIRECTIONS for the side its
   * controls are on (its face) from which every sample point of that face is seen, or else the one that sees most of them. It does not
   * depend on where the camera is, so the same part is always seen from the same place.
   * @param {THREE.Object3D} part
   * @returns {Pose}
   */
  lookPose(part) {
    // the part without its stand: a close look at the Teletype is at the machine, not its legs
    const box = new THREE.Box3();
    part.updateWorldMatrix(true, true);
    part.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      if (/\.stand(\.|$)/.test(o.name)) return;
      box.expandByObject(o);
    });
    if (box.isEmpty()) box.setFromObject(part);
    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    /** Whether a mesh is the part, or a piece of it (the scope's face is its own node). @param {THREE.Object3D} o */
    const ofPart = (o) => {
      for (let q = /** @type {THREE.Object3D | null} */ (o); q; q = q.parent) if (q === part || q.userData.partOf === part.name) return true;
      return false;
    };
    /** @param {THREE.Object3D} o */
    const shown = (o) => {
      for (let q = /** @type {THREE.Object3D | null} */ (o); q; q = q.parent) if (!q.visible) return false;
      return true;
    };
    /** Whether a mesh hides what is behind it: not glass, the floor or the beam. @param {THREE.Object3D} o */
    const opaque = (o) => {
      const m = /** @type {THREE.Material} */ (/** @type {THREE.Mesh} */ (o).material);
      return shown(o) && o.name !== "room.floor" && !o.name.startsWith("beam.") && !(m && m.transparent && m.opacity < 0.5);
    };
    const ray = new THREE.Raycaster();
    /** @type {Pose | null} */
    let best = null;
    let bestSeen = -1;
    const face = part.userData.face === "top" ? "top" : "front";
    const samples = LOOK_SAMPLES[face];
    // a part may name the direction to try first (its look in the params, in three.js's frame here)
    const own = /** @type {number[] | undefined} */ (part.userData.look);
    for (const d of own ? [own, ...LOOK_DIRECTIONS[face]] : LOOK_DIRECTIONS[face]) {
      const pose = this.frame(box, new THREE.Vector3(...d));
      let seen = 0;
      for (const [sx, sy, sz] of samples) {
        const target = center.clone().add(new THREE.Vector3(sx * size.x, sy * size.y, sz * size.z));
        const dir = target.clone().sub(pose.pos);
        ray.set(pose.pos, dir.clone().normalize());
        // only what stands in front of the point hides it (a thin part's box has air beside it)
        ray.far = dir.length() + 0.005;
        const hit = ray.intersectObjects(this.built.root.children, true).find((h) => opaque(h.object));
        if (!hit || ofPart(hit.object)) seen++;
      }
      if (seen > bestSeen) {
        bestSeen = seen;
        best = pose;
        /** which direction a close look took, and how many of its points it saw (for ?debug) */
        this.lastLook = { direction: d, seen, of: samples.length };
      }
      if (seen === samples.length) break;
    }
    return /** @type {Pose} */ (best);
  }

  /**
   * Frames a viewpoint and flies there; it refits as the stage changes, until the reader moves.
   * @param {() => Pose} framing
   * @param {boolean} [animate]
   * @returns {Promise<void>} when the camera has arrived
   */
  goTo(framing, animate = true) {
    this.framing = framing;
    this.userMoved = false;
    const to = framing();
    const reduce = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (!animate || reduce || !this.active) {
      this.flight = null;
      this.jump(to);
      return Promise.resolve();
    }
    this.stopInertia();
    return new Promise((done) => {
      this.flight?.done();
      this.flight = { from: { pos: this.camera.position.clone(), target: this.controls.target.clone() }, to, t0: performance.now(), done, fromOffset: { ...this.offset }, toOffset: this.offsetFor() };
    });
  }

  /**
   * Stops what the reader's last drag or scroll is still doing: OrbitControls' damping carries a
   * turn, a pan and a zoom on after the pointer is released. Left alone, it pushes the camera
   * during a flight and after it lands, so the same viewpoint came out different each time.
   */
  stopInertia() {
    const c = /** @type {any} */ (this.controls);
    c._sphericalDelta?.set(0, 0, 0);
    c._panOffset?.set(0, 0, 0);
    if (typeof c._scale === "number") c._scale = 1;
  }

  /** @param {Pose} p */
  jump(p) {
    this.stopInertia();
    this.applyOffset(this.offsetFor());
    this.camera.position.copy(p.pos);
    this.controls.target.copy(p.target);
    this.controls.update();
  }

  /** Steps a flight. */
  fly() {
    const f = this.flight;
    if (!f) return;
    this.stopInertia();
    const u = Math.min(1, (performance.now() - f.t0) / FLIGHT_MS);
    const e = u < 0.5 ? 4 * u * u * u : 1 - (-2 * u + 2) ** 3 / 2;
    this.camera.position.lerpVectors(f.from.pos, f.to.pos, e);
    this.controls.target.lerpVectors(f.from.target, f.to.target, e);
    this.applyOffset({ x: f.fromOffset.x + (f.toOffset.x - f.fromOffset.x) * e, y: f.fromOffset.y + (f.toOffset.y - f.fromOffset.y) * e });
    if (u >= 1) {
      this.flight = null;
      f.done();
    }
  }

  /**
   * Zooms by a factor towards the target.
   * @param {number} k below 1 moves in
   */
  zoom(k) {
    this.userMoved = true;
    const off = this.camera.position.clone().sub(this.controls.target).multiplyScalar(k);
    this.camera.position.copy(this.controls.target).add(off);
    this.controls.update();
  }

  /**
   * The desk dial a press grabs: the knob under the pointer, or, a knob being only a few pixels
   * across from the operator's seat, the nearest within GRAB_PX of the press.
   * @param {MouseEvent} e
   * @returns {number | null}
   */
  dialAt(e) {
    const name = this.rawHit(e);
    const m = name?.match(/^console\.dials\.knob\.(\d)/);
    if (m) return Number(m[1]);
    let best = null;
    let near = GRAB_PX;
    this.knobs.forEach((_, n) => {
      const [x, y] = this.knobOnScreen(n);
      const d = Math.hypot(e.clientX - x, e.clientY - y);
      if (d < near) {
        near = d;
        best = n;
      }
    });
    return best;
  }

  /**
   * Whether the pointer is on the operator's panel, in the Panel viewpoint.
   * @param {MouseEvent} e
   * @returns {boolean}
   */
  onPanelFace(e) {
    return this.panelLive && (this.rawHit(e)?.startsWith("rack.dpr2.ocp.") ?? false);
  }

  /**
   * The control of the operator's panel under the pointer, in the Panel viewpoint: "br.N",
   * "pri.N", or a control's name; null elsewhere.
   * @param {MouseEvent} e
   * @returns {string | null}
   */
  panelAt(e) {
    if (!this.panelLive) return null;
    const name = this.rawHit(e);
    const m = name?.match(/^rack\.dpr2\.ocp\.(?:(br|pri)\.(\d\d)|(\w+))(?:\.pointer)?$/);
    if (!m) return null;
    if (m[1]) return `${m[1]}.${Number(m[2])}`;
    return m[3] === "face" || m[3] === "slot" || m[3] === "plate" ? null : m[3];
  }

  /**
   * The key of the function switch box a press lands on: the key under the pointer, or the
   * nearest within KEY_GRAB_PX of a press on the box's top (a key is a few pixels across); or a
   * foot pedal, pressed on its treadle (its housing, hinge, guard and cord show its card).
   * @param {MouseEvent} e
   * @returns {import("../app/strip.js").KeyId | null}
   */
  keyAt(e) {
    const name = this.rawHit(e);
    const pedal = name?.match(/^console\.pedals\.(left|right)\.(?:plate|rib\.\d+)$/);
    if (pedal) return pedal[1] === "left" ? "pedal0" : "pedal1";
    if (!name?.startsWith("console.fns")) return null;
    /** @param {string} n @returns {number | "pulse1"} */
    const idOf = (n) => (n.endsWith(".pulse1") ? "pulse1" : Number(n.split(".").pop()));
    if (/\.(key\.\d+|pulse1)$/.test(name)) return idOf(name);
    if (!/\.(panel|plate)$/.test(name)) return null;
    let best = null;
    let near = KEY_GRAB_PX;
    const r = this.renderer.domElement.getBoundingClientRect();
    for (const [n, k] of this.fnKeys) {
      const p = k.getWorldPosition(new THREE.Vector3()).project(this.camera);
      const d = Math.hypot(e.clientX - (r.left + ((p.x + 1) / 2) * r.width), e.clientY - (r.top + ((1 - p.y) / 2) * r.height));
      if (d < near) {
        near = d;
        best = idOf(n);
      }
    }
    return best;
  }

  /**
   * Where a desk dial's knob is on the screen, for turning it round its center.
   * @param {number} n
   * @returns {[number, number]}
   */
  knobOnScreen(n) {
    const k = this.knobs[n];
    const r = this.renderer.domElement.getBoundingClientRect();
    if (!k) return [r.left, r.top];
    const p = k.getWorldPosition(new THREE.Vector3()).project(this.camera);
    return [r.left + ((p.x + 1) / 2) * r.width, r.top + ((1 - p.y) / 2) * r.height];
  }

  /**
   * The nearest shown mesh under a pointer.
   * @param {MouseEvent} e
   * @returns {THREE.Object3D | null}
   */
  meshAt(e) {
    const r = this.renderer.domElement.getBoundingClientRect();
    const p = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    this.raycaster.setFromCamera(p, this.camera);
    /** @param {THREE.Object3D} o */
    const shown = (o) => {
      for (let q = /** @type {THREE.Object3D | null} */ (o); q; q = q.parent) if (!q.visible) return false;
      return true;
    };
    const hits = this.raycaster.intersectObjects(this.built.root.children, true).filter((h) => h.object.name !== "room.floor" && !h.object.name.startsWith("beam.") && shown(h.object));
    return hits.length ? hits[0].object : null;
  }

  /**
   * The name of the mesh under a pointer, itself (not its part's).
   * @param {MouseEvent} e
   * @returns {string | null}
   */
  rawHit(e) {
    return this.meshAt(e)?.name ?? null;
  }

  /**
   * The part or cable under a pointer, by its name.
   * @param {MouseEvent} e
   * @returns {string | null}
   */
  hit(e) {
    /** @type {THREE.Object3D | null} */
    let o = this.meshAt(e);
    // a part or a cable: what has a confidence or a kind of signal
    while (o && o.userData.confidence === undefined && o.userData.kind === undefined) o = o.parent;
    // a piece of another part (the scope's glass face) picks that part
    return o ? (o.userData.partOf ?? o.name) : null;
  }

  /**
   * A click: selects the part under the pointer, or none off the parts; a click on the part
   * already selected lets it go, once a double-click (which flies to it) can no longer follow.
   * @param {MouseEvent} e
   */
  pick(e) {
    // in the Panel viewpoint a click on the panel works it and never selects the rack (R21)
    if (this.onPanelFace(e)) return;
    const name = this.hit(e);
    if (name && this.selected?.name === name) {
      clearTimeout(this.letGo);
      this.letGo = setTimeout(() => {
        this.letGo = undefined;
        this.select(null);
        this.onPick(null);
      }, LET_GO_MS);
      return;
    }
    this.select(name);
    this.onPick(name);
  }

  /**
   * A close look's cutaway: hides what a part marks to be taken away in a close look (the disk
   * drive's dark panels and the frame behind them), or shows everything again.
   * @param {string | null} name
   */
  setCutaway(name) {
    this.built.root.traverse((o) => {
      if (o.userData.cutaway) o.visible = o.userData.cutaway !== name;
    });
  }

  /**
   * Highlights a part (or none).
   * @param {string | null} name
   */
  select(name) {
    this.selected = name ? (this.built.parts.get(name) ?? this.built.cables.get(name) ?? null) : null;
    const accent = token("--md-primary", "#9ecaff");
    this.built.root.traverse((o) => {
      if (!(o instanceof THREE.Mesh) || o === this.built.face || o.name === "room.floor") return;
      if (o.userData.glass || o.userData.glow || o.name.endsWith(".tube.funnel") || o.name.endsWith(".tube.neck")) return;
      const m = /** @type {THREE.MeshStandardMaterial} */ (o.material);
      if (!m.emissive) return;
      let inSel = false;
      for (let p = /** @type {THREE.Object3D | null} */ (o); p; p = p.parent) if (p === this.selected) inSel = true;
      if (!o.name.startsWith("cable.") && !o.name.includes(".lamp.")) {
        if (!o.userData.own) o.material = m.clone();
        o.userData.own = true;
        const mm = /** @type {THREE.MeshStandardMaterial} */ (o.material);
        mm.emissive.set(accent);
        mm.emissiveIntensity = inSel ? 0.25 : 0;
      }
    });
  }

  /**
   * The cutaway (R20): the scope's side and the CRT module's wall removed, the tube and the beam
   * shown.
   * @param {boolean} on
   */
  setInside(on) {
    const t = this.built.tube;
    if (!t || on === this.inside) return;
    this.inside = on;
    t.group.visible = on;
    for (const o of t.cut) o.visible = !on;
    for (const b of this.beam) b.core.visible = b.glow.visible = false;
  }

  /**
   * The beam, where the machine has it now.
   * @param {Agt30} agt
   */
  updateBeam(agt) {
    const t = this.built.tube;
    if (!t || !this.inside) return;
    const b = beamAt(agt.segs, agt.now);
    const spot = t.spot(b.x, b.y);
    // blanked (a move, or waiting for the next frame), the grid cuts the electrons off: no beam
    const on = b.z > 0;
    const legs = [[t.gun, t.bend], [t.bend, spot]];
    this.beam.forEach((leg, i) => {
      const [a, c] = legs[i];
      for (const [m, r] of /** @type {[THREE.Mesh, number][]} */ ([[leg.core, 0.0009], [leg.glow, 0.003]])) {
        m.visible = on;
        if (!on) continue;
        m.position.copy(a).add(c).multiplyScalar(0.5);
        m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), c.clone().sub(a).normalize());
        m.scale.set(r, a.distanceTo(c), r);
        const mm = /** @type {THREE.MeshBasicMaterial} */ (m.material);
        mm.opacity = m === leg.core ? 0.35 + 0.65 * b.z : 0.12 + 0.2 * b.z;
      }
    });
  }

  /**
   * The operator's control panel on the rack shows the machine (R21): BR's lamps, the PRI
   * switches up or down, the buttons' lamps, the selector's position.
   * @param {Agt30} agt
   */
  updatePanel(agt) {
    const p = agt.panel;
    const br = p.br;
    /** @param {THREE.Mesh} m @param {boolean} on */
    const light = (m, on) => (/** @type {THREE.MeshStandardMaterial} */ (m.material).emissiveIntensity = on ? 1.4 : 0);
    this.built.lamps.forEach((l, i) => light(l, Math.floor(br / 2 ** (29 - i)) % 2 === 1));
    const lamps = /** @type {Record<string, boolean>} */ (p.lamps());
    for (const [c, m] of this.built.ocp.controls) {
      if (c === "selector") m.rotation.y = [-0.8, -1.57, -2.36][["pulse1", "hub1", "hub2"].indexOf(p.selector)];
      else light(m, lamps[PANEL_LAMPS[c] ?? ""] ?? false);
    }
    // a PRI switch's lever: straight out for 1, pressed down 45 degrees for 0
    this.built.ocp.pri.forEach((l, i) => {
      l.rotation.x = Math.floor(p.pri / 2 ** (29 - i)) % 2 === 1 ? 0 : Math.PI / 4;
    });
  }

  /**
   * Shows the machine's state and renders: the face, the lamps (AR), the cables' traffic.
   * @param {Agt30} agt
   */
  update(agt) {
    if (!this.active) return;
    this.fly();
    this.faceTexture.needsUpdate = true;
    this.knobs.forEach((k, n) => k && (k.rotation.y = -THREE.MathUtils.degToRad(agt.dev.dials[n] * DIAL_TRAVEL_DEG)));
    // a key held down, here or in the strip, is down on the desk (P2)
    for (const [name, k] of this.fnKeys) {
      const down = name.endsWith(".pulse1") ? agt.dev.pulse1 : agt.keyDown(Number(name.split(".").pop()));
      k.position.y = k.userData.restY - (down ? KEY_TRAVEL_M : 0);
      // and amber, the color of "your turn" (U10), as the strip shows it
      /** @type {THREE.MeshStandardMaterial} */ (/** @type {THREE.Mesh} */ (k).material).color.copy(down ? this.amber : k.userData.restColor);
    }
    // a console key down: under the pointer, held (SHIFT, CTRL), or typed on the reader's own
    // keyboard to the console keyboard, shown a moment as the code goes to the processor
    const code = agt.bare?.ank.code ?? 0;
    const now = performance.now();
    if (code) this.consoleEcho = { code, until: now + 120 };
    const echo = this.consoleEcho.until > now ? keyOf(this.consoleEcho.code) : null;
    for (const k of this.consoleKeys) {
      const key = /** @type {import("./keyboard.js").ConsoleKey} */ (k.userData.key);
      const down = k === this.consolePressed || (key.mod !== undefined && this.consoleHeld[key.mod]) || (echo !== null && (echo.key === key || (key.mod === "shift" && echo.shift) || (key.mod === "ctrl" && echo.ctrl)));
      k.position.y = k.userData.restY - (down ? KEY_TRAVEL_M : 0);
      /** @type {THREE.MeshStandardMaterial} */ (k.material).color.copy(down ? this.amber : k.userData.restColor);
    }
    if (this.kbWell) {
      const m = /** @type {THREE.MeshStandardMaterial} */ (this.kbWell.material);
      m.emissive.copy(this.amber);
      m.emissiveIntensity = this.keysHere ? 0.22 : 0;
    }
    // the disk drive: NCSU's pack in it while AMRMX runs, its heads' plate following the cylinder
    // the heads are on (eased over a few frames, as a seek of 30 to 145 ms takes them), READY lit while the
    // packs are on
    const dt = Math.min(0.1, (now - this.lastFrame) / 1000);
    this.lastFrame = now;
    this.drives.forEach((dv, n) => {
      const disk = n === 0 ? agt.bare?.disk ?? null : null;
      if (dv.pack) dv.pack.visible = disk !== null;
      const travel = /** @type {number[] | undefined} */ (dv.heads?.userData.travel);
      if (dv.heads && travel) {
        // parked outside the bay when no pack is on
        const goal = !disk ? (travel[2] ?? travel[0]) : travel[0] + ((travel[1] - travel[0]) * Math.min(disk.cylinder, DISK_CYLINDERS - 1)) / (DISK_CYLINDERS - 1);
        dv.at += (goal - dv.at) * Math.min(1, dt * 14);
        dv.heads.position.x = dv.at / 1000;
        // the pawl lifted off the track while the heads move, fallen into its groove when they stop
        if (dv.pawl) dv.pawl.rotation.z = Math.abs(goal - dv.at) > 0.2 ? PAWL_LIFT : 0;
      }
      if (dv.ready) /** @type {THREE.MeshStandardMaterial} */ (dv.ready.mesh.material).color.copy(disk ? this.lampOn : dv.ready.off);
      // the left side's white lamps, lit while the packs spin (MH26)
      for (const l of dv.spin) {
        if (!l) continue;
        const m = /** @type {THREE.MeshStandardMaterial} */ (l.mesh.material);
        m.color.copy(disk ? this.lampWhiteOn : l.off);
        m.emissive.copy(disk ? this.lampWhiteOn : BLACK);
        m.emissiveIntensity = disk ? 0.9 : 0;
      }
    });
    // a pedal held down, on the floor or in the strip, is down there too, its treadle amber
    this.treadles.forEach((p, n) => {
      if (!p) return;
      const down = agt.dev.pedals[n];
      p.tread.rotation.x = p.restRot - (down ? PEDAL_TRAVEL_RAD : 0);
      /** @type {THREE.MeshStandardMaterial} */ (p.plate.material).color.copy(down ? this.amber : p.restColor);
    });
    this.updatePanel(agt);
    const last = agt.frames.at(-1);
    const recent = last !== undefined && agt.now - last.start < 200000;
    // the console's and the disk's traffic: whether a count has moved in the last 200 ms
    const moved = (/** @type {string} */ k, /** @type {number} */ n) => {
      const t = this.traffic[k];
      if (t.n !== n) this.traffic[k] = { n, at: now };
      return now - this.traffic[k].at < 200;
    };
    const bare = agt.bare;
    const held = agt.dev.pulse1 || agt.dev.pedals.some(Boolean) || agt.dev.switches !== 0 || (bare?.ank.code ?? 0) !== 0;
    const level = {
      vectors: recent && agt.displaying ? Math.min(1, 0.25 + last.drawn / 1660) : 0,
      cpu: recent || agt.program ? 0.6 : 0,
      // the dials, each sample the converter takes
      convert: moved("convert", agt.cpu.conversions) ? 0.7 : 0,
      // the keys, pedals, PULSE 1 and the console keyboard: one held, or a program reading S5
      input: held ? 0.9 : moved("input", agt.cpu.s5Reads) ? 0.5 : 0,
      // the Teletype: a character printing or on the line
      tty: agt.printQueue.length || bare?.line.char ? 0.8 : 0,
      disk: bare?.disk.busy || (bare && moved("disk", bare.disk.operations)) ? 0.8 : 0,
      none: 0,
    };
    const pulse = 0.75 + 0.25 * Math.sin(performance.now() / 120);
    for (const c of this.built.cables.values()) {
      const m = /** @type {THREE.MeshStandardMaterial} */ (c.userData.material);
      const a = /** @type {keyof typeof level} */ (c.userData.activity);
      m.emissiveIntensity = 0.05 + (level[a] ?? 0) * pulse * 0.8;
    }
    this.updateBeam(agt);
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }
}

/** The materials' colors, from the theme's tokens (U10). */
function palette() {
  return {
    enamel: token("--enamel", "#9aa7b3"),
    enamel_dark: token("--enamel-dark", "#5f6b77"),
    panel: token("--panel-black", "#23272c"),
    trim: token("--trim", "#c9ced3"),
    bezel: token("--scope-bezel", "#0b0c0e"),
    metal: token("--metal", "#b4b9bf"),
    switchRed: token("--switch-red", "#c8352b"),
    boxBrown: token("--box-brown", "#3d2f28"),
    packBrown: token("--pack-brown", "#5b3a26"),
    packHub: token("--pack-hub", "#2e2a26"),
    coverBlack: token("--cover-black", "#141414"),
    boltOrange: token("--bolt-orange", "#ff9233"),
    lampWhite: token("--lamp-white", "#9d998e"),
    solenoid: token("--solenoid", "#8a5a32"),
    bayBowl: token("--bay-bowl", "#d8d4c8"),
    lockWhite: token("--lock-white", "#e6e4de"),
    motorWhite: token("--motor-white", "#d6d4cc"),
    buttonFace: token("--button-face", "#8f8160"),
    spindleDark: token("--spindle-dark", "#262524"),
    kbPlate: token("--kb-plate", "#9b9993"),
    kbWell: token("--kb-well", "#7d7b76"),
    kbKey: token("--kb-key", "#b4b2ac"),
    tapeSide: token("--tape-side", "#4f6189"),
    lampRed: token("--lamp-red", "#a8342c"),
    lampBlue: token("--lamp-blue", "#3f5fa8"),
    lampGreen: token("--lamp-green", "#3f9a6a"),
    boxTop: token("--box-top", "#8b8d86"),
    knobBlack: token("--knob-black", "#1a1513"),
    deskTop: token("--desk-top", "#d3d0c6"),
    rackBlack: token("--rack-black", "#1b1d20"),
    rackPanel: token("--rack-panel", "#2e3136"),
    rackWhite: token("--rack-white", "#d9d6cc"),
    glass: token("--glass", "#9fb4c4"),
    tty: token("--tty-case", "#a9a08c"),
    ttyCover: token("--tty-cover", "#c4bea9"),
    ttyStand: token("--tty-stand", "#8f8c82"),
    ttyKey: token("--tty-key", "#e4e0d2"),
    ttyDark: token("--tty-dark", "#2d2f31"),
    tty35: token("--tty35-case", "#c9c7bf"),
    tty35Dark: token("--tty35-tray", "#a7a49b"),
    ttyDome: token("--tty-dome", "#d6c07c"),
    paper: token("--paper", "#efe8d2"),
    crt: token("--crt-face", "#050806"),
    lampOff: token("--lamp-off", "#4a4033"),
    lampOn: token("--lamp-on", "#ffd36b"),
    ocpFace: token("--ocp-face", "#5b4a3a"),
    ocpGroup: token("--ocp-group", "#d8ccb4"),
    ocpUnlit: token("--ocp-unlit", "#f4f0e6"),
    analog: token("--analog", "#ffb86b"),
    digital: token("--digital", "#9ecaff"),
    floor: token("--md-surface-mid", "#1b2026"),
  };
}
