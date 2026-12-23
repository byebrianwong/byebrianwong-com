// The winter village: the renderer, the light, what the visitor's mouse,
// fingers and keys do, and the frame loop. The book itself is made in
// ./book.ts and the camera lives in ./camera.ts. This class only draws; the
// page (../WinterVillage.tsx) owns every word you read and the cards.

import * as THREE from "three";
import { SPOTS } from "../spots";
import { makeBook, groundAt, type Book, type Mover, type Place } from "./book";
import { Bursts } from "./burst";
import { Rig, type Area } from "./camera";
import { Craft, clamp } from "./craft";
import { Darkroom } from "./darkroom";
import { Play, shown } from "./play";

export interface VillageEvents {
  /** The building under the pointer (or picked from the keyboard list) changed. */
  onHover(id: string | null): void;
  onOpen(id: string): void;
  /** The visitor moved, zoomed or dragged for the first time. */
  onInteract(): void;
}

/** What a mouse wheel notch, a key press and the arrow keys do. */
const WHEEL = 0.0018, KEY_ZOOM = 1.3, KEY_PAN = 0.2;
/** A press that moves farther than this many pixels is a drag, not a click. */
const DRAG = 8;
/** When you open a building: how long it crouches before it springs up, in seconds. The card's CSS starts it moving at the same moment. */
const CROUCH = 0.42;
/** The most pixels to draw, however big the window is. */
const PIXELS = 4.2e6;
/**
 * Whether this browser would draw 3D without a graphics chip, using the main processor instead. That is many times
 * slower, so the village is drawn smaller and without its camera effects. Test browsers usually work this way too.
 */
const noGraphicsChip = () => {
  const gl = document.createElement("canvas").getContext("webgl2", { failIfMajorPerformanceCaveat: true });
  gl?.getExtension("WEBGL_lose_context")?.loseContext();
  return !gl;
};
/** The shadow map covers this many units each way. Closer views use a smaller patch, so shadows stay crisp. */
const SHADOW = [30, 19, 12, 7.5, 4.8, 3];
const SUN = new THREE.Vector3(-20, 25, 9);

interface Spot { place: Place; /** How lit up it is by the pointer. */ l: number; /** Seconds since it was opened, and since its card went back in. */ open: number; shut: number; /** Its own clock, so its moving parts can race when it opens. */ clock: number; sprung: boolean }

export class VillageScene {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private rig: Rig;
  private k: Craft;
  private dark: Darkroom;
  private play: Play;
  private book!: Book;
  private bursts: Bursts;
  private movers: Mover[] = [];
  private spots: Spot[] = [];
  private hits: THREE.Object3D[] = [];
  private sun!: THREE.DirectionalLight;
  /** A light that flashes inside a building as it opens. */
  private flash = new THREE.PointLight("#ffffff", 0, 16, 1.4);
  private ray = new THREE.Raycaster();
  private ndc = new THREE.Vector2(9, 9);
  private w = 1;
  private h = 1;
  private pointerIn = false;
  private drag: { x: number; y: number; moved: number; depth: number; vx: number; vy: number } | null = null;
  /** Fingers on the screen, so two of them can pinch. */
  private touches = new Map<number, { x: number; y: number }>();
  private pinch = 0;
  private moved = 0;
  private hovered: Spot | null = null;
  private focused: Spot | null = null;
  private overTab = false;
  private before: ReturnType<Rig["save"]> | null = null;
  private reported: string | null = null;
  private opened: Spot | null = null;
  private held = false;
  private quiet = 0;
  private skip = false;
  /** Pixels drawn for each pixel of the window. */
  private ratio: number;
  private plain = noGraphicsChip();
  /** The sharpest this device can manage. */
  private sharpest: number;
  /** How long frames are taking, and what's been tried about it (see `adapt`). */
  private pace = { ms: 16, frames: 0, time: 0, gap: false, wait: 0, raised: false, tried: null as { ratio: number; ms: number } | null };
  private touched = false;
  private raf = 0;
  private last = 0;
  private t = 0;
  private resizeObs: ResizeObserver;

  /**
   * Build the village, a little at a time so the page stays responsive. Gives back null if `wanted` stops being
   * true on the way (the visitor left the page). Throws if WebGL isn't available; the page then shows its list of
   * buildings instead.
   */
  static async start(host: HTMLElement, tag: HTMLElement, ev: VillageEvents, still: boolean, wanted: () => boolean) {
    const v = new VillageScene(host, tag, ev, still);
    let since = performance.now();
    const rest = async () => {
      if (performance.now() - since < 20) return;
      await new Promise((r) => setTimeout(r));
      if (!wanted()) throw new Error("The visitor left.");
      since = performance.now();
    };
    try {
      await v.build(rest);
      if (wanted()) { v.begin(); return v; }
    } catch (err) {
      if (wanted()) { v.dispose(); throw err; }
    }
    v.dispose();
    return null;
  }

  private constructor(private host: HTMLElement, private tag: HTMLElement, private ev: VillageEvents, private still: boolean) {
    this.renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: "high-performance" });
    const r = this.renderer;
    // The darkroom does the tone mapping and colour conversion itself, at its own size, so the renderer mustn't.
    r.setPixelRatio(1); r.outputColorSpace = THREE.LinearSRGBColorSpace; r.toneMapping = THREE.NoToneMapping;
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
    r.domElement.className = "wv-canvas";
    // An ordinary screen gets a picture drawn 1.4 times too big and shrunk, which smooths the paper's edges.
    this.ratio = this.plain ? 0.5 : Math.min((window.devicePixelRatio || 1) * 1.4, 1.5); this.sharpest = this.ratio;

    this.k = new Craft(r); this.dark = new Darkroom(r, this.plain); this.rig = new Rig(still);
    this.play = new Play(this.k, this.scene, this.rig.camera, host);
    this.bursts = new Bursts(this.k, this.scene, groundAt);
    this.light();
    this.resizeObs = new ResizeObserver(() => this.resize());
  }

  private async build(rest: () => Promise<void>) {
    this.book = await makeBook(this.k, this.scene, this.play, this.movers, SPOTS, this.still, rest);
    this.rig.setWalls(this.book.walls);
    this.spots = this.book.places.map((place) => ({ place, l: 0, open: -1, shut: -1, clock: 0, sprung: true }));
    for (const s of this.spots) for (const o of s.place.hits) o.userData.spot = s;
    this.hits = [...this.spots.flatMap((s) => s.place.hits), ...this.book.tab.hits];
    // Get the graphics card ready before the first frame, so the book doesn't stick as it opens.
    this.resize(); this.rig.update(0); this.aimSun();
    await this.renderer.compileAsync(this.scene, this.rig.camera);
  }

  private begin() {
    this.host.appendChild(this.renderer.domElement);
    this.resizeObs.observe(this.host);
    this.bindInput();
    this.raf = requestAnimationFrame(this.frame);
  }

  /* ---------- what the page asks for ---------- */

  /** Highlight a building from the keyboard list and look at it (null to let go and look back). */
  focus(id: string | null) {
    this.focused = this.spots.find((s) => s.place.id === id) ?? null;
    if (this.focused) {
      this.before ??= this.rig.save();
      this.book.open();
      const p = this.focused.place;
      this.rig.goTo(p.at.clone().setY(p.top * 0.45), 0.5);
    } else if (this.before) { this.rig.restore(this.before); this.before = null; }
  }

  /**
   * Open a building: the camera flies to it and frames it in `area` (the part of the window its card
   * leaves free), and it crouches, springs up and throws paper everywhere. Returns where the card should
   * come out from, in pixels. Call it again with a new `area` if the window changes.
   */
  open(id: string, area: Area): { x: number; y: number } | null {
    const s = this.spots.find((q) => q.place.id === id);
    if (!s) return null;
    // The card can hear about a new window size before the scene does.
    if (this.host.clientWidth !== this.w || this.host.clientHeight !== this.h) this.resize();
    const p = s.place, fresh = this.opened !== s;
    this.rig.shoot({ at: p.at, w: p.w, h: p.top }, area);
    if (fresh) {
      // A card opened by a link, before the book has finished unfolding: skip to the end of that.
      if (this.book.closed) this.book.open(true);
      if (this.opened) { this.opened.open = -1; this.opened.shut = 0; }
      this.opened = s; this.hovered = null; this.focused = null; this.drag = null; this.quiet = 0;
      s.shut = -1; s.open = 0; s.sprung = this.still;
      this.ndc.set(9, 9); this.renderer.domElement.style.cursor = "";
    }
    return this.rig.settled(p.at.clone().setY(p.at.y + p.top * 0.8));
  }

  /** Stop drawing, and stop the clock, while something covers the village. It carries on from the same moment afterwards. */
  hold(on: boolean) {
    this.held = on;
  }

  /** The card is back inside: the building swallows it, then the camera goes back to where it was. */
  close() {
    const s = this.opened;
    if (!s) return;
    s.open = -1; s.shut = 0; s.sprung = true; this.opened = null; this.quiet = 0;
    this.play.later(this.still ? 0 : 0.12, () => { if (!this.opened) this.rig.release(); });
  }

  dispose() {
    cancelAnimationFrame(this.raf);
    this.resizeObs.disconnect();
    this.unbindInput();
    this.play.dispose();
    this.scene.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
    this.sun.shadow.map?.dispose();
    this.k.dispose(); this.dark.dispose();
    this.renderer.dispose(); this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
  }

  /* ---------- light ---------- */

  private light() {
    const { scene } = this;
    scene.background = new THREE.Color("#16403f");
    scene.add(new THREE.HemisphereLight("#e6ebff", "#c9b0a0", 1.35));
    for (const [c, power, x, y, z] of [["#c4d2ff", 0.5, 18, 12, 6], ["#fff0e0", 1, 2, 10, 24]] as const) { const l = new THREE.DirectionalLight(c, power); l.position.set(x, y, z); scene.add(l); }
    const sun = (this.sun = new THREE.DirectionalLight("#ffd9a8", 3.5)); sun.castShadow = true; sun.shadow.mapSize.setScalar(this.plain ? 1024 : 4096); sun.shadow.radius = 4;
    scene.add(sun, sun.target, this.flash);
    this.dark.look({ blur: 9, exp: 1.12, sat: 1.1, con: 0.3, vig: 0.75, vigCol: "#6f7f92", aoPower: 1.5, aoTint: "#4a3a5c", bloom: 0.5, shadow: [0, 0.004, 0.02], light: [0.012, 0.004, -0.012] });
  }

  /** Put the shadow map over whatever the camera can see, so shadows are as sharp up close as from far away. */
  private aimSun() {
    const { rig, sun } = this, see = rig.d * 0.25 * Math.max(1, rig.camera.aspect) * 1.5 + 1.5, half = [...SHADOW].reverse().find((s) => s >= see) ?? SHADOW[0], cam = sun.shadow.camera;
    if (cam.right !== half) {
      const far = SUN.length(); Object.assign(cam, { left: -half, right: half, top: half, bottom: -half, near: 1, far: far + 60 }); cam.updateProjectionMatrix();
      sun.shadow.normalBias = 0.01 + 0.025 * (half / 30); sun.shadow.bias = -0.0004;
    }
    // Move in whole shadow pixels, or the edges shimmer as the camera drifts.
    const px = (half * 2) / sun.shadow.mapSize.x, at = half === SHADOW[0] ? new THREE.Vector3() : rig.at.clone(), dir = SUN.clone().normalize();
    const u = new THREE.Vector3(0, 1, 0).cross(dir).normalize(), v = dir.clone().cross(u), a = Math.round(at.dot(u) / px) * px, b = Math.round(at.dot(v) / px) * px;
    sun.target.position.copy(u.multiplyScalar(a)).addScaledVector(v, b).addScaledVector(dir, at.dot(dir));
    sun.position.copy(sun.target.position).add(SUN);
  }

  /* ---------- input ---------- */

  private toNdc(e: { clientX: number; clientY: number }) {
    const r = this.renderer.domElement.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * 2 - 1, y: 1 - ((e.clientY - r.top) / r.height) * 2 };
  }
  private interacted() { if (!this.touched) { this.touched = true; this.ev.onInteract(); } }

  /** What's at a spot on the screen: a building or the desk, whichever the pointer would touch. */
  private touch(p: { x: number; y: number }) {
    this.ray.setFromCamera(new THREE.Vector2(p.x, p.y), this.rig.camera);
    const hit = this.ray.intersectObjects(this.hits, false).find((h) => shown(h.object));
    if (hit) return hit.point;
    // Otherwise the page, a little above it so that people and trees are what you zoom in on.
    const at = this.ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.4), new THREE.Vector3());
    // Off past the back of the book, take the mountains.
    return at && at.z > -11 ? at : this.ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 0, 1), 10.5), new THREE.Vector3());
  }

  private onMove = (e: PointerEvent) => {
    const { x, y } = this.toNdc(e), mouse = e.pointerType === "mouse";
    this.ndc.set(x, y); this.pointerIn = mouse;
    if (this.opened) { if (mouse) this.rig.look(x, -y); return; }
    if (this.touches.has(e.pointerId)) this.touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.touches.size >= 2) {
      // Fingers spreading apart zoom in on the spot between them.
      const [a, b] = [...this.touches.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
      if (this.pinch && d) this.rig.zoomBy(this.pinch / d, this.touch(this.toNdc({ clientX: (a.x + b.x) / 2, clientY: (a.y + b.y) / 2 })));
      this.pinch = d;
    } else if (this.drag) {
      const D = this.drag, dx = e.clientX - D.x, dy = e.clientY - D.y;
      D.x = e.clientX; D.y = e.clientY; D.moved += Math.abs(dx) + Math.abs(dy); D.vx = D.vx * 0.6 + dx * 0.4; D.vy = D.vy * 0.6 + dy * 0.4;
      if (D.moved > DRAG && this.rig.loose) { this.rig.drag(dx, dy, D.depth); if (mouse) this.renderer.domElement.style.cursor = "grabbing"; }
    }
    // The view leans with the mouse, except while it's being dragged.
    else if (mouse) this.rig.look(x, -y);
    this.interacted();
  };
  private onDown = (e: PointerEvent) => {
    if (this.opened || (e.pointerType === "mouse" && e.button !== 0)) return;
    this.touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    this.renderer.domElement.setPointerCapture?.(e.pointerId);
    if (this.touches.size === 1) {
      const on = this.touch(this.toNdc(e)), c = this.rig.camera, depth = on ? on.clone().sub(c.position).dot(c.getWorldDirection(new THREE.Vector3())) : this.rig.d;
      this.drag = { x: e.clientX, y: e.clientY, moved: 0, depth: clamp(depth, this.rig.d * 0.4, this.rig.d * 2), vx: 0, vy: 0 };
    } else { this.pinch = 0; if (this.drag) this.drag.moved = Infinity; } // a pinch is never a tap
  };
  private onUp = (e: PointerEvent) => {
    if (!this.touches.delete(e.pointerId)) return;
    this.pinch = 0;
    if (this.touches.size === 1 && this.drag) {
      // Back to one finger after a pinch: keep dragging from where that finger is now.
      const [t] = this.touches.values(); this.drag.x = t.x; this.drag.y = t.y; this.drag.vx = this.drag.vy = 0;
    }
    if (this.touches.size > 0) return;
    const D = this.drag; this.drag = null; this.moved = D?.moved ?? 0;
    this.renderer.domElement.style.cursor = "";
    if (D && D.moved > DRAG && this.rig.loose && !this.still) this.rig.glide(clamp(D.vx, -60, 60) * 4, clamp(D.vy, -60, 60) * 4);
  };
  private onWheel = (e: WheelEvent) => {
    // Ctrl + wheel (and a trackpad pinch, which arrives the same way) is left to the browser's own page zoom.
    if (this.opened || e.ctrlKey) return;
    e.preventDefault();
    // Some mice scroll in lines or pages rather than pixels.
    const px = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? this.h : 1);
    this.rig.zoomBy(Math.exp(clamp(px, -200, 200) * WHEEL), this.touch(this.toNdc(e)));
    this.interacted();
  };
  private onLeave = (e: PointerEvent) => { if (e.pointerType === "mouse") { this.pointerIn = false; this.ndc.set(9, 9); } };
  private onClick = (e: MouseEvent) => {
    const moved = this.moved; this.moved = 0;
    if (this.opened || moved > DRAG) return;
    const { x, y } = this.toNdc(e), hit = this.pick(x, y);
    // A click anywhere opens a closed book.
    if (hit === "tab" || this.book.closed) this.book.toggle();
    else if (hit) this.ev.onOpen(hit.place.id);
    else if (!this.still) this.play.throw(this.ray);
  };
  private onKey = (e: KeyboardEvent) => {
    if (this.opened || e.altKey || e.metaKey || e.ctrlKey) return;
    const t = e.target as HTMLElement | null;
    if (t && t !== document.body && t !== this.renderer.domElement) return;
    const dir = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (dir) {
      // With the whole book in view there's nowhere to go, so the arrows tilt it instead.
      if (this.rig.loose) this.rig.glide(-dir[0] * this.h * KEY_PAN, -dir[1] * this.h * KEY_PAN);
      else this.rig.nudge(dir[0] * 0.35, dir[1] * 0.35);
    } else if (e.key === "+" || e.key === "=") this.rig.zoomBy(1 / KEY_ZOOM);
    else if (e.key === "-" || e.key === "_") this.rig.zoomBy(KEY_ZOOM);
    else return;
    e.preventDefault(); this.interacted();
  };

  /** The building (or the pull tab) at a spot on the screen, unless something like a tree stands in front of it. */
  private pick(x: number, y: number): Spot | "tab" | null {
    this.ray.setFromCamera(new THREE.Vector2(x, y), this.rig.camera);
    const hit = this.ray.intersectObjects(this.hits, false).find((h) => shown(h.object));
    if (!hit || this.play.blocks(this.ray, hit.distance)) return null;
    return (hit.object.userData.spot as Spot | undefined) ?? "tab";
  }

  private listeners(): [EventTarget, string, EventListener, AddEventListenerOptions?][] {
    const el = this.renderer.domElement, f = (fn: unknown) => fn as EventListener;
    return [
      [el, "pointermove", f(this.onMove)], [el, "pointerdown", f(this.onDown)], [el, "pointerup", f(this.onUp)], [el, "pointercancel", f(this.onUp)],
      [el, "pointerleave", f(this.onLeave)], [el, "click", f(this.onClick)], [el, "wheel", f(this.onWheel), { passive: false }], [window, "keydown", f(this.onKey)],
    ];
  }
  private bindInput() { for (const [on, name, fn, o] of this.listeners()) on.addEventListener(name, fn, o); }
  private unbindInput() { for (const [on, name, fn] of this.listeners()) on.removeEventListener(name, fn); }

  /* ---------- per frame ---------- */

  private resize() {
    const w = this.host.clientWidth, h = this.host.clientHeight;
    if (!w || !h) return;
    this.w = w; this.h = h;
    const ratio = Math.min(this.ratio, Math.sqrt(PIXELS / (w * h))), pw = Math.round(w * ratio), ph = Math.round(h * ratio);
    this.renderer.setSize(pw, ph, false); this.dark.size(pw, ph); this.rig.resize(w, h);
  }

  private frame = (now: number) => {
    this.raf = requestAnimationFrame(this.frame);
    if (this.held) { this.last = now; return; }
    const ms = now - (this.last || now);
    // Once a card has settled, draw every other frame and leave the rest of the time to the card and its video.
    if (this.opened && this.quiet > 5) { this.skip = !this.skip; if (this.skip) return; }
    const dt = Math.min(0.05, ms / 1000), run = this.still ? 0 : dt;
    this.last = now; this.t += run; if (this.opened) this.quiet += dt;
    this.rig.update(dt); this.aimSun();
    for (const m of this.movers) m(this.t, run);
    this.book.update(dt);
    this.hover(dt); this.spring(run); this.bursts.update(run); this.play.update(dt);
    this.adapt(ms);
    // Close up, less is in focus and shadows in corners are tighter, the way a real camera sees a small thing.
    const d = this.rig.d; this.dark.focus(d, 0.8 + d * 0.15, 1.5 + d * 0.32); this.dark.look({ aoRadius: 1.5 * clamp((d / 60) ** 0.7, 0.14, 1) });
    this.dark.render(this.scene, this.rig.camera, this.t);
  };

  private hover(dt: number) {
    let over: Spot | "tab" | null = this.opened ? null : this.hovered;
    if (!this.opened && this.pointerIn && !(this.drag && this.drag.moved > DRAG)) over = this.pick(this.ndc.x, this.ndc.y);
    this.overTab = over === "tab"; this.hovered = over === "tab" ? null : over;
    if (!this.pointerIn) { this.hovered = null; this.overTab = false; }
    const lit = this.hovered ?? this.focused, id = lit?.place.id ?? null, el = this.renderer.domElement;
    if (!this.drag) el.style.cursor = this.hovered || this.overTab ? "pointer" : this.rig.loose && this.rig.zoom < 0.97 ? "grab" : "";
    if (id !== this.reported) { this.reported = id; this.ev.onHover(id); }
    const tab = this.book.tab; tab.out += ((this.overTab ? 1 : 0) - tab.out) * (1 - Math.exp(-dt * 10));
    for (const s of this.spots) s.l += ((s === lit || s === this.opened ? 1 : 0) - s.l) * (1 - Math.exp(-dt * 10));
    if (lit) {
      const { g, top, scale } = lit.place, at = this.rig.toScreen(g.localToWorld(new THREE.Vector3(0, top / scale + 0.2, 0)));
      this.tag.style.transform = `translate(${clamp(at.x, 100, this.w - 100)}px, ${Math.max(96, at.y)}px) translate(-50%, -100%)`;
    }
  }

  /** Lift and stretch the buildings, and run whatever moves on them. */
  private spring(dt: number) {
    for (const s of this.spots) {
      const { place: p } = s;
      let squash = 0, hop = 0, fast = 0;
      if (s.open >= 0) {
        s.open += dt;
        const u = s.open / CROUCH, q = s.open - CROUCH;
        if (q < 0) squash = 0.24 * u * u * (3 - 2 * u) + Math.sin(s.open * 70) * 0.012 * u;
        else {
          // Up it goes: a long stretch, a hop, and a few bounces.
          squash = -0.36 * Math.exp(-q * 3.6) * Math.cos(q * 14.5);
          hop = q < 0.5 ? 1.5 * 4 * (q / 0.5) * (1 - q / 0.5) : 0.22 * Math.max(0, Math.sin((q - 0.5) * 11)) * Math.exp(-(q - 0.5) * 5);
          fast = 9 * Math.exp(-q * 1.3);
        }
        if (q >= 0 && !s.sprung) { s.sprung = true; this.erupt(p); }
      } else if (s.shut >= 0) {
        const q = s.shut; squash = 0.22 * Math.exp(-q * 4.5) * Math.cos(q * 15); s.shut += dt;
        if (!q && dt) { this.book.ripple(p.at, 0.12); this.play.burst(p.at.clone().setY(p.top * 0.8), "puff", 8, { speed: 1.6, up: 1.4, grav: 2, size: [0.25, 0.5], life: 0.8, grow: 0.6 }); }
        if (q > 1.6 || !dt) s.shut = -1;
      }
      const grow = p.scale * (1 + s.l * 0.05), fat = 1 + squash * 0.55;
      p.g.scale.set(grow * fat, grow * (1 - squash), grow * fat); p.g.position.y = s.l * 0.25 * (s.open >= 0 ? 0.3 : 1) + hop;
      s.clock += dt * (1 + fast); p.tick?.(s.clock);
    }
    this.flash.intensity *= Math.exp(-dt * 3.2);
  }

  private erupt(p: Place) {
    const roof = p.at.clone().setY(p.at.y + p.top * 0.85);
    this.bursts.burst(p.info, roof, clamp(p.top / 4.6, 0.85, 1.25));
    this.play.burst(roof, "puff", 16, { speed: 3.4, up: 2.6, grav: 3, size: [0.35, 0.8], life: 0.9, grow: 0.9 });
    this.flash.color.set(p.info.accent).lerp(new THREE.Color("#fff3d6"), 0.55); this.flash.position.copy(roof).add(new THREE.Vector3(0, 0.8, 1.6)); this.flash.intensity = 26;
    this.book.ripple(p.at, 0.42);
  }

  /**
   * On a device that can't keep up, draw fewer pixels, a step at a time. Each step has to make it faster: if the
   * browser is holding the page back for some other reason (a phone saving its battery, say), the step is undone.
   * When frames have been quick for a while, try one step sharper.
   */
  private adapt(ms: number) {
    const P = this.pace;
    // One long gap is a tab that was hidden. Several in a row are a very slow device.
    const gap = ms > 400 && !P.gap; P.gap = ms > 400;
    // An open card is drawn at half speed on purpose.
    if (!ms || gap || (this.opened && this.quiet > 5)) return;
    P.frames++; P.time += ms;
    P.ms += (ms - P.ms) * Math.max(0.08, 1 / P.frames);
    // Judge after 60 frames, or after 3 seconds where 60 frames would take much longer.
    if (P.frames < 60 && (P.time < 3000 || P.frames < 6)) return;
    const tried = P.tried; P.tried = null;
    if (tried && P.ms > tried.ms * 0.88) { this.redraw(tried.ratio); P.wait = 1500; return; }
    if (P.wait > 0) P.wait--;
    else if (P.ms > 26 && this.ratio > 0.7) {
      // If this step only undoes the last one up, that's as sharp as it gets here.
      const lower = Math.max(0.7, this.ratio - 0.25); if (P.raised) this.sharpest = lower;
      P.tried = { ratio: this.ratio, ms: P.ms }; this.redraw(lower);
    } else if (P.ms < 19 && P.frames > 300 && this.ratio < this.sharpest) { this.redraw(Math.min(this.sharpest, this.ratio + 0.25)); P.raised = true; }
  }
  private redraw(ratio: number) { this.ratio = ratio; this.pace.frames = this.pace.time = 0; this.pace.raised = false; this.resize(); }
}
