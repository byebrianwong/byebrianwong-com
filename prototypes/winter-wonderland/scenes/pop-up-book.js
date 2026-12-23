// Pop-Up Book: the village folds up out of an open storybook on Brian's desk.
// The pages carry the site's words, a cutting mat and paper scraps lie around
// it, and pulling the tab closes the book and opens it again.

import { P, THREE, TAU, clamp, cut, geo, lerp, mk, rng } from "../kit/craft.js";
import { landmark } from "../kit/landmarks.js";
import { cloud, dog, gift, grandTree, lamp, person, pineOutline, pineSet, plant, sign, smoke, snowman } from "../kit/nature.js";
import { APPS } from "../data.js";

const W = 16.6, D = 23.4, STACK = 1.15; // one page's width and depth, and how thick the pages are
const HAND = '"Caveat Brush", cursive', BODY = '"Inter Tight", system-ui, sans-serif', DISPLAY = '"Bricolage Grotesque", system-ui, sans-serif';

/** Where each building stands on the spread: [x, z, turn, scale]. */
const AT = {
  "little-lexicon": [-13.7, -6.8, 0.16, 1.0], "edm-atlas": [-8.0, -7.3, 0.08, 1.05], triveal: [-3.1, -7.6, 0.04, 1.02], "mainstream-hipster": [4.7, -7.4, -0.04, 1.02], dodone: [10.9, -7.0, -0.14, 1.02],
  regibee: [-11.0, -0.9, 0.2, 0.98], "saturday-boring-cereal": [-5.6, -1.0, 0.1, 0.94], "wonder-lens": [7.9, -1.3, -0.12, 1.02], "second-guess": [13.4, -0.6, -0.22, 0.9],
  "little-one-percentile": [-12.9, 5.4, 0.22, 0.98], about: [8.7, 5.6, -0.16, 1.02],
};
/** How far each name sign stands to the side of its building, so nothing in front hides it. */
const SIGN = { "little-lexicon": -1.2, "edm-atlas": -0.2, triveal: 0.5, "mainstream-hipster": -0.8, dodone: -0.5, regibee: 0.7, "saturday-boring-cereal": -0.2, "wonder-lens": -1.3, "second-guess": 0.8, "little-one-percentile": -0.6, about: -1.3 };
const pageY = (x) => { const a = Math.abs(x); return 0.5 + 0.07 * Math.exp(-(((a - 2.1) / 1.3) ** 2)) - 0.95 * Math.exp(-a / 0.5); };

/** The printed spread: watercolour snow, a dotted path, a border, and the site's words along the bottom. */
function spread() {
  const S = 74, w = W * 2 * S, h = D * S, c = mk(w, h), g = c.getContext("2d"), R = rng(12), X = (x) => (x + W) * S, Z = (z) => (z + D / 2) * S;
  g.fillStyle = "#f8f5ec"; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 90; i++) { const x = R() * w, y = R() * h * 0.82, r = 80 + R() * 260, gr = g.createRadialGradient(x, y, 0, x, y, r); const q = i % 3 ? "196,214,238" : "222,208,232"; gr.addColorStop(0, `rgba(${q},.17)`); gr.addColorStop(1, `rgba(${q},0)`); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); }
  g.strokeStyle = "#b7323a"; g.lineWidth = 5; for (const s of [-1, 1]) { const x0 = s < 0 ? X(-W + 0.55) : X(0.75); g.strokeRect(x0, Z(-D / 2 + 0.55), (W - 1.3) * S, (D - 1.1) * S); g.lineWidth = 1.6; g.strokeRect(x0 + 12, Z(-D / 2 + 0.55) + 12, (W - 1.3) * S - 24, (D - 1.1) * S - 24); g.lineWidth = 5; }
  g.setLineDash([4, 22]); g.lineCap = "round"; g.lineWidth = 11; g.strokeStyle = "#9db1cc"; g.beginPath(); g.moveTo(X(-10), Z(8)); g.bezierCurveTo(X(-5), Z(6), X(-13), Z(3), X(-9), Z(2.2)); g.bezierCurveTo(X(-4), Z(1), X(-10), Z(-3.4), X(-4), Z(-3.2)); g.bezierCurveTo(X(2), Z(-3), X(5), Z(-4), X(9), Z(-3)); g.bezierCurveTo(X(13), Z(-1.8), X(5), Z(2), X(10), Z(2.4)); g.bezierCurveTo(X(14), Z(3), X(12), Z(6), X(10), Z(8)); g.stroke(); g.setLineDash([]);
  g.fillStyle = "#c9d6e8"; for (let i = 0; i < 70; i++) { const x = R() * w, y = Z(-9) + R() * h * 0.72, s = 6 + R() * 7; for (let j = 0; j < 6; j++) { g.save(); g.translate(x, y); g.rotate((j * TAU) / 6); g.fillRect(-1.3, 0, 2.6, s); g.restore(); } }
  g.textBaseline = "alphabetic"; g.fillStyle = "#2a2230";
  // Left page: the title. Right page: what this place is.
  g.textAlign = "left"; g.font = `800 ${1.42 * S}px ${DISPLAY}`; g.fillText("Winter Village", X(-W + 1.35), Z(10.35)); g.font = `600 ${0.38 * S}px ${BODY}`; g.fillStyle = "#8a5a3b"; g.fillText("A pop-up book by Brian Wong", X(-W + 1.42), Z(8.85));
  g.fillStyle = "#b7323a"; g.font = `400 ${1.9 * S}px ${HAND}`; g.fillText("E", X(4.4), Z(10.4)); g.fillStyle = "#3a3142"; g.font = `500 ${0.55 * S}px ${BODY}`;
  ["very building here is an app or game", "I made. Look around, then step inside."].forEach((t, i) => g.fillText(t, X(5.32), Z(9.65 + i * 0.75)));
  const gr = g.createLinearGradient(X(-2.6), 0, X(2.6), 0); gr.addColorStop(0, "rgba(90,70,100,0)"); gr.addColorStop(0.47, "rgba(90,70,100,.2)"); gr.addColorStop(0.5, "rgba(50,35,60,.5)"); gr.addColorStop(0.53, "rgba(90,70,100,.2)"); gr.addColorStop(1, "rgba(90,70,100,0)"); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  return c;
}
function cover() {
  const c = mk(1000, 1296), g = c.getContext("2d"); g.fillStyle = "#a92f38"; g.fillRect(0, 0, 1000, 1296); g.strokeStyle = "#ecc36a"; g.lineWidth = 9; g.strokeRect(50, 50, 900, 1196); g.lineWidth = 3; g.strokeRect(70, 70, 860, 1156);
  g.fillStyle = "#ecc36a"; g.textAlign = "center"; g.font = `800 150px ${DISPLAY}`; g.fillText("Winter", 500, 900); g.fillText("Village", 500, 1040); g.font = `400 62px ${HAND}`; g.fillText("a pop-up book by Brian Wong", 500, 1140);
  const pine = (x, y, s) => { g.beginPath(); for (let i = 0; i < 4; i++) { const w = s * (0.35 + i * 0.22), yy = y - s * 2.1 + i * s * 0.52; g.moveTo(x, yy - s * 0.4); g.lineTo(x + w, yy + s * 0.52); g.lineTo(x - w, yy + s * 0.52); } g.fill(); g.fillRect(x - s * 0.09, y, s * 0.18, s * 0.3); };
  pine(500, 640, 200); pine(250, 680, 110); pine(750, 680, 110); for (const [x, y] of [[180, 220], [820, 260], [300, 370], [700, 150], [140, 480], [870, 470]]) for (let j = 0; j < 3; j++) { g.save(); g.translate(x, y); g.rotate((j * Math.PI) / 3); g.fillRect(-3, -30, 6, 60); g.restore(); }
  return c;
}

export default function popUpBook(st) {
  const { scene, k } = st, R = rng(3);
  st.backdrop((g, w, h) => { g.fillStyle = "#16403f"; g.fillRect(0, 0, w, h); });
  st.fill("#e6ebff", "#c9b0a0", 1.35); st.dir("#c4d2ff", 0.5, [18, 12, 6]); st.dir("#fff0e0", 1.0, [2, 10, 24]);
  st.sun("#ffd9a8", 3.5, [-20, 25, 9], 30, [0, 0, 0], { soft: 4 });

  // The desk: a cutting mat, marked out in a grid.
  const mat = mk(1600, 1600), m = mat.getContext("2d"); m.fillStyle = "#1f5f5a"; m.fillRect(0, 0, 1600, 1600); for (let i = 0; i <= 40; i++) { m.strokeStyle = i % 5 ? "rgba(214,240,226,.10)" : "rgba(214,240,226,.34)"; m.lineWidth = i % 5 ? 2 : 3; m.beginPath(); m.moveTo(i * 40, 0); m.lineTo(i * 40, 1600); m.moveTo(0, i * 40); m.lineTo(1600, i * 40); m.stroke(); }
  const mt = k.tex(mat, { repeat: true }); mt.repeat.set(2.2, 2.2); const desk = new THREE.Mesh(new THREE.PlaneGeometry(150, 150).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: mt, roughness: 0.85 })); desk.position.y = -STACK - 0.42; desk.receiveShadow = true; scene.add(desk);
  const floor = -STACK - 0.42;

  // The book: two halves that meet at the spine. The right half swings over to close it.
  const print = k.tex(spread()), left = new THREE.Group(), right = new THREE.Group(); scene.add(left, right);
  [[left, -1], [right, 1]].forEach(([g, s]) => {
    const b = k.bake(); b.add(geo.box(W + 0.75, 0.26, D + 1.1, 0.1, 0.01, 1, 6), "#a92f38", { x: s * (W + 0.75) / 2, y: -STACK - 0.24 });
    // The stack of pages, sheet by sheet, following the curve into the spine.
    const N = 9, top = (x, i) => lerp(-STACK, pageY(x) - 0.5, i / N), xs = [...Array(30)].map((_, i) => s * W * (i / 29) ** 1.8);
    for (let i = 0; i < N; i++) { const up = xs.map((x) => [x, top(x, i + 1) - 0.012]), dn = xs.map((x) => [x, top(x, i) + 0.012]).reverse(), pts = [...up, ...dn]; b.card(cut.poly(s > 0 ? pts : pts.reverse()), i % 2 ? "#eadfc9" : "#fdf9f0", { x: s * (i % 2) * 0.04, z: -D / 2 + 0.02 * (i % 3) }, D - 0.04 * (i % 3), i % 2 ? "#eadfc9" : "#fdf9f0"); } g.add(b.group());
    const pg = new THREE.PlaneGeometry(W, D, 110, 1).rotateX(-Math.PI / 2), p = pg.attributes.position, uv = pg.attributes.uv; for (let i = 0; i < p.count; i++) { const x = p.getX(i) + (s * W) / 2; p.setXYZ(i, x, pageY(x) - 0.5, p.getZ(i)); uv.setXY(i, x / (2 * W) + 0.5, 0.5 - p.getZ(i) / D); } pg.computeVertexNormals();
    const page = new THREE.Mesh(pg, new THREE.MeshStandardMaterial({ map: print, roughness: 0.95, bumpMap: k.paper.bumpMap, bumpScale: 0.6 })); page.position.y = 0.015; page.receiveShadow = page.castShadow = true; g.add(page);
  });
  const front = k.print(cover(), W + 0.5, D + 0.9); front.position.set((W + 0.75) / 2, -STACK - 0.385, 0); front.matrixAutoUpdate = false; front.matrix.makeBasis(new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 0, -1), new THREE.Vector3(0, -1, 0)).setPosition((W + 0.75) / 2, -STACK - 0.385, 0); right.add(front);
  { const b = k.bake(); b.add(geo.box(1.5, 0.24, D + 1.1, 0.1, 0.01), "#8f2630", { y: -STACK - 0.26 }); b.card(cut.poly([[-0.24, 0], [0.24, 0], [0.24, 4.4], [0, 4.1], [-0.24, 4.4]]), P.gold, { x: 1.1, y: 0.12, z: D / 2 - 0.5, rx: Math.PI / 2 + 0.34 }, 0.03); left.add(b.group()); }

  // Everything that pops up. Each piece hinges at its foot and rises in turn.
  const pops = []; const pop = (g, x, z, delay, y = pageY(x) - 0.5) => { const h = new THREE.Group(); h.position.set(x, y, z); h.add(g); scene.add(h); pops.push({ h, delay }); return h; };
  const tab = k.bake();
  APPS.forEach((a) => {
    const [x, z, ry, s] = AT[a.id], L = landmark(k, a), g = new THREE.Group(); L.g.rotation.y = ry; L.g.scale.setScalar(s); g.add(L.g); const sg = sign(k, a.name, a.accent, 2.7); sg.position.set(SIGN[a.id], 0, 2.55); g.add(sg);
    pop(g, x, z, 0.34 + (z + 7) * 0.026 + Math.abs(x) * 0.006); L.tick && st.movers.push(L.tick); (L.smoke ?? []).forEach(([sx, sy, sz]) => st.movers.push(smoke(k, L.g, sx, sy, sz, 0.9))); st.spot(a.id, L.g, L.top + 0.2);
    // The glue tab each building folds up from.
    b2(tab, x, pageY(x) - 0.49, z, L.w * s + 0.9, 3.6 * s, ry);
  });
  function b2(b, x, y, z, w, d, ry) { b.card(cut.poly([[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]]), "#ffffff", { x, y, z, ry: 0, rx: -Math.PI / 2, rz: ry }, 0.03, "#dfe4ee"); }
  const tabs = tab.group(); scene.add(tabs);
  const tree = grandTree(k, { h: 6.6, r: 2.3 }); pop(tree.g, 0.35, -3.1, 0.52, 0.02); st.movers.push((t) => { tree.star.rotation.y = t * 0.8; });

  // Mountains and pines on V-folds across the back.
  const range = (z, h, col, cap, seed, d) => { for (const s of [-1, 1]) { const b = k.bake(), r = rng(seed + s), n = 4, pk = [...Array(n)].map((_, i) => [s * ((i + 0.5 + (r() - 0.5) * 0.4) * (W / n)), h * (0.6 + r() * 0.5) * (1.15 - 0.16 * i)]); const pts = [[0, 0], [0, h * 0.62]]; pk.forEach(([x, y], i) => { pts.push([x, y]); if (i < n - 1) pts.push([(x + pk[i + 1][0]) / 2, Math.min(y, pk[i + 1][1]) * 0.55]); }); pts.push([s * (W - 0.2), h * 0.3], [s * (W - 0.2), 0]); b.card(cut.poly(s > 0 ? pts : pts.slice().reverse()), col, {}, 0.09, "#ffffff"); pk.forEach(([x, y]) => { const q = y * 0.34, w = q * 0.95; b.card(cut.poly([[x, y + 0.03], [x + w * 0.62, y - q * 0.75], [x + w * 0.3, y - q * 0.62], [x + w * 0.08, y - q], [x - w * 0.2, y - q * 0.66], [x - w * 0.55, y - q * 0.82]]), cap, { z: 0.09 }, 0.05); }); const g = b.group(); g.rotation.y = -s * 0.07; pop(g, 0, z, d); } };
  range(-11.1, 8.4, "#8fa3cf", "#f7f8fd", 5, 0.3); range(-10.5, 5.9, "#6f8fbd", "#f2f5fc", 12, 0.36);
  for (const [s, z, n, h] of [[-1, -9.9, 9, 3], [1, -9.9, 9, 3]]) { const b = k.bake(); for (let i = 0; i < n; i++) { const hh = h * (0.75 + R() * 0.5), x = s * (0.9 + i * 1.72); b.card(pineOutline(hh * 0.62, hh, 4, 0.05), P.white, { x, z: -0.03 }, 0.05); b.card(pineOutline(hh * 0.62, hh, 4), [P.pine, "#24574a", "#3f7d5c"][i % 3], { x, z: 0.02 }, 0.06); } pop(b.group(), 0, z, 0.42); }
  // Clouds and a sun on card springs.
  [[-9.8, 8.2, -10.7, 3.4, 2], [7.4, 9, -10.8, 3.9, 5], [13.8, 6.9, -10.2, 2.9, 8]].forEach(([x, y, z, w, s]) => { const b = k.bake(); cloud(b, w, 1.05, s); b.card(cut.rect(0.12, y), "#ffffff", { y: -y / 2, z: -0.35 }, 0.03); const g = k.whiten(b.group()); g.position.y = y; const o = new THREE.Group(); o.add(g); pop(o, x, z, 0.6); st.movers.push((t) => { g.rotation.z = Math.sin(t * 0.7 + s) * 0.03; g.position.x = Math.sin(t * 0.4 + s) * 0.18; }); });
  { const b = k.bake(); for (let i = 0; i < 16; i++) b.card(cut.poly([[-0.13, 1.28], [0.13, 1.28], [0, 1.95]]), P.gold, { rz: (i * TAU) / 16, z: -0.04 }, 0.05); b.card(cut.circle(1.16), P.white, { z: -0.05 }, 0.05); b.card(cut.circle(1.06), "#f5c45f", {}, 0.08); b.card(cut.rect(0.14, 9), "#ffffff", { y: -4.5, z: -0.1 }, 0.03); const g = b.group(); g.position.y = 9; const o = new THREE.Group(); o.add(g); pop(o, -1.2, -11.3, 0.66); st.movers.push((t) => { g.children[0].rotation.z = Math.sin(t * 0.5) * 0.05; }); }

  // The pond: a hole cut in the page, with skaters.
  const pond = [0, 3.9], pb = k.bake(); { const o = cut.blob(4.5, 2.75, 6, 0.06, 12); pb.card(cut.hole(cut.blob(4.9, 3.1, 6, 0.06, 12), o), P.white, { x: 0, y: 0.07, z: pond[1], rx: -Math.PI / 2 }, 0.17, "#dbe5f2"); }
  const ice = mk(512, 320), ig = ice.getContext("2d"), gr = ig.createRadialGradient(256, 150, 20, 256, 160, 300); gr.addColorStop(0, "#d8eef5"); gr.addColorStop(1, "#8fc0da"); ig.fillStyle = gr; ig.fillRect(0, 0, 512, 320); ig.strokeStyle = "rgba(255,255,255,.7)"; for (let i = 0; i < 40; i++) { ig.lineWidth = 0.7 + R(); ig.beginPath(); ig.ellipse(256 + (R() - 0.5) * 90, 160 + (R() - 0.5) * 60, 60 + R() * 150, 40 + R() * 80, R() * 3, R() * 6, R() * 6 + 2); ig.stroke(); }
  const im = k.print(ice, 9.8, 6.2, { roughness: 0.35 }); im.rotation.x = -Math.PI / 2; im.position.set(0, 0.13, pond[1]); const pg = new THREE.Group(); pg.add(pb.group(), im); scene.add(pg);
  // The ice is only drawn inside the hole: cut the print to the same outline.
  { const g = new THREE.ShapeGeometry(cut.blob(4.62, 2.86, 6, 0.06, 12)), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 9.8 + 0.5, p.getY(i) / 6.2 + 0.5); im.geometry = g; }
  const folk = []; for (let i = 0; i < 6; i++) { const q = person(k, i, i === 5 ? "spin" : "skate", { skates: true, kid: i % 3 === 2 }); folk.push(q.root); const r = 0.45 + (i % 3) * 0.2, sp = (0.28 + (i % 2) * 0.12) * (i % 2 ? -1 : 1); pop(q.root, 0, 0, 0.62 + i * 0.02, 0.12); const h = q.root.parent; st.movers.push((t) => { const a = t * sp + i * 1.05; if (i === 5) { h.position.set(0.3, 0.14, pond[1] + 0.1); q.root.rotation.y = t * 2.6; } else { h.position.set(Math.cos(a) * 4.1 * r, 0.14, pond[1] + Math.sin(a) * 2.35 * r); q.face(-Math.sin(a) * sp); q.act("skate", t * 3 + i); } }); }
  const put = (g, x, z, d = 0.6) => pop(g, x, z, d); const prop = (f, x, z, ry = 0) => { const b = k.bake(); b.at({ ry }, () => f(b)); put(b.group(), x, z); };
  prop((b) => snowman(b, 1.05), -6.1, 5.0, 0.2); prop((b) => lamp(b, 2.4), -3.3, 0.9); prop((b) => lamp(b, 2.4), 4.3, 0.4); prop((b) => lamp(b, 2.4), 12.6, 6.4); prop((b) => { gift(b, 0.8, 0.6, 0.7, P.red, P.gold); b.at({ x: 0.9, z: 0.2, ry: 0.4 }, () => gift(b, 0.55, 0.75, 0.55, P.sky, P.white)); }, 1.5, -0.9);
  { const w1 = person(k, 1, "walk"), d1 = dog(k), w2 = person(k, 3, "walk", { kid: true }); put(w1.root, 0, 0); put(d1, 0, 0); put(w2.root, 0, 0); st.movers.push((t) => { const u = (t * 0.09) % 2, s = u < 1 ? u : 2 - u, dir = u < 1 ? 1 : -1, x = lerp(-3.7, 4, s); w1.root.parent.position.set(x, 0.12, 0.15); w1.face(dir); w1.act("walk", t * 6); w2.root.parent.position.set(x - dir * 0.95, 0.12, 0.35); w2.face(dir); w2.act("walk", t * 7 + 1); d1.parent.position.set(x + dir * 1.25, 0.12, 0.35); d1.rotation.y = dir > 0 ? 0 : Math.PI; d1.position.y = Math.abs(Math.sin(t * 11)) * 0.07; }); }
  [[12.0, 3.6, 0, "carol"], [12.7, 3.75, 3, "carol"], [13.4, 3.6, 1, "carol"]].forEach(([x, z, o, p], i) => { const q = person(k, o, p, { kid: i === 1 }); put(q.root, x, z); st.movers.push((t) => q.act("sway", t * 2.4 + i)); });
  const pines = [[-15.7, -2.6], [-10.9, -5.0], [-5.3, -5.4], [-15.4, 0.9], [-9.2, 4.2], [-7.4, 2.6], [-8.2, 6.6], [15.6, -4], [15.5, 3.4], [15, 6.8], [2.5, -5.2], [8, -5.2], [13.2, 8.4], [-1.4, -5.4], [-6.4, 7.6], [15.6, -7.2]]; const set = pineSet(k);
  pines.forEach(([x, z], i) => { const g = new THREE.Group(); plant(k, g, [{ x: 0, z: 0, s: 0.62 + (i % 4) * 0.13, v: i, ry: i }], set); put(g, x, z, 0.45 + (i % 5) * 0.03); });

  // Things left on the desk.
  const t0 = k.bake(), lay = (sh, c, x, z, ry, y = 0, d = 0.035) => t0.card(sh, c, { x, y: floor + 0.02 + y, z, rx: -Math.PI / 2, rz: ry }, d, "#ffffff");
  lay(cut.rect(7.5, 10), "#c8463d", -23.5, -7, 0.2); lay(cut.rect(7.5, 10), "#e6b450", -22.8, -6.6, 0.05, 0.05); lay(cut.rect(7.5, 10), "#7fb2cf", -22.3, -7.4, -0.12, 0.1); lay(cut.rect(6, 8), "#e98aa0", 23.2, -9, -0.3); lay(cut.rect(6, 8), "#fbf6ea", 23.6, -8.4, -0.1, 0.05);
  const flake = (r) => { const pts = []; for (let i = 0; i < 6; i++) { const a = (i * TAU) / 6; [[-0.09, 0.2], [-0.05, 0.42], [-0.2, 0.58], [-0.05, 0.6], [-0.05, 0.78], [-0.14, 0.9], [0, 1], [0.14, 0.9], [0.05, 0.78], [0.05, 0.6], [0.2, 0.58], [0.05, 0.42], [0.09, 0.2]].forEach(([u, v]) => pts.push([(Math.cos(a) * v - Math.sin(a) * u) * r, (Math.sin(a) * v + Math.cos(a) * u) * r])); } return cut.poly(pts); };
  [[-19.6, 5.6, 1.7], [-22.6, 3.2, 1.1], [20.4, 2.4, 1.5], [22.6, 5, 0.95], [-20.5, 9.4, 0.8], [-6, 13.6, 1.1], [17.5, 12.6, 1.4]].forEach(([x, z, r], i) => lay(flake(r), "#ffffff", x, z, i, 0.01 + i * 0.002)); for (let i = 0; i < 46; i++) { const a = R() * TAU, r = 19 + R() * 9; lay(cut.poly([[0, 0], [0.2 + R() * 0.5, 0.1], [0.1 + R() * 0.3, 0.3 + R() * 0.3]]), [P.red, P.pine, P.gold, P.sky, P.white, P.rose][i % 6], Math.cos(a) * r, Math.sin(a) * r * 0.78, R() * 6, 0.01); }
  // Scissors, a pencil, a mug of cocoa.
  t0.at({ x: 21.5, y: floor + 0.12, z: 10.2, rx: -Math.PI / 2, rz: 0.7 }, () => { for (const s of [1, -1]) t0.at({ rz: s * 0.2 }, () => { t0.card(cut.poly([[-0.05, -0.6], [0.3 * s, -0.4], [0.16 * s, 3.2], [0, 4.4]]), "#cfd6e0", { z: s * 0.05 }, 0.08); t0.add(geo.ring(0.72, 0.17, 0, 10, 30), P.red, { x: -s * 0.72, y: -1.7, sy: 1.25 }); t0.card(cut.poly([[-0.2, -1.05], [0.2, -1.05], [0.17, -0.3], [-0.17, -0.3]]), P.red, { x: -s * 0.2, rz: s * -0.35, z: s * 0.05 }, 0.12); }); t0.add(geo.cyl(0.16, 0.16, 0.3, 16, 0), P.gold, { rx: Math.PI / 2 }); });
  t0.at({ x: -21.4, y: floor + 0.3, z: 11.4, ry: 0.62, rz: Math.PI / 2 }, () => { t0.add(geo.cyl(0.27, 0.27, 6.2, 6, 0), P.gold); t0.add(geo.cone(0.27, 0.8, 6, 0), "#e9c79c", { y: 3.5 }); t0.add(geo.cone(0.1, 0.3, 6, 0), P.ink, { y: 3.78 }); t0.add(geo.cyl(0.29, 0.29, 0.5, 12, 0), "#c9ced8", { y: -3.3 }); t0.add(geo.cyl(0.27, 0.27, 0.5, 12, 0), P.rose, { y: -3.75 }); });
  t0.at({ x: 21.8, y: floor, z: -1.4 }, () => { t0.add(geo.lathe([[0.001, 0], [1.5, 0], [1.62, 0.15], [1.62, 3.1], [1.5, 3.1], [1.48, 0.4], [0.001, 0.4]], 44), P.white); t0.add(geo.ring(0.85, 0.2, 0, 10, 30), P.white, { x: -1.9, y: 1.6, sx: 0.85 }); t0.add(geo.cyl(1.5, 1.5, 0.06, 40, 0), "#5b3424", { y: 2.72 }); [[-0.4, 0.3], [0.35, -0.2], [0.2, 0.6]].forEach(([x, z], i) => t0.add(geo.box(0.56, 0.42, 0.56, 0.14, 0.03, i), P.white, { x, y: 2.86, z, ry: i })); });
  scene.add(t0.group());

  // The pull tab: closes and opens the book.
  const pt = mk(420, 200), q = pt.getContext("2d"); q.fillStyle = "#fbf6ea"; q.beginPath(); q.roundRect(8, 8, 404, 184, 30); q.fill(); q.fillStyle = "#b7323a"; q.font = `400 92px ${HAND}`; q.textAlign = "center"; q.fillText("PULL", 180, 130); q.beginPath(); q.moveTo(300, 66); q.lineTo(300, 134); q.lineTo(372, 100); q.fill();
  const tabG = new THREE.Group(), tm = k.figure(pt, 1.5, { depth: 0.07, center: true }); tm.rotation.x = -Math.PI / 2; tabG.add(tm); tabG.position.set(W + 1.6, 0.05, 7.6); scene.add(tabG);
  const book = { v: 0, goal: 1 }; const ps = st.spot("pull", tabG, 0.5, { onHover: (l) => { tabG.position.x = W + 1.6 + l * 0.5 - (1 - clamp(book.v * 3, 0, 1)) * 6; } }); ps.click = () => { book.goal = book.goal ? 0 : 1; }; ps.quiet = true;
  const back = (x) => { const c = 1.6; return x >= 1 ? 1 : 1 + (c + 1) * (x - 1) ** 3 + c * (x - 1) ** 2; };
  if (st.still) book.v = 1;
  st.movers.push((_, dt) => {
    book.v = clamp(book.v + (book.goal ? dt / 3.4 : -dt / 2), 0, 1); const v = book.v, sw = clamp(v / 0.42, 0, 1), e = sw * sw * (3 - 2 * sw); right.rotation.z = Math.PI * (1 - e);
    for (const p of pops) { const u = clamp((v - p.delay * 0.95) / 0.24, 0, 1); p.h.visible = u > 0.01; const s = back(u); p.h.rotation.x = -(1 - s) * 1.35; p.h.scale.set(1, Math.max(0.02, Math.min(1, u * 2.2)), 1); }
    tabs.visible = v > 0.42; pg.visible = v > 0.3;
  });
  st.reopen = () => { book.v = 0; book.goal = 1; }; st.finish = () => { book.v = 1; };

  const r = st.rig; r.target.set(0, 1.2, 0.4); r.dist = 60; r.el = 0.68; r.az = 0; r.fov = 28; r.sway = [0.22, 0.1]; r.shift = [2.2, 1.2]; r.aspect = 1.72; r.narrow = 2.1; r.focus = (d) => d - 1;
  st.dark.look({ sharp: 9, fall: 20, blur: 9, exp: 1.12, sat: 1.1, con: 0.3, vig: 0.75, vigCol: "#6f7f92", aoRadius: 1.5, aoPower: 1.5, aoTint: "#4a3a5c", bloom: 0.5, shadow: [0, 0.004, 0.02], light: [0.012, 0.004, -0.012] });
}
