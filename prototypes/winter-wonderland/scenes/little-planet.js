// Little Planet: a small round world of papier-mâché. The buildings stand all the
// way around its edge, facing you, and dragging rolls it like a wheel. Paper
// clouds, stars and a moon hang around it, and a biplane tows a banner past.

import { P, THREE, TAU, clamp, cut, geo, lerp, mk, rng } from "../kit/craft.js";
import { landmark, neighbour } from "../kit/landmarks.js";
import { cloud, dog, fence, grandTree, lamp, paperStar, person, pineSet, plant, sign, smoke, snowfall, snowman } from "../kit/nature.js";
import { APPS } from "../data.js";

const R0 = 7.6, SLOTS = 12, HAND = '"Caveat Brush", cursive';
/** The order around the rim, clockwise from the top. The big tree takes the free place. */
const RIM = ["triveal", "mainstream-hipster", "dodone", "wonder-lens", "about", "second-guess", "regibee", "little-one-percentile", "edm-atlas", "saturday-boring-cereal", "tree", "little-lexicon"];
const SIZE = { triveal: 0.84, "edm-atlas": 0.92, "second-guess": 0.88 };

export default function littlePlanet(st) {
  const { scene, k } = st, R = rng(31);
  st.backdrop((g, w, h) => {
    // Sheets of blue paper with a round hole in each, palest in the middle.
    const x = w / 2, y = h * 0.5; g.fillStyle = "#2f93ad"; g.fillRect(0, 0, w, h);
    ["#3fa3b8", "#58b6c3", "#79c8cd", "#9fdad7", "#c6ebe1", "#e6f7ea"].forEach((c, i) => { const r = h * (0.98 - i * 0.115); g.save(); g.shadowColor = "rgba(10,60,90,.42)"; g.shadowBlur = 34; g.shadowOffsetY = 8; g.fillStyle = c; g.beginPath(); for (let j = 0; j <= 160; j++) { const a = (j / 160) * TAU, q = r * (1 + 0.022 * Math.sin(a * 7 + i * 1.9) + 0.014 * Math.sin(a * 12 - i)); g[j ? "lineTo" : "moveTo"](x + Math.cos(a) * q * 1.16, y + Math.sin(a) * q); } g.fill(); g.restore(); });
    g.fillStyle = "rgba(255,255,255,.55)"; for (let i = 0; i < 90; i++) { g.beginPath(); g.arc(R() * w, R() * h, 1 + R() * 2.6, 0, TAU); g.fill(); }
  }, 1920, 1200);
  st.fill("#e8fbff", "#7fb0b8", 1.35); st.sun("#ffe2b4", 3.2, [-15, 20, 24], 18, [0, 0, 0], { soft: 3.4 }); st.dir("#8fd0ff", 0.7, [16, -6, 10]); st.dir("#ffd6e2", 0.55, [8, 10, -18]);

  const tilt = new THREE.Group(), world = new THREE.Group(); scene.add(tilt); tilt.add(world);
  const b = k.bake(), bump = (n) => 0.16 * Math.sin(n.x * 5 + 1) * Math.sin(n.y * 4) + 0.1 * Math.sin(n.z * 6 + n.x * 3);
  // The ball itself: snow, lumpy like hand-pressed paper.
  { const g = new THREE.SphereGeometry(R0, 120, 80), p = g.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); v.multiplyScalar(R0 + bump(v) * 0.7); p.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); const m = new THREE.Mesh(g, k.sheet("#fbfaf8", { repeat: 9, bump: 1.6 })); m.castShadow = m.receiveShadow = true; world.add(m); }
  const hgt = (n) => R0 + bump(n) * 0.7, Z = new THREE.Vector3(0, 0, 1), UP = new THREE.Vector3(0, 1, 0);
  /** A direction from the middle: `t` turns clockwise from the top, `z` how far round to the front (0 is the rim, 1 faces you). */
  const at = (t, z) => { const q = Math.sqrt(1 - z * z); return new THREE.Vector3(Math.sin(t * TAU) * q, Math.cos(t * TAU) * q, z); };
  /** A matrix that stands something on the ball: up is away from the middle, and it faces the front. */
  const stand = (n, s = 1, turn = 0, lift = -0.05) => { const f = Z.clone().addScaledVector(n, -n.z); if (f.lengthSq() < 0.02) f.copy(UP).multiplyScalar(-1).addScaledVector(n, n.y); f.normalize(); const x = new THREE.Vector3().crossVectors(n, f); return new THREE.Matrix4().makeBasis(x, n, f).multiply(new THREE.Matrix4().makeRotationY(turn)).scale(new THREE.Vector3(s, s, s)).setPosition(n.clone().multiplyScalar(hgt(n) + lift)); };
  const put = (o, n, s, turn, lift) => { stand(n, s, turn, lift).decompose(o.position, o.quaternion, o.scale); world.add(o); return o; };
  /** A sheet laid over the curve: `r(a)` is its outline as an angle from the middle, in radians. */
  const patch = (n, r, color, lift, rim) => { const x = Math.abs(n.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : UP.clone(); const e1 = x.addScaledVector(n, -x.dot(n)).normalize(), e2 = new THREE.Vector3().crossVectors(n, e1), N = 72, M = 9, v = [], pt = (i, j) => { const a = (i / N) * TAU, q = r(a) * (j / M), d = n.clone().multiplyScalar(Math.cos(q)).addScaledVector(e1, Math.sin(q) * Math.cos(a)).addScaledVector(e2, Math.sin(q) * Math.sin(a)); return d.multiplyScalar(j > M ? R0 - 0.3 : hgt(d) + lift).toArray(); };
    for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const A = pt(i, j), B = pt(i, j + 1), C = pt(i + 1, j + 1), D = pt(i + 1, j); v.push(...A, ...B, ...C); if (j) v.push(...A, ...C, ...D); }
    if (rim) for (let i = 0; i < N; i++) { const A = pt(i, M), D = pt(i + 1, M), low = (p) => { const l = Math.hypot(...p); return p.map((c) => (c / l) * (l - lift - 0.1)); }; v.push(...A, ...low(A), ...low(D), ...A, ...low(D), ...D); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(v), 3)); g.computeVertexNormals(); b.add(g, color); };
  /** A ribbon around the ball at depth `z`: the street in front of the buildings. */
  const band = (z0, z1, color, lift) => { const N = 200, v = [], pt = (i, z) => { const d = at(i / N, z); return d.multiplyScalar(hgt(d) + lift).toArray(); }; for (let i = 0; i < N; i++) { const A = pt(i, z0), B = pt(i, z1), C = pt(i + 1, z1), D = pt(i + 1, z0); v.push(...A, ...B, ...C, ...A, ...C, ...D); } const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(v), 3)); g.computeVertexNormals(); if (g.attributes.normal.getZ(0) < 0) { for (let i = 0; i < v.length; i += 9) for (let j = 0; j < 3; j++) [v[i + 3 + j], v[i + 6 + j]] = [v[i + 6 + j], v[i + 3 + j]]; g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(v), 3)); g.computeVertexNormals(); } b.add(g, color); };
  band(0.462, 0.6, "#c9a987", 0.035); band(0.478, 0.584, "#e0c6a4", 0.06);
  for (let i = 0; i < 84; i++) { const n = at(i / 84, 0.531); b.card(cut.rect(0.26, 0.07, 0.03), "#fffaf0", { m: stand(n, 1, 0, 0.1).multiply(new THREE.Matrix4().makeRotationX(-Math.PI / 2)) }, 0.015); }
  // The front of the ball: a frozen pond, coloured fields, little houses.
  const mid = new THREE.Vector3(0.05, -0.06, 1).normalize(), wob = (r, s, a = 0.09) => (q) => r * (1 + a * Math.sin(q * 3 + s) + a * 0.6 * Math.sin(q * 5 - s * 2)); patch(mid, wob(0.44, 1), "#ffffff", 0.1, true); patch(mid, wob(0.39, 1), "#a8dcec", 0.125); patch(mid, wob(0.27, 2, 0.12), "#c3e9f3", 0.14);
  for (const [t, z, r, c, s] of [[0.13, 0.78, 0.17, "#bfe3d2", 3], [0.47, 0.77, 0.18, "#cfe0f6", 4], [0.71, 0.78, 0.17, "#f3d9e2", 6], [0.9, 0.79, 0.15, "#cfe9df", 2], [0.29, 0.78, 0.14, "#dcd9f5", 8]]) patch(at(t, z), wob(r, s, 0.12), c, 0.03);
  world.add(b.group());

  RIM.forEach((id, i) => {
    const t = i / SLOTS, n = at(t, 0.15);
    if (id === "tree") { const T = grandTree(k, { h: 5.6, r: 1.85, tiers: 7 }); put(T.g, n, 1); st.movers.push((q) => { T.star.rotation.y = q * 0.7; }); return; }
    const a = APPS.find((x) => x.id === id), L = landmark(k, a), s = SIZE[id] ?? 0.94; put(L.g, n, s); L.tick && st.movers.push(L.tick); (L.smoke ?? []).forEach(([x, y, z]) => st.movers.push(smoke(k, L.g, x, y, z, 0.85))); st.spot(id, L.g, L.top + 0.2, { lift: 0.35 });
    const sg = sign(k, a.name, a.accent, 2.3); put(sg, at(t + (i % 2 ? 0.004 : -0.004), 0.415), 0.92);
  });
  // Between and behind the buildings.
  const spots = []; for (let i = 0; i < SLOTS; i++) { const t = (i + 0.5) / SLOTS; for (const [d, z, s] of [[-0.012, 0.04, 0.95], [0.012, -0.1, 1.2], [-0.004, -0.28, 1.35], [0.0, 0.3, 0.5]]) spots.push({ m: stand(at(t + d + (R() - 0.5) * 0.008, z), s * (0.85 + R() * 0.35), R() * 6), v: spots.length }); }
  for (let i = 0; i < 120 && spots.length < 120; i++) { const t = R(), z = 0.64 + R() * 0.24, n = at(t, z); if (n.angleTo(mid) < 0.53) continue; if ([0.08, 0.24, 0.42, 0.58, 0.79, 0.95].some((q) => Math.abs(((t - q + 1.5) % 1) - 0.5) < 0.05) && z < 0.84) continue; spots.push({ m: stand(n, 0.4 + R() * 0.32, R() * 6), v: i }); }
  plant(k, world, spots, pineSet(k, ["#2f7a62", "#2a6a5c", "#4a9176", "#35806e", "#6aa587", "#256055"], "planet"));
  [[0.08, 0], [0.24, 1], [0.42, 2], [0.58, 3], [0.79, 4], [0.95, 5]].forEach(([t, i]) => put(neighbour(k, i).g, at(t, 0.735), 0.5));
  { const q = k.bake(); for (let i = 0; i < SLOTS; i++) q.at({ m: stand(at((i + 0.5) / SLOTS, 0.44), 0.82) }, () => lamp(q, 2.2)); q.at({ m: stand(at(0.335, 0.4), 0.8) }, () => snowman(q, 1)); for (const [t, z] of [[0.17, 0.655], [0.67, 0.655], [0.5, 0.66]]) q.at({ m: stand(at(t, z), 0.8) }, () => fence(q, -1.1, 0, 1.1, 0, { h: 0.5 })); world.add(q.group()); }
  // People on the street, skaters on the pond.
  for (let i = 0; i < 9; i++) { const q = person(k, i, "walk", { kid: i % 4 === 2 }), h = new THREE.Group(); h.add(q.root); world.add(h); const sp = (0.0042 + (i % 3) * 0.0011) * (i % 2 ? 1 : -1), z = i % 2 ? 0.505 : 0.555; st.movers.push((t) => { stand(at((i / 9 + t * sp + 10) % 1, z), 0.95, 0, 0.03).decompose(h.position, h.quaternion, h.scale); q.face(sp); q.act("walk", t * 6 + i); }); }
  { const d = dog(k), h = new THREE.Group(); h.add(d); world.add(h); st.movers.push((t) => { stand(at((1 / 9 + t * 0.0053 + 0.028) % 1, 0.505), 1, 0, 0.05).decompose(h.position, h.quaternion, h.scale); d.position.y = Math.abs(Math.sin(t * 11)) * 0.07; }); }
  for (let i = 0; i < 5; i++) { const q = person(k, i + 2, i === 4 ? "spin" : "skate", { skates: true, kid: i === 1 }), h = new THREE.Group(); h.add(q.root); world.add(h); const sp = (0.3 + i * 0.05) * (i % 2 ? -1 : 1), r = 0.14 + (i % 3) * 0.07; st.movers.push((t) => { const a = t * sp + i * 1.4, n = mid.clone(); if (i !== 4) { n.x += Math.cos(a) * r; n.y += Math.sin(a) * r * 0.9; n.normalize(); }
      // Skaters lie almost flat to us, so lean them up to be seen.
      h.position.copy(n).multiplyScalar(hgt(n) + 0.16); h.quaternion.setFromAxisAngle(new THREE.Vector3(1, 0, 0), 0.5); h.scale.setScalar(0.85); if (i === 4) q.root.rotation.y = t * 2.5; else { q.face(-Math.sin(a) * sp); q.act("skate", t * 3 + i); } }); }
  for (const t of [0.04, 0.29, 0.54, 0.79]) { const p = at(t, 0.5).multiplyScalar(R0 + 1.8); st.point("#ffb566", 9, p.x, p.y, p.z, 6, world); }

  // The sky: a moon, clouds and stars on strings.
  const hang = (g, x, y, z, i, sway = 0.03) => { const p = new THREE.Group(); p.position.set(x, 26, z); g.position.y = y - 26; p.add(g); const s = k.bake(); s.add(geo.cyl(0.014, 0.014, 26 - y, 4, 0), "#ffffff", { y: (y - 26) / 2 }); p.add(s.group()); scene.add(p); st.movers.push((t) => { p.rotation.z = Math.sin(t * 0.45 + i * 1.7) * sway * 0.5; g.rotation.y = Math.sin(t * 0.32 + i) * 0.35; }); return p; };
  { const q = k.bake(), s = new THREE.Shape(); s.absarc(0, 0, 2.1, 0.55, TAU - 0.55, false); s.absarc(1.05, 0, 1.5, TAU - 0.95, 0.95, true); s.fine = 48; q.card(s, "#ffe3a0", { z: -0.18 }, 0.36, "#fff6da"); for (const [x, y, r] of [[-1.5, 0.5, 0.22], [-1.2, -0.8, 0.3], [-0.6, 1.45, 0.17]]) q.card(cut.circle(r), "#f3cf80", { x, y, z: 0.18 }, 0.04); const g = q.group(); hang(g, -16.6, 9.4, -3, 1, 0.02); }
  [[-18.4, 1.6, -5, 5.4, 1.7, 2], [-13.6, -8.4, 2, 4.6, 1.5, 5], [16.4, 9.6, -4, 5.8, 1.8, 3], [18.8, 0.4, -6, 5, 1.6, 7], [14.6, -7.6, 1, 4.8, 1.5, 4], [-7.5, 14.4, -8, 4.4, 1.3, 8], [23.5, 6, -9, 5, 1.6, 6], [-24.4, 7, -9, 5.2, 1.7, 1]].forEach(([x, y, z, w, h, s], i) => { const q = k.bake(); cloud(q, w, h, s, ["#ffffff", "#f1fbff", "#d9eef6"]); hang(k.whiten(q.group()), x, y, z, i, 0.025); });
  [[-12.2, 7.6, 1.0], [-20.6, 5.2, 0.8], [11.6, 13.2, 1.0], [20.6, 11.8, 0.85], [13.3, 4.6, 0.7], [-14.6, -3.2, 0.75], [20.2, -4.2, 0.9], [-20.8, -5.8, 0.9], [6.9, 14.6, 0.7]].forEach(([x, y, s], i) => { const f = paperStar(k, s); hang(f, x, y, -1 - (i % 3) * 1.6, i + 3, 0.04); });

  // A biplane towing a banner.
  { const q = k.bake(); q.add(geo.cyl(0.42, 0.2, 2.5, 18, 0.01), P.red, { rz: -Math.PI / 2 + Math.PI }); q.add(geo.cyl(0.45, 0.45, 0.36, 18, 0), P.gold, { x: 1.28, rz: Math.PI / 2 }); for (const y of [-0.28, 0.66]) q.add(geo.box(0.8, 0.09, 3.6, 0.04, 0), P.white, { x: 0.42, y }); for (const z of [-1.3, 1.3]) for (const x of [0.16, 0.68]) q.add(geo.cyl(0.03, 0.03, 0.92, 5, 0), P.wood, { x, y: 0.19, z }); q.add(geo.box(0.5, 0.07, 1.3, 0.03, 0), P.white, { x: -1.15, y: 0.1 }); q.card(cut.poly([[-0.3, 0], [0.32, 0], [0.02, 0.72], [-0.34, 0.72]]), P.red, { x: -1.1, y: 0.1, z: -0.03 }, 0.06); for (const z of [-0.45, 0.45]) q.add(geo.cyl(0.2, 0.2, 0.1, 14, 0), "#2b2b3d", { x: 0.55, y: -0.72, z, rx: Math.PI / 2 }); q.add(geo.ball(0.24, 0, 0, 12, 10), "#e9b48c", { x: -0.12, y: 0.52 }); q.add(geo.dome(0.26, 0, 0, 14, 6), P.choc, { x: -0.12, y: 0.55 }); q.add(geo.tube([[-0.3, 0.42, 0], [-0.8, 0.5, 0.1], [-1.2, 0.36, 0]], 0.05, 10, false, 5), P.gold);
    const plane = q.group(), prop = k.bake(); prop.card(cut.rect(0.16, 1.7, 0.07), P.wood, { z: -0.03 }, 0.06); prop.add(geo.ball(0.12, 0, 0, 10, 8), P.ink); const pr = prop.group(); pr.rotation.y = Math.PI / 2; pr.position.x = 1.52; const spin = new THREE.Group(); spin.add(pr); plane.add(spin);
    const c = mk(1000, 170), g = c.getContext("2d"); g.fillStyle = "#fbf6ea"; g.beginPath(); g.moveTo(0, 8); g.lineTo(1000, 8); g.lineTo(1000, 162); g.lineTo(0, 162); g.lineTo(52, 85); g.fill(); g.strokeStyle = "#c8463d"; g.lineWidth = 7; g.strokeRect(74, 24, 908, 122); g.fillStyle = "#2a2230"; g.font = `400 78px ${HAND}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("Winter Village, by Brian Wong", 528, 90);
    const seg = 40, W = 8.4, H = 1.42, bg = new THREE.PlaneGeometry(W, H, seg, 1), bm = new THREE.MeshStandardMaterial({ map: k.tex(c), roughness: 0.95, side: THREE.DoubleSide, transparent: true, alphaTest: 0.5, emissive: "#ffffff", emissiveIntensity: 0.12 }), ban = new THREE.Mesh(bg, bm); ban.castShadow = true; const rope = k.bake(); rope.add(geo.tube([[0, 0.1, 0], [-0.5, 0.0, 0], [-1.1, 0, 0]], 0.02, 8, false, 4), "#ffffff"); const rg = rope.group(); rg.position.x = -1.3; const all = new THREE.Group(); all.add(plane, rg, ban); scene.add(all); all.scale.setScalar(0.92); const base = bg.attributes.position.clone();
    st.movers.push((t) => { spin.rotation.x = t * 24; const L = 66, u = ((t * 1.35 + 44) % L) - L / 2, y = 12.2 - 0.0062 * u * u + Math.sin(t * 0.8) * 0.25; all.position.set(u, y, 5.4); all.rotation.z = -0.0124 * u * 0.9 + Math.sin(t * 0.8 + 1) * 0.02; ban.position.x = -2.3 - W / 2; const p = bg.attributes.position; for (let i = 0; i < p.count; i++) { const x = base.getX(i), d = (W / 2 - x) / W; p.setZ(i, Math.sin(x * 1.5 + t * 3.4) * 0.22 * d); p.setY(i, base.getY(i) + Math.sin(x * 1.1 + t * 2.6) * 0.14 * d); } p.needsUpdate = true; bg.computeVertexNormals(); }); }
  st.movers.push(snowfall(k, scene, { n: 460, box: [28, 34, 12], at: [0, -17, 2], size: 0.15, speed: 0.75, opacity: 0.9 }));

  // Dragging rolls the ball around its middle, from wherever you grab it.
  const roll = { a: 0, v: 0 }; st.onDrag = (dx, dy) => { const x = st.ptr.x * st.w * 0.5, y = st.ptr.y * st.h * 0.5, r2 = Math.max(9000, x * x + y * y), d = clamp((x * dy - y * dx) / r2, -0.3, 0.3); roll.a -= d; roll.v = clamp(lerp(roll.v, -d * 60, 0.4), -1.6, 1.6); };
  st.movers.push((t, dt) => { if (!st.dragging?.()) { roll.a += roll.v * dt; roll.v *= Math.exp(-dt * 1.6); if (!st.hover && !st.held && dt) roll.a += 0.035 * dt; } world.rotation.z = roll.a; tilt.rotation.x = 0.2 + st.turn.b * 0.35; tilt.position.y = Math.sin(t * 0.5) * 0.12; }); st.roll = roll;

  const r = st.rig; r.target.set(0, 0.3, 0); r.dist = 62; r.el = 0.02; r.fov = 26.5; r.sway = [0.16, 0.09]; r.spin = { speed: 0.004, auto: 0, lean: [-1.1, 1.6] }; r.aspect = 1.12; r.narrow = 2; r.zoom = [0.5, 1.2]; r.focus = (d) => d - 6;
  st.dark.look({ sky: 0, sharp: 11, fall: 30, blur: 7, exp: 1.08, sat: 1.12, con: 0.26, vig: 0.4, vigCol: "#4f93a8", aoRadius: 1.2, aoPower: 1.5, aoTint: "#3f5a86", bloom: 0.45, shadow: [0, 0.006, 0.02], light: [0.012, 0.004, -0.008] });
}
