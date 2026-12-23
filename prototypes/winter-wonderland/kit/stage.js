// One stage per design: the renderer, the camera and how the visitor moves it,
// hovering and clicking the buildings, and the frame loop. Each scene file fills
// the stage and says how its camera and light behave.

import * as THREE from "three";
import { Craft } from "./craft.js";
import { Darkroom } from "./post.js";

const clamp = THREE.MathUtils.clamp;

export class Stage {
  /** `ev`: onHover(id), onOpen(id), onTag(x, y), onTouch(). `still` freezes the clock (used for reduced motion). */
  constructor(host, make, ev = {}, { still = false, ratio } = {}) {
    this.host = host; this.ev = ev; this.still = still; this.t = 0; this.movers = []; this.spots = []; this.scene = new THREE.Scene();
    const r = (this.renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: "high-performance", preserveDrawingBuffer: false }));
    this.ratio = ratio ?? Math.min(devicePixelRatio || 1, 1.75); r.setPixelRatio(1); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.outputColorSpace = THREE.LinearSRGBColorSpace; r.toneMapping = THREE.NoToneMapping;
    host.appendChild(r.domElement); this.k = new Craft(r); this.dark = new Darkroom(r);
    this.camera = new THREE.PerspectiveCamera(30, 1, 0.5, 400);
    // The camera orbits `target`: az turns, el lifts, dist pulls back. The pointer sways it a little.
    this.rig = { target: new THREE.Vector3(), dist: 40, az: 0, el: 0.3, fov: 30, sway: [0.1, 0.05], shift: [0, 0], zoom: [0.7, 1.25], aspect: 1.6, narrow: 1.9, spin: null };
    this.ptr = { x: 0, y: 0, ex: 0, ey: 0, in: false }; this.zoom = { v: 1, t: 1 }; this.slide = { v: 0, t: 0 }; this.spare = 0; this.turn = { v: 0, a: 0, vy: 0, b: 0 }; this.ray = new THREE.Raycaster(); this.ndc = new THREE.Vector2(9, 9); this.hover = null; this.live = true;
    make(this);
    this.obs = new ResizeObserver(() => this.resize()); this.obs.observe(host); this.resize(); this.bind(); this.last = performance.now(); this.slow = 0;
    this.loop = (now) => { this.raf = requestAnimationFrame(this.loop); const ms = now - this.last; this.last = now; this.frame(Math.min(0.05, ms / 1000)); this.adapt(ms); };
    this.raf = requestAnimationFrame(this.loop);
  }

  /** A sun with soft shadows covering `size` units around `at`. */
  sun(color, power, from, size = 20, at = [0, 0, 0], { map = 4096, soft = 3.2, bias = -0.0004, normal = 0.035 } = {}) {
    const l = new THREE.DirectionalLight(color, power); l.position.set(from[0] + at[0], from[1] + at[1], from[2] + at[2]); l.target.position.set(...at); l.castShadow = true; l.shadow.mapSize.set(map, map);
    const d = Math.hypot(...from); Object.assign(l.shadow.camera, { left: -size, right: size, top: size, bottom: -size, near: Math.max(0.5, d - size * 2.2), far: d + size * 2.2 }); l.shadow.bias = bias; l.shadow.normalBias = normal; l.shadow.radius = soft; this.scene.add(l, l.target); return l;
  }
  fill(sky, ground, power) { const h = new THREE.HemisphereLight(sky, ground, power); this.scene.add(h); return h; }
  dir(color, power, from) { const l = new THREE.DirectionalLight(color, power); l.position.set(...from); this.scene.add(l); return l; }
  point(color, power, x, y, z, reach = 8, parent = this.scene) { const l = new THREE.PointLight(color, power, reach, 1.6); l.position.set(x, y, z); parent.add(l); return l; }
  /** A painted backdrop that always fills the screen. */
  backdrop(paint, w = 1024, h = 1024) { const c = document.createElement("canvas"); c.width = w; c.height = h; paint(c.getContext("2d"), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; this.scene.background = t; return t; }

  /** Crop the backdrop to the window's shape, so nothing painted on it is stretched. */
  cover() { const t = this.scene.background; if (!t?.isTexture) return; const k = this.w / this.h / (t.image.width / t.image.height); t.repeat.set(Math.min(1, k), Math.min(1, 1 / k)); t.offset.set((1 - t.repeat.x) / 2, (1 - t.repeat.y) / 2); t.updateMatrix(); }

  /** Make a building something you can point at and open. `top` is its height for the name tag. */
  spot(id, group, top, { lift = 0.25, grow = 0.05, onHover } = {}) {
    const s = { id, group, top, lift, grow, onHover, l: 0, y0: group.position.clone(), s0: group.scale.clone(), up: new THREE.Vector3(0, 1, 0).applyQuaternion(group.quaternion), meshes: [] };
    group.traverse((o) => { if (o.isMesh) { o.userData.spot = s; s.meshes.push(o); } }); this.spots.push(s); return s;
  }

  resize() {
    const w = this.host.clientWidth, h = this.host.clientHeight; if (!w || !h) return; this.w = w; this.h = h;
    this.renderer.setSize(Math.round(w * this.ratio), Math.round(h * this.ratio), false); this.dark.size(Math.round(w * this.ratio), Math.round(h * this.ratio));
    this.cover(); this.camera.aspect = w / h; this.fit = clamp(this.rig.aspect / this.camera.aspect, 1, this.rig.narrow);
    // On a narrow screen some of the scene is off to each side. `spare` is how far the view may slide to reach it.
    this.spare = this.rig.spin ? 0 : Math.max(0, this.rig.dist * Math.tan((this.rig.fov * Math.PI) / 360) * (this.rig.aspect - this.fit * this.camera.aspect));
  }
  /** If the device can't keep up, draw fewer pixels. */
  adapt(ms) { this.slow = ms > 45 && ms < 400 ? this.slow + 1 : Math.max(0, this.slow - 1); if (this.slow > 24 && this.ratio > 0.7) { this.slow = 0; this.ratio = Math.max(0.7, this.ratio - 0.3); this.resize(); } }

  bind() {
    const el = this.renderer.domElement; el.style.touchAction = "none"; const on = (n, f, o) => { el.addEventListener(n, f, o); (this.off ??= []).push(() => el.removeEventListener(n, f, o)); };
    const at = (e) => { const r = el.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * 2 - 1, ((e.clientY - r.top) / r.height) * 2 - 1]; };
    let down = null, pinch = 0; const fingers = new Map();
    on("pointermove", (e) => {
      const [x, y] = at(e); if (e.pointerType === "mouse" || down) { this.ptr.x = clamp(x, -1, 1); this.ptr.y = clamp(y, -1, 1); } this.ndc.set(x, -y); this.ptr.in = e.pointerType === "mouse"; if (this.ptr.in) this.slide.t = this.ptr.x; this.ev.onTouch?.();
      if (fingers.has(e.pointerId)) fingers.set(e.pointerId, [e.clientX, e.clientY]);
      if (fingers.size > 1) { const [a, b] = [...fingers.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) this.zoomBy(pinch / d); pinch = d; return; }
      if (down) { const dx = e.clientX - down.x, dy = e.clientY - down.y; down.moved += Math.abs(dx) + Math.abs(dy); down.x = e.clientX; down.y = e.clientY; if (this.spare && e.pointerType !== "mouse") this.slide.t = clamp(this.slide.t - (dx / this.h) * 2 * this.rig.dist * this.fit * Math.tan((this.rig.fov * Math.PI) / 360) / this.spare, -1, 1); if (this.rig.spin) { const s = this.rig.spin.speed ?? 0.006; this.turn.v = dx * s * 60 * 0.6 + this.turn.v * 0.4; this.turn.a += dx * s; this.turn.vy = dy * s * 60 * 0.6 + this.turn.vy * 0.4; this.turn.b += dy * s; this.onDrag?.(dx, dy); } }
    });
    on("pointerdown", (e) => { down = { x: e.clientX, y: e.clientY, moved: 0 }; fingers.set(e.pointerId, [e.clientX, e.clientY]); pinch = 0; el.setPointerCapture?.(e.pointerId); if (this.rig.spin) el.style.cursor = "grabbing"; });
    const up = (e) => { fingers.delete(e.pointerId); pinch = 0; const d = down; down = null; el.style.cursor = this.hover ? "pointer" : this.rig.spin ? "grab" : ""; if (!d || d.moved > 8 || e.type === "pointercancel") return; const [x, y] = at(e); this.ndc.set(x, -y); const s = this.pick(); if (s) s.click ? s.click() : this.ev.onOpen?.(s.id); if (e.pointerType !== "mouse") this.ndc.set(9, 9); };
    on("pointerup", up); on("pointercancel", up); on("pointerleave", () => { this.ndc.set(9, 9); this.ptr.in = false; });
    on("wheel", (e) => { if (e.ctrlKey) return; e.preventDefault(); this.zoomBy(Math.exp(clamp(e.deltaY, -200, 200) * 0.0012)); }, { passive: false });
    this.dragging = () => !!down; if (this.rig.spin) el.style.cursor = "grab";
  }
  zoomBy(f) { this.zoom.t = clamp(this.zoom.t * f, ...this.rig.zoom); }
  pick() { this.ray.setFromCamera(this.ndc, this.camera); const h = this.ray.intersectObjects(this.hitList ?? this.spots.flatMap((s) => s.meshes), false).find((x) => x.object.visible); return h?.object.userData.spot ?? null; }

  frame(dt) {
    if (!this.live) return; if (!this.still) this.t += dt; const { rig, ptr, camera: c, t } = this, e = 1 - Math.exp(-dt * 3.5);
    ptr.ex += (ptr.x - ptr.ex) * e; ptr.ey += (ptr.y - ptr.ey) * e; this.zoom.v += (this.zoom.t - this.zoom.v) * (1 - Math.exp(-dt * 8)); this.slide.v += (this.slide.t - this.slide.v) * (1 - Math.exp(-dt * 9));
    if (rig.spin) { if (!this.dragging()) { this.turn.a += this.turn.v * dt; this.turn.b += this.turn.vy * dt; const k = Math.exp(-dt * 2.2); this.turn.v *= k; this.turn.vy *= k; if (rig.spin.auto && !this.still && !this.hover) this.turn.a += rig.spin.auto * dt; } if (rig.spin.lean) this.turn.b = clamp(this.turn.b, ...rig.spin.lean); }
    rig.update?.(t, dt);
    const az = rig.az + ptr.ex * rig.sway[0], el = rig.el + ptr.ey * rig.sway[1], d = rig.dist * this.fit * this.zoom.v, T = this._T ??= new THREE.Vector3(), sx = ptr.ex * rig.shift[0], sy = -ptr.ey * rig.shift[1];
    T.copy(rig.target); T.x += this.slide.v * this.spare; c.fov = rig.fov; c.position.set(T.x + sx + Math.sin(az) * Math.cos(el) * d, T.y + sy + Math.sin(el) * d, T.z + Math.cos(az) * Math.cos(el) * d); c.lookAt(T.x + sx * (rig.follow ?? 1), T.y + sy * (rig.follow ?? 1), T.z); if (rig.lift) c.translateY(rig.lift * d); c.updateProjectionMatrix(); c.updateMatrixWorld();
    for (const m of this.movers) m(t, this.still ? 0 : dt);
    if (this.ptr.in && !this.dragging()) { const s = this.pick(); if (s !== this.hover) { this.hover = s; this.renderer.domElement.style.cursor = s ? "pointer" : rig.spin ? "grab" : ""; this.ev.onHover?.(s?.id ?? null); } } else if (!this.ptr.in && this.hover) { this.hover = null; this.ev.onHover?.(null); }
    for (const s of this.spots) { s.l += ((s === (this.hover ?? this.held) ? 1 : 0) - s.l) * (1 - Math.exp(-dt * 10)); if (s.onHover) s.onHover(s.l, dt); else { s.group.position.copy(s.y0).addScaledVector(s.up, s.l * s.lift); s.group.scale.copy(s.s0).multiplyScalar(1 + s.l * s.grow); } }
    const h = this.hover ?? this.held; if (h) { const v = (this._v ??= new THREE.Vector3()).set(0, h.top, 0); h.group.localToWorld(v); v.project(c); this.ev.onTag?.((v.x * 0.5 + 0.5) * this.w, (-v.y * 0.5 + 0.5) * this.h); }
    if (this.dark.look && rig.focus) this.dark.fin.uniforms.uFocus.value = rig.focus(d);
    this.dark.render(this.scene, c, t);
  }
  /** Highlight a building by id, from the keyboard list. */
  hold(id) { this.held = this.spots.find((s) => s.id === id) ?? null; }
  dispose() { cancelAnimationFrame(this.raf); this.obs.disconnect(); this.off?.forEach((f) => f()); this.scene.traverse((o) => { o.geometry?.dispose?.(); }); this.scene.background?.dispose?.(); this.k.dispose(); this.dark.dispose(); this.renderer.dispose(); this.renderer.forceContextLoss(); this.renderer.domElement.remove(); }
}
