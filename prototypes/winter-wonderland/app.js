// The comparison page: a gallery of six stills, and a full-screen viewer that
// runs one live scene at a time. The address hash says which scene is open.

import { APPS, DESIGNS, app } from "./data.js";

const $ = (id) => document.getElementById(id);
const still = matchMedia("(prefers-reduced-motion: reduce)");
const picture = (d) => `./stills/${d.id}.jpg`;
const arrow = (d) => `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;

$("grid").innerHTML = DESIGNS.map((d, i) => `<li><a href="#${d.id}"><span class="print"><img src="${picture(d)}" width="1600" height="1000" alt="" ${i > 1 ? 'loading="lazy"' : ""}></span><h2>${d.name}</h2><p>${d.line}</p></a></li>`).join("");
$("places").innerHTML = APPS.map((a) => `<li><button data-id="${a.id}">${a.name}</button></li>`).join("");

let stage = null, open = null, run = 0, opener = null;

function close() {
  run++; stage?.dispose(); stage = null; open = null; hideCard(false); $("tag").hidden = true; toggleList(false);
}

async function show(d) {
  close(); const mine = run; open = d;
  document.body.classList.add("open"); $("viewer").hidden = false; $("gallery").inert = true; document.title = d.name + " · Winter Village redesigns";
  $("name").textContent = d.name; $("hint").textContent = matchMedia("(pointer: coarse)").matches ? d.touch : d.hint;
  const i = DESIGNS.indexOf(d), at = (n) => DESIGNS[(i + n + DESIGNS.length) % DESIGNS.length];
  $("swap").innerHTML = `<a class="btn paper round" style="display:inline-flex;width:44px;padding:0" href="#${at(-1).id}" aria-label="Previous: ${at(-1).name}">${arrow("M12 4l-6 6 6 6")}</a>` + DESIGNS.map((q) => `<a class="paper" href="#${q.id}" ${q === d ? 'aria-current="true"' : ""}><img src="${picture(q)}" alt="${q.name}"></a>`).join("") + `<a class="btn paper round" style="display:inline-flex;width:44px;padding:0" href="#${at(1).id}" aria-label="Next: ${at(1).name}">${arrow("M8 4l6 6-6 6")}</a>`;
  const poster = $("poster"), wait = $("wait"); poster.className = "poster"; poster.src = picture(d); wait.textContent = "Loading the 3D scene…"; wait.hidden = false;
  try {
    // The scenes draw words onto paper, so the lettering has to be ready first.
    const fonts = Promise.all(['400 40px "Caveat Brush"', '800 40px "Bricolage Grotesque"', '600 20px "Inter Tight"'].map((f) => document.fonts.load(f))).catch(() => {});
    const [{ Stage }, scene] = await Promise.all([import("./kit/stage.js"), import(`./scenes/${d.id}.js`), Promise.race([fonts, new Promise((r) => setTimeout(r, 2500))])]);
    if (mine !== run) return;
    await new Promise((r) => setTimeout(r, 30)); if (mine !== run) return;
    stage = new Stage($("stage"), scene.default, { onHover: hover, onOpen: openCard, onTag: moveTag }, { still: still.matches });
    window.stage = stage;
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); if (mine !== run) return;
    poster.classList.add("gone"); wait.hidden = true;
  } catch (e) {
    if (mine !== run) return; console.error(e); $("stage").replaceChildren(); stage = null;
    poster.classList.add("clear"); wait.textContent = "The 3D scene didn't start in this browser, so this is a picture of it.";
  }
}

/* Name tag over the building being pointed at. */
function hover(id) {
  const a = id && app(id), tag = $("tag"); tag.hidden = !a || !$("card").hidden; if (!a) return;
  tag.children[0].textContent = a.name; tag.children[1].textContent = a.tagline;
}
function moveTag(x, y) {
  const t = $("tag"), w = t.offsetWidth, h = t.offsetHeight, W = $("viewer").clientWidth;
  t.style.transform = `translate(${Math.round(Math.max(10, Math.min(W - w - 10, x - w / 2)))}px, ${Math.round(Math.max(10, y - h - 10))}px)`;
}

/* The app's card. */
function openCard(id) {
  const a = app(id); if (!a) return; const c = $("card"); opener = document.activeElement;
  $("cardname").textContent = a.name; c.querySelector(".t").textContent = a.tagline; c.querySelector(".x").textContent = a.text;
  const go = c.querySelector(".go"); go.href = a.link; go.textContent = id === "about" ? "Read about Brian" : (a.game ? "Play " : "Open ") + a.name;
  c.hidden = false; $("tag").hidden = true; toggleList(false); $("shut").focus({ preventScroll: true });
}
function hideCard(refocus = true) { if ($("card").hidden) return; $("card").hidden = true; stage?.hold(null); if (refocus && opener?.isConnected && opener !== document.body) opener.focus({ preventScroll: true }); }
$("shut").onclick = () => hideCard();
$("stage").addEventListener("pointerdown", () => { hideCard(false); toggleList(false); });

/* The list of places, for keyboards and touch. */
function toggleList(on) { $("places").hidden = !on; $("list").setAttribute("aria-expanded", on); if (!on) { stage?.hold(null); if (!stage?.hover) $("tag").hidden = true; } }
$("list").onclick = () => toggleList($("places").hidden);
$("places").addEventListener("click", (e) => { const id = e.target.closest("button")?.dataset.id; if (id) { opener = $("list"); openCard(id); opener = $("list"); } });
for (const type of ["focusin", "pointerover"]) $("places").addEventListener(type, (e) => { const id = e.target.closest("button")?.dataset.id; if (id && stage) { stage.hold(id); hover(id); } });

addEventListener("keydown", (e) => {
  if (!open) return;
  if (e.key === "Escape") { if (!$("card").hidden) hideCard(); else if (!$("places").hidden) { toggleList(false); $("list").focus(); } else location.hash = "gallery"; }
  else if ((e.key === "ArrowRight" || e.key === "ArrowLeft") && $("card").hidden && $("places").hidden) { const n = DESIGNS.length, i = DESIGNS.indexOf(open); location.hash = DESIGNS[(i + (e.key === "ArrowRight" ? 1 : n - 1)) % n].id; }
});

function route() {
  const d = DESIGNS.find((q) => "#" + q.id === location.hash); if (d === open && d) return;
  if (d) return show(d);
  const was = open; close(); $("viewer").hidden = true; $("gallery").inert = false; document.body.classList.remove("open"); document.title = "Winter Village redesigns";
  if (was) document.querySelector(`.grid a[href="#${was.id}"]`)?.focus();
}
addEventListener("hashchange", route); route();
still.addEventListener?.("change", () => { if (open) { const d = open; open = null; show(d); } });
