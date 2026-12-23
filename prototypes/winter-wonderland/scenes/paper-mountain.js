// Paper Mountain: sheets of card stacked into a mountain, like a contour map
// come to life. The buildings stand on its ledges, a train runs around it, and a
// cable car climbs to the observatory on top. Drag to walk around it.

import { P, THREE, TAU, clamp, cut, geo, lerp, mix, mk, rng } from "../kit/craft.js";
import { landmark, neighbour } from "../kit/landmarks.js";
import { cloud, dog, fence, lamp, lights, person, pineSet, plant, sign, sledder, smoke, snowfall, snowman } from "../kit/nature.js";
import { APPS } from "../data.js";

const TH = 0.86; // how thick one sheet is
/** How far out each sheet reaches, from the bottom sheet to the top one. */
const REACH = [21.2, 19.8, 18.4, 14.6, 10.9, 10.7, 10.5, 10.2, 8.6, 8.1, 7.7, 7.3, 5.2, 4.6, 4.1, 3.7];
/** Buildings: [angle in turns, sheet they stand on, distance from the middle, scale]. */
const AT = {
  about: [0.045, 3, 15.2, 1.0], "saturday-boring-cereal": [0.18, 3, 15.2, 0.98], regibee: [0.33, 2, 15.6, 1.0], "second-guess": [0.5, 3, 15.2, 0.95], "little-one-percentile": [0.68, 2, 15.6, 1.0], "wonder-lens": [0.865, 3, 15.2, 1.0],
  "mainstream-hipster": [0.095, 8, 8.7, 0.92], dodone: [0.36, 8, 8.7, 0.92], "little-lexicon": [0.9, 8, 8.7, 0.92], triveal: [0.995, 12, 5.5, 0.84], "edm-atlas": [0, 16, 0, 0.86],
};
const TRACK = 12.35, GORGE = 0.957;
const near = (a, b) => Math.abs(((a - b + 1.5) % 1) - 0.5); // distance between two angles, in turns
const ease = (u) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };

/** The outline of sheet `j` at angle `a` (in turns): a wobbly circle, cut back behind each building and let out under it. */
function reach(j, a) {
  const q = a * TAU; let r = REACH[j] * (1 + 0.032 * Math.sin(q * 3 + j * 0.3) + 0.022 * Math.sin(q * 5 - j * 0.42 + 1) + 0.012 * Math.sin(q * 11 + j));
  if (j >= 4) r = Math.min(r, TRACK - 1.25); else r = Math.max(r, TRACK + 1.05);
  for (const [t, L, R, s] of Object.values(AT)) { if (!R) continue; const half = 2.7 * s / (R * TAU), w = 1 - ease((near(a, t) - half) / (half * 0.55)); if (w <= 0) continue; if (j >= L && j < L + 9) r = lerp(r, Math.min(r, R - 1.75 * s), w); if (j < L) r = lerp(r, Math.max(r, R + 2.7 * s), w); }
  // A gorge under the railway bridge.
  if (j > 0 && j < 4) r = lerp(r, 11 + (3 - j) * 0.14, 1 - ease((near(a, GORGE) - 0.032) / 0.012));
  return r;
}
/** The height of the ground at an angle and distance. */
const ground = (a, r) => { for (let j = REACH.length - 1; j >= 0; j--) if (reach(j, a) >= r) return (j + 1) * TH; return 0; };

export default function paperMountain(st) {
  const { scene, k } = st, R = rng(14), hill = new THREE.Group(); scene.add(hill);
  st.backdrop((g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, "#7f9fdc"); gr.addColorStop(0.3, "#b9aee0"); gr.addColorStop(0.55, "#f3b3bd"); gr.addColorStop(0.78, "#ffd3a6"); gr.addColorStop(1, "#ffe9cd"); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    // Sunrise as rings of tissue paper, with cut rays.
    const x = w * 0.76, y = h * 0.4; g.globalAlpha = 0.13; g.fillStyle = "#fff3d8"; for (let i = 0; i < 28; i++) { const a = (i / 28) * TAU; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a - 0.05) * 1900, y + Math.sin(a - 0.05) * 1900); g.lineTo(x + Math.cos(a + 0.05) * 1900, y + Math.sin(a + 0.05) * 1900); g.fill(); }
    [[330, "#ffe3b0", 0.3], [250, "#ffe0a4", 0.42], [180, "#ffe6b4", 0.62], [116, "#fff6dc", 1]].forEach(([r, c, a]) => { g.globalAlpha = a; g.fillStyle = c; g.shadowColor = "rgba(190,90,90,.35)"; g.shadowBlur = 22; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }); g.shadowBlur = 0; g.globalAlpha = 1;
    // Far ranges, one pale sheet behind another.
    [["#d9a9cf", 0.7, 0.1], ["#c39fd3", 0.77, 0.09], ["#a996d2", 0.85, 0.08]].forEach(([c, y0, amp], j) => { g.fillStyle = c; g.shadowColor = "rgba(90,60,130,.3)"; g.shadowBlur = 16; g.beginPath(); g.moveTo(-40, h); const n = 15 + j * 3; for (let i = 0; i <= n; i++) g.lineTo((i / n) * (w + 80) - 40, h * (y0 - (i % 2 ? amp : 0) * (0.55 + 0.45 * Math.sin(i * 2.7 + j * 2)) + 0.02 * Math.sin(i))); g.lineTo(w + 40, h); g.fill(); }); g.shadowBlur = 0;
  }, 1920, 1200);
  st.fill("#dfe0ff", "#e2a6a4", 1.25); st.sun("#ffd0a0", 3.1, [20, 19, 17], 27, [0, 6, 0], { soft: 3.6 }); st.dir("#9fb4ff", 0.8, [-18, 8, 8]); st.dir("#ffc6b0", 0.7, [6, 5, -20]);

  // The sheets themselves, from deep blue at the foot to pink and cream at the top.
  const stops = ["#2f6d8c", "#3f86a3", "#66a4bd", "#97b9d8", "#bdbde4", "#e0bcd8", "#f3c6cd", "#fbdccf", "#fff2e4"], tone = (u) => { const q = clamp(u, 0, 0.999) * (stops.length - 1), i = Math.floor(q); return mix(stops[i], stops[i + 1], q - i); };
  { const b = k.bake(), N = 460; REACH.forEach((_, j) => { const pts = [...Array(N)].map((_, i) => { const a = i / N, r = reach(j, a); return [Math.sin(a * TAU) * r, -Math.cos(a * TAU) * r]; }); const c = tone(j / 15); b.add(geo.card(cut.poly(pts.reverse()), TH - 0.05), mix(c, "#ffffff", 0.72), { y: j * TH, rx: -Math.PI / 2, sy: 1 }, c); }); b.add(geo.cyl(REACH[0] * 0.86, REACH[0] * 0.7, 5, 60, 0), "#255a78", { y: -2.5 }); hill.add(b.group()); }
  const pol = (a, r, y) => ({ x: Math.sin(a * TAU) * r, y: y ?? ground(a, r), z: Math.cos(a * TAU) * r });
  const place = (o, a, r, y, ry = 0, s) => { const p = pol(a, r, y); o.position.set(p.x, p.y, p.z); o.rotation.y = a * TAU + ry; if (s) o.scale.setScalar(s); hill.add(o); return o; };

  for (const a of APPS) {
    const [t, L, r, s] = AT[a.id], M = landmark(k, a); place(M.g, t, r, L * TH, 0, s); M.tick && st.movers.push(M.tick); (M.smoke ?? []).forEach(([x, y, z]) => st.movers.push(smoke(k, M.g, x, y, z, 0.85))); st.spot(a.id, M.g, M.top + 0.2);
    const sg = sign(k, a.name, a.accent, 2.6); if (r) { const g = place(new THREE.Group(), t, r, L * TH); sg.position.set(-0.7, 0, 2.25 * s); g.add(sg); } else { sg.position.set(-1.9, L * TH, 2.5); sg.scale.setScalar(0.85); hill.add(sg); }
  }

  // The railway: rails, sleepers, a bridge over the gorge, a tunnel, and the train.
  const TY = 4 * TH; { const b = k.bake(); for (const d of [-0.32, 0.32]) b.add(geo.ring(TRACK + d, 0.045, 0, 6, 160), "#5d5468", { y: TY + 0.13, rx: Math.PI / 2 }); const n = 150; for (let i = 0; i < n; i++) b.add(geo.box(1.05, 0.07, 0.2, 0.02, 0, 1, 1), i % 2 ? P.woodD : P.wood, { ...pol(i / n, TRACK, TY + 0.05), ry: (i / n) * TAU + Math.PI / 2, rz: 0 });
    // Bridge: a deck on cross-braced posts.
    for (let i = -5; i <= 5; i++) { const a = GORGE + i * 0.0074; for (const d of [-0.55, 0.55]) b.add(geo.cyl(0.07, 0.09, TY - TH, 7, 0), P.log, { ...pol(a, TRACK + d, (TY + TH) / 2) }); }
    b.at({ ...pol(GORGE, TRACK + 0.62, TH), ry: GORGE * TAU }, () => { for (const y of [0.25, 1.35, 2.35]) b.card(cut.rect(5.6, 0.13), P.log, { y }, 0.08); for (let i = -3; i < 2; i++) for (const q of [1, -1]) b.card(cut.rect(0.1, 1.55), P.logD ?? P.woodD, { x: i * 1.06 + 0.53, y: 0.8 + (i % 2 ? 1 : 0) * 1.0, rz: q * 0.8, z: 0.02 }, 0.06); });
    // The frozen waterfall down the back of the gorge.
    b.at({ ...pol(GORGE, 10.75, 0), ry: GORGE * TAU }, () => { [[-1.35, 0.75, "#8fc6e2", 5.2], [-0.72, 0.8, "#bfe2f0", 6.6], [0.02, 1.0, "#9fd2e8", 8], [0.74, 0.78, "#cfeaf5", 7.1], [1.3, 0.6, "#93cae4", 5.6], [-0.36, 0.42, "#ffffff", 7.4], [0.42, 0.36, "#ffffff", 7.8]].forEach(([x, w, c, top], i) => b.card(cut.poly([[-w * 0.55, TH], [w * 0.55, TH], [w * 0.5, (top - 0.35) * TH], [w * 0.3, top * TH], [-w * 0.3, top * TH], [-w * 0.5, (top - 0.35) * TH]]), c, { x, z: 0.4 + (i % 3) * 0.12 + (i > 4 ? 0.3 : 0) }, 0.1, "#ffffff")); b.add(geo.puff(cut.blob(1.9, 0.9, 4, 0.12, 9), 0.1, 0.05), "#ffffff", { y: TH + 0.05, z: 1.4, rx: -Math.PI / 2 }); });
    // The tunnel: a stone arch with a hump of snow.
    const TN = 0.775; b.at({ ...pol(TN, TRACK, TY), ry: TN * TAU + Math.PI / 2 }, () => { const o = cut.hole(cut.poly([[-1.75, -0.4], [1.75, -0.4], [1.72, 1.9], [1.2, 2.75], [0, 3.1], [-1.2, 2.75], [-1.72, 1.9]]), cut.poly([[-0.92, -0.1], [0.92, -0.1], [0.92, 1.35], [0.62, 1.95], [0, 2.2], [-0.62, 1.95], [-0.92, 1.35]])); b.card(o, "#8b87a8", { z: -1.25 }, 2.5, "#a9a4c4"); for (const z of [-1.45, 1.25]) { const f = cut.hole(cut.poly([[-1.95, -0.4], [1.95, -0.4], [1.9, 2], [1.35, 2.95], [0, 3.35], [-1.35, 2.95], [-1.9, 2]]), cut.poly([[-0.92, -0.1], [0.92, -0.1], [0.92, 1.35], [0.62, 1.95], [0, 2.2], [-0.62, 1.95], [-0.92, 1.35]])); b.card(f, "#6f6a92", { z }, 0.22, "#c9c4dd"); } b.add(geo.puff(cut.poly([[-1.8, 0.5], [-1.75, 1.95], [-1.3, 2.75], [0, 3.1], [1.3, 2.75], [1.75, 1.95], [1.8, 0.5], [2.5, 0], [2.35, 1.9], [1.6, 3.2], [0, 3.7], [-1.6, 3.2], [-2.35, 1.9], [-2.5, 0]]), 2.6, 0.12, 0.06), P.snow, { z: -1.3 }); });
    // Two signal lamps and a station platform by the cabin.
    b.at({ ...pol(0.112, TRACK + 1.15, 4 * TH), ry: 0.112 * TAU }, () => { b.add(geo.box(3, 0.24, 0.8, 0.04, 0.01), P.wood, { y: 0.12 }); b.at({ x: 1.2, y: 0.2, s: 0.8 }, () => lamp(b, 2)); b.at({ x: -1.2, y: 0.2, s: 0.8 }, () => lamp(b, 2)); });
    hill.add(b.group()); }
  const wagon = (f) => { const b = k.bake(); f(b); for (const x of [-0.5, 0.5]) for (const z of [-0.36, 0.36]) { b.add(geo.cyl(0.21, 0.21, 0.09, 14, 0), "#2b2b3d", { x, y: 0.2, z, rx: Math.PI / 2 }); b.add(geo.cyl(0.08, 0.08, 0.11, 8, 0), P.gold, { x, y: 0.2, z, rx: Math.PI / 2 }); } const g = b.group(); hill.add(g); return g; };
  const box = (b, c, x, y, w, h, d) => b.add(geo.box(w, h, d, 0.05, 0.01, 1, 3), c, { x, y });
  const train = [
    wagon((b) => { box(b, "#26334a", 0, 0.42, 1.7, 0.2, 0.86); b.add(geo.cyl(0.36, 0.36, 1.1, 20, 0.01), P.red, { x: 0.28, y: 0.88, rz: Math.PI / 2 }); for (const x of [0, 0.5]) b.add(geo.ring(0.365, 0.03, 0, 6, 22), P.gold, { x, y: 0.88, ry: Math.PI / 2 }); box(b, P.red, -0.52, 1.02, 0.66, 1.0, 0.86); b.add(geo.box(0.86, 0.1, 1.04, 0.04, 0), P.snow, { x: -0.52, y: 1.58 }); b.add(geo.cyl(0.17, 0.11, 0.42, 14, 0), "#26334a", { x: 0.62, y: 1.4 }); b.add(geo.ball(0.13, 0, 0, 10, 8), P.gold, { x: 0.2, y: 1.28 }); b.glow(geo.ball(0.12, 0, 0, 10, 8), "#ffe2a0", { x: 0.88, y: 0.94 }, 5); for (const z of [0.44, -0.44]) b.glow(cut.rect(0.34, 0.34, 0.05), "#ffcf80", { x: -0.52, y: 1.2, z, ry: z > 0 ? 0 : Math.PI }, 2.4); b.add(geo.cone(0.4, 0.5, 4, 0), "#26334a", { x: 1.0, y: 0.35, rz: -Math.PI / 2, ry: 0 }); }),
    wagon((b) => { box(b, P.pine, 0, 0.72, 1.5, 0.72, 0.86); [[-0.4, P.gold, P.red], [0.05, P.sky, P.white], [0.45, P.rose, P.gold]].forEach(([x, c, r], i) => { box(b, c, x, 1.24 + (i % 2) * 0.05, 0.4, 0.4, 0.5); b.add(geo.box(0.09, 0.42, 0.52, 0.01, 0, 1, 1), r, { x, y: 1.25 + (i % 2) * 0.05 }); }); }),
    ...["#e6b450", "#5b8fc4"].map((c) => wagon((b) => { box(b, c, 0, 0.86, 1.6, 0.98, 0.86); b.add(geo.box(1.72, 0.12, 1.0, 0.05, 0.01), P.snow, { y: 1.42 }); for (const x of [-0.48, 0, 0.48]) for (const z of [0.44, -0.44]) b.glow(cut.rect(0.3, 0.38, 0.05), "#ffcf80", { x, y: 0.98, z, ry: z > 0 ? 0 : Math.PI }, 2.4); })),
  ];
  const puff = smoke(k, train[0], 0.62, 1.7, 0, 0.8); st.movers.push((t, dt) => { train.forEach((g, i) => { const a = (0.962 + t * 0.0105 - i * 0.0258 + 1) % 1, p = pol(a, TRACK, TY + 0.14); g.position.set(p.x, p.y, p.z); g.rotation.y = a * TAU; }); puff(t, dt); });

  // The cable car, from the right-hand ledge to the top.
  { const A = new THREE.Vector3(...Object.values(pol(0.262, 16.2, 3 * TH + 3.4))), B = new THREE.Vector3(...Object.values(pol(0.262, 2.6, 16 * TH + 2.0))), b = k.bake(), M = A.clone().lerp(B, 0.5); M.y -= 0.7; b.add(geo.tube([A.toArray(), M.toArray(), B.toArray()], 0.03, 30, false, 5), "#4b4662");
    for (const [v, h] of [[A, 3.4], [B, 2]]) { b.add(geo.cyl(0.12, 0.2, h, 8, 0), "#5b5674", { x: v.x, y: v.y - h / 2, z: v.z }); b.add(geo.cyl(0.42, 0.42, 0.1, 20, 0), P.red, { x: v.x, y: v.y, z: v.z }); b.add(geo.cone(0.5, 0.34, 8, 0), P.snow, { x: v.x, y: v.y + 0.28, z: v.z }); } hill.add(b.group());
    const curve = new THREE.CatmullRomCurve3([A, M, B]); ["#c8463d", "#e6b450", "#2b8f8a"].forEach((c, i) => { const q = k.bake(); q.add(geo.cyl(0.025, 0.025, 0.7, 5, 0), "#4b4662", { y: -0.35 }); q.add(geo.box(1.1, 0.95, 0.9, 0.2, 0.01, i, 5), c, { y: -1.15 }); q.add(geo.box(1.2, 0.12, 1.0, 0.05, 0), P.snow, { y: -0.64 }); for (const z of [0.46, -0.46]) q.glow(cut.rect(0.74, 0.4, 0.1), "#ffd28c", { y: -1.02, z, ry: z > 0 ? 0 : Math.PI }, 1.8); const g = q.group(); hill.add(g); st.movers.push((t) => { const u = (t * 0.016 + i / 3) % 1; curve.getPoint(ease(u < 0.5 ? u * 2 : 2 - u * 2) * 0.92 + 0.04, g.position); g.rotation.set(0, 0.25, Math.sin(t * 1.3 + i) * 0.04); }); }); }

  // The frozen pool at the foot of the waterfall, with skaters.
  { const c = pol(GORGE, 15.9, TH), g = new THREE.Group(), b = k.bake(), rx = 3.0, ry = 2.9; g.position.set(c.x, c.y, c.z); g.rotation.y = GORGE * TAU; hill.add(g);
    b.card(cut.hole(cut.blob(rx + 0.42, ry + 0.42, 5, 0.05, 12), cut.blob(rx, ry, 5, 0.05, 12)), "#ffffff", { rx: -Math.PI / 2 }, 0.2, "#cfe0f0"); g.add(b.group());
    const ice = mk(512, 512), q = ice.getContext("2d"), gr = q.createRadialGradient(256, 240, 20, 256, 256, 300); gr.addColorStop(0, "#d5f0f6"); gr.addColorStop(1, "#7dbcd8"); q.fillStyle = gr; q.fillRect(0, 0, 512, 512); q.strokeStyle = "rgba(255,255,255,.75)"; for (let i = 0; i < 38; i++) { q.lineWidth = 0.8 + R() * 1.4; q.beginPath(); q.ellipse(256 + (R() - 0.5) * 120, 256 + (R() - 0.5) * 120, 50 + R() * 150, 50 + R() * 130, R() * 3, R() * 6, R() * 6 + 2); q.stroke(); }
    const sh = new THREE.ShapeGeometry(cut.blob(rx + 0.1, ry + 0.1, 5, 0.05, 12)), p = sh.attributes.position, uv = sh.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 6.6 + 0.5, p.getY(i) / 6.6 + 0.5); const m = k.print(ice, 1, 1, { roughness: 0.35 }); m.geometry = sh; m.rotation.x = -Math.PI / 2; m.position.y = 0.07; m.receiveShadow = true; g.add(m);
    for (let i = 0; i < 5; i++) { const w = person(k, i + 1, i === 4 ? "spin" : "skate", { skates: true, kid: i === 2 }), h = new THREE.Group(); h.add(w.root); h.scale.setScalar(0.92); g.add(h); const sp = (0.32 + i * 0.05) * (i % 2 ? -1 : 1), r = 1.1 + (i % 3) * 0.55; st.movers.push((t) => { if (i === 4) { h.position.set(0, 0.08, 0); w.root.rotation.y = t * 2.5; return; } const a = t * sp + i * 1.6; h.position.set(Math.cos(a) * r, 0.08, Math.sin(a) * r * 0.92); w.face(-Math.sin(a) * sp); w.act("skate", t * 3 + i); }); } }

  // Pines, fences, lamps, people.
  const spots = [], busy = (a, r, m) => Object.values(AT).some(([t, L, q, s]) => q && Math.abs(r - q) < 2.4 * s + m && near(a, t) * TAU * r < 2.5 * s + m && r > q - 1.9) || Object.values(AT).some(([t, , q]) => q && r > q && r < q + 5 && near(a, t) * TAU * r < 2.3);
  for (let i = 0; i < 1500 && spots.length < 210; i++) { const a = R(), r = 2.6 + R() ** 0.7 * 18, y = ground(a, r), s = 0.42 + R() * 0.55; if (Math.abs(r - TRACK) < 1.0 || (r > 10.6 && r < 19.4 && near(a, GORGE) < 0.047) || near(a, 0.775) < 0.045 && Math.abs(r - TRACK) < 2.4 || near(a, 0.112) < 0.035 && Math.abs(r - TRACK) < 2.4 || busy(a, r, 0.5) || r < 3.6 && y > 15 * TH) continue; const e = 0.45 * s + 0.12; if ([[-e, 0], [e, 0], [0, -e], [0, e]].some(([dr, da]) => Math.abs(ground(a + da / (r * TAU), r + dr) - y) > 0.01)) continue; if (spots.some((q) => Math.hypot(q.x - Math.sin(a * TAU) * r, q.z - Math.cos(a * TAU) * r) < 0.62 && Math.abs(q.y - y) < 1)) continue; spots.push({ ...pol(a, r, y), s, v: i, ry: i }); }
  plant(k, hill, spots, pineSet(k, ["#2f6b62", "#2a5d6a", "#3f7f78", "#35708a", "#5a8f8c", "#28566a"], "mountain"));
  const folk = (o, pose, a, r, y, opt = {}, sway = 0) => { const q = person(k, o, pose, opt); place(q.root, a, r, y, 0, 0.95); if (sway) st.movers.push((t) => q.act(sway, t * 2.2 + a * 40)); return q; };
  folk(0, "wave", 0.075, 16.9, 3 * TH, {}, "sway"); folk(3, "stand", 0.082, 16.7, 3 * TH, { kid: true }); folk(1, "carol", 0.118, TRACK + 1.1, 4 * TH + 0.24); folk(4, "wave", 0.105, TRACK + 1.1, 4 * TH + 0.24, {}, "sway"); folk(2, "stand", 0.84, 17.1, 3 * TH, {}, "sway"); folk(5, "wave", 0.13, 10.0, 8 * TH, {}, "sway"); folk(0, "throw", 0.21, 17.0, 3 * TH); folk(3, "wave", 0.15, 17.0, 3 * TH, { kid: true }, "hop"); folk(1, "wave", 0.045, 6.6, 12 * TH, {}, "sway");
  { const b = k.bake(); b.at({ ...pol(0.012, 17.2, 3 * TH), ry: 0.05 }, () => snowman(b, 0.95)); for (const [a, r, y] of [[0.0, 16.9, 3], [0.09, 16.8, 3], [0.82, 16.8, 3], [0.14, 16.6, 3], [0.93, 9.7, 8], [0.055, 9.6, 8]]) b.at({ ...pol(a, r, y * TH), ry: a * TAU, s: 0.85 }, () => lamp(b, 2.3)); for (const [a0, a1, r, y] of [[0.865, 0.93, 10.05, 8], [0.066, 0.13, 10.05, 8]]) { const n = 4; for (let i = 0; i < n; i++) { const p = pol(lerp(a0, a1, i / n), r, y * TH), q = pol(lerp(a0, a1, (i + 1) / n), r, y * TH); b.at({ y: p.y }, () => fence(b, p.x, p.z, q.x, q.z, { h: 0.42 })); } } const s = pol(0.965, 4.6, 16 * TH + 1.4), e = pol(0.262, 2.6, 16 * TH + 1.8); lights(b, [s.x, s.y, s.z], [e.x, e.y, e.z], { n: 12, sag: 0.5 }); hill.add(b.group()); }
  { const s = sledder(k, 2), d = dog(k), g = new THREE.Group(); g.add(s); hill.add(g); place(d, 0.066, 17.1, 3 * TH, 0, 1); st.movers.push((t) => { const u = (t * 0.07) % 1, a = lerp(0.225, 0.29, u), p = pol(a, 17.3, 3 * TH); g.position.set(p.x, p.y + 0.02, p.z); g.rotation.y = a * TAU; g.scale.setScalar(clamp(u * 12, 0, 1) * clamp((1 - u) * 12, 0, 1) + 0.001); }); }
  [[0.24, 0, 8, 8.8, 1.0], [0.6, 2, 8, 8.8, 0.95], [0.76, 4, 8, 8.8, 0.95], [0.5, 3, 12, 5.6, 0.8]].forEach(([a, i, L, r, s]) => { if (L * TH > ground(a, r) + 0.01 || L * TH < ground(a, r) - 0.01) return; place(neighbour(k, i).g, a, r - 0.2, L * TH, 0, s * 0.8); });
  for (const [a, r, y] of [[0.045, 17.4, 4.6], [0.1, 10.4, 9.2], [0.9, 10.4, 9.2]]) { const p = pol(a, r, y); st.point("#ffb067", 16, p.x, p.y, p.z, 7, hill); }

  // Layers of cloud around the foot, and a few adrift on threads.
  [[-21, -3.0, 15, 13, 3.4, 1], [-11, -4.0, 21, 14, 2.9, 4], [8, -4.1, 22, 15, 2.9, 7], [21, -3.0, 15, 14, 3.5, 3], [-30, -1.4, 5, 16, 4, 6], [30, -1.2, 5, 16, 4.2, 9], [-28, 0.4, -14, 22, 6, 2], [27, 0.6, -14, 22, 6.4, 5], [0, -0.5, -22, 26, 6, 8]].forEach(([x, y, z, w, h, s], i) => { const b = k.bake(); cloud(b, w, h, s, i % 2 ? ["#ffffff", "#ffeef0", "#f3d6e4"] : ["#fffaf6", "#ffe6e0", "#e7d2ee"]); const g = k.whiten(b.group()); g.position.set(x, y, z); scene.add(g); st.movers.push((t) => { g.position.x = x + Math.sin(t * 0.12 + i * 1.3) * 0.9; }); });
  [[-15.5, 14.5, 5, 5.2, 1.5, 2], [16.8, 18.6, -5, 5.6, 1.6, 5], [-10, 20, -8, 4.4, 1.3, 3], [21, 10.6, 4, 4.6, 1.4, 6]].forEach(([x, y, z, w, h, s], i) => { const b = k.bake(); cloud(b, w, h, s); b.add(geo.cyl(0.018, 0.018, 24, 4, 0), "#ffffff", { y: 12.8, z: -0.1 }); const g = k.whiten(b.group()); g.position.set(x, y, z); scene.add(g); st.movers.push((t) => { g.position.x = x + Math.sin(t * 0.16 + i * 2) * 1.1; g.rotation.z = Math.sin(t * 0.5 + i) * 0.015; }); });
  st.movers.push(snowfall(k, scene, { n: 420, box: [30, 30, 24], at: [0, -4, 0], size: 0.16, speed: 0.7, opacity: 0.85 }));
  st.movers.push(() => { hill.rotation.y = st.turn.a; });

  const r = st.rig; r.target.set(0, 6.7, 0); r.dist = 71; r.el = 0.33; r.fov = 27; r.sway = [0.08, 0.05]; r.spin = { speed: 0.005, auto: 0.028 }; r.aspect = 1.45; r.narrow = 2.5; r.zoom = [0.5, 1.2]; r.focus = (d) => d - 10;
  st.dark.look({ sky: 0, sharp: 15, fall: 40, blur: 7, exp: 1.1, sat: 1.12, con: 0.26, vig: 0.42, vigCol: "#a183b4", aoRadius: 1.5, aoPower: 1.6, aoTint: "#5a3f78", bloom: 0.5, shadow: [0.012, 0, 0.03], light: [0.012, 0.004, -0.01] });
}
