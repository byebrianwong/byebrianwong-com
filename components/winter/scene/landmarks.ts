// The eleven places in the village, rebuilt in thick cut card and papier-mâché:
// one per app, plus Brian's cabin. Each stands on y = 0 and faces +z.
//
// An app without a building of its own here gets a cottage in its accent colour.

import { P, THREE, TAU, clamp, cut, geo, mix, mk, pen, rng, type Bake, type Craft, type Cut, type Pt3, type Put } from "./craft";
import { bow, lights, paperStar, person } from "./nature";
import { cached, clockCanvas, paperize, rulerCanvas, todoCanvas, vinylCanvas } from "./paper";

/** What a builder needs to know about an app. */
export interface AppInfo { id: string; name: string; accent: string }
export interface Landmark {
  g: THREE.Group;
  /** Height, and rough width. */
  top: number;
  w: number;
  /** Runs its moving parts. */
  tick?: (t: number) => void;
  /** Where smoke comes out. */
  smoke?: Pt3[];
}

const PI = Math.PI;
const DISPLAY = '"Bricolage Grotesque", system-ui, sans-serif', HAND = '"Caveat Brush", "Marker Felt", cursive';

/* ---------------- building parts ---------------- */

type Hole = "rect" | "arch" | "round" | "hex";
const opening = (kind: Hole, w: number, h: number) => (kind === "arch" ? cut.arch(w, h) : kind === "round" ? cut.circle(w / 2) : kind === "hex" ? cut.hex(w / 2) : cut.rect(w, h, 0.03));

/** A lit window: a card frame with a hole, light behind it, bars, a snowy sill, and maybe shutters. */
interface WinOpts { x?: number; y?: number; z?: number; ry?: number; rx?: number; rz?: number; w?: number; h?: number; kind?: Hole; frame?: string; glow?: string; power?: number; shutter?: string; sill?: boolean; bars?: boolean }
export function win(b: Bake, o: WinOpts) {
  const { x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0, w = 0.56, h = 0.72, kind = "rect", frame = P.white, glow = "#ffb95a", power = 1.7, shutter, sill = true, bars = true } = o;
  b.at({ x, y, z, ry, rx, rz }, () => {
    const g = 0.09, outer = opening(kind, w + g * 2, h + g * 2); cut.hole(outer, opening(kind, w, h));
    b.glow(opening(kind, w + 0.04, h + 0.04), glow, { z: 0.012 }, power);
    b.card(outer, frame, { z: 0 }, 0.09, mix(frame, "#c9b9a8", 0.25));
    if (bars) {
      if (kind === "hex") b.card(cut.rect(w, 0.035), frame, { z: 0.02 }, 0.04);
      else { b.card(cut.rect(0.04, h), frame, { z: 0.02 }, 0.045); b.card(cut.rect(w, 0.04), frame, { z: 0.02, y: kind === "arch" ? -h * 0.05 : 0 }, 0.045); }
    }
    if (sill) { b.add(geo.box(w + g * 2 + 0.12, 0.07, 0.2, 0.02, 0, 1, 2), frame, { y: -h / 2 - g - 0.02, z: 0.08 }); b.add(geo.puff(cut.drift(w + g * 2 + 0.04, 0.045, 3, Math.round((x + y) * 10) + 5, 0.03), 0.1, 0.03), P.snow, { y: -h / 2 - g + 0.03, z: 0.03 }); }
    if (shutter) for (const s of [1, -1]) b.at({ x: s * (w / 2 + g + 0.15), z: 0.0 }, () => { b.card(cut.rect(0.24, h + 0.12, 0.02), shutter, {}, 0.06); for (let i = 0; i < 4; i++) b.card(cut.rect(0.16, 0.05), mix(shutter, "#ffffff", 0.18), { y: -h * 0.36 + i * h * 0.24, z: 0.06 }, 0.02); });
  });
}

/** An arched door with a wreath, a step and a little snow on it. */
export function door(b: Bake, { x = 0, z = 0, y = 0, w = 0.66, h = 1.15, color = P.choc, ry = 0, wreath = true, light = true, kind = "arch" as Hole } = {}) {
  b.at({ x, y, z, ry }, () => {
    b.card(opening(kind, w + 0.2, h + 0.12), P.white, { y: h / 2 + 0.05 }, 0.06, "#d9cdbf"); b.card(opening(kind, w, h), color, { y: h / 2, z: 0.05 }, 0.05);
    for (const s of [-1, 1]) b.card(cut.rect(w * 0.32, h * 0.3, 0.02), mix(color, "#ffffff", 0.14), { x: s * w * 0.22, y: h * 0.24, z: 0.1 }, 0.02);
    b.add(geo.ball(0.04, 0, 0, 8, 6), P.gold, { x: w * 0.34, y: h * 0.45, z: 0.13 });
    if (wreath) { b.add(geo.ring(0.14, 0.052, 0.02, 8, 20), P.pine, { y: h * 0.7, z: 0.13 }); for (let i = 0; i < 5; i++) b.add(geo.ball(0.026, 0, 0, 6, 5), P.red, { x: Math.cos(i * 1.257) * 0.14, y: h * 0.7 + Math.sin(i * 1.257) * 0.14, z: 0.18 }); bow(b, 0.12, P.red, { y: h * 0.7 - 0.17, z: 0.16 }); }
    b.add(geo.box(w + 0.35, 0.12, 0.42, 0.04, 0.02), "#a59c98", { y: 0.03, z: 0.24 }); b.add(geo.puff(cut.drift(w + 0.3, 0.05, 4, 3, 0.03), 0.3, 0.03), P.snow, { y: 0.09, z: 0.08 });
    if (light) b.glow(geo.ball(0.05, 0, 0, 8, 6), "#ffd08a", { x: -w / 2 - 0.2, y: h * 0.85, z: 0.12 }, 5);
  });
}

/** One roof slope: rows of scalloped shingles with a thick blanket of snow slipping down them. */
function slope(b: Bake, len: number, run: number, color: string, seed: number, snow: number) {
  b.card(cut.rect(len, run), mix(color, "#1a1420", 0.35), { y: run / 2, z: -0.06 }, 0.1);
  const n = Math.max(3, Math.round(run / 0.3)), rh = run / n, m = Math.max(3, Math.round(len / 0.3));
  for (let i = 0; i < n; i++) if (i * rh < run * (1 - snow) + rh * 1.6) b.card(cut.scallop(len + 0.04, rh * 0.9, m + (i % 2)), mix(color, i % 2 ? "#ffffff" : "#1a1420", 0.07 + 0.03 * (i % 3)), { y: i * rh + rh * 0.42, z: 0.035, rx: 0.09 }, 0.05);
  if (snow > 0) { const y0 = run * (1 - snow); b.add(geo.puff(cut.drift(len + 0.02, run - y0, Math.max(3, Math.round(len * 1.7)), seed, 0.15), 0.12, 0.055, 0.03, seed), P.snow, { y: y0, z: 0.1 }); }
}
/** A pitched roof with its ridge along z. */
export function roof(b: Bake, { len, span, y, rise, ov = 0.28, oz = 0.26, color, seed = 1, snow = 0.62, trim = P.white }: { len: number; span: number; y: number; rise: number; ov?: number; oz?: number; color: string; seed?: number; snow?: number; trim?: string }) {
  const a = Math.atan(rise / (span / 2)), run = (span / 2 + ov) / Math.cos(a), ye = y - ov * Math.tan(a), L = len + oz * 2;
  for (const s of [1, -1]) {
    const M = new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, -s), new THREE.Vector3(-s * Math.cos(a), Math.sin(a), 0), new THREE.Vector3(s * Math.sin(a), Math.cos(a), 0)).setPosition(s * (span / 2 + ov), ye + 0.06, 0);
    b.at({ m: M }, () => { slope(b, L, run, color, seed + s * 3, snow); for (let i = 0; i < Math.round(L * 2.4); i++) b.add(geo.cone(0.035, 0.16 + ((i * 7) % 5) * 0.05, 6, 0), P.icicle, { x: -L / 2 + 0.12 + (i * (L - 0.24)) / (Math.round(L * 2.4) - 1), y: 0.02, z: -0.12, rx: -(PI / 2 + a) }); });
    // Scalloped trim along the front and back edges.
    for (const f of [1, -1]) b.at({ x: (s * (span / 2 + ov)) / 2, y: ye + (rise + ov * Math.tan(a)) / 2 + 0.02, z: f * (L / 2) - (f < 0 ? 0 : 0.02), ry: f < 0 ? PI : 0 }, () => b.at({ rz: -s * f * a }, () => b.card(cut.scallop(run + 0.02, 0.16, Math.round(run / 0.2)), trim, { y: -0.13 }, 0.05, "#dcd3c8")));
  }
  b.add(geo.box(0.34, 0.2, L + 0.06, 0.09, 0.05, seed), P.snow, { y: y + rise + 0.17 });
}

export function chimney(b: Bake, x: number, y: number, z: number, h = 0.9) {
  b.add(geo.box(0.4, h, 0.4, 0.03, 0.01), P.brick, { x, y: y + h / 2, z });
  for (let i = 0; i < Math.floor(h / 0.17); i++) for (let j = 0; j < 2; j++) b.card(cut.rect(0.17, 0.11, 0.015), mix(P.brick, i % 2 ? "#ffffff" : "#e08a5c", 0.16), { x: x - 0.1 + j * 0.2 + (i % 2 ? 0.03 : -0.03), y: y + 0.1 + i * 0.17, z: z + 0.19 }, 0.03);
  b.add(geo.box(0.52, 0.1, 0.52, 0.03, 0.01), "#6d3a30", { x, y: y + h, z }); b.add(geo.puff(cut.circle(0.24), 0.1, 0.05, 0.03), P.snow, { x, y: y + h + 0.06, z, rx: -PI / 2 });
}

/** Walls with a gable at the front, clad in card boards, brick, or half-timbering. */
interface HouseOpts { w?: number; d?: number; h?: number; rise?: number; wall?: string; roof?: string; trim?: string; clad?: "board" | "brick" | "timber"; beam?: string; seed?: number; snow?: number; side?: boolean; ov?: number; oz?: number }
export function house(b: Bake, o: HouseOpts = {}) {
  const { w = 3, d = 2.6, h = 2, rise = 1.5, wall = P.red, roof: rc = P.slate, trim = P.white, clad = "board", seed = 1, snow = 0.62, side = false, ov, oz } = o;
  const paint = mix(wall, "#000000", 0.06);
  const body = () => {
    b.add(geo.box(w, h, d, 0.04, 0.015, seed, 4), paint, { y: h / 2 });
    b.card(cut.poly([[-w / 2, 0], [w / 2, 0], [0, rise]]), paint, { y: h - 0.01, z: -d / 2 }, d);
    b.add(geo.box(w + 0.14, 0.3, d + 0.14, 0.06, 0.05, seed + 2, 5), "#8f8a92", { y: 0.12 }); b.add(geo.box(w + 0.5, 0.16, d + 0.5, 0.08, 0.12, seed + 4, 7), P.snow, { y: 0.03 });
    const faces: [number, number, number, boolean][] = [[0, d / 2, w, true], [PI, d / 2, w, true], [PI / 2, w / 2, d, false], [-PI / 2, w / 2, d, false]];
    for (const [ry, off, W, gable] of faces) b.at({ ry }, () => b.at({ z: off }, () => {
      if (clad === "board") {
        const s = 0.2; for (let y = 0.34; y < h + (gable ? rise : 0) - 0.12; y += s) { const ww = y < h ? W : W * (1 - (y - h + s * 0.5) / rise); if (ww > 0.25) b.card(cut.rect(ww, s * 0.88), mix(wall, "#ffffff", 0.03 + 0.05 * (Math.round(y / s) % 2)), { y, z: -0.015, rx: -0.05 }, 0.045, mix(wall, "#ffffff", 0.4)); }
      } else if (clad === "brick") {
        const R = rng(seed + 3); for (let y = 0.4, r = 0; y < h + (gable ? rise : 0) - 0.15; y += 0.17, r++) { const ww = y < h ? W : W * (1 - (y - h + 0.1) / rise); for (let x = -ww / 2 + 0.16 + (r % 2) * 0.16; x < ww / 2 - 0.1; x += 0.33) if (R() < 0.6) b.card(cut.rect(0.27, 0.12, 0.02), mix(wall, R() < 0.5 ? "#ffffff" : "#7a2a20", 0.08 + R() * 0.1), { x, y, z: -0.02 }, 0.04, mix(wall, "#ffffff", 0.35)); }
      } else if (clad === "timber") {
        const c = o.beam ?? "#6b4632", bar = (x: number, y: number, L: number, rz = 0) => b.card(cut.rect(0.13, L), c, { x, y, z: -0.02, rz }, 0.06);
        for (const x of [-W / 2 + 0.07, 0, W / 2 - 0.07]) if (x || !gable) bar(x, h / 2, h); bar(0, h - 0.05, W, PI / 2); bar(0, 0.4, W, PI / 2);
        if (gable) { bar(0, h + rise * 0.4, rise * 0.75); for (const s of [1, -1]) bar(s * W * 0.2, h + rise * 0.24, rise * 0.62, s * 0.75); }
      }
    }));
    for (const x of [-1, 1]) for (const z of [-1, 1]) b.add(geo.box(0.13, h, 0.13, 0.02, 0, 1, 2), trim, { x: x * (w / 2 + 0.005), y: h / 2, z: z * (d / 2 + 0.005) });
    roof(b, { len: d, span: w, y: h, rise, color: rc, seed, snow, trim, ov, oz });
  };
  if (side) b.at({ ry: PI / 2 }, body); else body();
  return { top: h + rise + 0.4, fz: (side ? w : d) / 2 };
}

/** A printed picture, drawn once, at twice its written size so it's sharp up close. */
const art = (key: string, w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void) =>
  cached("art" + key, () => { const c = mk(w * 2, h * 2), g = pen(c); g.scale(2, 2); draw(g, w, h); return paperize(c, { border: 0 }); });

/* ---------------- the places ---------------- */

const BUILD: Record<string, (k: Craft, a: AppInfo) => Landmark> = {
  /** A camera you can walk into, with a film-roll chimney and a red strap. */
  "wonder-lens"(k, a) {
    const b = k.bake(), body = a.accent, w = 3.5, h = 2.2, d = 1.7;
    b.add(geo.box(w, h, d, 0.28, 0.03, 1), body, { y: h / 2 + 0.05 }); b.add(geo.box(w + 0.06, 0.9, d + 0.06, 0.2, 0.03, 4), "#33504a", { y: 1 });
    for (let r = 0; r < 4; r++) for (let i = 0; i < 13; i++) b.card(cut.circle(0.035), "#3f6159", { x: -1.5 + i * 0.25 + (r % 2) * 0.12, y: 0.7 + r * 0.2, z: d / 2 + 0.03 }, 0.02);
    b.add(geo.box(w + 0.1, 0.12, d + 0.1, 0.05, 0.01), P.white, { y: 1.52 }); b.add(geo.box(w + 0.1, 0.12, d + 0.1, 0.05, 0.01), P.white, { y: 0.5 });
    b.add(geo.puff(cut.drift(w - 0.1, 0.25, 6, 4, 0.14), 0.1, 0.05), P.snow, { y: h - 0.12, z: d / 2 - 0.1 }); b.add(geo.box(w - 0.02, 0.24, d + 0.02, 0.12, 0.08, 9), P.snow, { y: h + 0.1 });
    // Viewfinder hump, flash, shutter button, dial.
    b.add(geo.box(1.15, 0.7, 1.1, 0.12, 0.02), mix(body, "#ffffff", 0.18), { x: 0, y: h + 0.4 }); b.card(cut.rect(0.82, 0.42, 0.06), "#2b2f3a", { y: h + 0.42, z: 0.52 }, 0.07); b.glow(cut.rect(0.66, 0.28, 0.04), "#fff1c9", { y: h + 0.42, z: 0.6 }, 2.6); b.add(geo.box(1.22, 0.18, 1.16, 0.08, 0.06), P.snow, { y: h + 0.8 });
    b.add(geo.cyl(0.26, 0.26, 0.24, 20, 0), "#cfc8ba", { x: 1.15, y: h + 0.28 }); b.add(geo.cyl(0.17, 0.17, 0.16, 18, 0), P.red, { x: 1.15, y: h + 0.46 });
    b.add(geo.cyl(0.32, 0.32, 0.2, 20, 0), "#33504a", { x: -1.15, y: h + 0.28 }); for (let i = 0; i < 12; i++) b.add(geo.box(0.05, 0.2, 0.05, 0.01, 0, 0, 1), "#4d7067", { x: -1.15 + Math.cos(i * 0.524) * 0.33, y: h + 0.28, z: Math.sin(i * 0.524) * 0.33 });
    // The lens: stepped rings, paper aperture blades, a glassy middle.
    b.at({ y: 1.08, z: d / 2 }, () => {
      const ring = (R: number, r: number, z: number, dp: number, c: string) => b.card(cut.hole(cut.circle(R), cut.circle(r)), c, { z }, dp);
      b.add(geo.cyl(0.98, 1.04, 0.3, 40, 0), "#2b2f3a", { z: 0.12, rx: PI / 2 }); ring(1.0, 0.7, 0.26, 0.1, P.white); ring(0.93, 0.66, 0.34, 0.12, "#2b2f3a"); ring(0.8, 0.58, 0.44, 0.1, mix(body, "#ffffff", 0.2)); ring(0.7, 0.5, 0.5, 0.14, "#2b2f3a");
      b.glow(cut.circle(0.62), "#8fd0ff", { z: 0.29 }, 1.25);
      for (let i = 0; i < 7; i++) b.at({ rz: (i / 7) * TAU, z: 0.31 + i * 0.006 }, () => b.card(cut.poly([[0.17, -0.1], [0.62, -0.32], [0.66, 0.2], [0.3, 0.16]]), i % 2 ? "#3d4a63" : "#4b5a77", {}, 0.012, "#8fa3c4"));
      b.card(cut.blob(0.13, 0.08, 4, 0.1, 8), P.white, { x: -0.2, y: 0.24, z: 0.42, rz: 0.6 }, 0.015); b.card(cut.circle(0.045), P.white, { x: -0.05, y: 0.33, z: 0.42 }, 0.015);
    });
    door(b, { x: 1.3, z: d / 2 + 0.02, w: 0.46, h: 0.86, color: P.red }); win(b, { x: -1.3, y: 0.98, z: d / 2 + 0.04, w: 0.36, h: 0.46, kind: "arch" });
    // Red strap, hanging off both sides.
    for (const s of [1, -1]) b.add(geo.tube([[s * 1.76, h - 0.2, 0.2], [s * 2.15, h - 0.05, 0.3], [s * 2.3, 1.1, 0.5], [s * 2.05, 0.28, 0.9], [s * 1.5, 0.08, 1.4]], 0.065, 26, false, 5), P.red);
    return { g: b.group(), top: 3.3, w: 4.2 };
  },

  /** A cereal box with its flap open, a spoon, and a bowl for a pond. */
  "saturday-boring-cereal"(k, a) {
    const b = k.bake(), w = 2.5, h = 3.9, d = 1.15, c = a.accent;
    b.add(geo.box(w, h, d, 0.05, 0.03, 3), c, { y: h / 2 }); for (const s of [1, -1]) b.card(cut.rect(d - 0.16, h - 0.3), mix(c, "#ffffff", 0.16), { x: s * (w / 2 - 0.02), y: h / 2, ry: (s * PI) / 2 }, 0.05);
    // Open flaps and what's inside.
    b.at({ y: h - 0.02, z: d / 2 }, () => b.at({ rx: 0.72 }, () => b.card(cut.rect(w - 0.06, 0.62), mix(c, "#ffffff", 0.35), { y: 0.31, z: -0.05 }, 0.05)));
    b.at({ y: h - 0.02, z: -d / 2 }, () => b.at({ rx: -0.4 }, () => { b.card(cut.rect(w - 0.06, 0.7), mix(c, "#7a4a10", 0.14), { y: 0.35 }, 0.05); b.add(geo.puff(cut.drift(w - 0.1, 0.12, 5, 3, 0.05), 0.1, 0.04), P.snow, { y: 0.63, z: -0.02 }); }));
    const O = geo.ring(0.17, 0.075, 0.02, 8, 18), R = rng(5); for (let i = 0; i < 26; i++) b.add(O, i % 3 ? "#d7a15b" : "#c98a45", { x: (R() - 0.5) * 2, y: h - 0.02 + R() * 0.22, z: (R() - 0.5) * 0.7, rx: R() * 3, ry: R() * 3 });
    // A bowl of cereal out front, and the spoon leaning on the box.
    b.at({ x: 1.55, z: 1.25 }, () => { b.add(geo.lathe([[0.001, 0], [0.4, 0], [0.45, 0.08], [0.78, 0.36], [0.86, 0.62], [0.8, 0.62], [0.72, 0.4], [0.001, 0.38]], 40), P.sky, {}); b.add(geo.cyl(0.77, 0.77, 0.04, 36, 0), P.white, { y: 0.52 }); b.card(cut.hole(cut.circle(0.84), cut.circle(0.79)), P.white, { y: 0.61, rx: -PI / 2 }, 0.03); for (let i = 0; i < 15; i++) { const q = R() * TAU, r = Math.sqrt(R()) * 0.6; b.add(O, i % 2 ? "#d7a15b" : "#e0b06a", { x: Math.cos(q) * r, y: 0.57, z: Math.sin(q) * r, rx: PI / 2 + (R() - 0.5) * 0.7, s: 0.85 }); } });
    b.at({ x: -2.05, y: 0.05, z: 0.75, rz: -0.17, rx: -0.12 }, () => { b.add(geo.cyl(0.06, 0.09, 2.7, 10, 0), "#bfc6d2", { y: 1.35 }); b.add(geo.ball(0.42, 0, 0), "#cfd6e0", { y: 3, sx: 0.72, sz: 0.22 }); b.add(geo.puff(cut.blob(0.2, 0.1, 2), 0.06, 0.04), P.snow, { y: 3.3, z: -0.05 }); });
    b.add(geo.box(w + 0.6, 0.16, d + 0.6, 0.08, 0.12, 2, 7), P.snow, { y: 0.03 });
    const g = b.group();
    const face = art("cerealface", 640, 960, (x, W, H) => {
      const gr = x.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, mix(c, "#fff3c4", 0.35)); gr.addColorStop(1, mix(c, "#b06a00", 0.18)); x.fillStyle = gr; x.fillRect(0, 0, W, H);
      x.save(); x.translate(W / 2, 560); for (let i = 0; i < 24; i++) { x.rotate(TAU / 24); x.fillStyle = i % 2 ? "rgba(255,255,255,.18)" : "rgba(255,255,255,0)"; x.beginPath(); x.moveTo(0, 0); x.lineTo(-90, -900); x.lineTo(90, -900); x.fill(); } x.restore();
      x.fillStyle = "#c8463d"; x.beginPath(); x.roundRect(40, 60, W - 80, 230, 36); x.fill(); x.strokeStyle = "#fbf6ea"; x.lineWidth = 10; x.beginPath(); x.roundRect(56, 76, W - 112, 198, 26); x.stroke();
      x.fillStyle = "#fbf6ea"; x.textAlign = "center"; x.font = `800 128px ${DISPLAY}`; x.fillText("BORING", W / 2, 190); x.font = `400 60px ${HAND}`; x.fillText("saturday cereal", W / 2, 248);
      x.fillStyle = "#fbf6ea"; x.beginPath(); x.ellipse(W / 2, 640, 235, 40, 0, 0, TAU); x.fill(); x.fillStyle = "#5a8fb0"; x.beginPath(); x.moveTo(85, 640); x.bezierCurveTo(110, 850, 530, 850, 555, 640); x.closePath(); x.fill();
      x.fillStyle = "#fffdf6"; x.beginPath(); x.ellipse(W / 2, 640, 222, 34, 0, 0, TAU); x.fill(); x.lineWidth = 15; for (let i = 0; i < 22; i++) { x.strokeStyle = i % 2 ? "#c98a45" : "#d7a15b"; x.beginPath(); x.ellipse(150 + ((i * 97) % 340), 615 + ((i * 53) % 34) - (i % 3) * 16, 23, 17, i, 0, TAU); x.stroke(); }
      x.fillStyle = "#2a2230"; x.font = `600 40px "Inter Tight", system-ui`; x.fillText("nothing but grain", W / 2, 905);
      x.save(); x.translate(505, 400); x.rotate(0.2); x.fillStyle = "#2f6b55"; x.beginPath(); x.arc(0, 0, 78, 0, TAU); x.fill(); x.fillStyle = "#fbf6ea"; x.font = `800 50px ${DISPLAY}`; x.fillText("100%", 0, 5); x.font = `400 36px ${HAND}`; x.fillText("dull", 0, 42); x.restore();
    });
    const f = k.print(face, w - 0.12, h - 0.14); f.position.set(0, h / 2, d / 2 + 0.035); g.add(f);
    const q = k.bake(); door(q, { x: -0.78, z: d / 2 + 0.05, w: 0.5, h: 0.92, color: P.pine }); q.add(geo.puff(cut.drift(w - 0.1, 0.12, 5, 8, 0.06), 0.1, 0.04), P.snow, { y: h - 0.1, z: d / 2 - 0.02 }); g.add(q.group());
    return { g, top: 4.7, w: 4 };
  },

  /** A straw skep beehive: a gift shop with a honeycomb of windows. */
  regibee(k, a) {
    const b = k.bake(), R = 1.55, H = 3, base = 0.34, straw = mix(a.accent, "#fbe7b0", 0.32);
    b.add(geo.cyl(R + 0.35, R + 0.42, base, 36, 0.02), P.woodD, { y: base / 2 }); b.add(geo.cyl(R + 0.4, R + 0.4, 0.06, 36, 0), P.wood, { y: base }); b.add(geo.box(R * 2 + 1.4, 0.16, R * 2 + 1.4, 0.08, 0.14, 3, 8), P.snow, { y: 0.02 });
    const rad = (y: number) => R * Math.pow(Math.max(0, 1 - Math.pow(Math.max(0, y) / H, 2.4)), 1 / 2.4), n = 12;
    for (let i = 0; i < n; i++) { const y = (i + 0.5) * (H / n), r = rad(y); if (r > 0.12) b.add(geo.ring(r - 0.08, 0.17, 0.02, 10, 56), i % 2 ? straw : mix(straw, "#b06f10", 0.14), { y: base + y, rx: PI / 2, sz: 0.92 }); }
    b.add(geo.ball(0.42, 0.02), straw, { y: base + H - 0.12, sy: 0.6 });
    // Snow poured over the top, dripping between the coils.
    const S = 60, v: number[] = []; const p = (i: number, j: number): Pt3 => { const q = (i / S) * TAU, drip = 0.62 + 0.16 * Math.sin(q * 5) + 0.09 * Math.sin(q * 11 + 1), y = H - drip * 1.6 * j, r = (rad(y) + 0.25) * Math.min(1, j * 1.5 + 0.0001); return [Math.cos(q) * r, base + (j < 0.67 ? H + 0.34 - (H + 0.34 - y) * j * 1.2 : y), Math.sin(q) * r]; };
    for (let i = 0; i < S; i++) for (let j = 0; j < 8; j++) { const A = p(i, j / 8), B = p(i + 1, j / 8), D = p(i, (j + 1) / 8), E = p(i + 1, (j + 1) / 8); v.push(...A, ...B, ...D, ...B, ...E, ...D); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute("position", new THREE.BufferAttribute(new Float32Array(v), 3)); sg.computeVertexNormals(); b.add(softNormals(sg), P.snow);
    const on = (ang: number, y: number, out: number, fn: () => void) => { const r = rad(y) + out, tilt = Math.atan((rad(y + 0.01) - rad(y - 0.01)) / 0.02); b.at({ x: Math.sin(ang) * r, y: base + y, z: Math.cos(ang) * r, ry: ang }, () => b.at({ rx: tilt }, fn)); };
    on(0, 0.62, 0.05, () => { b.card(cut.hex(0.66), mix(a.accent, "#6b3a10", 0.35), { rz: PI / 6, y: 0 }, 0.12); b.card(cut.hex(0.52), P.choc, { rz: PI / 6, z: 0.12 }, 0.04); b.add(geo.ball(0.05, 0, 0, 8, 6), P.gold, { x: 0.26, z: 0.19 }); b.add(geo.ring(0.15, 0.05, 0.01, 8, 18), P.pine, { y: 0.14, z: 0.2 }); bow(b, 0.12, P.red, { y: -0.04, z: 0.22 }); });
    for (const s of [1, -1]) for (const [dx, dy] of [[0, 0.5], [0, -0.5], [1, 0]]) on(s * (0.78 + dx * 0.3), 1.55 + dy * 0.52, 0.08, () => win(b, { kind: "hex", w: 0.42, h: 0.42, frame: P.white, sill: false, bars: false, glow: "#ffb13d", power: 2 }));
    bow(b, 0.62, P.red, { y: base + H + 0.12 });
    const g = b.group(), bee = k.bake(); bee.add(geo.ball(0.19, 0, 0, 14, 10), "#f2c14e", { sx: 1.35 }); for (const x of [-0.08, 0.08]) bee.add(geo.ring(0.17, 0.035, 0, 6, 18), P.ink, { x, ry: PI / 2 }); bee.add(geo.ball(0.13, 0, 0, 10, 8), P.ink, { x: 0.25 }); for (const s of [1, -1]) bee.card(cut.blob(0.2, 0.12, 2, 0.05, 8), P.white, { y: 0.24, z: s * 0.1, x: -0.02, rx: s * 0.6, rz: 0.5 }, 0.02);
    const one = bee.group(), bees = [one, one.clone(), one.clone()]; g.add(...bees);
    const tick = (t: number) => bees.forEach((m, i) => { const q = t * (1.1 + i * 0.25) * (i % 2 ? -1 : 1) + i * 2.1, r = 2.15 + i * 0.12; m.position.set(Math.cos(q) * r, 2 + i * 0.55 + Math.sin(t * 2.5 + i) * 0.18, Math.sin(q) * r); m.rotation.y = -q - (i % 2 ? -PI / 2 : PI / 2); });
    tick(0.6); return { g, top: 4, w: 4, tick };
  },

  /** An observatory with a ribbed dome, a telescope and a constellation on wires. */
  "edm-atlas"(k, a) {
    const b = k.bake(), R = 1.5, H = 1.9, seg = 16, dome = mix(a.accent, "#5a2a8a", 0.28);
    b.add(geo.cyl(R, R + 0.06, H, 40, 0.02), P.cream, { y: H / 2 }); b.add(geo.cyl(R + 0.2, R + 0.26, 0.26, 40, 0.02), "#8f8a92", { y: 0.12 }); b.add(geo.box(R * 2 + 1, 0.16, R * 2 + 1, 0.08, 0.14, 5, 8), P.snow, { y: 0.02 });
    for (let i = 0; i < seg; i++) b.at({ ry: (i / seg) * TAU }, () => { b.card(cut.rect(0.12, H - 0.2), P.white, { y: H / 2, z: R - 0.01 }, 0.07); });
    for (const [q, y] of [[-0.78, 1.1], [0.78, 1.1], [-1.57, 1.1], [1.57, 1.1]]) b.at({ ry: q }, () => win(b, { y, z: R + 0.05, w: 0.4, h: 0.72, kind: "arch" }));
    door(b, { z: R + 0.06, w: 0.62, h: 1.1, color: P.plum });
    // Balcony ring with a railing, then the dome with gold ribs.
    b.add(geo.cyl(R + 0.36, R + 0.28, 0.14, 40, 0), P.white, { y: H + 0.05 }); for (let i = 0; i < 30; i++) b.add(geo.cyl(0.02, 0.02, 0.3, 5, 0), P.gold, { x: Math.cos((i / 30) * TAU) * (R + 0.3), y: H + 0.26, z: Math.sin((i / 30) * TAU) * (R + 0.3) }); b.add(geo.ring(R + 0.3, 0.03, 0, 6, 48), P.gold, { y: H + 0.42, rx: PI / 2 });
    b.at({ y: H + 0.1 }, () => {
      b.add(geo.dome(R - 0.02, 0.02, 6, 44, 16), dome); for (let i = 0; i < 12; i++) b.add(new THREE.TorusGeometry(R, 0.03, 6, 24, PI / 2).toNonIndexed(), P.gold, { ry: (i / 12) * TAU });
      b.add(geo.cyl(0.16, 0.2, 0.16, 16, 0), P.gold, { y: R });
      for (const s of [1, -1]) b.add(new THREE.TorusGeometry(R + 0.03, 0.06, 6, 20, 1.15).toNonIndexed(), P.white, { x: s * 0.3, ry: -PI / 2, rz: 0, rx: 0 });
      b.add(new THREE.SphereGeometry(R + 0.015, 10, 16, PI / 2 - 0.19, 0.38, 0.4, 1.1).toNonIndexed(), "#2a1838"); b.glow(new THREE.SphereGeometry(R + 0.02, 6, 14, PI / 2 - 0.13, 0.26, 0.5, 0.95).toNonIndexed(), "#ff9be8", {}, 1.8);
      b.at({ y: 0.9, z: 0.85, rx: 0.85 }, () => { b.add(geo.cyl(0.26, 0.2, 1.3, 20, 0), P.white, { y: 0.5 }); b.add(geo.cyl(0.32, 0.32, 0.3, 20, 0), dome, { y: 1.1 }); b.add(geo.cyl(0.235, 0.235, 0.05, 20, 0), P.gold, { y: 0.72 }); b.glow(geo.cyl(0.24, 0.24, 0.02, 20, 0), "#bfe4ff", { y: 1.26 }, 1.6); });
    });
    const g = b.group(), pts: number[][] = [[-1.5, 4.5], [-0.65, 5.2], [0.35, 4.75], [1.15, 5.35], [1.9, 4.6]], w = k.bake();
    pts.forEach((p, i) => { if (i) { const q = pts[i - 1]; w.add(geo.tube([[q[0], q[1], 0], [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, 0.01], [p[0], p[1], 0]], 0.014, 4, false, 4), P.gold); } }); g.add(w.group());
    const stars = pts.map(([x, y], i) => { const s = paperStar(k, 0.5 + (i % 2) * 0.22); s.position.set(x, y, 0); g.add(s); return s; });
    return { g, top: 5.4, w: 3.8, tick: (t: number) => stars.forEach((s, i) => { s.rotation.y = Math.sin(t * 0.8 + i) * 0.7; s.rotation.z = Math.sin(t * 0.6 + i * 2) * 0.18; }) };
  },

  /** A library of giant stacked books with an open book for a roof. */
  "little-lexicon"(k, a) {
    const b = k.bake(), books: [number, number, number, string, number][] = [[3.5, 0.95, 2.4, a.accent, 0.05], [3.2, 0.78, 2.2, P.navy, -0.07], [2.95, 0.95, 2.1, P.mustard, 0.06], [2.65, 0.66, 1.95, P.pine, -0.05]]; let y = 0.06;
    b.add(geo.box(4.2, 0.16, 3.1, 0.08, 0.14, 6, 8), P.snow, { y: 0.02 });
    books.forEach(([w, h, d, c, ry], i) => b.at({ y, ry }, () => {
      // Pages, two boards and a rounded spine facing the front, with raised bands and a gilt label.
      b.add(geo.box(w - 0.22, h - 0.16, d - 0.24, 0.02, 0.01, i), "#f7efdd", { y: h / 2, z: -0.06 }); for (let j = 1; j < 7; j++) for (const s of [1, -1]) b.card(cut.rect(d - 0.3, 0.012), "#d8cbb0", { x: s * (w / 2 - 0.115), y: 0.08 + ((h - 0.16) * j) / 7, z: -0.06, ry: (s * PI) / 2 }, 0.01);
      for (const q of [0.05, h - 0.05]) b.add(geo.box(w, 0.1, d, 0.04, 0.01, i + 2), c, { y: q });
      b.add(geo.cyl(h / 2, h / 2, w, 24, 0), c, { y: h / 2, z: d / 2 - 0.12, rz: PI / 2, sx: 1, sz: 0.42 });
      const f = d / 2 - 0.12 + h * 0.21; for (const x of [-w * 0.4, -w * 0.34, w * 0.34, w * 0.4]) b.add(geo.cyl(h / 2 + 0.03, h / 2 + 0.03, 0.07, 24, 0), i % 2 ? P.gold : mix(c, "#ffffff", 0.45), { x, y: h / 2, z: d / 2 - 0.12, rz: PI / 2, sz: 0.44 });
      if (i === 0) door(b, { x: 0, z: f - 0.05, w: 0.56, h: 0.8, color: P.choc, light: true }); else for (const x of i === 3 ? [0] : [-w * 0.17, w * 0.17]) win(b, { x, y: h / 2, z: f - 0.03, w: 0.44, h: h * 0.42, sill: false, frame: P.white });
      b.add(geo.puff(cut.drift(w * 0.96, 0.05, 6, i + 2, 0.05), 0.16, 0.04), P.snow, { y: h + 0.0, z: d / 2 - 0.2 }); y += h + 0.02;
    }));
    // The roof: an open book, face down, pages showing.
    b.at({ y: y + 0.1 }, () => { for (const s of [1, -1]) b.at({ x: s * 0.72, y: 0.36, rz: -s * 0.52 }, () => { b.add(geo.box(1.72, 0.09, 1.95, 0.03, 0.01), a.accent, { y: 0.09 }); for (let j = 0; j < 4; j++) b.add(geo.box(1.58 - j * 0.03, 0.03, 1.8 - j * 0.02, 0.01, 0, 0, 2), j % 2 ? "#efe4cd" : "#fbf6ea", { y: 0.02 - j * 0.038 }); b.add(geo.puff(cut.drift(1.86, 1.05, 5, 5 + s, 0.16), 0.12, 0.05, 0.03), P.snow, { x: -s * 0.02, y: 0.14, z: 0, rx: -PI / 2, rz: 0, m: new THREE.Matrix4().makeRotationX(-PI / 2).premultiply(new THREE.Matrix4().makeRotationY(s > 0 ? PI / 2 : -PI / 2)).premultiply(new THREE.Matrix4().makeTranslation(s * 0.15, 0.14, 0)) }); }); b.add(geo.box(0.34, 0.2, 2, 0.09, 0.04), P.snow, { y: 0.9 }); });
    b.card(cut.poly([[-0.13, 0], [0.13, 0], [0.13, 1.7], [-0.13, 1.7]]), P.red, { x: 1.1, y: 1.05, z: 1.36, rx: -0.05 }, 0.03); b.card(cut.poly([[-0.13, 0.2], [0, 0.32], [0.13, 0.2], [0.13, 0.5], [-0.13, 0.5]]), P.red, { x: 1.1, y: 0.86, z: 1.38, rx: -0.05 }, 0.03);
    // A ladder up the stack.
    b.at({ x: -1.45, z: 1.62, rx: -0.2 }, () => { for (const x of [-0.17, 0.17]) b.add(geo.cyl(0.03, 0.03, 2.9, 6, 0), P.wood, { x, y: 1.45 }); for (let i = 0; i < 9; i++) b.add(geo.cyl(0.022, 0.022, 0.34, 6, 0), P.wood, { y: 0.3 + i * 0.29, rz: PI / 2 }); });
    return { g: b.group(), top: y + 1.3, w: 4 };
  },

  /** A winners' podium where second place gets the crown. */
  "second-guess"(k, a) {
    const b = k.bake(), c = a.accent, blocks: [number, number, string, string][] = [[0, 2.05, c, "1"], [-1.5, 1.5, mix(c, "#1a1030", 0.28), "2"], [1.5, 1.05, mix(c, "#ffffff", 0.28), "3"]];
    b.add(geo.box(5.3, 0.16, 2.5, 0.08, 0.14, 7, 8), P.snow, { y: 0.02 });
    // A striped curtain on a frame behind it.
    for (const x of [-2.35, 2.35]) { b.add(geo.cyl(0.09, 0.11, 3.7, 12, 0), P.white, { x, y: 1.85, z: -0.75 }); b.add(geo.ball(0.17, 0, 0, 14, 10), P.gold, { x, y: 3.8, z: -0.75 }); }
    for (let i = 0; i < 15; i++) b.add(geo.cyl(0.17, 0.19, 3, 10, 0.02, i), i % 2 ? "#fbf3e2" : mix(c, "#ffffff", 0.12), { x: -2.18 + i * 0.311, y: 1.95, z: -0.85, sz: 0.55 });
    b.card(cut.scallop(4.75, 0.34, 11), P.berry, { y: 3.3, z: -0.72 }, 0.08); b.add(geo.puff(cut.drift(4.8, 0.12, 9, 4, 0.07), 0.12, 0.05), P.snow, { y: 3.62, z: -0.75 }); lights(b, [-2.35, 3.25, -0.55], [2.35, 3.25, -0.55], { sag: 0.38, n: 13 });
    blocks.forEach(([x, h, col], i) => { b.add(geo.box(1.42, h, 1.45, 0.05, 0.015, i), col, { x, y: h / 2 }); b.card(cut.rect(1.18, h - 0.26, 0.05), mix(col, "#ffffff", 0.12), { x, y: h / 2, z: 0.7 }, 0.05); b.add(geo.box(1.54, 0.12, 1.57, 0.04, 0.01), P.gold, { x, y: h }); b.add(geo.puff(cut.drift(1.46, 0.1, 4, i + 3, 0.07), 0.12, 0.05), P.snow, { x, y: h + 0.06, z: 0.62 }); b.add(geo.box(1.5, 0.12, 1.4, 0.06, 0.05, i), P.snow, { x, y: h + 0.1, z: -0.04 }); });
    // Second place: a silver cup beside the crowned runner-up. First place: a small, plain cup.
    b.at({ x: -1.95, y: 1.62, z: 0.25, s: 0.62 }, () => { b.add(geo.lathe([[0.001, 0], [0.3, 0], [0.3, 0.08], [0.08, 0.16], [0.07, 0.4], [0.34, 0.62], [0.42, 1.05], [0.37, 1.05], [0.28, 0.7], [0.001, 0.6]], 28), "#d5dbe6"); for (const s of [1, -1]) b.add(geo.ring(0.17, 0.035, 0, 6, 18), "#d5dbe6", { x: s * 0.44, y: 0.82 }); });
    b.at({ y: 2.2 }, () => { b.add(geo.box(0.5, 0.3, 0.5, 0.05, 0.02), P.choc, { y: 0.12 }); b.card(cut.star(0.42, 0.19), P.gold, { y: 0.66, z: -0.04 }, 0.09, "#ffe9a8"); });
    const R = rng(8); for (let i = 0; i < 40; i++) b.card(cut.rect(0.09, 0.05), [P.gold, P.rose, P.sky, P.white, P.red][i % 5], { x: (R() - 0.5) * 5, y: 0.13, z: 0.9 + R() * 0.7, rx: -PI / 2 + (R() - 0.5) * 0.5, rz: R() * 3 }, 0.012);
    const g = b.group(); blocks.forEach(([x, h, , n]) => { const s = 0.92, m = k.print(art("pod" + n, 160, 180, (q) => { q.clearRect(0, 0, 160, 180); q.fillStyle = n === "2" ? "#eef1f7" : "#fbf6ea"; q.font = `800 170px ${DISPLAY}`; q.textAlign = "center"; q.fillText(n, 80, 150); }), s * 0.8, s * 0.9, { alphaTest: 0.5 }); m.position.set(x, h / 2 + 0.02, 0.77); g.add(m); });
    const p = person(k, 4, "wave", { medal: "#cfd5df" }); p.root.position.set(-1.4, 1.62, 0.1); g.add(p.root); const cr = k.bake(); cr.card(cut.poly([[-0.2, 0], [0.2, 0], [0.24, 0.24], [0.1, 0.12], [0, 0.28], [-0.1, 0.12], [-0.24, 0.24]]), P.gold, { y: 1.52, z: -0.03 }, 0.07); p.m.add(cr.group());
    return { g, top: 4.2, w: 5, tick: (t: number) => p.act("hop", t * 3.2) };
  },

  /** A clock tower whose clock counts down 4, 3, 2, 1. */
  triveal(k, a) {
    const b = k.bake(), c = a.accent, w = 1.9, H = 4.3;
    b.add(geo.box(w, H, w, 0.05, 0.02, 1), mix(c, "#0d3a3a", 0.22), { y: H / 2 }); b.add(geo.box(w + 0.34, 0.34, w + 0.34, 0.06, 0.04), "#8f8a92", { y: 0.14 }); b.add(geo.box(w + 1, 0.16, w + 1, 0.08, 0.14, 3, 7), P.snow, { y: 0.02 });
    for (let q = 0; q < 4; q++) b.at({ ry: (q * PI) / 2 }, () => {
      for (const s of [1, -1]) for (let i = 0; i < 13; i++) b.card(cut.rect(i % 2 ? 0.34 : 0.22, 0.27, 0.02), mix(P.cream, "#c9b9a8", (i % 3) * 0.12), { x: s * (w / 2 - (i % 2 ? 0.17 : 0.11)), y: 0.46 + i * 0.3, z: w / 2 - 0.02 }, 0.055);
      b.card(cut.rect(w * 0.99, 0.14), P.white, { y: 2.42, z: w / 2 - 0.02 }, 0.12); b.add(geo.puff(cut.drift(w, 0.05, 5, q + 3, 0.05), 0.1, 0.03), P.snow, { y: 2.52, z: w / 2 });
      b.card(cut.poly([[-w / 2 - 0.22, 0], [w / 2 + 0.22, 0], [0, 0.95]]), c, { y: H + 0.25, z: w / 2 + 0.05 }, 0.14); b.card(cut.star(0.2), P.gold, { y: H + 0.56, z: w / 2 + 0.19 }, 0.04);
      if (q) win(b, { y: 3.4, z: w / 2, w: 0.8, h: 0.8, kind: "round", sill: false });
    });
    win(b, { x: 0, y: 1.85, z: w / 2 + 0.01, w: 0.42, h: 0.6, kind: "arch" }); door(b, { z: w / 2 + 0.01, w: 0.62, h: 1.08, color: P.berry });
    b.add(geo.box(w + 0.5, 0.22, w + 0.5, 0.05, 0.01), P.white, { y: H + 0.14 });
    // The spire, shingled in rings, with snow on its shoulders.
    for (let i = 0; i < 9; i++) { const f = i / 9, r = 1.32 * (1 - f), h = 0.42; b.add(new THREE.CylinderGeometry(r * 0.9, r + 0.05, h, 4, 1).toNonIndexed(), i % 2 ? "#3b3a4c" : "#4a475c", { y: H + 0.55 + i * 0.27, ry: PI / 4 }); }
    b.add(geo.cone(0.72, 1.35, 4, 0.03), P.snow, { y: H + 2.38, ry: PI / 4 }); b.add(geo.cyl(0.03, 0.03, 0.7, 6, 0), P.gold, { y: H + 3.2 }); b.add(geo.ball(0.13, 0, 0, 12, 8), P.gold, { y: H + 3.12 }); b.card(cut.poly([[0, 0], [0.62, 0.16], [0, 0.36]]), P.red, { y: H + 3.24, x: 0.02 }, 0.03);
    b.at({ y: 3.4, z: w / 2 + 0.02 }, () => { b.card(cut.circle(0.86), P.gold, {}, 0.1); b.card(cut.circle(0.78), P.white, { z: 0.08 }, 0.05); });
    const g = b.group(), face = k.print(clockCanvas(), 1.46, 1.46, { alphaTest: 0.5, emissive: "#fff1d0", emissiveIntensity: 0.25 }); face.position.set(0, 3.4, w / 2 + 0.165); g.add(face);
    const hb = k.bake(); hb.card(cut.poly([[-0.045, -0.12], [0.045, -0.12], [0.03, 0.42], [0.09, 0.42], [0, 0.6], [-0.09, 0.42], [-0.03, 0.42]]), P.ink, {}, 0.03); hb.card(cut.circle(0.08), P.red, { z: 0.02 }, 0.03); const hand = hb.group(); hand.position.set(0, 3.4, w / 2 + 0.18); g.add(hand);
    return { g, top: 7.6, w: 2.8, tick: (t: number) => { const q = Math.floor(t / 1.4), f = clamp((t / 1.4 - q) * 5, 0, 1); hand.rotation.z = -((q + 1 - (1 - f) ** 3 * (1 + Math.sin(f * 9) * 0.3)) * PI) / 2; } };
  },

  /** A cottage whose windows are tick boxes, with a big green tick on the roof. */
  dodone(k, a) {
    const b = k.bake(), c = mix(a.accent, "#0f6f8a", 0.22), o = house(b, { w: 3.2, d: 2.6, h: 2.1, rise: 1.65, wall: c, roof: "#39495a", seed: 21, clad: "board" }), z = o.fz;
    door(b, { x: 0.85, z: z + 0.03, color: "#23424f" });
    [-0.95, -0.12].forEach((x) => { win(b, { x, y: 1.18, z: z + 0.03, w: 0.5, h: 0.56, bars: false }); b.card(tickShape(0.34), P.pine, { x: x + 0.05, y: 1.2, z: z + 0.12 }, 0.05, "#bfe6cd"); });
    win(b, { x: 0, y: 2.62, z: z + 0.03, w: 0.56, h: 0.56, kind: "round", sill: false });
    b.at({ y: 4.35, z: 0.5 }, () => { b.card(tickShape(1.25, 0.12), P.white, { z: -0.02 }, 0.12); b.card(tickShape(1.25), "#3fae6a", { z: 0.08 }, 0.12, "#b9ecc9"); });
    for (const x of [1.95, 3.25]) b.add(geo.cyl(0.055, 0.06, 2.4, 8, 0), P.woodD, { x, y: 1.2, z: 1.5 }); b.card(cut.rect(1.5, 1.75, 0.04), P.wood, { x: 2.6, y: 1.45, z: 1.5 }, 0.06); b.add(geo.puff(cut.drift(1.5, 0.08, 5, 3, 0.05), 0.12, 0.04), P.snow, { x: 2.6, y: 2.34, z: 1.47 }); chimney(b, 0.95, 2.95, -0.5, 0.95);
    const g = b.group(), l = k.print(todoCanvas(), 1.32, 1.56, { alphaTest: 0.5 }); l.position.set(2.6, 1.44, 1.575); g.add(l);
    return { g, top: 5, w: 4.2, smoke: [[0.95, 4.05, -0.5]] };
  },

  /** A record shop with a striped awning and a record turning on the roof. */
  "mainstream-hipster"(k, a) {
    const b = k.bake(), c = mix(a.accent, "#8a1f55", 0.15), o = house(b, { w: 2.7, d: 3.6, h: 2.5, rise: 1.25, wall: c, roof: "#3a2f42", seed: 25, side: true, clad: "board" }), z = 1.35;
    // Shop window with records in it.
    b.at({ x: -0.6, y: 1.08, z: z + 0.03 }, () => { b.card(cut.hole(cut.rect(1.9, 1.16, 0.04), cut.rect(1.68, 0.94, 0.03)), P.white, {}, 0.1); b.glow(cut.rect(1.72, 0.98), "#ffc06a", { z: 0.012 }, 1.8); for (let i = 0; i < 4; i++) { b.card(cut.circle(0.19), P.ink, { x: -0.6 + i * 0.4, y: -0.2, z: 0.02 }, 0.03); b.card(cut.circle(0.075), [P.red, P.gold, P.sky, P.pine][i], { x: -0.6 + i * 0.4, y: -0.2, z: 0.05 }, 0.015); } b.card(cut.rect(1.7, 0.04), P.white, { y: -0.41, z: 0.02 }, 0.05); b.add(geo.puff(cut.drift(1.9, 0.05, 6, 3, 0.03), 0.1, 0.03), P.snow, { y: -0.6, z: 0.05 }); });
    // Striped awning.
    b.at({ x: -0.6, y: 1.96, z: z + 0.02, rx: -1.02 }, () => { for (let i = 0; i < 8; i++) b.card(cut.scallop(0.262, 0.78, 1), i % 2 ? P.white : P.berry, { x: -0.92 + i * 0.262, y: -0.78 }, 0.05); b.add(geo.puff(cut.drift(2.1, 0.22, 6, 6, 0.09), 0.08, 0.04), P.snow, { y: -0.2, z: 0.06 }); });
    door(b, { x: 1.22, z: z + 0.03, color: "#5c1f43" });
    // The gramophone horn by the door.
    b.add(geo.cyl(0.08, 0.1, 1.45, 10, 0), P.ink, { y: 4.27, z: 0 }); b.add(geo.puff(cut.circle(0.24), 0.08, 0.04), P.snow, { y: 3.97, rx: -PI / 2 });
    chimney(b, -1.35, 3.25, -0.4, 0.9);
    const g = b.group(), disc = new THREE.Group(), db = k.bake(); db.card(cut.circle(1.32), P.white, { z: -0.06 }, 0.05); db.card(cut.circle(1.26), "#1f1b24", { z: -0.02 }, 0.07, "#4a4456"); disc.add(db.group());
    const lab = k.print(vinylCanvas(a.accent), 2.46, 2.46, { alphaTest: 0.5, roughness: 0.55 }), back = lab.clone(); lab.position.z = 0.058; back.position.z = -0.068; back.rotation.y = PI; disc.add(lab, back); const spin = new THREE.Group(); spin.add(disc); spin.position.set(0, 5.8, 0); g.add(spin);
    return { g, top: 7.2, w: 4.4, smoke: [[-1.35, 4.3, -0.4]], tick: (t: number) => { disc.rotation.z = -t * 1.5; spin.rotation.y = Math.sin(t * 0.5) * 0.25; } };
  },

  /** A nursery with a growth chart, alphabet blocks and a moon over the bed. */
  "little-one-percentile"(k, a) {
    const b = k.bake(), o = house(b, { w: 2.8, d: 2.5, h: 1.95, rise: 1.7, wall: "#f3cdb4", roof: a.accent, seed: 31, clad: "timber", beam: "#ffffff", snow: 0.56 }), z = o.fz;
    door(b, { x: 0.72, z: z + 0.03, color: P.sky }); win(b, { x: -0.62, y: 1.12, z: z + 0.03, w: 0.6, h: 0.62, shutter: "#8fc3c9" }); win(b, { y: 2.55, z: z + 0.03, w: 0.56, h: 0.56, kind: "round", sill: false });
    b.card(cut.rect(0.62, 4.3, 0.04), P.white, { x: 2.0, y: 2.15, z: 0.62 }, 0.1); b.add(geo.puff(cut.drift(0.6, 0.08, 2, 4, 0.05), 0.12, 0.04), P.snow, { x: 2.0, y: 4.3, z: 0.6 });
    const cols: [string, string, number, number, number, number][] = [[a.accent, "A", 1.62, 0.31, 2.1, 0.2], ["#5a8fb0", "B", 2.36, 0.31, 2.0, -0.25], [P.mustard, "C", 1.98, 0.93, 2.05, 0.1]];
    cols.forEach(([c, , x, y, zz, ry]) => b.add(geo.box(0.62, 0.62, 0.62, 0.05, 0.01, 1, 4), c, { x, y, z: zz, ry })); b.add(geo.puff(cut.drift(0.58, 0.5, 2, 4, 0.04), 0.06, 0.04), P.snow, { x: 1.98, y: 1.25, z: 2.33, rx: -PI / 2, rz: 0.1 });
    const g = b.group(); cols.forEach(([, n, x, y, zz, ry]) => { const m = k.print(art("blk" + n, 128, 128, (q) => { q.fillStyle = "#fbf6ea"; q.beginPath(); q.roundRect(8, 8, 112, 112, 14); q.fill(); q.fillStyle = "#2a2230"; q.font = `400 100px ${HAND}`; q.textAlign = "center"; q.fillText(n, 64, 98); }), 0.48, 0.48, { alphaTest: 0.5 }); m.position.set(x + Math.sin(ry) * 0.32, y, zz + Math.cos(ry) * 0.32); m.rotation.y = ry; g.add(m); });
    const r = k.print(rulerCanvas(), 0.52, 4.15); r.position.set(2.0, 2.15, 0.725); g.add(r);
    const ab = k.bake(); ab.card(cut.poly([[0, 0], [0.42, 0.2], [0.42, -0.2]]), a.accent, {}, 0.1); ab.card(cut.rect(0.5, 0.4, 0.08), a.accent, { x: 0.6 }, 0.1); const arrow = ab.group(); arrow.position.set(2.2, 2, 0.74); g.add(arrow);
    return { g, top: 4.6, w: 4, tick: (t: number) => { arrow.position.y = 1.0 + (Math.sin(t * 0.7) * 0.5 + 0.5) * 2.7; } };
  },
};

function tickShape(s: number, e = 0) { return cut.poly([[-0.62 * s - e, 0.08 * s], [-0.36 * s, 0.34 * s + e * 1.3], [-0.16 * s, 0.12 * s + e * 1.3], [0.46 * s, 0.78 * s + e * 1.4], [0.72 * s + e * 1.2, 0.52 * s], [-0.16 * s, -0.4 * s - e * 1.4]]); }
/** Shade a surface as smooth, by sharing one normal between triangles that meet at a point. */
function softNormals(g: THREE.BufferGeometry) {
  const p = g.attributes.position, m = new Map<string, Pt3>(), n = g.attributes.normal, key = (i: number) => `${Math.round(p.getX(i) * 500)},${Math.round(p.getY(i) * 500)},${Math.round(p.getZ(i) * 500)}`;
  for (let i = 0; i < p.count; i++) { const q = key(i), e: Pt3 = m.get(q) ?? [0, 0, 0]; e[0] += n.getX(i); e[1] += n.getY(i); e[2] += n.getZ(i); m.set(q, e); }
  for (let i = 0; i < p.count; i++) { const [x, y, z] = m.get(key(i))!, l = Math.hypot(x, y, z) || 1; n.setXYZ(i, x / l, y / l, z / l); }
  return g;
}

/** Brian's log cabin, with a porch light, stacked firewood and skis by the door. */
function cabin(k: Craft): Landmark {
  const b = k.bake(), w = 3.3, d = 2.7, h = 1.95, rise = 1.55;
  b.add(geo.box(w - 0.1, h, d - 0.1, 0.04, 0.01), P.logD, { y: h / 2 }); b.card(cut.poly([[-w / 2, 0], [w / 2, 0], [0, rise]]), P.logD, { y: h, z: -d / 2 + 0.05 }, d - 0.1);
  const r = 0.15, n = Math.round(h / (r * 1.85)), end = (o: Put) => b.card(cut.circle(r * 0.86), "#d9a873", o, 0.02, "#a8744b");
  for (let i = 0; i < n; i++) {
    const y = 0.16 + (i * (h - 0.1)) / n, c = i % 2 ? P.log : mix(P.log, "#5a3420", 0.25);
    for (const s of [1, -1]) { b.add(geo.cyl(r, r, w + 0.5, 12, 0.015, i), c, { y, z: s * (d / 2 - 0.02), rz: PI / 2 }); b.add(geo.cyl(r, r, d + 0.5, 12, 0.015, i + 9), c, { x: s * (w / 2 - 0.02), y: y + 0.07, rx: PI / 2 }); for (const q of [1, -1]) { end({ x: q * (w / 2 + 0.25), y, z: s * (d / 2 - 0.02), ry: (q * PI) / 2 }); end({ x: s * (w / 2 - 0.02), y: y + 0.07, z: q * (d / 2 + 0.25), ry: q > 0 ? 0 : PI }); } }
  }
  for (let i = 0; i < 5; i++) { const y = h + 0.1 + i * 0.27, ww = w * (1 - (y - h) / rise); if (ww > 0.3) b.add(geo.cyl(r, r, ww, 12, 0.01, i), i % 2 ? P.log : mix(P.log, "#5a3420", 0.25), { y, z: d / 2 - 0.02, rz: PI / 2 }); }
  roof(b, { len: d, span: w, y: h, rise, color: "#6a4636", seed: 51, ov: 0.42, oz: 0.5 }); b.add(geo.box(w + 1.2, 0.16, d + 1.2, 0.08, 0.14, 8, 8), P.snow, { y: 0.02 });
  const z = d / 2 + 0.12; door(b, { x: 0.62, z, color: P.pine }); win(b, { x: -0.72, y: 1.05, z, w: 0.74, h: 0.66, shutter: P.berry }); win(b, { y: 2.5, z, w: 0.5, h: 0.5, kind: "round", sill: false }); chimney(b, -0.85, 2.6, -0.55, 1.25);
  for (let i = 0; i < 9; i++) { const row = i < 4 ? 0 : i < 7 ? 1 : 2, x = -1.95 - (i - [0, 4, 7][row]) * 0.24 - row * 0.12; b.add(geo.cyl(0.115, 0.115, 0.75, 10, 0.01, i), P.log, { x, y: 0.2 + row * 0.2, z: 0.75, rx: PI / 2 }); b.card(cut.circle(0.1), "#d9a873", { x, y: 0.2 + row * 0.2, z: 1.12 }, 0.02); }
  b.add(geo.puff(cut.drift(0.7, 0.06, 3, 5, 0.05), 0.6, 0.04), P.snow, { x: -2.3, y: 0.72, z: 0.45 });
  for (const s of [0, 1]) b.at({ x: 1.32 + s * 0.17, y: 0.1, z: z + 0.16, rz: -0.08 + s * 0.13, rx: -0.12 }, () => { b.card(cut.rect(0.1, 1.9, 0.05), s ? P.red : P.gold, { y: 0.95 }, 0.03); b.card(cut.arch(0.1, 0.2), s ? P.red : P.gold, { y: 1.95, z: 0.03, rx: 0.4 }, 0.03); });
  lights(b, [-w / 2 - 0.4, h - 0.12, d / 2 + 0.52], [w / 2 + 0.4, h - 0.12, d / 2 + 0.52], { sag: 0.14, n: 11 });
  const g = b.group(), me = person(k, 0, "wave"); me.root.position.set(2.15, 0.06, z + 0.75); g.add(me.root);
  return { g, top: 4.2, w: 4.4, smoke: [[-0.85, 4, -0.55]], tick: (t: number) => me.act("hop", Math.sin(t * 0.7) > 0.6 ? t * 6 : 0) };
}

/** The cottage for an app that has no building of its own yet. */
function cottage(k: Craft, a: AppInfo): Landmark {
  const b = k.bake(), w = 2.8, h = 2, rise = 1.6, { fz } = house(b, { w, h, rise, d: 2.5, wall: mix(a.accent, "#5a4a5c", 0.2), roof: "#43424f", seed: a.name.length }), z = fz + 0.03;
  door(b, { x: 0.68, z, color: P.pine }); win(b, { x: -0.66, y: 1.1, z, w: 0.56, h: 0.6, shutter: P.white }); win(b, { y: h + rise * 0.4, z, w: 0.5, h: 0.5, kind: "round", sill: false });
  chimney(b, 0.7, h + rise * 0.42, -0.35, 0.9);
  return { g: b.group(), top: h + rise + 0.5, w: 3.4, smoke: [[0.7, h + rise * 0.42 + 1, -0.35]] };
}

/** Build a place by app id ("about" is the cabin). */
export const landmark = (k: Craft, a: AppInfo): Landmark => (a.id === "about" ? cabin(k) : (BUILD[a.id] ?? cottage)(k, a));
