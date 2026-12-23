// Snow Globe: the whole town under glass on a windowsill at dusk. Drag to turn
// it; drag fast (or shake it) and the snow lifts off the ground and swirls.

import { P, THREE, TAU, blurred, clamp, cut, geo, lerp, mk, rng } from "../kit/craft.js";
import { landmark, neighbour } from "../kit/landmarks.js";
import { conePine, dog, gift, grandTree, lamp, lights, person, pineOutline, pineSet, plant, sign, smoke, snowman } from "../kit/nature.js";
import { APPS } from "../data.js";

const G = 10.5, CY = 4.9; // the glass: its radius, and its centre above the island's rim
const HAND = '"Caveat Brush", cursive', DISPLAY = '"Bricolage Grotesque", system-ui, sans-serif';
/** Buildings on two rings around the tree: [angle in turns, distance, scale, how high the ground is there]. */
const AT = {
  "wonder-lens": [0.0, 7.0, 0.82], "little-lexicon": [0.125, 6.95, 0.8], "second-guess": [0.255, 7.0, 0.74], dodone: [0.38, 6.95, 0.8], regibee: [0.5, 7.0, 0.8], "edm-atlas": [0.62, 6.95, 0.84], about: [0.745, 7.0, 0.8], "saturday-boring-cereal": [0.872, 6.95, 0.8],
  triveal: [0.935, 3.2, 0.86], "mainstream-hipster": [0.24, 3.3, 0.76], "little-one-percentile": [0.6, 3.3, 0.76],
};

export default function snowGlobe(st) {
  const { scene, k } = st, R = rng(9);
  // A window at blue hour, far out of focus.
  st.backdrop((g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, "#1d2f5c"); gr.addColorStop(0.42, "#4a5a93"); gr.addColorStop(0.62, "#c58a92"); gr.addColorStop(0.74, "#e8a883"); gr.addColorStop(1, "#5a3a4e"); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    blurred(g, 15, (g) => { g.fillStyle = "#33416f"; g.beginPath(); g.moveTo(0, h * 0.7); for (let i = 0; i <= 16; i++) g.lineTo((i / 16) * w, h * (0.66 - 0.06 * Math.sin(i * 1.7) - 0.03 * Math.sin(i * 3.1))); g.lineTo(w, h); g.lineTo(0, h); g.fill(); });
    blurred(g, 5, (g) => { for (let i = 0; i < 46; i++) { const x = R() * w, y = h * (0.45 + R() * 0.32), r = 8 + R() * 22; g.fillStyle = ["rgba(255,196,110,.5)", "rgba(255,226,170,.42)", "rgba(255,140,110,.4)", "rgba(170,205,255,.32)"][i % 4]; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); } });
    blurred(g, 9, (g) => { g.fillStyle = "#e9e2ea"; for (const x of [0.02, 0.985]) g.fillRect(w * x - 26, 0, 52, h); g.fillRect(0, h * 0.1, w, 26); });
  }, 1600, 1000);
  st.fill("#aebcf0", "#8d6478", 1.25); st.sun("#ffd2a0", 3.3, [-16, 20, 17], 17, [0, 0, 0], { soft: 3.5 }); st.dir("#6f8dff", 1.35, [14, 10, -16]); st.dir("#ffd9c2", 0.6, [6, 4, 20]);

  // The windowsill, garland and presents around the base.
  const sill = new THREE.Mesh(new THREE.PlaneGeometry(140, 50).rotateX(-Math.PI / 2), k.sheet("#e7dfe2", { repeat: 14 })); sill.position.set(0, -6.2, 4); sill.receiveShadow = true; scene.add(sill);
  const s0 = k.bake(), Y = -6.2; s0.add(geo.box(140, 3, 1, 0.2, 0.02, 1, 3), "#d9cfd4", { y: Y - 1.6, z: 29 });
  s0.at({ x: -14.5, y: Y, z: 3.5, ry: 0.5 }, () => gift(s0, 5, 3.4, 4.4, P.pine, P.gold)); s0.at({ x: -17.6, y: Y, z: 9.5, ry: -0.25 }, () => gift(s0, 3.4, 2.3, 3, P.berry, P.white)); s0.at({ x: -12.2, y: Y, z: 10.6, ry: 0.35 }, () => gift(s0, 2.3, 1.7, 2.1, P.mustard, P.berry)); s0.at({ x: 15.6, y: Y, z: 1.8, ry: -0.4 }, () => gift(s0, 4, 5.2, 4, P.navy, P.rose));
  s0.at({ x: 18.6, y: Y, z: 8, s: 2.2 }, () => conePine(s0, { h: 3, r: 0.9, tiers: 5, color: "#3f7d5c", seed: 6 })); s0.at({ x: 22.4, y: Y, z: 4.4, s: 3 }, () => conePine(s0, { h: 3, r: 0.95, seed: 3 })); s0.at({ x: -22.8, y: Y, z: 2, s: 3.2 }, () => conePine(s0, { h: 3, r: 0.95, tiers: 5, seed: 2 }));
  for (let i = 0; i < 190; i++) { const u = i / 190, x = lerp(-34, 34, u), z = 13.6 + Math.sin(u * 14) * 1.1, y = Y + 0.35; s0.card(pineOutline(0.75, 1.9, 4), [P.pine, "#24574a", "#3f7d5c", "#5b8a6c"][i % 4], { x, y, z, rx: -1.2 + R() * 0.9, ry: R() * TAU, rz: (R() - 0.5) * 1.4 }, 0.04, "#cfe3d6"); if (i % 9 === 4) s0.add(geo.ball(0.42, 0.02, i, 16, 12), [P.berry, P.gold, P.white][i % 3], { x, y: y + 0.55, z: z + 0.6 }); }
  lights(s0, [-34, Y + 1.3, 14.4], [34, Y + 1.3, 14.4], { sag: 0.6, n: 34, size: 0.15, power: 5 }); scene.add(s0.group());

  // The globe turns as one piece: base, island, buildings.
  const spin = new THREE.Group(); scene.add(spin);
  const b = k.bake();
  b.add(geo.lathe([[0.001, -6.2], [10.2, -6.2], [10.5, -5.9], [10.45, -5.3], [9.7, -4.9], [9.25, -3.4], [8.8, -1.7], [9.0, -1.35], [9.35, -1.1], [9.35, -0.62], [8.9, -0.4], [0.001, -0.4]], 72), P.berry);
  for (const [r, y, q, c] of [[10.52, -5.6, 0.16, P.gold], [9.42, -0.86, 0.17, P.gold], [9.0, -1.45, 0.09, P.gold]]) b.add(geo.ring(r, q, 0, 10, 96), c, { y, rx: Math.PI / 2 });
  for (let i = 0; i < 26; i++) { const a = (i / 26) * TAU, up = i % 2; b.at({ ry: a }, () => b.at({ y: up ? -2.5 : -3.9, z: up ? 9.03 : 9.45, rx: -0.24 }, () => b.card(up ? cut.star(0.4, 0.17) : cut.star(0.26, 0.1, 4), up ? P.gold : P.white, {}, 0.07))); }
  for (let i = 0; i < 44; i++) b.at({ ry: (i / 44) * TAU }, () => b.card(cut.scallop(1.36, 0.36, 2), P.white, { y: -1.02, z: 9.3 }, 0.06, "#dfe5ee"));
  // The snowy island: a raised step in the middle, so the inner buildings show over the outer ones.
  const step = (r, at, w) => { const u = clamp((r - at) / w, 0, 1); return 1 - u * u * (3 - 2 * u); };
  const hy = (r, a) => 1.75 * step(r, 4.6 + 0.16 * Math.sin(a * 5), 0.4) + 0.5 * step(r, 1.9, 0.5) + 0.1 * Math.sin(a * 3 + 1) * clamp((r - 5) / 3, 0, 1) - 0.25 * step(-r, -8.9, 1.2);
  { const rg = new THREE.RingGeometry(0.01, 8.95, 128, 70).rotateX(-Math.PI / 2), p = rg.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, hy(Math.hypot(x, z), Math.atan2(x, z))); } rg.computeVertexNormals(); const m = new THREE.Mesh(rg, k.sheet(P.snow, { repeat: 7, bump: 1.4 })); m.receiveShadow = true; spin.add(m); }
  b.add(geo.ring(8.75, 0.42, 0.18, 10, 90), P.snow, { y: -0.18, rx: Math.PI / 2, sz: 0.7 });
  spin.add(b.group());
  // The name plate, on the front of the base (it stays facing you).
  const pl = mk(1100, 260), g = pl.getContext("2d"); g.fillStyle = "#e6b450"; g.beginPath(); g.roundRect(10, 10, 1080, 240, 60); g.fill(); g.fillStyle = "#fbf6ea"; g.beginPath(); g.roundRect(30, 30, 1040, 200, 46); g.fill(); g.fillStyle = "#2a2230"; g.textAlign = "center"; g.font = `800 104px ${DISPLAY}`; g.fillText("Winter Village", 550, 140); g.fillStyle = "#b7323a"; g.font = `400 54px ${HAND}`; g.fillText("apps and games by Brian Wong", 550, 203);
  const plate = k.figure(pl, 2, { w: 8.4, depth: 0.22, center: true, res: 240 }); plate.position.set(0, -3.1, 9.62); plate.rotation.x = -0.24; scene.add(plate);

  const place = (o, turn, r, s = 1, ry = 0) => { const a = turn * TAU; o.position.set(Math.sin(a) * r, hy(r, a) - 0.03, Math.cos(a) * r); o.rotation.y = a + ry; o.scale.setScalar(s); spin.add(o); return o; };
  for (const a of APPS) { const [t, r, s] = AT[a.id], L = landmark(k, a); place(L.g, t, r, s); L.tick && st.movers.push(L.tick); (L.smoke ?? []).forEach(([x, y, z]) => st.movers.push(smoke(k, L.g, x, y, z, 0.7))); st.spot(a.id, L.g, L.top); const sg = sign(k, a.name, a.accent, 2.5); sg.position.set(r > 5 ? -1.15 : 0.2, 0, r > 5 ? 2.25 : 2.0); sg.scale.setScalar(0.92); L.g.add(sg); }
  const tree = grandTree(k, { h: 8.6, r: 2.25, tiers: 9 }); tree.g.position.y = 2.1; tree.g.scale.setScalar(1); spin.add(tree.g); st.movers.push((t) => { tree.star.rotation.y = t * 0.7; });
  [[0.43, 3.7, 0], [0.78, 3.7, 1], [0.1, 3.6, 3]].forEach(([t, r, i]) => { const n = neighbour(k, i); place(n.g, t, 3.3, 0.66); });
  const spots = [], set = pineSet(k); for (let i = 0; i < 46; i++) { const big = i < 26, a = big ? (Math.floor(i / 2) / 13 + 0.063 + (i % 2) * 0.012) % 1 : (i * 0.618) % 1, r = big ? 8.05 - (i % 2) * 0.55 : 4.35 + (i % 3) * 0.1; if (!big && [...Object.values(AT).filter(([, q]) => q < 5).map(([t]) => t), 0.43, 0.78, 0.1].some((t) => Math.abs(((t - a + 1.5) % 1) - 0.5) < 0.05)) continue; spots.push({ x: Math.sin(a * TAU) * r, z: Math.cos(a * TAU) * r, y: hy(r, a * TAU) - 0.05, s: big ? 0.52 + R() * 0.28 : 0.34 + R() * 0.14, v: i, ry: i }); } plant(k, spin, spots, set);
  for (const t of [0.065, 0.19, 0.44, 0.56, 0.68, 0.81]) { const q = k.bake(); lamp(q, 2.4); place(q.group(), t, 5.75, 0.72); }
  { const q = k.bake(); snowman(q, 1); place(q.group(), 0.935, 7.4, 0.66, 0.2); }
  for (let i = 0; i < 8; i++) { const q = person(k, i, "walk", { kid: i % 3 === 2 }), h = new THREE.Group(); h.add(q.root); h.scale.setScalar(0.74); spin.add(h); const sp = (0.016 + (i % 3) * 0.004) * (i % 2 ? 1 : -1), r = 5.3 + (i % 2) * 0.3; st.movers.push((t) => { const a = (i / 8 + t * sp * 0.35) * TAU; h.position.set(Math.sin(a) * r, hy(r, a) - 0.02, Math.cos(a) * r); h.rotation.y = a; q.face(sp); q.act("walk", t * 6 + i); }); }
  { const d = dog(k), h = new THREE.Group(); h.add(d); h.scale.setScalar(0.7); spin.add(h); st.movers.push((t) => { const a = (0.03 - t * 0.0056) * TAU; h.position.set(Math.sin(a) * 5.45, hy(5.45, a), Math.cos(a) * 5.45); h.rotation.y = a; d.rotation.y = Math.PI; d.position.y = Math.abs(Math.sin(t * 11)) * 0.07; }); }
  for (const [x, z] of [[4.2, 4.6], [-4.6, 4], [0, -5.4]]) st.point("#ffab5c", 16, x, 2.2, z, 8, spin);

  // Snow: it rests on the ground, and lifts when the globe is shaken.
  const n = 1500, pos = new Float32Array(n * 3), vel = new Float32Array(n * 3), rest = new Uint8Array(n), inside = (i) => { const x = pos[i * 3], y = pos[i * 3 + 1] - CY, z = pos[i * 3 + 2]; return x * x + y * y + z * z; };
  for (let i = 0; i < n; i++) { const a = R() * TAU, r = Math.sqrt(R()) * 9.6, y = R() * 16; pos[i * 3] = Math.cos(a) * r; pos[i * 3 + 1] = y; pos[i * 3 + 2] = Math.sin(a) * r; if (inside(i) > (G - 0.4) ** 2) { const s = (G - 0.7) / Math.sqrt(inside(i)); pos[i * 3] *= s; pos[i * 3 + 1] = CY + (pos[i * 3 + 1] - CY) * s; pos[i * 3 + 2] *= s; } }
  const fc = mk(48, 48), fx = fc.getContext("2d"), fg = fx.createRadialGradient(24, 24, 2, 24, 24, 23); fg.addColorStop(0, "#fff"); fg.addColorStop(0.65, "rgba(255,255,255,.95)"); fg.addColorStop(1, "rgba(255,255,255,0)"); fx.fillStyle = fg; fx.fillRect(0, 0, 48, 48);
  const sg = new THREE.BufferGeometry(); sg.setAttribute("position", new THREE.BufferAttribute(pos, 3)); const flakes = new THREE.Points(sg, new THREE.PointsMaterial({ size: 0.22, map: k.tex(fc), transparent: true, depthWrite: false, opacity: 0.95 })); flakes.frustumCulled = false; scene.add(flakes);
  let energy = 0.25, lastTurn = 0; st.shake = (p = 1) => { energy = Math.min(1.6, energy + p); rest.fill(0); };
  st.movers.push((t, dt) => {
    const w = st.turn.v; if (Math.abs(w - lastTurn) > 1.1) st.shake(Math.min(0.5, Math.abs(w - lastTurn) * 0.12)); lastTurn = w; energy *= Math.exp(-dt * 0.42); if (!dt) return;
    const sw = w * 0.35 + energy * 1.3;
    for (let i = 0; i < n; i++) {
      if (rest[i] && energy < 0.5) { if (Math.random() < dt * 0.12) { rest[i] = 0; const a = R() * TAU, r = Math.sqrt(R()) * 6.5; pos[i * 3] = Math.cos(a) * r; pos[i * 3 + 1] = CY + Math.sqrt(Math.max(0, (G - 0.6) ** 2 - r * r)); pos[i * 3 + 2] = Math.sin(a) * r; } continue; }
      const j = i * 3, x = pos[j], y = pos[j + 1], z = pos[j + 2], q = 0.6 + (i % 7) * 0.12, up = energy * 5.5 * (0.35 + 0.65 * Math.sin(i * 1.7 + t * 2)) * (y < CY + 5 ? 1 : -0.3);
      vel[j] += (z * sw * 0.5 + Math.sin(t * 1.3 + i) * (0.3 + energy * 2.6) - vel[j]) * dt * 2.4; vel[j + 1] += (-q * 0.95 + up - vel[j + 1]) * dt * 2.4; vel[j + 2] += (-x * sw * 0.5 + Math.cos(t * 1.1 + i * 2) * (0.3 + energy * 2.6) - vel[j + 2]) * dt * 2.4;
      pos[j] += vel[j] * dt; pos[j + 1] += vel[j + 1] * dt; pos[j + 2] += vel[j + 2] * dt; const d2 = inside(i), lim = G - 0.35; if (d2 > lim * lim) { const s = lim / Math.sqrt(d2); pos[j] *= s; pos[j + 1] = CY + (pos[j + 1] - CY) * s; pos[j + 2] *= s; }
      const r = Math.hypot(pos[j], pos[j + 2]), fl = hy(r, Math.atan2(pos[j], pos[j + 2])) + 0.04; if (pos[j + 1] < fl) { pos[j + 1] = fl; if (energy < 0.5) rest[i] = 1; }
    }
    sg.attributes.position.needsUpdate = true;
  });

  // The glass: clear in the middle, bright at the rim, with cut-paper glints and a window reflected in it.
  const glass = new THREE.Mesh(new THREE.SphereGeometry(G, 96, 64, 0, TAU, 0, Math.acos(-(CY + 0.45) / G)), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uL: { value: new THREE.Vector3(-0.55, 0.62, 0.56).normalize() } },
    vertexShader: `varying vec3 n, v, w; void main(){ vec4 p = modelViewMatrix*vec4(position,1.); n = normalize(normalMatrix*normal); v = normalize(-p.xyz); w = normalize(position); gl_Position = projectionMatrix*p; }`,
    fragmentShader: `varying vec3 n, v, w; uniform vec3 uL;
      float box(vec2 p, vec2 b, float r){ vec2 d = abs(p)-b+r; return length(max(d,0.))-r+min(max(d.x,d.y),0.); }
      void main(){ vec3 N = normalize(n); float f = 1.-max(0., dot(N, normalize(v))); float rim = pow(f, 3.2); vec3 c = mix(vec3(.62,.76,1.), vec3(1.,.9,.86), smoothstep(-.4,.7,N.y))*rim*.85;
        vec2 q = vec2(N.x+.46, N.y-.5); q = mat2(.86,.5,-.5,.86)*q; float pane = min(min(box(q-vec2(-.1,.075), vec2(.085,.062), .012), box(q-vec2(.1,.075), vec2(.085,.062), .012)), min(box(q-vec2(-.1,-.075), vec2(.085,.062), .012), box(q-vec2(.1,-.075), vec2(.085,.062), .012)));
        float g = smoothstep(.008, -.008, pane)*.34; float arc = smoothstep(.02,.0, abs(length(N.xy)-.9))*smoothstep(.25,.75, dot(normalize(N.xy), vec2(.78,-.62)))*.55;
        gl_FragColor = vec4(c + vec3(1.,.97,.92)*(g+arc), clamp(rim*.62+g*.75+arc*.7, 0., 1.)); }` }));
  glass.position.y = CY; glass.renderOrder = 5; scene.add(glass);
  st.movers.push(() => { spin.rotation.y = st.turn.a; });

  const r = st.rig; r.target.set(0, 3.9, 0); r.dist = 57; r.el = 0.24; r.fov = 27; r.sway = [0.08, 0.05]; r.spin = { speed: 0.006, auto: 0.05 }; r.aspect = 1.25; r.narrow = 2; r.zoom = [0.55, 1.2]; r.focus = (d) => d - 6;
  st.turn.a = 0.12; st.dark.look({ sky: 0, sharp: 10, fall: 22, blur: 13, exp: 1.12, sat: 1.12, con: 0.3, vig: 0.85, vigCol: "#5a5590", aoRadius: 1.0, aoPower: 1.5, aoTint: "#3c335f", bloom: 0.65, shadow: [0.006, 0, 0.03], light: [0.015, 0.005, -0.01] });
}
