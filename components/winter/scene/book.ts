// The pop-up book: an open storybook on a cutting mat, with the village
// folded up out of its pages. Every app is a building; people skate and walk
// about between them. Pulling the paper tab closes the book and opens it again.
//
// Everything that stands on the pages is a "pop": it hinges at its foot, so it
// can rise as the book opens and rock when a building nearby springs up.

import { P, THREE, TAU, clamp, cut, geo, lerp, mk, pen, rng, type Bake, type Craft, type Pt } from "./craft";
import { landmark, type AppInfo } from "./landmarks";
import { cloud, dog, gift, grandTree, lamp, person, pineOutline, pineSet, plant, sign, smoke, snowman, type Actor } from "./nature";
import { paperSheet } from "./paper";
import type { Play } from "./play";

/** One page's width and depth, and how thick the stack of pages is. */
const W = 16.6, D = 23.4, STACK = 1.15;
const DESK = -STACK - 0.42;
const HAND = '"Caveat Brush", cursive', DISPLAY = '"Bricolage Grotesque", system-ui, sans-serif';

/** Where each building stands on the pages: [x, z, turn, scale]. */
const AT: Record<string, [number, number, number, number]> = {
  "little-lexicon": [-13.7, -6.8, 0.16, 1.0], "edm-atlas": [-8.0, -7.3, 0.08, 1.05], triveal: [-3.1, -7.6, 0.04, 1.02], "mainstream-hipster": [4.7, -7.4, -0.04, 1.02], dodone: [10.9, -7.0, -0.14, 1.02],
  regibee: [-11.0, -0.9, 0.2, 0.98], "saturday-boring-cereal": [-5.6, -1.0, 0.1, 0.94], "wonder-lens": [7.9, -1.3, -0.12, 1.02], "second-guess": [13.4, -0.6, -0.22, 0.9],
  "little-one-percentile": [-12.9, 5.4, 0.22, 0.98], about: [8.7, 5.6, -0.16, 1.02],
};
/** Where an app added later (with no spot above) goes, in order. */
const SPARE_SPOTS: [number, number, number, number][] = [[3.6, 8.3, -0.06, 0.8], [-6.2, 8.4, 0.1, 0.8]];
/** How far each name sign stands to the side of its building, so nothing in front hides it. */
const SIGN: Record<string, number> = { "little-lexicon": -1.2, "edm-atlas": -0.2, triveal: 0.5, "mainstream-hipster": -0.8, dodone: -0.5, regibee: 0.7, "saturday-boring-cereal": -0.2, "wonder-lens": -1.3, "second-guess": 0.8, "little-one-percentile": -0.6, about: -1.3 };
const POND = { x: 0, z: 3.9, rx: 4.5, rz: 2.75 };

/** The paper's height across a page: nearly flat, swelling a little and then diving into the spine. */
const curve = (x: number) => { const a = Math.abs(x); return 0.07 * Math.exp(-(((a - 2.1) / 1.3) ** 2)) - 0.95 * Math.exp(-a / 0.5); };
/** The height of whatever is under a point: the page, or the desk around the book. */
export const groundAt = (x: number, z: number) => (Math.abs(x) < W && Math.abs(z) < D / 2 ? Math.max(-0.05, curve(x)) : DESK);

export type Mover = (t: number, dt: number) => void;

/** A building you can point at and open. */
export interface Place {
  id: string;
  info: AppInfo;
  /** The model, and the hinge it stands on. */
  g: THREE.Group;
  hinge: THREE.Group;
  /** Its height, and how much width it needs around its middle to fit it and its sign. */
  top: number;
  w: number;
  at: THREE.Vector3;
  scale: number;
  tick?: (t: number) => void;
  /** Everything that counts as pointing at it: the building and its sign. */
  hits: THREE.Object3D[];
}

export interface Book {
  places: Place[];
  /** The paper tab that closes and opens the book, and how far it's pulled out by the pointer (0 to 1). */
  tab: { hits: THREE.Object3D[]; out: number };
  /** Boxes around everything tall, for the camera to look past. */
  walls: THREE.Box3[];
  /** Runs every frame, after anything in `movers`. */
  update(dt: number): void;
  toggle(): void;
  /** Open the book, or have it open already. */
  open(now?: boolean): void;
  readonly closed: boolean;
  /** Send a ripple through everything standing on the pages, out from a point. */
  ripple(at: THREE.Vector3, amount: number): void;
}

/* ---------------- printing ---------------- */

/** The printed pages: watercolour snow, a border, a dotted path between the buildings, and a row of pines along the bottom. */
function spread() {
  const S = 100, w = W * 2 * S, h = D * S, c = mk(w, h), g = pen(c), R = rng(12), X = (x: number) => (x + W) * S, Z = (z: number) => (z + D / 2) * S;
  g.fillStyle = "#f8f5ec"; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 90; i++) {
    const x = R() * w, y = R() * h, r = (1.1 + R() * 3.5) * S, q = i % 3 ? "196,214,238" : "222,208,232", gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, `rgba(${q},.17)`); gr.addColorStop(1, `rgba(${q},0)`); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // Pines printed in pale ink, tallest at the outer corners.
  for (const s of [-1, 1]) for (let i = 0; i < 26; i++) {
    const x = s * (1.4 + i * 0.57), k = 0.45 + 0.75 * (i / 25) ** 1.6 + R() * 0.25, y = D / 2 - 0.95;
    g.fillStyle = ["#c3d2e6", "#d3deed", "#b5c8e0"][i % 3]; g.beginPath();
    pineOutline(1.05 * k, 1.7 * k, 4).getPoints().forEach((p, j) => (j ? g.lineTo(X(x + p.x), Z(y - p.y)) : g.moveTo(X(x + p.x), Z(y - p.y)))); g.fill();
  }
  g.strokeStyle = "#b7323a";
  for (const s of [-1, 1]) {
    const x0 = s < 0 ? X(-W + 0.55) : X(0.75), y0 = Z(-D / 2 + 0.55), a = (W - 1.3) * S, b = (D - 1.1) * S;
    g.lineWidth = 0.068 * S; g.strokeRect(x0, y0, a, b); g.lineWidth = 0.022 * S; g.strokeRect(x0 + 0.16 * S, y0 + 0.16 * S, a - 0.32 * S, b - 0.32 * S);
  }
  g.setLineDash([0.055 * S, 0.3 * S]); g.lineCap = "round"; g.lineWidth = 0.15 * S; g.strokeStyle = "#9db1cc"; g.beginPath(); g.moveTo(X(-10), Z(8));
  const path = [[-5, 6, -13, 3, -9, 2.2], [-4, 1, -10, -3.4, -4, -3.2], [2, -3, 5, -4, 9, -3], [13, -1.8, 5, 2, 10, 2.4], [14, 3, 12, 6, 10, 8]];
  for (const [a, b, e, f, x, z] of path) g.bezierCurveTo(X(a), Z(b), X(e), Z(f), X(x), Z(z));
  g.stroke(); g.setLineDash([]);
  g.fillStyle = "#c9d6e8";
  for (let i = 0; i < 90; i++) { const x = R() * w, y = Z(-9) + R() * h * 0.8, s = (0.08 + R() * 0.1) * S; for (let j = 0; j < 6; j++) { g.save(); g.translate(x, y); g.rotate((j * TAU) / 6); g.fillRect(-0.017 * S, 0, 0.034 * S, s); g.restore(); } }
  // The shadow where the pages dive into the spine.
  const gr = g.createLinearGradient(X(-2.6), 0, X(2.6), 0);
  for (const [at, col] of [[0, "90,70,100,0"], [0.47, "90,70,100,.2"], [0.5, "50,35,60,.5"], [0.53, "90,70,100,.2"], [1, "90,70,100,0"]] as const) gr.addColorStop(at, `rgba(${col})`);
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  return c;
}

/** The front cover, which shows when the book is closed. */
function cover() {
  const c = mk(1000, 1296), g = pen(c), gold = "#ecc36a";
  g.fillStyle = "#a92f38"; g.fillRect(0, 0, 1000, 1296); g.strokeStyle = gold; g.lineWidth = 9; g.strokeRect(50, 50, 900, 1196); g.lineWidth = 3; g.strokeRect(70, 70, 860, 1156);
  g.fillStyle = gold; g.textAlign = "center"; g.font = `800 150px ${DISPLAY}`; g.fillText("Winter", 500, 900); g.fillText("Village", 500, 1040); g.font = `400 62px ${HAND}`; g.fillText("Brian Wong", 500, 1140);
  const pine = (x: number, y: number, s: number) => {
    g.beginPath();
    for (let i = 0; i < 4; i++) { const w = s * (0.35 + i * 0.22), yy = y - s * 2.1 + i * s * 0.52; g.moveTo(x, yy - s * 0.4); g.lineTo(x + w, yy + s * 0.52); g.lineTo(x - w, yy + s * 0.52); }
    g.fill(); g.fillRect(x - s * 0.09, y, s * 0.18, s * 0.3);
  };
  pine(500, 640, 200); pine(250, 680, 110); pine(750, 680, 110);
  for (const [x, y] of [[180, 220], [820, 260], [300, 370], [700, 150], [140, 480], [870, 470]]) for (let j = 0; j < 3; j++) { g.save(); g.translate(x, y); g.rotate((j * Math.PI) / 3); g.fillRect(-3, -30, 6, 60); g.restore(); }
  return c;
}

/** The cutting mat under everything, marked out in a grid. */
function mat() {
  const c = mk(1600, 1600), g = pen(c); g.fillStyle = "#1f5f5a"; g.fillRect(0, 0, 1600, 1600);
  for (let i = 0; i <= 40; i++) { g.strokeStyle = i % 5 ? "rgba(214,240,226,.10)" : "rgba(214,240,226,.34)"; g.lineWidth = i % 5 ? 2 : 3; g.beginPath(); g.moveTo(i * 40, 0); g.lineTo(i * 40, 1600); g.moveTo(0, i * 40); g.lineTo(1600, i * 40); g.stroke(); }
  return c;
}

/** The pond's ice, criss-crossed with skate marks. */
function ice(R: () => number) {
  const c = mk(1024, 640), g = pen(c), gr = g.createRadialGradient(512, 300, 40, 512, 320, 600);
  gr.addColorStop(0, "#d8eef5"); gr.addColorStop(1, "#8fc0da"); g.fillStyle = gr; g.fillRect(0, 0, 1024, 640); g.strokeStyle = "rgba(255,255,255,.7)";
  for (let i = 0; i < 46; i++) { g.lineWidth = 1.2 + R() * 2; g.beginPath(); g.ellipse(512 + (R() - 0.5) * 180, 320 + (R() - 0.5) * 120, 120 + R() * 300, 80 + R() * 160, R() * 3, R() * 6, R() * 6 + 2); g.stroke(); }
  return c;
}

/* ---------------- building the book ---------------- */

/** Build everything. `rest` lets the page catch up between pieces, so nothing here holds it up for long. */
export async function makeBook(k: Craft, scene: THREE.Scene, play: Play, movers: Mover[], apps: AppInfo[], still: boolean, rest: () => Promise<void>): Promise<Book> {
  const R = rng(3), meshes = (o: THREE.Object3D) => { const out: THREE.Object3D[] = []; o.traverse((m) => { if ((m as THREE.Mesh).isMesh) out.push(m); }); return out; };

  /* ---- the desk ---- */
  const mt = k.tex(mat(), { repeat: true }); mt.repeat.set(2.2, 2.2);
  const desk = new THREE.Mesh(new THREE.PlaneGeometry(150, 150).rotateX(-Math.PI / 2), k.memo("desk", () => new THREE.MeshStandardMaterial({ map: mt, roughness: 0.85 })));
  desk.position.y = DESK; desk.receiveShadow = true; scene.add(desk);
  play.on(desk, { floor: true, hit: (at) => { play.splat(at); play.lump(at); } });

  /* ---- the book: two halves that meet at the spine. The right half swings over to close it. ---- */
  const print = k.tex(spread()), left = new THREE.Group(), right = new THREE.Group(); scene.add(left, right);
  // The paper's own grain, laid over the print at a fixed scale however big the page is.
  const grain = k.memo("grain", () => { const t = new THREE.CanvasTexture(paperSheet()); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.channel = 1; return t; });
  for (const [g, s] of [[left, -1], [right, 1]] as const) {
    await rest();
    const b = k.bake(); b.add(geo.box(W + 0.75, 0.26, D + 1.1, 0.1, 0.01, 1, 6), "#a92f38", { x: (s * (W + 0.75)) / 2, y: -STACK - 0.24 });
    // The stack of pages, sheet by sheet, following the curve into the spine.
    const N = 9, sheet = (x: number, i: number) => lerp(-STACK, curve(x), i / N), xs = Array.from({ length: 30 }, (_, i) => s * W * (i / 29) ** 1.8);
    for (let i = 0; i < N; i++) {
      const pts: Pt[] = [...xs.map((x): Pt => [x, sheet(x, i + 1) - 0.012]), ...xs.map((x): Pt => [x, sheet(x, i) + 0.012]).reverse()], c = i % 2 ? "#eadfc9" : "#fdf9f0";
      b.card(cut.poly(s > 0 ? pts : pts.reverse()), c, { x: s * (i % 2) * 0.04, z: -D / 2 + 0.02 * (i % 3) }, D - 0.04 * (i % 3), c);
    }
    g.add(b.group());
    const pg = new THREE.PlaneGeometry(W, D, 110, 1).rotateX(-Math.PI / 2), p = pg.attributes.position, uv = pg.attributes.uv, uv1 = new Float32Array(p.count * 2);
    for (let i = 0; i < p.count; i++) { const x = p.getX(i) + (s * W) / 2; p.setXYZ(i, x, curve(x), p.getZ(i)); uv.setXY(i, x / (2 * W) + 0.5, 0.5 - p.getZ(i) / D); uv1[i * 2] = x * 0.3; uv1[i * 2 + 1] = p.getZ(i) * 0.3; }
    pg.setAttribute("uv1", new THREE.BufferAttribute(uv1, 2)); pg.computeVertexNormals();
    const page = new THREE.Mesh(pg, k.memo("page", () => new THREE.MeshStandardMaterial({ map: print, roughness: 0.95, bumpMap: grain, bumpScale: 0.8 })));
    page.position.y = 0.015; page.receiveShadow = page.castShadow = true; g.add(page);
    play.on(page, { floor: true, hit: (at) => { play.splat(at); play.lump(at); } });
  }
  const front = k.print(cover(), W + 0.5, D + 0.9); front.matrixAutoUpdate = false;
  front.matrix.makeBasis(new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 0, -1), new THREE.Vector3(0, -1, 0)).setPosition((W + 0.75) / 2, -STACK - 0.385, 0); right.add(front);
  { const b = k.bake(); b.add(geo.box(1.5, 0.24, D + 1.1, 0.1, 0.01), "#8f2630", { y: -STACK - 0.26 }); b.card(cut.poly([[-0.24, 0], [0.24, 0], [0.24, 4.4], [0, 4.1], [-0.24, 4.4]]), P.gold, { x: 1.1, y: 0.12, z: D / 2 - 0.5, rx: Math.PI / 2 + 0.34 }, 0.03); left.add(b.group()); }

  /* ---- everything that pops up ---- */
  interface Pop { h: THREE.Group; delay: number }
  const pops: Pop[] = [], tall: THREE.Group[] = [];
  /** Stand something on the page on a hinge. `delay` is when it rises as the book opens, from 0 to 1. */
  const pop = (g: THREE.Object3D, x: number, z: number, delay: number, y = groundAt(x, z)) => {
    const h = new THREE.Group(); h.position.set(x, y, z); h.add(g); scene.add(h); pops.push({ h, delay });
    return h;
  };
  /** A small thing standing on the page, made of baked card. */
  const prop = (draw: (b: Bake) => void, x: number, z: number, ry = 0) => { const b = k.bake(); b.at({ ry }, () => draw(b)); const g = b.group(); pop(g, x, z, 0.6); return g; };

  /* the buildings, each with its name on a sign out front */
  const tabs = k.bake(), places: Place[] = [];
  let spare = 0;
  for (const info of apps) {
    await rest();
    const [x, z, ry, s] = AT[info.id] ?? SPARE_SPOTS[spare++ % SPARE_SPOTS.length], L = landmark(k, info), g = new THREE.Group();
    L.g.rotation.y = ry; L.g.scale.setScalar(s); g.add(L.g);
    const sg = sign(k, info.name, info.accent, 2.7); sg.position.set(SIGN[info.id] ?? 0, 0, 2.55); g.add(sg);
    const hits = [...meshes(L.g), ...meshes(sg)], hinge = pop(g, x, z, 0.34 + (z + 7) * 0.026 + Math.abs(x) * 0.006);
    (L.smoke ?? []).forEach(([sx, sy, sz]) => movers.push(smoke(k, L.g, sx, sy, sz, 0.9)));
    places.push({ id: info.id, info, g: L.g, hinge, top: L.top * s, w: Math.max(L.w * s, 2 * (Math.abs(SIGN[info.id] ?? 0) + 1.45)), at: hinge.position.clone(), scale: s, tick: L.tick, hits }); tall.push(L.g);
    // The glue tab each building folds up from.
    const w = L.w * s + 0.9, d = 3.6 * s;
    tabs.card(cut.rect(w, d), "#ffffff", { x, y: groundAt(x, z) + 0.01, z, rx: -Math.PI / 2, rz: ry }, 0.03, "#dfe4ee");
  }
  const glue = tabs.group(); scene.add(glue);
  play.on(meshes(glue), { floor: true, hit: (at) => { play.splat(at); play.lump(at); } });

  await rest();
  /* the big tree, which throws off a shower of stars */
  const tree = grandTree(k, { h: 6.6, r: 2.3 }), treeHinge = pop(tree.g, 0.35, -3.1, 0.52, 0.02); tall.push(tree.g);
  movers.push((t) => { tree.star.rotation.y = t * 0.8; });
  play.on(meshes(tree.g), { hit: (at) => { play.splat(at); play.wobble(tree.g, 0.06, 9, 3); play.burst(treeHinge.position.clone().setY(6.4), "star", 12, { speed: 3, up: 4.5, grav: 5, size: [0.3, 0.5], life: 1.7, spin: 4 }); } });

  await rest();
  /* mountains and pines on folds across the back */
  const thud = (o: THREE.Object3D, amp = 0.02) => play.on(meshes(o), { hit: (at) => { play.splat(at); play.wobble(o, amp, 15, 4); } });
  const range = (z: number, h: number, color: string, snow: string, seed: number, delay: number) => {
    for (const s of [-1, 1]) {
      const b = k.bake(), r = rng(seed + s), n = 4, peaks = Array.from({ length: n }, (_, i): Pt => [s * ((i + 0.5 + (r() - 0.5) * 0.4) * (W / n)), h * (0.6 + r() * 0.5) * (1.15 - 0.16 * i)]);
      const pts: Pt[] = [[0, 0], [0, h * 0.62]];
      peaks.forEach(([x, y], i) => { pts.push([x, y]); if (i < n - 1) pts.push([(x + peaks[i + 1][0]) / 2, Math.min(y, peaks[i + 1][1]) * 0.55]); });
      pts.push([s * (W - 0.2), h * 0.3], [s * (W - 0.2), 0]); b.card(cut.poly(s > 0 ? pts : pts.reverse()), color, {}, 0.09, "#ffffff");
      for (const [x, y] of peaks) { const q = y * 0.34, w = q * 0.95; b.card(cut.poly([[x, y + 0.03], [x + w * 0.62, y - q * 0.75], [x + w * 0.3, y - q * 0.62], [x + w * 0.08, y - q], [x - w * 0.2, y - q * 0.66], [x - w * 0.55, y - q * 0.82]]), snow, { z: 0.09 }, 0.05); }
      const g = b.group(); g.rotation.y = -s * 0.07; pop(g, 0, z, delay, 0); thud(g, 0.008);
    }
  };
  range(-11.1, 8.4, "#8fa3cf", "#f7f8fd", 5, 0.3); range(-10.5, 5.9, "#6f8fbd", "#f2f5fc", 12, 0.36);
  for (const s of [-1, 1]) {
    const b = k.bake();
    for (let i = 0; i < 9; i++) { const h = 3 * (0.75 + R() * 0.5), x = s * (0.9 + i * 1.72); b.card(pineOutline(h * 0.62, h, 4, 0.05), P.white, { x, z: -0.03 }, 0.05); b.card(pineOutline(h * 0.62, h, 4), [P.pine, "#24574a", "#3f7d5c"][i % 3], { x, z: 0.02 }, 0.06); }
    const g = b.group(); pop(g, 0, -9.9, 0.42, 0); thud(g, 0.012);
  }

  await rest();
  /* clouds and a sun on card springs */
  ([[-9.8, 8.2, -10.7, 3.4, 2], [7.4, 9, -10.8, 3.9, 5], [13.8, 6.9, -10.2, 2.9, 8]] as const).forEach(([x, y, z, w, s]) => {
    const b = k.bake(); cloud(b, w, 1.05, s); b.card(cut.rect(0.12, y), "#ffffff", { y: -y / 2, z: -0.35 }, 0.03);
    const g = k.whiten(b.group()), o = new THREE.Group(); g.position.y = y; o.add(g); pop(o, x, z, 0.6, 0); thud(o, 0.05);
    movers.push((t) => { g.rotation.z = Math.sin(t * 0.7 + s) * 0.03; g.position.x = Math.sin(t * 0.4 + s) * 0.18; });
  });
  {
    const b = k.bake(); for (let i = 0; i < 16; i++) b.card(cut.poly([[-0.13, 1.28], [0.13, 1.28], [0, 1.95]]), P.gold, { rz: (i * TAU) / 16, z: -0.04 }, 0.05);
    b.card(cut.circle(1.16), P.white, { z: -0.05 }, 0.05); b.card(cut.circle(1.06), "#f5c45f", {}, 0.08); b.card(cut.rect(0.14, 9), "#ffffff", { y: -4.5, z: -0.1 }, 0.03);
    const g = b.group(), o = new THREE.Group(); g.position.y = 9; o.add(g); pop(o, -1.2, -11.3, 0.66, 0); thud(o, 0.05);
    movers.push((t) => { g.rotation.z = Math.sin(t * 0.5) * 0.05; });
  }

  await rest();
  /* ---- the pond: a hole cut in the page, with skaters ---- */
  const pond = new THREE.Group(); scene.add(pond);
  {
    const hole = (grow: number) => cut.blob(POND.rx + grow, POND.rz + grow, 6, 0.06, 12), b = k.bake();
    b.card(cut.hole(hole(0.4), hole(0)), P.white, { y: 0.07, z: POND.z, rx: -Math.PI / 2 }, 0.17, "#dbe5f2");
    const flat = new THREE.ShapeGeometry(hole(0.12), 12), p = flat.attributes.position, uv = flat.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 9.8 + 0.5, p.getY(i) / 6.2 + 0.5);
    const top = new THREE.Mesh(flat, k.printed(ice(R), { roughness: 0.35 })); top.receiveShadow = true; top.rotation.x = -Math.PI / 2; top.position.set(0, 0.13, POND.z);
    const rim = b.group(); pond.add(rim, top);
    play.on(meshes(rim), { floor: true, hit: (at) => play.splat(at) });
    // A snowball on the ice skids, and bowls over any skater in its way.
    play.on(top, { floor: true, hit: (at, dir) => play.slide(at, dir, POND, (q, v) => { for (const a of skating) { const c = a.root.parent!.position; if (!a.down && Math.hypot(c.x - q.x, c.z - q.z) < 0.45) play.knock(a, v); } }) });
  }

  /* ---- the villagers ---- */
  /** Move someone on a clock of their own, which stops while they're knocked over, so they carry on from where they fell. */
  const live = (who: Actor[], at: (t: number) => void) => { let t = 0; at(0); movers.push((_, dt) => { if (who.some((a) => a.down)) return; t += dt; at(t); }); };
  const knockable = (a: Actor) => play.on(play.box(a.root, a.h * 0.55, a.h), { follow: a.root, hit: (at, dir) => { play.splat(at, 0.7); play.knock(a, dir); } });
  const stand = (a: Actor, x: number, z: number) => { const h = pop(a.root, x, z, 0.6); return h.position; };

  const skating: Actor[] = [];
  for (let i = 0; i < 6; i++) {
    await rest();
    const spin = i === 5, a = person(k, i, spin ? "spin" : "skate", { skates: true, kid: i % 3 === 2 }), h = pop(a.root, 0.3, POND.z + 0.1, 0.62 + i * 0.02, 0.14).position;
    const r = 0.45 + (i % 3) * 0.2, sp = (0.28 + (i % 2) * 0.12) * (i % 2 ? -1 : 1);
    live([a], spin
      ? (t) => { a.root.rotation.y = t * 2.6; }
      : (t) => { const q = t * sp + i * 1.05; h.x = Math.cos(q) * 4.1 * r; h.z = POND.z + Math.sin(q) * 2.35 * r; a.face(-Math.sin(q) * sp); a.act("skate", t * 3 + i); });
    knockable(a); skating.push(a);
  }

  await rest();
  /* a parent, a kid and a dog out for a walk */
  {
    const a = person(k, 1, "walk"), b = person(k, 3, "walk", { kid: true }), d = dog(k), D0 = new THREE.Group(); D0.add(d);
    const pa = stand(a, 0, 0.15), pb = stand(b, 0, 0.35), pd = pop(D0, 0, 0.35, 0.6).position;
    // A snowball sets the dog off: it barks and runs rings round the walkers.
    let zoom = 0, ang = 0;
    live([a, b], (t) => {
      const u = (t * 0.09) % 2, s = u < 1 ? u : 2 - u, dir = u < 1 ? 1 : -1, x = lerp(-3.7, 4, s);
      pa.x = x; a.face(dir); a.act("walk", t * 6); pb.x = x - dir * 0.95; b.face(dir); b.act("walk", t * 7 + 1);
      if (!zoom) { pd.set(x + dir * 1.25, pd.y, 0.35); d.rotation.y = dir > 0 ? 0 : Math.PI; }
    });
    movers.push((t, dt) => {
      zoom = Math.max(0, zoom - dt); d.position.y = Math.abs(Math.sin(t * (zoom ? 20 : 11))) * 0.07;
      if (zoom) { ang += dt * 7; pd.set(pa.x + Math.cos(ang) * 1.7, pd.y, 0.35 + Math.sin(ang) * 0.7); d.rotation.y = Math.sin(ang) < 0 ? 0 : Math.PI; }
    });
    knockable(a); knockable(b);
    play.on(play.box(D0, 0.75, 0.6), { follow: D0, hit: (p) => { play.splat(p, 0.6); ang = 0; zoom = 2.6; play.woof(D0); } });
  }

  await rest();
  /* carolers: a snowball makes them hop and hit a high note */
  {
    let cheer = 0;
    ([[12.0, 3.6, 0], [12.7, 3.75, 3], [13.4, 3.6, 1]] as const).forEach(([x, z, o], i) => {
      const a = person(k, o, "carol", { kid: i === 1 }); stand(a, x, z); movers.push((t) => (cheer > 0 ? a.act("hop", t * 10 + i * 1.3) : a.act("sway", t * 2.4 + i)));
      play.on(play.box(a.root, 0.9, 1.7), { hit: (p) => { play.splat(p, 0.7); cheer = 1.3; play.burst(new THREE.Vector3(12.7, 1.8, 3.9), "note", 8, { speed: 1.4, up: 3.2, grav: 2.5, size: [0.3, 0.42], life: 1.5, spin: 1.5 }); } });
    });
    movers.push((_, dt) => { cheer = Math.max(0, cheer - dt); });
  }

  await rest();
  /* two kids in a snowball fight: hit one and they throw one back, at you */
  {
    const A: Pt = [-3.4, 9], B: Pt = [0.9, 9.3], a = person(k, 2, "throw", { kid: true }), b = person(k, 5, "throw", { kid: true });
    stand(a, ...A); stand(b, ...B); a.face(1); b.face(-1);
    const m = k.bake(); m.add(geo.ball(0.13, 0.02, 2, 12, 8), P.snow); const ball = m.group(), box = new THREE.Group(); box.add(ball); pop(box, 0, 0, 0.62, 0);
    const at = (t: number) => { const c = (t / 1.5) % 2, u = c % 1, [p, q] = c < 1 ? [A, B] : [B, A]; ball.position.set(lerp(p[0], q[0], u), 0.9 + Math.sin(u * Math.PI) * 1.5, lerp(p[1], q[1], u)); a.act("hop", t * 5); b.act("hop", t * 5 + 1.5); };
    at(0.4); movers.push((t) => at(t + 0.4));
    for (const q of [a, b]) play.on(play.box(q.root, q.h * 0.55, q.h), { hit: (p) => { play.splat(p, 0.7); play.wobble(q.root, 0.35, 16, 5); play.later(0.45, () => play.throwBack(q.root.getWorldPosition(new THREE.Vector3()).setY(q.h * 0.9))); } });
  }

  await rest();
  /* ---- props ---- */
  {
    const s = snowman(k, 1.05); s.g.rotation.y = 0.2; pop(s.g, -6.1, 5, 0.6);
    play.on(play.box(s.g, 1, s.h), { hit: (p) => { play.splat(p); play.wobble(s.body, 0.1, 14, 5); play.toss(s.hat); } });
  }
  for (const [x, z] of [[-3.3, 0.9], [4.3, 0.4], [12.6, 6.4]]) {
    const g = prop((b) => lamp(b, 2.4), x, z), bulb = g.children.find((o) => o.userData.glow);
    play.on(play.box(g, 0.8, 3.1), { hit: (at) => { play.splat(at, 0.8); play.sputter((on) => { if (bulb) bulb.visible = on; }); } });
  }
  thud(prop((b) => { gift(b, 0.8, 0.6, 0.7, P.red, P.gold); b.at({ x: 0.9, z: 0.2, ry: 0.4 }, () => gift(b, 0.55, 0.75, 0.55, P.sky, P.white)); }, 1.5, -0.9), 0.08);

  await rest();
  /* pines: hit one and it shakes the snow off its branches; now and then a bird flies out */
  const set = pineSet(k);
  ([[-15.7, -2.6], [-10.9, -5.0], [-5.3, -5.4], [-15.4, 0.9], [-9.2, 4.2], [-7.4, 2.6], [-8.4, 6.8], [15.6, -4], [15.5, 3.4], [15, 6.8], [2.5, -5.2], [8, -5.2], [13.2, 8.8], [-1.4, -5.4], [-9.6, 9.4], [15.6, -7.2]] as const).forEach(([x, z], i) => {
    const g = new THREE.Group(), s = 0.62 + (i % 4) * 0.13, h = 3 * s; plant(k, g, [{ x: 0, z: 0, s, v: i, ry: i }], set); const at = pop(g, x, z, 0.45 + (i % 5) * 0.03).position;
    play.on(meshes(g), { hit: (p) => {
      play.splat(p, 0.8); play.wobble(g, 0.2);
      play.burst(at.clone().add(new THREE.Vector3(0, h * 0.55, 0.1)), "puff", 7, { spread: [h * 0.22, h * 0.25, 0.1], speed: 0.3, up: 0.3, grav: 6, size: [0.22, 0.38], life: 1 });
      if (Math.random() < 0.35) play.bird(at.clone().add(new THREE.Vector3(0, h * 0.8, 0.15)));
    } });
  });

  await rest();
  clutter(k, scene, play, R);

  await rest();
  /* ---- the pull tab: closes and opens the book ---- */
  const pt = mk(840, 400), q = pen(pt); q.scale(2, 2);
  q.fillStyle = "#fbf6ea"; q.beginPath(); q.roundRect(8, 8, 404, 184, 30); q.fill(); q.fillStyle = "#b7323a"; q.font = `400 92px ${HAND}`; q.textAlign = "center"; q.fillText("PULL", 180, 130); q.beginPath(); q.moveTo(300, 66); q.lineTo(300, 134); q.lineTo(372, 100); q.fill();
  const tabG = new THREE.Group(), tabM = k.figure(pt, 1.5, { depth: 0.07, center: true }); tabM.rotation.x = -Math.PI / 2; tabG.add(tabM); tabG.position.set(W + 1.6, 0.05, 7.6); scene.add(tabG);
  const tab = { hits: [tabM as THREE.Object3D], out: 0 };

  await rest();
  /* ---- opening, closing and rocking ---- */
  scene.updateMatrixWorld(true);
  const walls = tall.map((g) => new THREE.Box3().setFromObject(g));
  const waves: { at: THREE.Vector3; t: number; amount: number }[] = [];
  let v = still ? 1 : 0, goal = 1;
  /** Swing up a little too far, then settle back. */
  const back = (x: number) => (x >= 1 ? 1 : 1 + 2.6 * (x - 1) ** 3 + 1.6 * (x - 1) ** 2);
  const book: Book = {
    places, tab, walls,
    update(dt) {
      v = clamp(v + (goal ? dt / 3.4 : -dt / 2), 0, 1);
      const sw = clamp(v / 0.42, 0, 1); right.rotation.z = Math.PI * (1 - sw * sw * (3 - 2 * sw));
      for (const w of waves) w.t += dt;
      while (waves.length && waves[0].t > 2.4) waves.shift();
      for (const p of pops) {
        const u = clamp((v - p.delay * 0.95) / 0.24, 0, 1);
        p.h.visible = u > 0.01; if (!p.h.visible) continue;
        // A ripple passes as a push outward that rocks back and dies away.
        let rx = 0, rz = 0;
        for (const w of waves) {
          const dx = p.h.position.x - w.at.x, dz = p.h.position.z - w.at.z, d = Math.hypot(dx, dz), t = w.t - d / 15;
          if (d < 0.5 || t <= 0) continue;
          const a = w.amount * Math.sin(t * 13) * Math.exp(-t * 4.2) * Math.exp(-d / 11);
          rx += (dz / d) * a; rz -= (dx / d) * a;
        }
        p.h.rotation.x = -(1 - back(u)) * 1.35 + rx; p.h.rotation.z = rz;
        p.h.scale.set(1, Math.max(0.02, Math.min(1, u * 2.2)), 1);
      }
      glue.visible = v > 0.42; pond.visible = v > 0.3;
      tabG.position.x = W + 1.6 + tab.out * 0.5 - (1 - clamp(v * 3, 0, 1)) * 6;
    },
    toggle() { goal = goal ? 0 : 1; },
    open(now = false) { goal = 1; if (now) v = 1; },
    get closed() { return v < 0.6; },
    ripple(at, amount) { waves.push({ at: at.clone(), t: 0, amount }); },
  };
  book.update(0);
  return book;
}

/** What's been left on the desk around the book: paper, scraps, scissors, a pencil and a mug of cocoa. */
function clutter(k: Craft, scene: THREE.Scene, play: Play, R: () => number) {
  const b = k.bake(), lay = (s: THREE.Shape, c: string, x: number, z: number, ry: number, y = 0, d = 0.035) => b.card(s, c, { x, y: DESK + 0.02 + y, z, rx: -Math.PI / 2, rz: ry }, d, "#ffffff");
  lay(cut.rect(7.5, 10), "#c8463d", -23.5, -7, 0.2); lay(cut.rect(7.5, 10), "#e6b450", -22.8, -6.6, 0.05, 0.05); lay(cut.rect(7.5, 10), "#7fb2cf", -22.3, -7.4, -0.12, 0.1); lay(cut.rect(6, 8), "#e98aa0", 23.2, -9, -0.3); lay(cut.rect(6, 8), "#fbf6ea", 23.6, -8.4, -0.1, 0.05);
  const arm: Pt[] = [[-0.09, 0.2], [-0.05, 0.42], [-0.2, 0.58], [-0.05, 0.6], [-0.05, 0.78], [-0.14, 0.9], [0, 1], [0.14, 0.9], [0.05, 0.78], [0.05, 0.6], [0.2, 0.58], [0.05, 0.42], [0.09, 0.2]];
  const flake = (r: number) => cut.poly(Array.from({ length: 6 }, (_, i) => { const a = (i * TAU) / 6, c = Math.cos(a), s = Math.sin(a); return arm.map(([u, v]): Pt => [(c * v - s * u) * r, (s * v + c * u) * r]); }).flat());
  [[-19.6, 5.6, 1.7], [-22.6, 3.2, 1.1], [20.4, 2.4, 1.5], [22.6, 5, 0.95], [-20.5, 9.4, 0.8], [-6, 13.6, 1.1], [17.5, 12.6, 1.4]].forEach(([x, z, r], i) => lay(flake(r), "#ffffff", x, z, i, 0.01 + i * 0.002));
  for (let i = 0; i < 46; i++) { const a = R() * TAU, r = 19 + R() * 9; lay(cut.poly([[0, 0], [0.2 + R() * 0.5, 0.1], [0.1 + R() * 0.3, 0.3 + R() * 0.3]]), [P.red, P.pine, P.gold, P.sky, P.white, P.rose][i % 6], Math.cos(a) * r, Math.sin(a) * r * 0.78, R() * 6, 0.01); }
  b.at({ x: 21.5, y: DESK + 0.12, z: 10.2, rx: -Math.PI / 2, rz: 0.7 }, () => {
    for (const s of [1, -1]) b.at({ rz: s * 0.2 }, () => { b.card(cut.poly([[-0.05, -0.6], [0.3 * s, -0.4], [0.16 * s, 3.2], [0, 4.4]]), "#cfd6e0", { z: s * 0.05 }, 0.08); b.add(geo.ring(0.72, 0.17, 0, 10, 30), P.red, { x: -s * 0.72, y: -1.7, sy: 1.25 }); b.card(cut.poly([[-0.2, -1.05], [0.2, -1.05], [0.17, -0.3], [-0.17, -0.3]]), P.red, { x: -s * 0.2, rz: s * -0.35, z: s * 0.05 }, 0.12); });
    b.add(geo.cyl(0.16, 0.16, 0.3, 16, 0), P.gold, { rx: Math.PI / 2 });
  });
  b.at({ x: -21.4, y: DESK + 0.3, z: 11.4, ry: 0.62, rz: Math.PI / 2 }, () => { b.add(geo.cyl(0.27, 0.27, 6.2, 6, 0), P.gold); b.add(geo.cone(0.27, 0.8, 6, 0), "#e9c79c", { y: 3.5 }); b.add(geo.cone(0.1, 0.3, 6, 0), P.ink, { y: 3.78 }); b.add(geo.cyl(0.29, 0.29, 0.5, 12, 0), "#c9ced8", { y: -3.3 }); b.add(geo.cyl(0.27, 0.27, 0.5, 12, 0), P.rose, { y: -3.75 }); });
  b.at({ x: 21.8, y: DESK, z: -1.4 }, () => {
    b.add(geo.lathe([[0.001, 0], [1.5, 0], [1.62, 0.15], [1.62, 3.1], [1.5, 3.1], [1.48, 0.4], [0.001, 0.4]], 44), P.white); b.add(geo.ring(0.85, 0.2, 0, 10, 30), P.white, { x: -1.9, y: 1.6, sx: 0.85 }); b.add(geo.cyl(1.5, 1.5, 0.06, 40, 0), "#5b3424", { y: 2.72 });
    [[-0.4, 0.3], [0.35, -0.2], [0.2, 0.6]].forEach(([x, z], i) => b.add(geo.box(0.56, 0.42, 0.56, 0.14, 0.03, i), P.white, { x, y: 2.86, z, ry: i }));
  });
  const g = b.group(); scene.add(g);
  play.on(g.children, { floor: true, hit: (at) => play.splat(at) });
}
