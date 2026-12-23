// A working page, not one of the six: every landmark side by side, to check the models.
import { THREE, cut, geo, P } from "../kit/craft.js";
import { landmark, neighbour } from "../kit/landmarks.js";
import { grandTree, lamp, person, pineSet, plant, sign, snowman, gift } from "../kit/nature.js";
import { APPS } from "../data.js";
export default function lineup(st) {
  const { scene, k } = st, only = new URLSearchParams(location.search).get("only");
  st.backdrop((g, w, h) => { g.fillStyle = "#b9c3e0"; g.fillRect(0, 0, w, h); });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 200).rotateX(-Math.PI / 2), k.sheet(P.snow, { repeat: 40 })); ground.receiveShadow = true; scene.add(ground);
  st.fill("#cfd8ff", "#e9dcd6", 1.3); st.sun("#ffe2bd", 3.1, [-14, 22, 18], 26);
  const list = APPS.filter((a) => !only || only.split(",").includes(a.id));
  list.forEach((a, i) => { const L = landmark(k, a), row = only ? 0 : Math.floor(i / 6), x = only ? (i - (list.length - 1) / 2) * 5.6 : ((i % 6) - 2.5) * 6; L.g.position.set(x, 0, row * -9 + 3); scene.add(L.g); L.tick && st.movers.push(L.tick); st.spot(a.id, L.g, L.top); if (!only) { const s = sign(k, a.name, a.accent); s.position.set(x - 1.6, 0, row * -9 + 6.2); scene.add(s); } });
  if (!only) { for (let i = 0; i < 6; i++) { const n = neighbour(k, i); n.g.position.set((i - 2.5) * 4 , 0, -17); scene.add(n.g); }
  const t = grandTree(k); t.g.position.set(14, 0, -6); scene.add(t.g); plant(k, scene, [...Array(18)].map((_, i) => ({ x: -20 + i * 2.3, z: -22, s: 1 + (i % 3) * 0.3 })));
  const b = k.bake(); b.at({ x: 15.5, z: 5 }, () => snowman(b)); b.at({ x: -18, z: 4 }, () => lamp(b)); b.at({ x: -17, z: 6 }, () => gift(b, 0.9, 0.7, 0.8, P.red, P.gold)); scene.add(b.group()); for (let i = 0; i < 6; i++) { const p = person(k, i, ["walk", "carol", "wave", "skate", "throw", "stand"][i]); p.root.position.set(-8 + i * 1.6, 0, 9); scene.add(p.root); } }
  st.rig.target.set(0, only ? 2.4 : 2, only ? 3 : -2); st.rig.dist = only ? 9 + list.length * 6 : 46; st.rig.el = only ? 0.2 : 0.4; st.rig.fov = 28; st.rig.sway = [0.7, 0.3]; st.rig.focus = (d) => d; st.dark.look({ sharp: 30, fall: 20, blur: 0, exp: 1, aoRadius: 0.9 });
  void cut; void geo;
}
