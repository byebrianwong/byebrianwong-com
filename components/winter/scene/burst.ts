// What flies out of a building when you open it: a fountain of thick paper
// pieces that belong to that app (records from the record shop, cereal from the
// cereal box), which flutter down and settle on the pages.

import { P, THREE, TAU, clamp, cut, geo, mix, mk, pen, rng, type Craft } from "./craft";
import type { AppInfo } from "./landmarks";
import { cached, noteCanvas, paperize, starCanvas } from "./paper";

type Piece = { geometry: THREE.BufferGeometry; material: THREE.Material | THREE.Material[] };

const DISPLAY = '"Bricolage Grotesque", system-ui, sans-serif';

/** A big letter or number, cut out of thick card. */
const letter = (k: Craft, t: string, color: string, h = 0.75): Piece =>
  k.figure(cached(`cutletter${t}${color}`, () => {
    const c = mk(200, 220), g = pen(c);
    g.fillStyle = color; g.font = `800 190px ${DISPLAY}`; g.textAlign = "center"; g.fillText(t, 100, 172);
    return paperize(c, { border: 11 });
  }), h, { depth: 0.09, center: true });

/** A piece built from flat card shapes. */
const card = (k: Craft, key: string, draw: (b: ReturnType<Craft["bake"]>) => void): Piece =>
  ({ geometry: k.memo("piece" + key, () => { const b = k.bake(); draw(b); return b.geometry(); }), material: k.paper });

const heart = (s: number) => {
  const h = new THREE.Shape();
  h.moveTo(0, -s); h.bezierCurveTo(-s * 1.5, -s * 0.1, -s * 0.9, s * 1.05, 0, s * 0.42); h.bezierCurveTo(s * 0.9, s * 1.05, s * 1.5, -s * 0.1, 0, -s);
  return h;
};
/** A shape on a slightly bigger white one, like a sticker. */
const sticker = (k: Craft, key: string, shape: (grow: number) => THREE.Shape, color: string) =>
  card(k, key + color, (b) => { b.card(shape(1.16), P.white, { z: -0.05 }, 0.05); b.card(shape(1), color, {}, 0.06); });
const flake = (k: Craft, color: string) => card(k, "flake" + color, (b) => {
  for (let i = 0; i < 3; i++) b.at({ rz: (i * Math.PI) / 3 }, () => { b.card(cut.rect(0.08, 0.78), color, { z: -0.03 }, 0.06); for (const s of [1, -1]) for (const q of [1, -1]) b.card(cut.rect(0.06, 0.2), color, { x: q * 0.07, y: s * 0.27, z: -0.03, rz: -q * s * 0.8 }, 0.05); });
});
const star = (k: Craft, h = 0.6): Piece => k.figure(starCanvas(), h, { depth: 0.06, center: true });
const tick = (k: Craft, color: string) => sticker(k, "tick", (g) => cut.poly([[-0.4 * g, 0.02], [-0.22 * g, 0.2 * g], [-0.1, 0.07 * g], [0.28 * g, 0.42 * g], [0.44 * g, 0.26 * g], [-0.1, -0.28 * g]]), color);
const hexagon = (k: Craft, color: string) => sticker(k, "hex", (g) => cut.hex(0.32 * g), color);

/** Each app's own pieces. */
const PIECES: Record<string, (k: Craft, a: AppInfo) => Piece[]> = {
  // Instant photos and lens stars.
  "wonder-lens": (k, a) => [
    ...["#7fb2cf", "#f0a878", "#4f8a68"].map((sky, i) => card(k, "photo" + i, (b) => {
      b.card(cut.rect(0.72, 0.84, 0.02), P.white, { z: -0.02 }, 0.04); b.card(cut.rect(0.58, 0.54), sky, { y: 0.07, z: 0.02 }, 0.015);
      b.card(cut.circle(0.09), P.gold, { x: 0.13, y: 0.17, z: 0.035 }, 0.01); b.card(cut.poly([[-0.29, -0.2], [0.29, -0.2], [0.1, 0.06], [-0.04, -0.06], [-0.16, 0.1]]), P.white, { z: 0.035 }, 0.012);
    })), star(k, 0.45), flake(k, mix(a.accent, "#ffffff", 0.3)),
  ],
  "mainstream-hipster": (k, a) => [
    ...[a.accent, P.gold, P.sky].map((c) => card(k, "record" + c, (b) => { b.card(cut.circle(0.42), "#1f1b24", { z: -0.03 }, 0.05, "#4a4456"); for (const z of [0.02, -0.045]) { b.card(cut.circle(0.17), c, { z }, 0.015); b.card(cut.circle(0.035), P.white, { z: z * 1.4 }, 0.02); } })),
    k.figure(noteCanvas(), 0.7, { depth: 0.07, center: true }),
  ],
  "edm-atlas": (k, a) => [
    star(k), star(k, 0.36), sticker(k, "bolt", (g) => cut.poly([[0.06 * g, 0.48 * g], [-0.26 * g, -0.06 * g], [-0.03, -0.06 * g], [-0.12 * g, -0.5 * g], [0.26 * g, 0.1 * g], [0.03, 0.1 * g]]), a.accent),
    card(k, "bars", (b) => [0.3, 0.55, 0.75, 0.42].forEach((h, i) => b.card(cut.rect(0.13, h, 0.03), [a.accent, "#8b5cf6", P.sky, P.gold][i], { x: -0.27 + i * 0.18, y: h / 2 - 0.35, z: -0.04 }, 0.08))),
  ],
  // The clue countdown.
  triveal: (k, a) => ["4", "3", "2", "1"].map((n, i) => letter(k, n, [a.accent, P.gold, P.red, P.navy][i], 0.85)).concat([star(k, 0.45)]),
  // Cereal, and a splash of milk.
  "saturday-boring-cereal": (k, a) => [
    ...["#d7a15b", "#c98a45", "#e8bd78"].map((c, i): Piece => ({ geometry: k.memo("loop" + i, () => { const b = k.bake(); b.add(geo.ring(0.24, 0.105, 0.03, 10, 22), c); return b.geometry(); }), material: k.paper })),
    card(k, "milk", (b) => b.add(geo.puff(cut.blob(0.2, 0.15, 5, 0.2, 8), 0.08, 0.05), P.white)), sticker(k, "star", (g) => cut.star(0.32 * g, 0.15 * g), a.accent),
  ],
  "little-lexicon": (k, a) => ["A", "b", "C", "d", "E"].map((t, i) => letter(k, t, [a.accent, P.navy, P.mustard, P.pine, P.berry][i], 0.85)),
  dodone: (k, a) => [tick(k, "#3fae6a"), tick(k, mix(a.accent, "#0f6f8a", 0.3)), card(k, "box", (b) => { b.card(cut.hole(cut.rect(0.5, 0.5, 0.06), cut.rect(0.36, 0.36, 0.03)), "#23424f", {}, 0.07); }), star(k, 0.42)],
  regibee: (k, a) => [
    hexagon(k, a.accent), hexagon(k, mix(a.accent, "#fbe7b0", 0.5)), sticker(k, "heart", (g) => heart(0.3 * g), P.red),
    card(k, "present", (b) => { b.card(cut.rect(0.5, 0.44, 0.03), P.sky, { z: -0.2 }, 0.4); b.card(cut.rect(0.12, 0.46), P.white, { z: -0.21 }, 0.42, P.white); b.card(cut.rect(0.54, 0.12), P.red, { y: 0.2, z: -0.22 }, 0.44, P.red); }),
  ],
  // Second place takes the medal.
  "second-guess": (k, a) => [
    letter(k, "2", a.accent, 0.95), card(k, "medal", (b) => { b.card(cut.poly([[-0.2, 0.62], [0.2, 0.62], [0.07, 0.2], [-0.07, 0.2]]), P.red, { z: -0.03 }, 0.04); b.card(cut.circle(0.28), "#d5dbe6", { z: -0.05 }, 0.09); b.card(cut.star(0.18, 0.08), P.white, { z: 0.04 }, 0.02); }),
    star(k, 0.5), sticker(k, "crown", (g) => cut.poly([[-0.3 * g, -0.18 * g], [0.3 * g, -0.18 * g], [0.36 * g, 0.24 * g], [0.15 * g, 0.03], [0, 0.32 * g], [-0.15 * g, 0.03], [-0.36 * g, 0.24 * g]]), P.gold),
  ],
  "little-one-percentile": (k, a) => [
    sticker(k, "heart", (g) => heart(0.3 * g), a.accent), sticker(k, "heart", (g) => heart(0.26 * g), P.rose), star(k, 0.5),
    // A little footprint.
    card(k, "foot", (b) => { b.card(cut.blob(0.16, 0.25, 2, 0.05, 10), P.sky, { z: -0.03 }, 0.06); for (let i = 0; i < 5; i++) b.card(cut.circle(0.065 - i * 0.007), P.sky, { x: -0.15 + i * 0.08, y: 0.33 - Math.abs(i - 1.2) * 0.035, z: -0.03 }, 0.06); }),
  ],
  about: (k) => [flake(k, P.white), flake(k, "#cfe0f2"), sticker(k, "heart", (g) => heart(0.3 * g), P.red), star(k, 0.45)],
};
const plain = (k: Craft, a: AppInfo): Piece[] => [star(k), sticker(k, "star", (g) => cut.star(0.34 * g, 0.16 * g), a.accent), sticker(k, "heart", (g) => heart(0.28 * g), P.red)];

interface Bit { p: THREE.Vector3; v: THREE.Vector3; r: THREE.Euler; w: THREE.Vector3; s: number; age: number; life: number; sway: number; flat: number }
interface Batch { mesh: THREE.InstancedMesh; bits: Bit[] }

/** How many of each piece, and how many plain scraps go with them. */
const EACH = 9, SCRAPS = 54;

export class Bursts {
  private batches: Batch[] = [];
  private R = rng(41);
  private o = new THREE.Object3D();

  constructor(private k: Craft, private scene: THREE.Scene, private floor: (x: number, z: number) => number) {}

  /** Throw an app's pieces up out of `at`, mostly towards the viewer. */
  burst(app: AppInfo, at: THREE.Vector3, size = 1) {
    const pieces = (PIECES[app.id] ?? plain)(this.k, app);
    for (const p of pieces) this.launch(p, EACH, at, size, 1);
    [app.accent, P.gold, P.white, mix(app.accent, "#ffffff", 0.5)].forEach((c) =>
      this.launch(card(this.k, "scrap" + c, (b) => b.card(cut.rect(0.2, 0.11), c, {}, 0.018)), Math.ceil(SCRAPS / 4), at, size, 1.35));
  }

  private launch(piece: Piece, n: number, at: THREE.Vector3, size: number, fast: number) {
    const R = this.R, mesh = new THREE.InstancedMesh(piece.geometry, piece.material as THREE.Material, n);
    mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; this.scene.add(mesh);
    const bits = Array.from({ length: n }, (): Bit => {
      const a = R() * TAU, out = (1 + R() * 3.4) * fast;
      return {
        p: at.clone().add(new THREE.Vector3((R() - 0.5) * 0.7, -0.4 * R(), (R() - 0.5) * 0.7)),
        v: new THREE.Vector3(Math.cos(a) * out, (7 + R() * 5.5) * Math.sqrt(size) * (fast > 1 ? 1.05 : 1), Math.sin(a) * out + 1.6),
        r: new THREE.Euler(R() * TAU, R() * TAU, R() * TAU), w: new THREE.Vector3((R() - 0.5) * 11, (R() - 0.5) * 11, (R() - 0.5) * 11),
        s: (0.8 + R() * 0.45) * size, age: -R() * 0.22, life: 4.6 + R() * 1.8, sway: R() * TAU, flat: 0,
      };
    });
    this.batches.push({ mesh, bits });
    this.draw(this.batches[this.batches.length - 1]);
  }

  private draw({ mesh, bits }: Batch) {
    const o = this.o;
    bits.forEach((b, i) => {
      o.position.copy(b.p); o.rotation.copy(b.r);
      o.scale.setScalar(Math.max(0.0001, b.s * clamp(b.age * 9, 0, 1) * clamp((b.life - b.age) * 2.2, 0, 1)));
      o.updateMatrix(); mesh.setMatrixAt(i, o.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  }

  update(dt: number) {
    if (!dt) return;
    this.batches = this.batches.filter((batch) => {
      let alive = false;
      for (const b of batch.bits) {
        b.age += dt;
        if (b.age < b.life) alive = true;
        if (b.age <= 0) continue;
        const ground = this.floor(b.p.x, b.p.z) + 0.05;
        if (b.p.y > ground || b.v.y > 0) {
          // Paper shoots up like a stone, then falls like paper: slowly, rocking from side to side.
          b.v.y = Math.max(b.v.y - 13 * dt, -2.6 - b.s * 0.5);
          const drag = Math.exp(-dt * 1.1); b.v.x *= drag; b.v.z *= drag;
          b.p.addScaledVector(b.v, dt);
          if (b.v.y < 0) { b.p.x += Math.sin(b.age * 5 + b.sway) * dt * 1.1; b.p.z += Math.cos(b.age * 4 + b.sway) * dt * 0.5; }
          b.r.x += b.w.x * dt; b.r.y += b.w.y * dt; b.r.z += b.w.z * dt;
          b.w.multiplyScalar(Math.exp(-dt * 0.7));
        } else {
          // Landed: lie flat on the page.
          b.flat = Math.min(1, b.flat + dt * 6); b.p.y = ground;
          const lie = (Math.round((b.r.x + Math.PI / 2) / Math.PI) * Math.PI) - Math.PI / 2;
          b.r.x += (lie - b.r.x) * b.flat; b.r.y += (Math.round(b.r.y / Math.PI) * Math.PI - b.r.y) * b.flat;
        }
      }
      if (alive) this.draw(batch); else { this.scene.remove(batch.mesh); batch.mesh.dispose(); }
      return alive;
    });
  }
}
