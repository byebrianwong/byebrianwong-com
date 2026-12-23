// Everything in the snow that isn't a building: pines, lamps, people, clouds,
// presents, string lights, smoke and falling snow.

import { P, THREE, TAU, cut, geo, lerp, mix, rng } from "./craft.js";
import { OUTFITS, birdCanvas, dogCanvas, noteCanvas, personCanvas, sledCanvas, signCanvas, starCanvas } from "./paper.js";

export { OUTFITS };

/* ---------------- pines ---------------- */

/** A pine's outline: swooping branches that flick out at the tips. Points run down the right side, then mirror up the left. */
export function pineOutline(w, h, tiers, grow = 0, bottom = 0.1) {
  const pts = [], N = 7; let px = 0, py = h + grow * 1.8; pts.push([0, py]);
  for (let i = 0; i < tiers; i++) {
    const f = i / Math.max(1, tiers - 1), y = lerp(h * 0.74, h * bottom, f) - grow * 0.6, x = (w / 2) * (0.36 + 0.64 * ((i + 1) / tiers)) + grow;
    for (let j = 1; j <= N; j++) { const t = j / N, cx = px + (x - px) * 0.25, cy = y + (py - y) * 0.28; pts.push([(1 - t) ** 2 * px + 2 * t * (1 - t) * cx + t * t * x, (1 - t) ** 2 * py + 2 * t * (1 - t) * cy + t * t * y]); }
    if (i < tiers - 1) { px = x * 0.46; py = y + h * 0.03; pts.push([px, py]); }
  }
  return cut.poly([...pts, ...pts.slice(1).reverse().map(([x, y]) => [-x, y])]);
}

/** A pine from slotted cards: two (or three) outlines crossing, white-edged, snow on each tier. */
export function slotPine(b, { h = 3, w = 1.7, tiers = 4, color = P.pine, cards = 2, snow = true, turn = 0.5 } = {}) {
  b.add(geo.cyl(0.07 * h * 0.33, 0.09 * h * 0.33, h * 0.16, 8, 0), P.woodD, { y: h * 0.07 });
  for (let c = 0; c < cards; c++) b.at({ ry: turn + (c * Math.PI) / cards }, () => {
    b.card(pineOutline(w, h, tiers, 0.045), P.white, { z: -0.02 }, 0.04, P.white);
    for (const s of [1, -1]) b.at({ ry: s > 0 ? 0 : Math.PI }, () => {
      b.card(pineOutline(w, h, tiers), c % 2 ? mix(color, "#0d2a2c", 0.16) : color, { z: 0.018 }, 0.045);
      if (snow) for (let i = 0; i < tiers; i++) {
        // A cap of snow on the shoulders of each tier.
        const f = i / Math.max(1, tiers - 1), y = lerp(h * 0.74, h * 0.1, f), x = (w / 2) * (0.36 + 0.64 * ((i + 1) / tiers)), top = i ? lerp(h * 0.74, h * 0.1, (i - 1) / (tiers - 1)) + h * 0.03 : h, px = i ? (w / 2) * (0.36 + (0.64 * i) / tiers) * 0.46 : 0;
        for (const q of [1, -1]) {
          const m = 0.62, mx = lerp(px, x, m), my = lerp(top, y, m) - (x - px) * 0.12;
          b.card(cut.poly([[q * x * 0.985, y + 0.01], [q * mx, my + 0.02], [q * lerp(px, x, 0.45), my - h * 0.012], [q * lerp(px, x, 0.62), y + (my - y) * 0.35], [q * lerp(px, x, 0.75), y + (my - y) * 0.12]]), P.white, { z: 0.05 }, 0.03, P.snowS);
        }
        if (!i) b.card(cut.poly([[0, h + 0.02], [w * 0.075, h * 0.89], [w * 0.03, h * 0.905], [0, h * 0.87], [-w * 0.035, h * 0.9], [-w * 0.075, h * 0.89]]), P.white, { z: 0.05 }, 0.03, P.snowS);
      }
    });
  });
}

/** A pine from stacked paper cones with scalloped hems, each with its own snow. */
export function conePine(b, { h = 3, r = 0.85, tiers = 4, color = P.pine, seed = 1 } = {}) {
  b.add(geo.cyl(0.08, 0.11, h * 0.2, 8, 0), P.woodD, { y: h * 0.08 });
  for (let i = 0; i < tiers; i++) {
    const f = i / tiers, R = r * (1 - f * 0.72), H = (h / tiers) * 1.55, y = h * 0.13 + f * h * 0.82;
    b.add(hem(R, H, 11 - i, 0.05 * R + 0.03, seed + i), i % 2 ? mix(color, "#ffffff", 0.07) : color, { y, ry: i * 0.7 });
    b.add(hem(R * 0.66, H * 0.68, 8 - i, 0.06 * R + 0.02, seed + i + 5), P.snow, { y: y + H * 0.36, ry: i * 1.3 });
  }
}
/** A cone with a wavy hem and a closed underside. */
function hem(R, H, n, amp, seed) {
  const S = 48, v = [], rnd = rng(seed), wob = [...Array(n)].map(() => 0.7 + rnd() * 0.6);
  const rim = (i) => { const a = (i / S) * TAU, u = (i / S) * n, d = -Math.abs(Math.sin(u * Math.PI)) * amp * 2.2 * wob[Math.floor(u) % n]; return [Math.cos(a) * R, d, Math.sin(a) * R]; };
  for (let i = 0; i < S; i++) {
    const p = rim(i), q = rim((i + 1) % S), mp = [p[0] * 0.5, H * 0.46, p[2] * 0.5], mq = [q[0] * 0.5, H * 0.46, q[2] * 0.5];
    v.push(...p, ...mp, ...q, ...q, ...mp, ...mq, ...mp, 0, H, 0, ...mq, ...p, ...q, 0, H * 0.12, 0);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(v), 3)); g.computeVertexNormals();
  return softSide(g);
}
function softSide(g) {
  // Shade each cone as round: point every side normal outwards, leave the underside facing down.
  const p = g.attributes.position, n = g.attributes.normal;
  for (let i = 0; i < p.count; i += 3) { if (n.getY(i) < -0.05 && Math.abs(n.getY(i)) > 0.75) continue; for (let j = 0; j < 3; j++) { const x = p.getX(i + j), z = p.getZ(i + j), l = Math.hypot(x, z) || 1; const nx = l < 1e-3 ? n.getX(i) : x / l, nz = l < 1e-3 ? n.getZ(i) : z / l; n.setXYZ(i + j, nx * 0.86, 0.5, nz * 0.86); } }
  return g;
}

const GREENS = ["#2f6b55", "#24574a", "#3f7d5c", "#2a5d5a", "#56806a", "#1f4c4a"];
/** A set of ready-made pines to plant many times over. `tints` swaps the greens. */
export function pineSet(k, tints = GREENS, key = "std") {
  return k.memo("pines" + key, () => tints.map((color, i) => {
    const b = k.bake();
    if (i % 3 === 2) conePine(b, { h: 2.7, r: 0.95, tiers: 4, color, seed: i }); else slotPine(b, { h: 3, w: 1.75 - (i % 2) * 0.3, tiers: 4 + (i % 2), color, cards: i % 3 === 1 ? 3 : 2 });
    return b.geometry();
  }));
}
/** Plant pines. Each spot is { x, y, z, s, m, v }: `m` is a full matrix for ground that isn't flat, `v` picks the kind. */
export function plant(k, parent, spots, set = pineSet(k)) {
  const by = set.map(() => []);
  spots.forEach((s, i) => by[(s.v ?? i) % set.length].push(s));
  const o = new THREE.Object3D();
  return by.map((list, i) => {
    if (!list.length) return null;
    const m = new THREE.InstancedMesh(set[i], k.paper, list.length);
    list.forEach((s, j) => { if (s.m) m.setMatrixAt(j, s.m); else { o.position.set(s.x, s.y ?? 0, s.z); o.rotation.set(0, s.ry ?? j * 1.3, 0); o.scale.setScalar(s.s ?? 1); o.updateMatrix(); m.setMatrixAt(j, o.matrix); } });
    m.castShadow = m.receiveShadow = true; m.frustumCulled = false; parent.add(m); return m;
  });
}

/** The big decorated tree: many tiers, garlands of lights, ornaments, a star. */
export function grandTree(k, { h = 7, r = 2.5, tiers = 7, color = P.pine } = {}) {
  const b = k.bake(), R = rng(4);
  b.add(geo.cyl(0.24, 0.32, 1, 12, 0.02), P.woodD, { y: 0.4 });
  const cols = [P.red, P.gold, P.sky, P.white, P.plum], step = (h * 0.84) / tiers;
  for (let i = 0; i < tiers; i++) {
    const f = i / tiers, rr = r * (1 - f * 0.84), H = step * 1.75, y = h * 0.11 + i * step;
    b.add(hem(rr, H, 15 - i, 0.07 + rr * 0.03, i + 2), i % 2 ? mix(color, "#ffffff", 0.08) : color, { y, ry: i * 0.6 });
    b.add(hem(rr * 0.6, H * 0.62, 10 - i, 0.05 + rr * 0.03, i + 30), P.snow, { y: y + H * 0.41, ry: i });
    const n = Math.max(5, Math.round(rr * 7));
    for (let j = 0; j < n; j++) {
      const a = (j / n) * TAU + i * 0.4, y2 = y + 0.02 + Math.sin(j * 2.1) * 0.04;
      if (j % 2) b.add(geo.ball(0.1 + R() * 0.05, 0, 0, 12, 8), cols[(i + j) % 5], { x: Math.cos(a) * rr * 0.97, y: y2 - 0.08, z: Math.sin(a) * rr * 0.97 });
      else b.glow(geo.ball(0.055, 0, 0, 8, 6), "#ffd08a", { x: Math.cos(a) * rr * 0.86, y: y2 + H * 0.16, z: Math.sin(a) * rr * 0.86 }, 5);
    }
  }
  const g = b.group(), s = k.bake();
  for (const q of [0, Math.PI / 2]) s.at({ ry: q }, () => s.card(cut.star(0.62, 0.27), P.gold, { z: -0.05 }, 0.1, "#ffe9a8"));
  s.glow(geo.ball(0.13, 0, 0, 10, 8), "#ffe2a0", {}, 4);
  const star = s.group(); star.position.y = h * 1.03; g.add(star);
  return { g, star, top: h * 1.1 };
}

/* ---------------- people and animals ---------------- */

/** A paper villager, cut from thick card. */
export function person(k, outfit = 0, pose = "stand", { kid = false, skates = false, medal = null, h } = {}) {
  const H = h ?? (kid ? 1.12 : 1.6), root = new THREE.Group(), m = k.figure(personCanvas(OUTFITS[outfit % OUTFITS.length], pose, skates, medal), H, { depth: 0.075, foot: 0.04 });
  root.add(m);
  return {
    root, m, h: H,
    face(dx) { if (Math.abs(dx) > 1e-3) m.rotation.y = dx > 0 ? 0 : Math.PI; },
    act(kind, p) {
      if (kind === "walk") { m.position.y = Math.abs(Math.sin(p)) * 0.07; m.rotation.z = Math.sin(p) * 0.05; }
      else if (kind === "skate") m.rotation.z = Math.sin(p * 0.5) * 0.06;
      else if (kind === "sway") { m.rotation.z = Math.sin(p) * 0.07; m.position.y = Math.max(0, Math.sin(p * 2)) * 0.03; }
      else m.position.y = Math.max(0, Math.sin(p)) * 0.16;
    },
  };
}
export const dog = (k) => k.figure(dogCanvas(), 0.55, { depth: 0.06, foot: 0.05 });
export const sledder = (k, o = 0) => k.figure(sledCanvas(OUTFITS[o]), 0.95, { depth: 0.08, foot: 0.05 });
export const bird = (k, up) => k.figure(birdCanvas(up), 0.42, { depth: 0.04, center: true });
export const note = (k) => k.figure(noteCanvas(), 0.42, { depth: 0.03, center: true });
export const paperStar = (k, h = 0.6) => k.figure(starCanvas(), h, { depth: 0.05, center: true });

/** A papier-mâché snowman with a real carrot. */
export function snowman(b, s = 1) {
  b.at({ s }, () => {
    b.add(geo.ball(0.5, 0.05, 1), P.snow, { y: 0.42 }); b.add(geo.ball(0.36, 0.04, 2), P.snow, { y: 1.02 }); b.add(geo.ball(0.26, 0.03, 3), P.snow, { y: 1.48 });
    b.add(geo.cone(0.06, 0.34, 10, 0), "#ef8a2c", { y: 1.48, z: 0.38, rx: Math.PI / 2 });
    for (const x of [-0.09, 0.09]) b.add(geo.ball(0.032, 0, 0, 8, 6), P.ink, { x, y: 1.56, z: 0.235 });
    for (const y of [0.9, 1.05, 1.18]) b.add(geo.ball(0.036, 0, 0, 8, 6), P.ink, { y, z: 0.35 - Math.abs(y - 1.05) * 0.2 });
    b.add(geo.ring(0.24, 0.075, 0.02), P.red, { y: 1.27, rx: Math.PI / 2 }); b.card(cut.rect(0.14, 0.42, 0.03), P.red, { x: 0.16, y: 1.06, z: 0.28, rz: 0.12 }, 0.05);
    b.add(geo.cyl(0.19, 0.2, 0.32, 18, 0), P.ink, { y: 1.86 }); b.add(geo.cyl(0.32, 0.32, 0.04, 20, 0), P.ink, { y: 1.71 }); b.add(geo.cyl(0.205, 0.205, 0.08, 18, 0), P.pine, { y: 1.77 });
    for (const q of [1, -1]) { b.add(geo.cyl(0.018, 0.03, 0.7, 6, 0), P.woodD, { x: q * 0.62, y: 1.2, rz: -q * 1.05 }); b.add(geo.cyl(0.012, 0.018, 0.2, 5, 0), P.woodD, { x: q * 0.86, y: 1.42, rz: -q * 0.3 }); }
  });
}

/* ---------------- props ---------------- */

export function lamp(b, h = 2.3) {
  b.add(geo.cyl(0.14, 0.2, 0.26, 12, 0), "#2b3340", { y: 0.12 }); b.add(geo.cyl(0.045, 0.06, h, 10, 0), "#2b3340", { y: h / 2 }); b.add(geo.ring(0.075, 0.03, 0, 6, 14), "#2b3340", { y: h * 0.72, rx: Math.PI / 2 });
  b.card(cut.rect(0.7, 0.05), "#2b3340", { y: h * 0.88, z: -0.02 }, 0.04, "#4a5566");
  b.add(geo.cyl(0.17, 0.1, 0.06, 6, 0), "#2b3340", { y: h + 0.02 }); b.glow(geo.cyl(0.15, 0.1, 0.32, 6, 0), "#ffc873", { y: h + 0.21 }, 4.2);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; b.add(geo.cyl(0.013, 0.013, 0.34, 4, 0), "#2b3340", { x: Math.cos(a) * 0.14, y: h + 0.21, z: Math.sin(a) * 0.14 }); }
  b.add(geo.cone(0.25, 0.2, 6, 0), "#2b3340", { y: h + 0.47 }); b.add(geo.puff(cut.circle(0.17), 0.05, 0.03), P.snow, { y: h + 0.45, rx: -Math.PI / 2 }); b.add(geo.ball(0.045, 0, 0, 8, 6), P.snow, { y: h + 0.62 });
  b.add(geo.ring(0.11, 0.05, 0.01, 7, 16), P.pine, { y: h * 0.72, z: 0.07 }); b.add(geo.ball(0.04, 0, 0, 6, 5), P.red, { y: h * 0.72 - 0.11, z: 0.12 });
}
export function gift(b, w, h, d, color, ribbon) {
  b.add(geo.box(w, h, d, 0.03, 0.01, 1, 3), color, { y: h / 2 }); b.add(geo.box(w + 0.05, h * 0.2, d + 0.05, 0.02, 0, 1, 2), mix(color, "#ffffff", 0.1), { y: h * 0.92 });
  b.add(geo.box(w * 0.16, h + 0.03, d + 0.07, 0.01, 0, 1, 2), ribbon, { y: h / 2 + 0.01 }); b.add(geo.box(w + 0.07, h + 0.03, d * 0.16, 0.01, 0, 1, 2), ribbon, { y: h / 2 + 0.01 });
  bow(b, w * 0.34, ribbon, { y: h * 1.03 });
}
export function bow(b, s, color, o = {}) {
  b.at(o, () => { for (const q of [1, -1]) { b.add(geo.ring(s * 0.5, s * 0.17, 0, 7, 18), color, { x: q * s * 0.55, y: s * 0.3, rz: q * 0.5, sy: 0.62 }); b.card(cut.poly([[0, 0], [q * s * 0.9, -s * 0.9], [q * s * 0.62, -s * 0.92], [q * s * 0.52, -s * 1.1], [q * s * 0.1, -s * 0.2]]), color, { z: s * 0.1 }, 0.03); } b.add(geo.ball(s * 0.22, 0, 0, 10, 8), color, { y: s * 0.2, z: s * 0.05 }); });
}
/** Little coloured lights on a sagging wire. */
export function lights(b, a, c, { sag = 0.4, n = 9, size = 0.055, power = 4.5, wire = "#26303a", cols = ["#ff7a5c", "#ffd27a", "#8fe0b0", "#8fc7ff", "#ffa3c4"] } = {}) {
  const at = (t) => [lerp(a[0], c[0], t), lerp(a[1], c[1], t) - Math.sin(t * Math.PI) * sag, lerp(a[2], c[2], t)];
  b.add(geo.tube([...Array(9)].map((_, i) => at(i / 8)), 0.014, 20, false, 4), wire);
  for (let i = 0; i < n; i++) { const [x, y, z] = at((i + 0.5) / n); b.glow(geo.ball(size, 0, 0, 8, 6), cols[i % cols.length], { x, y: y - size * 1.1, z, sy: 1.35 }, power); }
}
/** A string of triangular paper flags. */
export function bunting(b, a, c, { sag = 0.3, n = 9, s = 0.24, cols = [P.red, P.white, P.pine, P.gold] } = {}) {
  const at = (t) => [lerp(a[0], c[0], t), lerp(a[1], c[1], t) - Math.sin(t * Math.PI) * sag, lerp(a[2], c[2], t)], ry = -Math.atan2(c[2] - a[2], c[0] - a[0]);
  b.add(geo.tube([...Array(9)].map((_, i) => at(i / 8)), 0.012, 20, false, 4), P.white);
  for (let i = 0; i < n; i++) { const [x, y, z] = at((i + 0.5) / n); b.card(cut.poly([[-s / 2, 0], [s / 2, 0], [0, -s * 1.15]]), cols[i % cols.length], { x, y, z, ry }, 0.025); }
}
export function fence(b, x0, z0, x1, z1, { h = 0.5, color = P.white } = {}) {
  const L = Math.hypot(x1 - x0, z1 - z0), n = Math.round(L / 0.24), ry = -Math.atan2(z1 - z0, x1 - x0);
  b.at({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, ry }, () => {
    for (const y of [h * 0.35, h * 0.72]) b.card(cut.rect(L, 0.06), color, { y, z: -0.03 }, 0.03);
    for (let i = 0; i <= n; i++) b.card(cut.poly([[-0.06, 0], [0.06, 0], [0.06, h * 0.85], [0, h], [-0.06, h * 0.85]]), color, { x: -L / 2 + (L * i) / n }, 0.035, "#dfe5ee");
  });
}
/** Layers of cloud, front to back, a little paler each time. */
export function cloud(b, w, h, seed, cols = ["#ffffff", "#f3f0fa", "#dfe0f2"]) {
  cols.forEach((c, i) => b.card(cut.cloud(w * (1 - i * 0.12), h * (1 + i * 0.12), seed + i), c, { x: (i % 2 ? 1 : -1) * w * 0.07 * i, y: i * h * 0.12, z: -i * 0.16 }, 0.07, "#ffffff"));
}
/** A thick-card name sign on two posts. */
export function sign(k, name, accent, w = 2.3) {
  const g = new THREE.Group(), h = (w * 150) / 420, m = k.figure(signCanvas(name, accent), h, { w, depth: 0.09, foot: 0 }); m.position.y = 0.5; g.add(m);
  const b = k.bake(); for (const x of [-w * 0.28, w * 0.28]) b.add(geo.cyl(0.045, 0.055, 0.7, 8, 0), P.woodD, { x, y: 0.3, z: -0.05 });
  b.add(geo.puff(cut.drift(w * 0.9, 0.07, 6, name.length, 0.035), 0.1, 0.03), P.snow, { y: 0.5 + h - 0.09, z: -0.04 });
  g.add(b.group()); return g;
}

/* ---------------- weather ---------------- */

/** Smoke as little paper discs that curl away. */
export function smoke(k, parent, x, y, z, s = 1, color = "#f4f1f6") {
  const g = k.memo("puffgeo" + color, () => { const b = k.bake(); b.card(cut.blob(0.5, 0.42, 3, 0.16, 7), color, {}, 0.05, "#ffffff"); return b.geometry(); });
  const list = [...Array(5)].map(() => { const m = new THREE.Mesh(g, k.paper); m.castShadow = true; parent.add(m); return m; });
  return (t) => list.forEach((m, i) => { const a = (t * 0.13 + i / 5 + x * 0.17) % 1, q = Math.sin(Math.min(1, a * 1.15) * Math.PI) ** 0.6; m.position.set(x + Math.sin(a * 5 + i) * 0.16 * s + a * 0.7 * s, y + a * 2.3 * s, z + 0.02 * i); m.scale.setScalar(Math.max(0.001, q * (0.35 + a * 0.75) * s)); m.rotation.z = a * 2 + i; });
}

/** Falling snow in a box around a point: small far flakes, and a few big soft ones near the camera. */
export function snowfall(k, parent, { n = 900, box = [30, 16, 20], at = [0, 0, 0], size = 0.12, speed = 0.8, opacity = 0.95, color = "#ffffff", wind = 0.15 } = {}) {
  const R = rng(n), pos = new Float32Array(n * 3), sp = [...Array(n)].map(() => 0.6 + R() * 0.8);
  for (let i = 0; i < n; i++) { pos[i * 3] = (R() * 2 - 1) * box[0]; pos[i * 3 + 1] = R() * box[1]; pos[i * 3 + 2] = (R() * 2 - 1) * box[2]; }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const c = document.createElement("canvas"); c.width = c.height = 48; const x = c.getContext("2d"), gr = x.createRadialGradient(24, 24, 2, 24, 24, 23); gr.addColorStop(0, "#fff"); gr.addColorStop(0.62, "rgba(255,255,255,.95)"); gr.addColorStop(1, "rgba(255,255,255,0)"); x.fillStyle = gr; x.fillRect(0, 0, 48, 48);
  const m = new THREE.Points(g, new THREE.PointsMaterial({ size, map: k.tex(c), color, transparent: true, depthWrite: false, opacity })); m.position.set(...at); m.frustumCulled = false; parent.add(m);
  return (t, dt) => { for (let i = 0; i < n; i++) { const j = i * 3; pos[j + 1] -= sp[i] * dt * speed; pos[j] += (Math.sin(t * 0.7 + i) * 0.22 + wind) * dt; if (pos[j + 1] < 0) pos[j + 1] += box[1]; if (pos[j] > box[0]) pos[j] -= box[0] * 2; } g.attributes.position.needsUpdate = true; };
}
