// The camera over the book, and every way it moves: zooming towards the
// pointer, dragging across the pages, leaning a little with the mouse, and
// flying to a building when its card opens.

import * as THREE from "three";
import { clamp, lerp } from "./paper";

const FOV = 28, TAN = Math.tan((FOV * Math.PI) / 360);
/** The starting view: what it looks at, how far away it is, and how steeply it looks down (radians). */
const HOME = new THREE.Vector3(0, 1.2, 0.4), DIST = 60, STEEP = 0.68;
/** Close up, the camera drops to nearer eye level, so you see the fronts of the buildings and not their roofs. */
const LOW = 0.4;
/** The window shape (width over height) that just holds the whole book. Narrower windows back away, up to `NARROW` times. */
const WHOLE = 1.72, NARROW = 1.8;
/** How far the visitor can zoom, as a share of the starting distance. The closest view is about as wide as one name sign. */
export const ZOOM = { min: 0.06, max: 1.25 };
/** Where the camera may look when it's zoomed in: the book, and the desk just around it. */
const ROOM = { x: 24, y: [0.35, 8.5], z: [-12, 14] };
/** How far the mouse turns the view: around, up and down, and sideways. */
const SWAY = { az: 0.22, el: 0.1, x: 2.2, y: 1.2 };

/** Where the camera is: `d` away from `at`, turned `az` around it and raised `el`. `ox`, `oy` slide `at` off centre (-1 to 1). */
interface Pose { at: THREE.Vector3; d: number; az: number; el: number; ox: number; oy: number }
/** Something to frame: where it stands, and its rough size. */
export interface Subject { at: THREE.Vector3; w: number; h: number }
/** A part of the window, in pixels. */
export interface Area { x: number; y: number; w: number; h: number }

const right = (az: number, v = new THREE.Vector3()) => v.set(Math.cos(az), 0, -Math.sin(az));
const up = (az: number, el: number, v = new THREE.Vector3()) => v.set(-Math.sin(az) * Math.sin(el), Math.cos(el), -Math.cos(az) * Math.sin(el));
const back = (az: number, el: number, v = new THREE.Vector3()) => v.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));

export class Rig {
  readonly camera = new THREE.PerspectiveCamera(FOV, 1, 0.5, 400);
  /** How far the camera is from what it's looking at right now, and where that is. */
  d = DIST;
  readonly at = HOME.clone();
  /** Things tall enough to block a close view. */
  private walls: THREE.Box3[] = [];
  /** The same boxes, smaller: a tree or a roof doesn't fill the corners of its box. */
  private slim: THREE.Box3[] = [];
  private goal = { at: HOME.clone(), zoom: 1 };
  private view = { at: HOME.clone(), zoom: 1 };
  private lean = { x: 0, y: 0, tx: 0, ty: 0 };
  /** Extra steepness, to see over whatever stands in the way. */
  private over = { v: 0, t: 0, wait: 0 };
  private shot: Pose | null = null;
  private from: Pose | null = null;
  private fly = { t: 1, dur: 1 };
  private clock = 0;
  private w = 1;
  private h = 1;
  private fit = 1;
  /** On a narrow screen, how far the view may slide sideways to reach the edges of the book. */
  private spare = 0;
  private scratch = new THREE.PerspectiveCamera(FOV, 1, 0.5, 400);

  constructor(private still: boolean) {}

  resize(w: number, h: number) {
    this.w = w; this.h = h;
    const aspect = w / h;
    this.camera.aspect = this.scratch.aspect = aspect;
    this.fit = clamp(WHOLE / aspect, 1, NARROW);
    this.spare = Math.max(0, DIST * TAN * (WHOLE - this.fit * aspect));
    this.bound();
  }
  setWalls(walls: THREE.Box3[]) {
    this.walls = walls;
    this.slim = walls.map((b) => { const c = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3()); c.y -= s.y * 0.06; return new THREE.Box3().setFromCenterAndSize(c, s.multiply(new THREE.Vector3(0.7, 0.88, 0.7))); });
  }

  get zoom() { return this.goal.zoom; }
  /** Whether there's anywhere to drag to. */
  get loose() { return this.spare > 0.5 || this.goal.zoom < 0.97; }

  /** Lean towards the mouse, -1 to 1 each way. */
  look(x: number, y: number) { if (!this.still) { this.lean.tx = clamp(x, -1, 1); this.lean.ty = clamp(y, -1, 1); } }
  nudge(x: number, y: number) { this.look(this.lean.tx + x, this.lean.ty + y); }

  private steepness(zoom: number) {
    const k = clamp(Math.log(zoom / ZOOM.min) / Math.log(0.8 / ZOOM.min), 0, 1);
    return lerp(LOW, STEEP, k * k * (3 - 2 * k));
  }

  /** Zoom by a factor (under 1 moves closer), keeping `on` at the same spot on the screen. */
  zoomBy(f: number, on?: THREE.Vector3 | null) {
    const g = this.goal, z0 = g.zoom, z1 = clamp(z0 * f, ZOOM.min, ZOOM.max), s = z1 / z0;
    if (on) {
      // Find where `on` sits as the camera sees it, shrink that by the zoom, and put it back from the new angle.
      const L = this.lean, az = L.x * SWAY.az, e = this.over.v + L.y * SWAY.el, e0 = this.steepness(z0) + e, e1 = this.steepness(z1) + e;
      const sx = L.x * SWAY.x, sy = -L.y * SWAY.y;
      const v = on.clone().sub(g.at); v.x -= sx * z0; v.y -= sy * z0;
      const a = v.dot(right(az)) * s, b = v.dot(up(az, e0)) * s, c = v.dot(back(az, e0)) * s;
      g.at.copy(on).addScaledVector(right(az), -a).addScaledVector(up(az, e1), -b).addScaledVector(back(az, e1), -c);
      g.at.x -= sx * z1; g.at.y -= sy * z1;
    }
    g.zoom = z1;
    this.bound();
  }

  /**
   * Drag the view by some pixels, so that whatever is `depth` away stays under the pointer. Up and down
   * slides along the pages; at the back of the book it starts looking up instead, so tall things are in reach.
   */
  drag(dx: number, dy: number, depth = this.d) {
    const unit = (2 * TAN * depth) / this.h, at = this.goal.at, el = Math.max(0.25, this.steepness(this.goal.zoom) + this.over.v);
    const x0 = at.x, y0 = at.y, z0 = at.z;
    at.x -= dx * unit;
    let v = dy * unit;
    if (v < 0) {
      const fall = Math.min(Math.max(0, at.y - HOME.y), -v / Math.cos(el));
      at.y -= fall; v += fall * Math.cos(el); at.z -= v / Math.sin(el);
    } else {
      const slide = Math.min(Math.max(0, at.z - ROOM.z[0]), v / Math.sin(el));
      at.z -= slide; v -= slide * Math.sin(el); at.y += v / Math.cos(el);
    }
    this.bound();
    // A drag moves the view at once, with no easing, so the page sticks to the pointer.
    this.view.at.x += at.x - x0; this.view.at.y += at.y - y0; this.view.at.z += at.z - z0;
  }
  /** Keep gliding a little after a drag lets go. */
  glide(dx: number, dy: number) { const v = this.view.at.clone(); this.drag(dx, dy); this.view.at.copy(v); }

  /** Look at a spot from no farther than `zoom`. */
  goTo(p: THREE.Vector3, zoom: number) { this.goal.at.copy(p); this.goal.zoom = Math.min(this.goal.zoom, zoom); this.bound(); }
  /** Remember the visitor's view, and put it back. */
  save() { return { at: this.goal.at.clone(), zoom: this.goal.zoom }; }
  restore(s: { at: THREE.Vector3; zoom: number }) { this.goal.at.copy(s.at); this.goal.zoom = s.zoom; this.bound(); }

  /** Zoomed out, the camera looks at the middle of the book. The closer it is, the farther it may go. */
  private bound() {
    const g = this.goal, k = clamp((1 - g.zoom) / 0.5, 0, 1), x = this.spare + Math.max(0, ROOM.x - this.spare) * k;
    g.at.x = clamp(g.at.x, -x, x);
    g.at.y = clamp(g.at.y, lerp(HOME.y, ROOM.y[0], k), lerp(HOME.y, ROOM.y[1], k));
    g.at.z = clamp(g.at.z, lerp(HOME.z, ROOM.z[0], k), lerp(HOME.z, ROOM.z[1], k));
  }

  private userPose(): Pose {
    const { view: v, lean: L } = this, at = v.at.clone();
    at.x += L.x * SWAY.x * v.zoom; at.y -= L.y * SWAY.y * v.zoom;
    return { at, d: DIST * this.fit * v.zoom, az: L.x * SWAY.az, el: this.steepness(v.zoom) + this.over.v + L.y * SWAY.el, ox: 0, oy: 0 };
  }

  /** Whether something tall stands between the camera and what it's looking at. */
  private blocked(p: Pose) {
    const ray = new THREE.Ray(p.at, back(p.az, p.el)), hit = new THREE.Vector3();
    return this.walls.some((b) => !b.containsPoint(p.at) && ray.intersectBox(b, hit) && hit.distanceTo(p.at) < p.d);
  }

  /** How many of a grid of points across the front of a building are hidden behind something else tall. */
  private hidden(p: Pose, s: Subject) {
    const eye = p.at.clone().addScaledVector(back(p.az, p.el), p.d), side = right(p.az), ray = new THREE.Ray(eye), to = new THREE.Vector3(), hit = new THREE.Vector3();
    const own = s.at.clone().setY(s.at.y + s.h * 0.4), walls = this.slim.filter((b) => !b.containsPoint(own));
    let n = 0;
    for (const x of [-0.38, 0, 0.38]) for (const y of [0.1, 0.4, 0.75]) {
      to.copy(s.at).addScaledVector(side, x * s.w); to.y += y * s.h; to.z += 1;
      ray.direction.copy(to).sub(eye).normalize(); const d = to.distanceTo(eye);
      if (walls.some((b) => ray.intersectBox(b, hit) && hit.distanceTo(eye) < d)) n++;
    }
    return n;
  }

  /* ---------- flying to a building ---------- */

  /** Fly to a building so that it fills `area` of the window, picking an angle with nothing in the way. */
  shoot(s: Subject, area: Area) {
    const span = Math.max((s.h * 1.3 + 0.8) / (area.h / this.h), (s.w * 1.3) / (area.w / this.h)), first = !this.shot;
    const p: Pose = {
      // Aim a little low, to leave room for the sign out front.
      at: s.at.clone().setY(s.at.y + s.h * 0.47 - 0.3), d: span / (2 * TAN), az: 0, el: 0,
      ox: ((area.x + area.w / 2) / this.w) * 2 - 1, oy: 1 - ((area.y + area.h / 2) / this.h) * 2,
    };
    // Try angles from low and slightly turned to high, and take the one that hides the least of it.
    let best = Infinity, el0 = 0.3, az0 = 0.2;
    for (const el of [0.3, 0.42, 0.54, 0.66, 0.78]) for (const az of [0.2, -0.2, 0, 0.42, -0.42, 0.64, -0.64]) {
      p.el = el; p.az = az;
      const cost = this.hidden(p, s) + (el - 0.3) * 9 + Math.abs(az) * 3;
      if (cost < best) { best = cost; el0 = el; az0 = az; }
    }
    p.el = el0; p.az = az0;
    if (first) this.depart(1.15);
    this.shot = p;
  }
  /** Fly back to where the visitor was. */
  release() { if (this.shot) { this.depart(1); this.shot = null; } }
  private depart(dur: number) { this.from = this.pose(); this.fly = { t: this.still ? 1 : 0, dur }; }
  /** Skip the rest of the flight. */
  arrive() { this.fly.t = 1; }

  private pose(): Pose {
    const user = this.userPose();
    let to = user;
    if (this.shot) {
      // Hold the shot, but let it drift a little so it doesn't look like a still.
      const s = this.shot, L = this.lean;
      to = { ...s, az: s.az + (this.still ? 0 : L.x * 0.06 + Math.sin(this.clock * 0.35) * 0.03), el: s.el + L.y * 0.03 };
    }
    if (this.fly.t >= 1 || !this.from) return to;
    // Quick off the mark, then a long gentle stop.
    const u = this.fly.t, e = 1 - (1 - u) ** 4 * (1 + 1.2 * u), a = this.from;
    return {
      at: a.at.clone().lerp(to.at, e), d: Math.exp(lerp(Math.log(a.d), Math.log(to.d), e)),
      az: lerp(a.az, to.az, e), el: lerp(a.el, to.el, e), ox: lerp(a.ox, to.ox, e), oy: lerp(a.oy, to.oy, e),
    };
  }

  private aim(c: THREE.PerspectiveCamera, p: Pose) {
    const at = p.at.clone(); c.position.copy(at).addScaledVector(back(p.az, p.el), p.d);
    // To put something off centre, slide the picture and don't turn the camera, or the building would lean.
    c.setViewOffset(this.w, this.h, (-p.ox * this.w) / 2, (p.oy * this.h) / 2, this.w, this.h);
    c.near = clamp(p.d * 0.06, 0.12, 0.5);
    c.up.set(0, 1, 0); c.lookAt(at); c.updateProjectionMatrix(); c.updateMatrixWorld();
    return at;
  }

  update(dt: number) {
    const { goal: g, view: v, lean: L, over: O } = this, ease = (rate: number) => (this.still ? 1 : 1 - Math.exp(-dt * rate));
    this.clock += dt;
    // The target and the zoom ease at the same rate, which is what keeps the pointed-at spot still.
    const e = ease(9); v.at.lerp(g.at, e); v.zoom += (g.zoom - v.zoom) * e;
    L.x += (L.tx - L.x) * ease(3.5); L.y += (L.ty - L.y) * ease(3.5);
    this.fly.t = Math.min(1, this.fly.t + dt / this.fly.dur);
    if (!this.shot && (O.wait -= dt) < 0) {
      O.wait = 0.15;
      const p = this.userPose(), low = p.el - O.v;
      O.t = 0;
      for (let k = 0; k <= 0.5; k += 0.1) { p.el = low + k; O.t = k; if (!this.blocked(p)) break; }
    }
    O.v += (O.t - O.v) * ease(3);
    const p = this.pose();
    this.at.copy(this.aim(this.camera, p)); this.d = p.d;
  }

  /** Where a point will be on the screen, in pixels, once the camera has finished flying. */
  settled(point: THREE.Vector3) {
    const t = this.fly.t; this.fly.t = 1;
    this.aim(this.scratch, this.pose());
    this.fly.t = t;
    return this.toScreen(point, this.scratch);
  }
  toScreen(point: THREE.Vector3, c: THREE.Camera = this.camera) {
    const v = point.clone().project(c);
    return { x: (v.x * 0.5 + 0.5) * this.w, y: (-v.y * 0.5 + 0.5) * this.h };
  }
}
