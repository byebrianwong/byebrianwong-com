// The paper workshop: cut shapes, card with real thickness, papier-mâché lumps,
// printed labels, and figures traced from drawings and cut out of thick card.
//
// Everything solid goes through a Bake, which merges a model's many pieces into
// one mesh with a colour per vertex, so a building made of 300 bits of card is
// still one draw call.

import * as THREE from "three";
import { mergeGeometries, mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { C, TAU, clamp, fbm, lerp, macheSheet, mix, mk, paperSheet, rng } from "./paper.js";

export { THREE, C, TAU, clamp, lerp, mix, mk, rng, fbm };

/** The village palette, with a few extra papers. */
export const P = {
  ...C,
  white: "#fdfbf6", snow: "#fbfaf8", snowS: "#e6ebf5", ink: "#2a2230", berry: "#b7323a", pine: "#2f6b55", pineD: "#1f4f46", pineL: "#4f8a68",
  gold: "#e6b450", rose: "#e98aa0", sky: "#7fb2cf", teal: "#2b8f8a", choc: "#5a3a2a", kraft: "#c79a6b",
};

/* ---------------- shapes ---------------- */

const P2 = (x, y) => new THREE.Vector2(x, y);
const poly = (pts) => { const s = new THREE.Shape(); pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); s.closePath(); return s; };

export const cut = {
  poly,
  /** A rectangle centred on the origin, with optional rounded corners. */
  rect(w, h, r = 0) {
    const x = -w / 2, y = -h / 2;
    if (!r) return poly([[x, y], [x + w, y], [x + w, y + h], [x, y + h]]);
    r = Math.min(r, w / 2, h / 2);
    const s = new THREE.Shape();
    s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0);
    s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2);
    s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI);
    s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5);
    return s;
  },
  circle(r) { const s = new THREE.Shape(); s.absarc(0, 0, r, 0, TAU); s.fine = r > 0.3 ? 28 : 10; return s; },
  /** An arched opening centred on the origin. */
  arch(w, h) {
    const s = new THREE.Shape(), r = w / 2, y = h / 2 - r;
    s.moveTo(-r, -h / 2); s.lineTo(r, -h / 2); s.lineTo(r, y); s.absarc(0, y, r, 0, Math.PI); s.lineTo(-r, -h / 2);
    return s;
  },
  hex(r) { return poly([...Array(6)].map((_, i) => [Math.cos((i * TAU) / 6) * r, Math.sin((i * TAU) / 6) * r])); },
  star(R, r = R * 0.42, n = 5) { return poly([...Array(n * 2)].map((_, i) => { const q = i % 2 ? r : R, a = Math.PI / 2 + (i * Math.PI) / n; return [Math.cos(a) * q, Math.sin(a) * q]; })); },
  /** A strip with a scalloped bottom edge: shingles, awnings, trim. Straight edge at y = h. */
  scallop(w, h, n) {
    const s = new THREE.Shape(), d = w / n;
    s.moveTo(-w / 2, h); s.lineTo(-w / 2, 0);
    for (let i = 0; i < n; i++) s.absarc(-w / 2 + d * (i + 0.5), 0, d / 2, Math.PI, TAU);
    s.lineTo(w / 2, h); s.closePath();
    return s;
  },
  /** A strip with pointed teeth along the bottom. */
  zigzag(w, h, n, t) {
    const pts = [[-w / 2, h]];
    for (let i = 0; i < n; i++) pts.push([-w / 2 + (w * i) / n, 0], [-w / 2 + (w * (i + 0.5)) / n, -t]);
    pts.push([w / 2, 0], [w / 2, h]);
    return poly(pts);
  },
  /** A blanket of snow: straight along the top, soft uneven drips along the bottom. */
  drift(w, h, n, seed = 1, amp = 0.12) {
    const R = rng(seed), s = new THREE.Shape(), pts = [];
    for (let i = 1; i < n * 2; i++) pts.push(P2(-w / 2 + (w * i) / (n * 2), (i % 2 ? -1 : 0.6) * amp * (0.45 + R() * 0.9)));
    s.moveTo(-w / 2, h); s.lineTo(-w / 2, 0); s.splineThru([...pts, P2(w / 2, 0)]); s.lineTo(w / 2, h); s.closePath();
    return s;
  },
  /** A closed blob through noisy points on an ellipse. */
  blob(rx, ry, seed = 1, wob = 0.12, n = 12) {
    const R = rng(seed), pts = [];
    for (let i = 0; i < n; i++) { const a = (i / n) * TAU, k = 1 + (R() * 2 - 1) * wob; pts.push(P2(Math.cos(a) * rx * k, Math.sin(a) * ry * k)); }
    // A closed curve, so there's no corner where the outline meets itself.
    return new THREE.Shape(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p.x, p.y, 0)), true).getPoints(n * 6).slice(0, -1).map((p) => P2(p.x, p.y)));
  },
  /** A cartoon cloud: the outline of a few overlapping circles on a flat bottom. */
  cloud(w, h, seed = 1) {
    const R = rng(seed), n = 3 + (seed % 2), cs = [];
    for (let i = 0; i < n; i++) { const u = (i + 0.5) / n, r = (w / n) * (0.56 + 0.24 * Math.sin(u * Math.PI) + R() * 0.12); cs.push([(u - 0.5) * (w - r * 0.9), h * (0.12 + 0.42 * Math.sin(u * Math.PI)) * (0.8 + R() * 0.4), r]); }
    const x0 = Math.min(...cs.map((c) => c[0] - c[2])), x1 = Math.max(...cs.map((c) => c[0] + c[2])), pts = [];
    for (let i = 0; i <= 72; i++) { const x = x0 + ((x1 - x0) * (1 - Math.cos((i / 72) * Math.PI))) / 2; let y = 0; for (const [cx, cy, r] of cs) { const d = r * r - (x - cx) ** 2; if (d > 0) y = Math.max(y, cy + Math.sqrt(d)); } pts.push([x, y]); }
    const s = new THREE.Shape(); s.moveTo(...pts[0]); pts.forEach((p) => s.lineTo(...p)); s.lineTo(x1 - w * 0.05, -h * 0.06); s.lineTo(x0 + w * 0.05, -h * 0.06); s.closePath();
    return s;
  },
  /** Cut `hole` out of `s`, moved by (x, y). */
  hole(s, hole, x = 0, y = 0) { s.holes.push(new THREE.Path(hole.getPoints(hole.fine ?? 8).map((p) => P2(p.x + x, p.y + y)))); return s; },
};

/** Paint something out of focus. It is drawn small and scaled up, because Safari has no canvas blur. */
export function blurred(g, px, paint) {
  const { width: w, height: h } = g.canvas, s = 1 / Math.max(1, px * 0.8); let a = mk(Math.max(2, Math.ceil(w * s)), Math.max(2, Math.ceil(h * s)));
  const q = a.getContext("2d"); q.scale(a.width / w, a.height / h); paint(q);
  while (a.width * 2 < w) { const n = mk(a.width * 2, a.height * 2), c = n.getContext("2d"); c.imageSmoothingQuality = "high"; c.drawImage(a, 0, 0, n.width, n.height); a = n; }
  g.imageSmoothingQuality = "high"; g.drawImage(a, 0, 0, w, h);
}

/* ---------------- geometry ---------------- */

/** Round off seams and push the surface in and out a little, like hand-pressed papier-mâché. */
export function soft(geo, amp = 0.04, freq = 2, seed = 0) {
  const g0 = geo.clone(); g0.deleteAttribute("uv"); g0.deleteAttribute("normal"); g0.clearGroups();
  const g = mergeVertices(g0, 1e-3); g.computeVertexNormals();
  if (amp) {
    const p = g.attributes.position, n = g.attributes.normal;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), d = fbm(x * freq + seed * 1.7, y * freq - seed, z * freq + seed * 0.3) * amp;
      p.setXYZ(i, x + n.getX(i) * d, y + n.getY(i) * d, z + n.getZ(i) * d);
    }
    g.computeVertexNormals();
  }
  return g.toNonIndexed();
}

export const geo = {
  box(w, h, d, r = 0.08, amp = 0.03, seed = 0, seg = 6) {
    r = Math.min(r, w / 2 - 1e-3, h / 2 - 1e-3, d / 2 - 1e-3);
    const g = new THREE.BoxGeometry(w, h, d, seg, seg, seg), p = g.attributes.position, v = new THREE.Vector3(), q = new THREE.Vector3();
    const ix = w / 2 - r, iy = h / 2 - r, iz = d / 2 - r;
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i); q.set(clamp(v.x, -ix, ix), clamp(v.y, -iy, iy), clamp(v.z, -iz, iz)); v.sub(q);
      const L = v.length(); if (L > 1e-6) v.multiplyScalar(r / L); q.add(v); p.setXYZ(i, q.x, q.y, q.z);
    }
    return soft(g, amp, 2, seed);
  },
  cyl: (rt, rb, h, seg = 28, amp = 0.02, seed = 0) => capped(rt, rb, h, seg, amp, seed),
  tube: (pts, r, seg = 40, closed = false, rs = 7) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), closed), seg, r, rs, closed).toNonIndexed(),
  ball: (r, amp = 0.02, seed = 0, ws = 24, hs = 16) => soft(new THREE.SphereGeometry(r, ws, hs), amp, 2.2, seed),
  dome: (r, amp = 0.02, seed = 0, ws = 36, hs = 12) => soft(new THREE.SphereGeometry(r, ws, hs, 0, TAU, 0, Math.PI / 2), amp, 2.2, seed),
  ring: (R, r, amp = 0, rs = 10, ts = 40) => soft(new THREE.TorusGeometry(R, r, rs, ts), amp, 3, 1),
  cone: (r, h, seg = 24, amp = 0.02, seed = 0) => soft(new THREE.ConeGeometry(r, h, seg, 4), amp, 2, seed),
  lathe: (pts, seg = 40, amp = 0) => soft(new THREE.LatheGeometry(pts.map(([x, y]) => P2(x, y)), seg), amp, 2, 1),
  /** A sheet of card cut to `shape`: its back sits at z = 0 and its printed face at z = depth. */
  card(shape, depth = 0.07, curve = shape.fine ?? 7) { const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: curve }); g.clearGroups(); return g; },
  /** A puffy sheet with rounded edges: snow, icing, cushions. */
  puff(shape, depth = 0.12, bevel = 0.05, amp = 0.02, seed = 0) {
    return soft(new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 6 }), amp, 2.4, seed);
  },
  flat: (shape) => normUv(new THREE.ShapeGeometry(shape, shape.fine ?? 8).toNonIndexed()),
};
function capped(rt, rb, h, seg, amp, seed) {
  // Smooth round the side, sharp where it meets the caps.
  const side = soft(new THREE.CylinderGeometry(rt, rb, h, seg, Math.max(2, Math.round(h * 2)), true), amp, 2.4, seed);
  const caps = [];
  if (rt > 0.001) caps.push(new THREE.CircleGeometry(rt, seg).rotateX(-Math.PI / 2).translate(0, h / 2, 0));
  if (rb > 0.001) caps.push(new THREE.CircleGeometry(rb, seg).rotateX(Math.PI / 2).translate(0, -h / 2, 0));
  const all = [side, ...caps.map((c) => { const g = c.toNonIndexed(); g.deleteAttribute("uv"); return g; })];
  return mergeGeometries(all);
}
/** Stretch a flat shape's texture coordinates to fit it exactly, so a window's glow fades from its middle. */
function normUv(g) {
  g.computeBoundingBox(); const b = g.boundingBox, p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) - b.min.x) / (b.max.x - b.min.x), (p.getY(i) - b.min.y) / (b.max.y - b.min.y));
  return g;
}

const _e = new THREE.Euler(), _q = new THREE.Quaternion(), _v = new THREE.Vector3(), _s = new THREE.Vector3();
/** A matrix from { x, y, z, rx, ry, rz, s, sx, sy, sz }, or `m` to use one as it is. */
export function mat(o = {}) {
  if (o.isMatrix4) return o;
  if (o.m) return o.m;
  const s = o.s ?? 1;
  return new THREE.Matrix4().compose(_v.set(o.x ?? 0, o.y ?? 0, o.z ?? 0), _q.setFromEuler(_e.set(o.rx ?? 0, o.ry ?? 0, o.rz ?? 0)), _s.set(o.sx ?? s, o.sy ?? s, o.sz ?? s));
}

const _c = new THREE.Color(), _c2 = new THREE.Color();

/** Collects painted pieces and merges them. `at` nests a group of pieces in its own local space. */
export class Bake {
  constructor(k) { this.k = k; this.parts = []; this.glows = []; this.stack = [new THREE.Matrix4()]; this.R = rng(7); }
  at(o, fn) { this.stack.push(this.stack.at(-1).clone().multiply(mat(o))); fn(this); this.stack.pop(); return this; }

  /** Add a solid piece. With `edge`, its cut sides (anything not facing local z) get that colour. */
  add(g0, color, o = {}, edge = null) {
    const g = g0.index ? g0.toNonIndexed() : g0.clone(), n = g.attributes.normal, N = n.count;
    // Every piece of paper is a hair lighter or darker than the next.
    const v = 1 + (this.R() - 0.5) * 0.07;
    _c.set(color).multiplyScalar(v); if (edge) _c2.set(edge);
    const col = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) { const c = edge && Math.abs(n.getZ(i)) < 0.6 ? _c2 : _c; col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    g.applyMatrix4(mat(o)); g.applyMatrix4(this.stack.at(-1));
    boxUv(g, this.R);
    this.parts.push(g);
    return this;
  }
  /** Add a piece of thick card, with a paler cut edge. */
  card(shape, color, o = {}, depth = 0.07, edge) { return this.add(geo.card(shape, depth), color, o, edge ?? mix(color, "#ffffff", 0.55)); }
  /** Add something lit from inside. `power` over 1 blooms. */
  glow(shapeOrGeo, color, o = {}, power = 2.2) {
    let g = shapeOrGeo.isBufferGeometry ? (shapeOrGeo.index ? shapeOrGeo.toNonIndexed() : shapeOrGeo.clone()) : geo.flat(shapeOrGeo);
    const N = g.attributes.position.count; _c.set(color).multiplyScalar(power);
    const col = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) { col[i * 3] = _c.r; col[i * 3 + 1] = _c.g; col[i * 3 + 2] = _c.b; }
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    if (!g.attributes.uv) { const uv = new Float32Array(N * 2).fill(0.5); g.setAttribute("uv", new THREE.BufferAttribute(uv, 2)); }
    g.applyMatrix4(mat(o)); g.applyMatrix4(this.stack.at(-1));
    this.glows.push(g);
    return this;
  }
  geometry() { const g = mergeGeometries(this.parts); this.parts.forEach((p) => p.dispose()); this.parts = []; return g; }
  group() {
    const grp = new THREE.Group();
    if (this.parts.length) { const m = new THREE.Mesh(this.geometry(), this.k.paper); m.castShadow = m.receiveShadow = true; grp.add(m); }
    if (this.glows.length) { const m = new THREE.Mesh(mergeGeometries(this.glows), this.k.light); m.userData.glow = true; grp.add(m); this.glows.forEach((p) => p.dispose()); this.glows = []; }
    return grp;
  }
}

/** Lay the paper texture on by whichever way each triangle faces, at one fixed scale, turned a little per piece. */
function boxUv(g, R) {
  const p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2), k = 0.42, ox = R() * 5, oy = R() * 5, a = R() * TAU, ca = Math.cos(a), sa = Math.sin(a);
  for (let i = 0; i < p.count; i += 3) {
    let nx = 0, ny = 0, nz = 0;
    for (let j = 0; j < 3; j++) { nx += n.getX(i + j); ny += n.getY(i + j); nz += n.getZ(i + j); }
    nx = Math.abs(nx); ny = Math.abs(ny); nz = Math.abs(nz);
    for (let j = 0; j < 3; j++) {
      const x = p.getX(i + j), y = p.getY(i + j), z = p.getZ(i + j);
      const u = nx > ny && nx > nz ? z : x, v = ny > nx && ny > nz ? z : y;
      uv[(i + j) * 2] = (u * ca - v * sa) * k + ox; uv[(i + j) * 2 + 1] = (u * sa + v * ca) * k + oy;
    }
  }
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
}

/* ---------------- tracing drawings into thick card ---------------- */

/** Follow the outline of whatever is drawn on a canvas and return it as shapes in pixel units (y down). */
function trace(canvas, res = 150) {
  const s = Math.min(1, res / Math.max(canvas.height, canvas.width * 0.8)), w = Math.round(canvas.width * s) + 2, h = Math.round(canvas.height * s) + 2;
  const c = mk(w, h), g = c.getContext("2d", { willReadFrequently: true });
  g.drawImage(canvas, 1, 1, w - 2, h - 2);
  const d = g.getImageData(0, 0, w, h).data, a = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : d[(y * w + x) * 4 + 3] / 255);
  const next = new Map(), pos = new Map(), T = 0.5;
  const E = {
    T: (x, y) => ["h", x, y], B: (x, y) => ["h", x, y + 1], L: (x, y) => ["v", x, y], R: (x, y) => ["v", x + 1, y],
  };
  const pt = ([k, x, y]) => {
    const id = k + x + "," + y;
    if (!pos.has(id)) {
      const a0 = a(x, y), a1 = k === "h" ? a(x + 1, y) : a(x, y + 1), t = clamp((T - a0) / (a1 - a0 || 1), 0, 1);
      pos.set(id, k === "h" ? [x + t, y] : [x, y + t]);
    }
    return id;
  };
  const table = { 1: ["LB"], 14: ["BL"], 2: ["BR"], 13: ["RB"], 4: ["RT"], 11: ["TR"], 8: ["TL"], 7: ["LT"], 3: ["LR"], 12: ["RL"], 6: ["BT"], 9: ["TB"], 5: ["LB", "RT"], 10: ["TL", "BR"] };
  for (let y = -1; y < h; y++) for (let x = -1; x < w; x++) {
    const i = (a(x, y) > T ? 8 : 0) + (a(x + 1, y) > T ? 4 : 0) + (a(x + 1, y + 1) > T ? 2 : 0) + (a(x, y + 1) > T ? 1 : 0);
    for (const e of table[i] ?? []) next.set(pt(E[e[0]](x, y)), pt(E[e[1]](x, y)));
  }
  const loops = [];
  while (next.size) {
    const [start] = next.keys(), loop = []; let id = start;
    while (next.has(id)) { loop.push(pos.get(id)); const n = next.get(id); next.delete(id); id = n; }
    if (loop.length > 8) loops.push(simplify(loop, 0.38).map(([x, y]) => [(x - 1) / (w - 2), (y - 1) / (h - 2)]));
  }
  return loops;
}
function simplify(pts, eps) {
  const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
  const go = (a, b) => {
    let m = 0, k = -1; const [ax, ay] = pts[a], [bx, by] = pts[b], L = Math.hypot(bx - ax, by - ay) || 1e-6;
    for (let i = a + 1; i < b; i++) { const d = L < 1e-3 ? Math.hypot(pts[i][0] - ax, pts[i][1] - ay) : Math.abs((bx - ax) * (ay - pts[i][1]) - (ax - pts[i][0]) * (by - ay)) / L; if (d > m) { m = d; k = i; } }
    if (m > eps) { keep[k] = 1; go(a, k); go(k, b); }
  };
  const mid = pts.length >> 1; keep[mid] = 1; go(0, mid); go(mid, pts.length - 1);
  return pts.filter((_, i) => keep[i]);
}

/* ---------------- the kit ---------------- */

export class Craft {
  constructor(renderer) {
    this.aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy()); this.cache = new Map();
    const sheet = macheSheet();
    this.paper = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96, metalness: 0, map: this.tex(sheet, { repeat: true }), bumpMap: this.tex(sheet, { repeat: true, linear: true }), bumpScale: 1.6 });
    this.light = new THREE.MeshBasicMaterial({ vertexColors: true, map: this.tex(this.glowSheet()) });
    this.edge = new THREE.MeshStandardMaterial({ color: "#fdfaf3", roughness: 0.95 });
    // Smoother, brighter card for clouds: big flat shapes show too much of the papier-mâché texture.
    const fine = paperSheet();
    this.pale = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, map: this.tex(fine, { repeat: true }), bumpMap: this.tex(fine, { repeat: true, linear: true }), bumpScale: 0.6, emissive: "#ffffff", emissiveIntensity: 0.16 });
  }
  memo(key, make) { if (!this.cache.has(key)) this.cache.set(key, make()); return this.cache.get(key); }
  bake() { return new Bake(this); }
  /** Give a finished group the smoother card. */
  whiten(g) { g.traverse((o) => { if (o.isMesh && o.material === this.paper) o.material = this.pale; }); return g; }
  tex(canvas, { repeat = false, linear = false } = {}) {
    canvas._id ??= Math.random();
    return this.memo(`t${canvas._id}|${repeat}|${linear}`, () => {
      const t = new THREE.CanvasTexture(canvas); t.wrapS = t.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
      t.colorSpace = linear ? THREE.NoColorSpace : THREE.SRGBColorSpace; t.anisotropy = this.aniso; return t;
    });
  }
  /** The light behind a paper window: brightest low in the middle, amber towards the frame. */
  glowSheet() {
    const c = mk(128, 128), g = c.getContext("2d"), gr = g.createRadialGradient(64, 78, 4, 64, 70, 86);
    gr.addColorStop(0, "#ffffff"); gr.addColorStop(0.45, "#ffe9c8"); gr.addColorStop(1, "#d99a5c"); g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    return c;
  }
  /** Paper of one colour, for big simple things like the ground. */
  sheet(color, { repeat = 10, bump = 1, rough = 0.96, emissive, ei = 1, side = THREE.FrontSide } = {}) {
    return this.memo(`s${color}|${repeat}|${bump}|${rough}|${emissive}|${ei}|${side}`, () => {
      const map = new THREE.CanvasTexture(paperSheet()), b = new THREE.CanvasTexture(paperSheet());
      for (const t of [map, b]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat); t.anisotropy = this.aniso; }
      map.colorSpace = THREE.SRGBColorSpace;
      return new THREE.MeshStandardMaterial({ color, map, bumpMap: b, bumpScale: bump, roughness: rough, side, ...(emissive ? { emissive, emissiveIntensity: ei } : {}) });
    });
  }
  /** A printed picture, as a material. */
  printed(canvas, opts = {}) { canvas._id ??= Math.random(); return this.memo(`p${canvas._id}|${JSON.stringify(opts)}`, () => new THREE.MeshStandardMaterial({ map: this.tex(canvas), roughness: 0.95, ...opts })); }
  /** A printed label pasted flat onto something. */
  print(canvas, w, h, opts) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), this.printed(canvas, opts)); m.receiveShadow = true; return m; }

  /** Cut a drawing out of thick card along its outline. It stands on y = 0 facing +z, or is centred. */
  figure(canvas, h, { depth = 0.07, foot = 0.03, center = false, w, res } = {}) {
    canvas._id ??= Math.random();
    const W = w ?? (h * canvas.width) / canvas.height;
    const g = this.memo(`f${canvas._id}|${h}|${W}|${depth}|${foot}|${center}`, () => {
      const loops = trace(canvas, res), px = (u) => (u - 0.5) * W, py = (v) => (1 - v) * h - (center ? h / 2 : h * foot);
      const area = (l) => l.reduce((s, [x, y], i) => { const [x2, y2] = l[(i + 1) % l.length]; return s + (x * y2 - x2 * y) / 2; }, 0);
      const outs = [], holes = [];
      for (const l of loops) (area(l) < 0 === area(loops.reduce((m, q) => (Math.abs(area(q)) > Math.abs(area(m)) ? q : m))) < 0 ? outs : holes).push(l);
      const inside = ([x, y], l) => { let c = false; for (let i = 0, j = l.length - 1; i < l.length; j = i++) if (l[i][1] > y !== l[j][1] > y && x < ((l[j][0] - l[i][0]) * (y - l[i][1])) / (l[j][1] - l[i][1]) + l[i][0]) c = !c; return c; };
      const shapes = outs.map((l) => {
        const s = new THREE.Shape(l.map(([u, v]) => P2(px(u), py(v))));
        for (const q of holes) if (Math.abs(area(q)) > 0.0006 && inside(q[0], l)) s.holes.push(new THREE.Path(q.map(([u, v]) => P2(px(u), py(v)))));
        return s;
      });
      const e = new THREE.ExtrudeGeometry(shapes, { depth, bevelEnabled: false }); e.translate(0, 0, -depth / 2);
      const p = e.attributes.position, uv = e.attributes.uv;
      for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / W + 0.5, center ? p.getY(i) / h + 0.5 : (p.getY(i) + h * foot) / h);
      return e;
    });
    const m = new THREE.Mesh(g, [this.printed(canvas), this.edge]);
    m.castShadow = m.receiveShadow = true;
    return m;
  }
  dispose() { for (const v of this.cache.values()) v.dispose?.(); this.paper.dispose(); this.pale.dispose(); this.light.dispose(); this.edge.dispose(); }
}
