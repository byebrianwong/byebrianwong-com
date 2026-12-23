// Lantern Night: a shadow box after dark. Sheets of cut paper stand one behind
// another, darkest at the front and palest at the back, with light between them.
// Moving the pointer slides the layers past each other.

import { P, THREE, TAU, blurred, clamp, cut, geo, lerp, mix, mk, rng } from "../kit/craft.js";
import { landmark } from "../kit/landmarks.js";
import { dog, grandTree, lamp, paperStar, person, pineOutline, sign, smoke, snowfall, snowman } from "../kit/nature.js";
import { APPS } from "../data.js";

/** Front street and the hill behind it: [x, row, scale]. */
const AT = {
  "saturday-boring-cereal": [-16.6, 0, 0.98], "wonder-lens": [-11.2, 0, 1.0], regibee: [-5.6, 0, 0.98], "little-one-percentile": [5.6, 0, 1.0], about: [11.3, 0, 1.0], "second-guess": [16.9, 0, 0.92],
  "little-lexicon": [-13.6, 1, 1.0], "edm-atlas": [-7.2, 1, 1.05], triveal: [0.1, 1, 1.05], "mainstream-hipster": [7.4, 1, 1.0], dodone: [13.8, 1, 1.0],
};
const ROW = [{ y: 0, z: -3 }, { y: 6.6, z: -10 }];

export default function lanternNight(st) {
  const { scene, k } = st, R = rng(21);
  st.backdrop((g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, "#10164a"); gr.addColorStop(0.3, "#2a2f86"); gr.addColorStop(0.52, "#6a5ab4"); gr.addColorStop(0.68, "#c983b8"); gr.addColorStop(0.8, "#f5b39c"); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 240; i++) { const y = R() ** 1.6 * h * 0.6, r = 0.5 + R() * 1.3; g.globalAlpha = 0.35 + R() * 0.6; g.fillStyle = i % 5 ? "#fff" : "#ffe2a8"; g.beginPath(); g.arc(R() * w, y, r, 0, TAU); g.fill(); } g.globalAlpha = 1;
  }, 1600, 1000);
  st.fill("#9fb0ff", "#5a458c", 1.45); st.sun("#c3cfff", 1.7, [-9, 15, 22], 25, [0, 4, -4], { soft: 4 }); st.dir("#ffb7c9", 0.55, [4, 6, -20]);
  for (const [x, y, z, q] of [[-13.8, 2.6, 0.8, 15], [-4.2, 2.6, 0.8, 15], [4.6, 2.6, 0.8, 15], [13.8, 2.6, 0.8, 15], [-10, 9.4, -6.2, 18], [4, 9.4, -6.2, 18], [11, 9.4, -6.2, 16]]) st.point("#ffa95a", q, x, y, z, 11);

  /** The top edge of a hill. */
  const ridge = (seed, y, amp) => (x) => y + amp * (Math.sin(x * 0.13 + seed) + 0.5 * Math.sin(x * 0.31 + seed * 2.1) + 0.22 * Math.sin(x * 0.72 + seed * 0.6));
  /** One sheet: a wide hill with a wavy top, an optional strip of snow, and pines cut from the same paper. */
  const hill = (z, f, color, { cap, pines = 0, h = [2, 4], tint = color, keep = () => true, floor = -34, reach = 62, edge = mix(color, "#ffffff", 0.35) } = {}) => {
    const b = k.bake(), N = 150, xs = [...Array(N + 1)].map((_, i) => lerp(-reach, reach, i / N));
    b.card(cut.poly([[-reach, floor], [reach, floor], ...xs.slice().reverse().map((x) => [x, f(x)])]), color, { z }, 0.3, edge);
    if (cap) b.card(cut.poly([...xs.map((x) => [x, f(x) - 0.55 - 0.32 * Math.abs(Math.sin(x * 0.9 + z)) - 0.16 * Math.sin(x * 2.3)]), ...xs.slice().reverse().map((x) => [x, f(x) + 0.06])]), cap, { z: z + 0.3 }, 0.12, "#ffffff");
    for (let i = 0; i < pines; i++) { const x = lerp(-reach * 0.62, reach * 0.62, (i + R()) / pines); if (!keep(x)) continue; const hh = lerp(h[0], h[1], R()), w = hh * (0.46 + R() * 0.14), t = 4 + (i % 2); b.card(pineOutline(w, hh, t), i % 3 ? tint : mix(tint, "#ffffff", 0.08), { x, y: f(x) - 0.25, z: z - 0.18 - (i % 3) * 0.16, rz: (R() - 0.5) * 0.04 }, 0.09, mix(tint, "#ffffff", 0.45)); }
    const g = b.group(); scene.add(g); return g;
  };
  /** Light caught between two sheets. */
  const mist = (z, y, h, color, a) => { const c = mk(8, 128), g = c.getContext("2d"), gr = g.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, "rgba(255,255,255,0)"); gr.addColorStop(0.55, "rgba(255,255,255,.55)"); gr.addColorStop(1, "rgba(255,255,255,1)"); g.fillStyle = gr; g.fillRect(0, 0, 8, 128); const m = new THREE.Mesh(new THREE.PlaneGeometry(150, h), new THREE.MeshBasicMaterial({ map: k.tex(c), color, transparent: true, opacity: a, depthWrite: false })); m.position.set(0, y + h / 2, z); scene.add(m); return m; };

  // From the back: the moon, the northern lights, two ranges of mountains, forests.
  { const moon = new THREE.Mesh(new THREE.CircleGeometry(4.5, 72), new THREE.MeshBasicMaterial({ color: new THREE.Color("#ffe9bd").multiplyScalar(1.35) })); moon.position.set(12.5, 13.4, -39); scene.add(moon);
    const c = k.bake(); for (const [x, y, r] of [[-1.6, 1.4, 0.75], [1.3, -0.5, 1.05], [-0.7, -2, 0.55], [2.2, 1.9, 0.42], [-2.7, -0.5, 0.4]]) c.glow(cut.circle(r), "#f3d49c", { x: 12.5 + x, y: 13.4 + y, z: -38.95 }, 1.05); scene.add(c.group());
    const hc = mk(256, 256), g = hc.getContext("2d"), gr = g.createRadialGradient(128, 128, 30, 128, 128, 128); gr.addColorStop(0, "rgba(255,226,180,.75)"); gr.addColorStop(0.35, "rgba(255,190,170,.28)"); gr.addColorStop(1, "rgba(255,170,190,0)"); g.fillStyle = gr; g.fillRect(0, 0, 256, 256); const halo = new THREE.Mesh(new THREE.PlaneGeometry(34, 34), new THREE.MeshBasicMaterial({ map: k.tex(hc), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); halo.position.set(12.5, 13.4, -39.5); scene.add(halo); }
  const aur = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 } }, vertexShader: "varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }",
    fragmentShader: `varying vec2 u; uniform float t; float n(float x){ return sin(x)*.5+sin(x*2.3+1.7)*.3+sin(x*5.1+.4)*.2; }
    vec3 band(float o, float s, vec3 a, vec3 b){ float base = .2+o+.12*n(u.x*5.+t*.11*s+o*20.); float d = (u.y-base)/.62; if (d<0.||d>1.) return vec3(0.); float q = floor(d*7.)/7.; float e = 1.-smoothstep(0.,.10, fract(d*7.));
      float ray = .72+.28*n(u.x*62.+n(u.x*9.+t*.2*s)*4.+t*.3); return mix(a,b,q)*pow(1.-q,2.2)*(ray+e*.3)*smoothstep(0.,.25,u.x)*smoothstep(.95,.6,u.x); }
    void main(){ vec3 c = band(.05,1.,vec3(.15,.95,.72),vec3(.4,.2,.95))*.5 + band(.24,-1.3,vec3(.25,.75,.95),vec3(.85,.25,.7))*.26; gl_FragColor = vec4(c, 1.); }` });
  { const m = new THREE.Mesh(new THREE.PlaneGeometry(92, 24), aur); m.position.set(-8, 15, -41); scene.add(m); st.movers.push((t) => { aur.uniforms.t.value = t; }); }
  const range = (z, y, h, color, snow, seed) => { const b = k.bake(), r = rng(seed), pk = []; let x = -52; while (x < 52) { pk.push([x, y + h * (0.55 + r() * 0.5)]); x += 6 + r() * 4.5; } const pts = [[-60, -30]]; pk.forEach(([px, py], i) => { if (i) { const q = pk[i - 1]; pts.push([(px + q[0]) / 2 + (r() - 0.5), Math.min(py, q[1]) - h * 0.34]); } pts.push([px, py]); }); pts.push([60, -30]); b.card(cut.poly(pts.reverse()), color, { z }, 0.3, "#ffffff");
    pk.forEach(([px, py]) => { const q = h * 0.36; b.card(cut.poly([[px, py + 0.04], [px - q * 0.6, py - q * 0.8], [px - q * 0.28, py - q * 0.62], [px - q * 0.06, py - q], [px + q * 0.24, py - q * 0.64], [px + q * 0.62, py - q * 0.84]]), snow, { z: z + 0.3 }, 0.12, "#ffffff"); }); scene.add(b.group()); };
  range(-33, 8.4, 6.4, "#8d92e2", "#d9dcff", 4); mist(-30, 3, 13, "#f0a6c8", 0.62); range(-27, 7.0, 5, "#6a77cf", "#bfc8fb", 9); mist(-25, 3, 9.5, "#c79be0", 0.5);
  hill(-21, ridge(2, 8.8, 0.7), "#5263bd", { pines: 58, h: [2.2, 4.4], cap: "#8f9de6" }); mist(-19.4, 3, 9.4, "#9f9cf0", 0.46);
  hill(-16, ridge(5, 7.9, 0.5), "#3a4da6", { pines: 46, h: [2.6, 5], cap: "#7c8dde" }); mist(-14.2, 3, 8, "#8b95f0", 0.32);

  // The village: a hill row and a street, squashed front to back like a paper relief.
  const up = ridge(1, ROW[1].y, 0.16), low = ridge(4, ROW[0].y, 0.1);
  const shelf = (row, f, near, far, color) => { const g = new THREE.PlaneGeometry(124, near - far, 200, 1).rotateX(-Math.PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, f(p.getX(i))); g.computeVertexNormals(); const m = new THREE.Mesh(g, k.sheet(color, { repeat: 12 })); m.position.z = (near + far) / 2; m.receiveShadow = true; scene.add(m); };
  shelf(1, up, -6.6, -13, "#e3e7ff"); hill(-6.9, up, "#7f8fdf", { cap: "#f3f3ff" }); shelf(0, low, -0.2, -6.8, "#e9ecff"); hill(-0.5, low, "#5a6cc6", { cap: "#f6f5ff" });
  for (const a of APPS) {
    const [x, r, s] = AT[a.id], f = r ? up : low, L = landmark(k, a), g = new THREE.Group(); L.g.scale.set(s, s, s * 0.55); g.add(L.g); g.position.set(x, f(x) - 0.03, ROW[r].z); scene.add(g);
    L.tick && st.movers.push(L.tick); (L.smoke ?? []).forEach(([sx, sy, sz]) => st.movers.push(smoke(k, L.g, sx, sy, sz, 0.9, "#c9cdf6"))); st.spot(a.id, L.g, L.top + 0.2);
    const sg = sign(k, a.name, a.accent, 2.5); sg.position.set(x + (a.id === "triveal" ? 1.9 : r ? 0 : -0.7), f(x), ROW[r].z + (r ? 2.35 : 2.0)); sg.scale.setScalar(0.92); scene.add(sg);
  }
  const tree = grandTree(k, { h: 7, r: 2.35, tiers: 8 }); tree.g.position.set(0, low(0), -3.2); tree.g.scale.z = 0.7; scene.add(tree.g); st.movers.push((t) => { tree.star.rotation.y = t * 0.7; });
  { const b = k.bake(), cols = ["#2b5f63", "#24505e", "#37706c"]; const pine = (x, f, z, h, i) => { b.card(pineOutline(h * 0.58, h, 4, 0.05), "#dfe5ff", { x, y: f(x) - 0.15, z: z - 0.07 }, 0.06); b.card(pineOutline(h * 0.58, h, 4), cols[i % 3], { x, y: f(x) - 0.15, z }, 0.09, "#dfe5ff"); };
    [-19.9, -14, -8.4, -2.9, 2.9, 8.4, 14.2, 19.9].forEach((x, i) => { pine(x, low, -4.6, 3 + (i % 3) * 0.7, i); pine(x + 0.8, low, -5.2, 4 + (i % 2), i + 1); }); [-17.6, -10.4, -3.6, 3.7, 10.7, 17.4, -20.4, 20.6].forEach((x, i) => { pine(x, up, -11.4, 3.2 + (i % 3) * 0.8, i); pine(x - 0.9, up, -12, 4.4 + (i % 2) * 0.8, i + 2); });
    for (const x of [-14, -2.7, 2.7, 14.2]) b.at({ x, y: low(x), z: -0.95 }, () => lamp(b, 2.3)); b.at({ x: -3.2, y: low(-3.2), z: -1.5 }, () => snowman(b, 0.95)); scene.add(b.group()); }

  // Paper lanterns: strung over the street, and let go into the sky.
  const lantern = (b, r, h, top, low2, o) => { const pts = [[0.001, 0]]; for (let i = 0; i <= 8; i++) { const u = i / 8; pts.push([r * (0.5 + 0.5 * Math.sin(u * Math.PI) ** 0.7) * (i % 2 ? 1.05 : 0.95), u * h]); } pts.push([0.001, h]); b.at(o, () => { b.glow(geo.lathe(pts, 18), "#ffffff", {}, 1); const q = b.glows.at(-1), p = q.attributes.position, c = q.attributes.color; q.computeBoundingBox(); const { min, max } = q.boundingBox, a = new THREE.Color(low2).multiplyScalar(1.75), z = new THREE.Color(top).multiplyScalar(0.95), m = new THREE.Color(); for (let i = 0; i < p.count; i++) { m.lerpColors(a, z, clamp((p.getY(i) - min.y) / (max.y - min.y), 0, 1)); c.setXYZ(i, m.r, m.g, m.b); } b.add(geo.cyl(r * 0.45, r * 0.45, h * 0.09, 14, 0), "#33285c", { y: h }); b.add(geo.cyl(r * 0.45, r * 0.45, h * 0.07, 14, 0), "#33285c", { y: 0 }); }); };
  { const b = k.bake(), z = -0.7, posts = [-21, -8.45, 0, 8.45, 21], y = 6.75, cols = [["#e5533d", "#ffb35c"], ["#f29a3f", "#ffd98a"], ["#e0608f", "#ffb9a8"], ["#f6d9a0", "#fff0c8"]];
    for (let j = 0; j < 4; j++) { const a = posts[j], c = posts[j + 1], at = (u) => [lerp(a, c, u), y - Math.sin(u * Math.PI) * 0.95]; b.add(geo.tube([...Array(9)].map((_, i) => [...at(i / 8), z]), 0.022, 24, false, 4), "#c8cdf5"); for (let i = 0; i < 5; i++) { const [x, yy] = at((i + 0.5) / 5), q = cols[(i + j * 2) % 4], s = 0.36 + ((i * 7 + j) % 3) * 0.07; b.add(geo.cyl(0.012, 0.012, 0.3, 4, 0), "#c8cdf5", { x, y: yy - 0.14, z }); lantern(b, s, s * 2, q[0], q[1], { x, y: yy - 0.28 - s * 2, z }); } }
    for (const x of posts.slice(1, 4)) if (x) { b.add(geo.cyl(0.06, 0.08, y, 8, 0), "#2c2a63", { x, y: y / 2, z: z - 0.1 }); b.add(geo.ball(0.13, 0, 0, 10, 8), P.gold, { x, y: y + 0.06, z: z - 0.1 }); } scene.add(b.group()); }
  { const b = k.bake(); lantern(b, 0.42, 1.1, "#f0693c", "#ffd58a", {}); const g = b.glows[0]; b.glows = []; b.parts = []; const n = 34, im = new THREE.InstancedMesh(g, k.light, n), o = new THREE.Object3D(), d = [...Array(n)].map((_, i) => ({ x: lerp(-30, 30, ((i * 0.618) % 1)), z: lerp(-37, -14, R()), y: R(), s: 0.75 + R() * 0.65, v: 0.5 + R() * 0.5 })); im.frustumCulled = false; scene.add(im);
    st.movers.push((t) => { d.forEach((q, i) => { const u = (q.y + t * 0.0085 * q.v) % 1; o.position.set(q.x + Math.sin(t * 0.23 + i) * 0.9 + u * 3, 8 + u * 17, q.z); o.rotation.set(Math.sin(t * 0.6 + i) * 0.08, t * 0.2 + i, Math.sin(t * 0.5 + i * 2) * 0.1); o.scale.setScalar(q.s * clamp(u * 9, 0, 1) * clamp((1 - u) * 7, 0, 1) + 0.001); o.updateMatrix(); im.setMatrixAt(i, o.matrix); }); im.instanceMatrix.needsUpdate = true; }); }

  // The frozen river: a tilted sheet printed with the lights of the street.
  const RV = [[-0.4, -0.55], [7.2, -5.4]], ice = mk(2048, 420), g = ice.getContext("2d");
  { const gr = g.createLinearGradient(0, 0, 0, 420); gr.addColorStop(0, "#a9b4f2"); gr.addColorStop(0.3, "#7488d8"); gr.addColorStop(1, "#38489c"); g.fillStyle = gr; g.fillRect(0, 0, 2048, 420); const X = (x) => ((x + 40) / 80) * 2048;
    blurred(g, 7, (g) => { for (const [x, c, w] of [[-16.6, "255,205,110", 60], [-11.2, "170,235,205", 54], [-5.6, "255,180,80", 62], [0, "255,220,140", 46], [5.6, "255,150,110", 58], [11.3, "255,185,110", 62], [16.9, "190,150,255", 58], [-14, "255,214,140", 14], [-8.5, "255,214,140", 14], [-2.6, "255,214,140", 14], [2.6, "255,214,140", 14], [8.5, "255,214,140", 14], [14.2, "255,214,140", 14]]) for (let i = 0; i < 30; i++) { const u = i / 30; g.fillStyle = `rgba(${c},${0.95 * (1 - u) ** 1.05})`; const ww = w * (1.05 - 0.4 * u) * (0.7 + R() * 0.6); g.beginPath(); g.ellipse(X(x) + (R() - 0.5) * 24, 6 + u * 380, ww, 5.5, 0, 0, TAU); g.fill(); } });
    g.lineCap = "round"; for (let i = 0; i < 70; i++) { g.strokeStyle = `rgba(235,240,255,${0.18 + R() * 0.3})`; g.lineWidth = 1 + R() * 1.6; const x = R() * 2048, y = 40 + R() * 350; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 60 + R() * 90, y - 16 + R() * 32, x + 130 + R() * 140, y - 8 + R() * 16); g.stroke(); } }
  { const dy = RV[1][1] - RV[0][1], dz = RV[1][0] - RV[0][0], m = new THREE.Mesh(new THREE.PlaneGeometry(80, Math.hypot(dy, dz)), new THREE.MeshBasicMaterial({ map: k.tex(ice), color: "#e4e6ff" })); m.position.set(0, (RV[0][1] + RV[1][1]) / 2, (RV[0][0] + RV[1][0]) / 2); m.rotation.x = -Math.PI / 2 + Math.atan2(-dy, dz); scene.add(m); }
  const onIce = (u) => [lerp(RV[0][1], RV[1][1], u), lerp(RV[0][0], RV[1][0], u)];
  [[-9, 0.32, 5, 0.33, 0], [3.5, 0.24, 6, 0.27, 1], [11, 0.42, 4.5, -0.3, 2], [-2.5, 0.52, 7, -0.22, 3], [7, 0.58, 5, 0.25, 4], [-13.5, 0.5, 4, -0.28, 5], [-6, 0.18, 4, 0.3, 1], [14, 0.2, 3, 0.26, 0], [1, 0.4, 5, -0.31, 4]].forEach(([x, u, w, sp, i]) => { const q = person(k, i, "skate", { skates: true, kid: i % 4 === 2 }), h = new THREE.Group(); h.add(q.root); h.scale.setScalar(1.06 + u * 0.3); scene.add(h); st.movers.push((t) => { const a = t * sp + i * 1.7, [y, z] = onIce(u + Math.sin(a * 2) * 0.05); h.position.set(x + Math.sin(a) * w, y, z); q.face(Math.cos(a) * sp); q.act("skate", t * 3 + i); }); });
  // Street life.
  for (let i = 0; i < 5; i++) { const q = person(k, i + 1, "walk", { kid: i === 3 }), h = new THREE.Group(); h.add(q.root); scene.add(h); st.movers.push((t) => { const L = 38, sp = (0.55 + i * 0.07) * (i % 2 ? 1 : -1), x = ((((i * 9 + t * sp) % L) + L) % L) - L / 2; h.position.set(x, low(x), -0.98 + (i % 2) * 0.16); q.face(sp); q.act("walk", t * 6 + i); }); }
  { const d = dog(k), h = new THREE.Group(); h.add(d); scene.add(h); st.movers.push((t) => { const x = (((8 + t * 0.62) % 38) + 38) % 38 - 19; h.position.set(x + 1.1, low(x), -0.9); d.position.y = Math.abs(Math.sin(t * 10)) * 0.06; }); }

  // The near bank, almost black: pines, and two people watching the lights.
  const bank = (x) => -4.25 + 0.004 * x * x + 0.22 * Math.sin(x * 0.4 + 1);
  hill(7.4, bank, "#1d2766", { cap: "#4a5bb8", pines: 0 });
  { const b = k.bake(); [[-17.3, 7.4], [-15.3, 5.2], [-13.6, 3.9], [-19.4, 8.6], [-12.0, 2.8], [17.6, 7.6], [15.6, 5.4], [13.9, 4.0], [19.8, 8.8], [12.3, 2.9]].forEach(([x, h], i) => { const c = ["#182058", "#1f2a6c", "#161c4e"][i % 3]; b.card(pineOutline(h * 0.55, h, 5), c, { x, y: bank(x) - 0.4, z: 7.9 + (i % 3) * 0.28 }, 0.12, "#5566c4"); for (let j = 0; j < 7; j++) b.glow(geo.ball(0.055, 0, 0, 6, 5), ["#ffd08a", "#ff9d7a", "#a8d8ff"][j % 3], { x: x + (R() - 0.5) * h * 0.34 * (1 - j / 9), y: bank(x) + h * (0.12 + j * 0.105), z: 8.1 + (i % 3) * 0.28 }, 4); }); scene.add(b.group()); }
  [[-6.6, 2, "stand"], [-5.7, 4, "wave"], [6.4, 0, "wave"]].forEach(([x, o, p], i) => { const q = person(k, o, p, { h: 2.0 }); q.root.position.set(x, bank(x) - 0.02, 7.95); scene.add(q.root); st.movers.push((t) => q.act("sway", t * 1.6 + i)); });

  // The box itself: three nested frames with stars punched through, lit from behind.
  const frame = (z, a, h, color, holes) => {
    const sh = cut.rect(190, 130), path = [], cy = 5; for (let i = 0; i < 160; i++) { const q = (i / 160) * TAU, c = Math.cos(q), s = Math.sin(q), wv = 1 + 0.012 * Math.sin(q * 18 + z) + 0.008 * Math.sin(q * 7 + z * 2); path.push([Math.sign(c) * Math.abs(c) ** 0.42 * a * wv, cy + Math.sign(s) * Math.abs(s) ** 0.5 * h * wv]); }
    cut.hole(sh, cut.poly(path)); if (holes) { const r = rng(z); let n = 0; for (let i = 0; i < 900 && n < 210; i++) { const x = (r() - 0.5) * 84, y = cy + (r() - 0.5) * 62; if ((Math.abs(x) / (a + 0.75)) ** 2.38 + (Math.abs(y - cy) / (h + 0.7)) ** 2 < 1) continue; const q = 0.16 + r() * 0.3; if (holes.some(([hx, hy, hr]) => Math.hypot(hx - x, hy - y) < hr + q + 0.4)) continue; holes.push([x, y, q]); n++; cut.hole(sh, i % 3 ? cut.star(q, q * 0.42, 4) : cut.star(q, q * 0.45), x, y); } }
    const b = k.bake(); b.card(sh, color, { z }, 0.35, mix(color, "#aab4ff", 0.42)); const g2 = b.group(); g2.children[0].castShadow = false; scene.add(g2);
    if (holes) { const s2 = cut.rect(190, 130); cut.hole(s2, cut.poly(path.map(([x, y]) => [x * 1.02, cy + (y - cy) * 1.02]))); const m = new THREE.Mesh(new THREE.ShapeGeometry(s2), new THREE.MeshBasicMaterial({ color: new THREE.Color("#ffbf6e").multiplyScalar(1.7) })); m.position.z = z - 0.1; scene.add(m); }
  };
  frame(14, 15.7, 8.85, "#141d55", []); frame(11.2, 16.3, 9.02, "#223080"); frame(8.9, 16.9, 9.2, "#3346a6");
  { for (const [x, len, h] of [[-12.4, 2.6, 1.0], [-9.2, 1.3, 0.75], [-6, 3.0, 0.9], [6.8, 1.6, 0.8], [9.7, 3.3, 1.05], [12.7, 1.9, 0.75]]) { const p = new THREE.Group(), s = paperStar(k, h); p.position.set(x, 14.6, 10.4); s.position.y = -len; p.add(s); const q = k.bake(); q.add(geo.cyl(0.013, 0.013, len, 4, 0), "#d5dbff", { y: -len / 2 }); p.add(q.group()); scene.add(p); st.movers.push((t) => { p.rotation.z = Math.sin(t * 0.7 + x) * 0.04; s.rotation.y = Math.sin(t * 0.5 + x) * 0.9; }); } }
  st.movers.push(snowfall(k, scene, { n: 700, box: [26, 24, 13], at: [0, -6, -8], size: 0.15, speed: 0.75, opacity: 0.9 }));

  const r = st.rig; r.target.set(0, 4.1, -4); r.dist = 58; r.el = 0.05; r.fov = 27; r.sway = [0.1, 0.045]; r.shift = [2.6, 1.0]; r.follow = 0.55; r.aspect = 1.72; r.narrow = 1.9; r.focus = (d) => d - 1;
  st.dark.look({ sky: 0, sharp: 13, fall: 34, blur: 6, exp: 1.18, sat: 1.12, con: 0.22, vig: 0.5, vigCol: "#6f6fc0", aoRadius: 1.4, aoPower: 1.5, aoTint: "#2a2470", bloom: 0.55, knee: 1.1, shadow: [0.0, 0, 0.03], light: [0.01, 0.0, 0.0] });
}
