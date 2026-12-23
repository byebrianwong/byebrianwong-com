"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { APPS } from "@/lib/apps";
import { parseHash, routeToHash } from "@/lib/arcadeRoute";
import { WinterMusic, musicWanted, setMusicWanted } from "./music";
import MusicButton from "./MusicButton";
import { OPEN_CARD_EVENT } from "./openCard";
import type { Area } from "./scene/camera";
import type { VillageScene } from "./scene/village";
import { ABOUT_ID, SPOTS, spotById } from "./spots";
import WinterCard from "./WinterCard";

/**
 * The winter village style of the site: a pop-up book, open on a desk, where
 * every app is a paper building and the log cabin is About. Opening one makes
 * the building spring up, and its card folds out of the roof.
 *
 * The 3D scene (./scene) only draws; this component owns everything you read:
 * the hover tag, the cards, and a keyboard directory of every building
 * (hidden until it gets focus; shown outright if the browser can't draw
 * WebGL). An open card gets its own URL, `#/card/<app>` or `#/about`, the
 * same card links the arcade uses, so back closes it and a link can be shared.
 *
 * Quiet carols play in the background (./music). Browsers keep a page silent
 * until the visitor first clicks or presses a key, so the music fades in on
 * that first gesture, unless the visitor turned it off on an earlier visit.
 */

type Status = "loading" | "ready" | "failed";

const hashFor = (id: string) => (id === ABOUT_ID ? "#/about" : routeToHash({ view: "inspect", appId: id }));
const idFromHash = (hash: string): string | null => {
  if (hash === "#/about") return ABOUT_ID;
  const r = parseHash(hash);
  return r.view === "inspect" ? r.appId : null;
};

/** The signs are lettered on canvases, so their fonts must be ready before the village is drawn. */
const fontsReady = () =>
  Promise.race([
    Promise.all(['400 40px "Caveat Brush"', '800 40px "Bricolage Grotesque"', '600 20px "Inter Tight"'].map((f) => document.fonts.load(f))).catch(() => undefined),
    new Promise((r) => setTimeout(r, 2500)),
  ]);

export default function WinterVillage() {
  const host = useRef<HTMLDivElement>(null);
  const tag = useRef<HTMLDivElement>(null);
  const scene = useRef<VillageScene | null>(null);
  const pushed = useRef(false);
  /** Whether an app has run over the open card (see `close`). */
  const tried = useRef(false);
  const [status, setStatus] = useState<Status>("loading");
  const [hover, setHover] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  // The card on screen. It outlives `open` by a moment, while it folds itself back into its building.
  const [shown, setShown] = useState<{ id: string; leaving: boolean } | null>(null);
  /** Whether an app is running over the open card right now. */
  const [appOn, setAppOn] = useState(false);
  const [touched, setTouched] = useState(false);
  const music = useRef<WinterMusic | null>(null);
  const [playing, setPlaying] = useState(false);
  // With reduced motion the village holds still and clicking the snow does nothing, so the hint doesn't offer snowballs.
  const [still, setStill] = useState(false);

  const openSpot = useCallback((id: string) => {
    const hash = hashFor(id);
    const current = window.location.hash;
    if (current !== hash) {
      const url = window.location.pathname + window.location.search + hash;
      // Swapping one open card for another (the nav's About button still works over a card)
      // replaces the open card's entry, so Close goes back to the village, not to the old card.
      if (idFromHash(current)) {
        window.history.replaceState(window.history.state, "", url);
      } else {
        window.history.pushState(window.history.state, "", url);
        pushed.current = true;
        tried.current = false;
      }
    }
    setOpen(id);
  }, []);

  // The site nav's About button opens the cabin's card here instead of leaving for /about.
  useEffect(() => {
    const onRequest = (e: Event) => {
      const id = (e as CustomEvent<string>).detail;
      if (spotById(id)) openSpot(id);
    };
    window.addEventListener(OPEN_CARD_EVENT, onRequest);
    return () => window.removeEventListener(OPEN_CARD_EVENT, onRequest);
  }, [openSpot]);

  const close = useCallback(() => {
    // If we added the card's history entry, step back off it (popstate then closes the card),
    // so the back button doesn't have to chew through it later. Otherwise drop the hash in place.
    // Also drop it in place if an app ran over the card: every link followed inside the app adds a
    // history entry of its own, so stepping back would move the app back a page and leave the card open.
    if (pushed.current && !tried.current) {
      pushed.current = false;
      window.history.back();
      return;
    }
    pushed.current = false;
    tried.current = false;
    window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
    setOpen(null);
  }, []);

  // The URL decides which card is open: on load, and on back/forward.
  useEffect(() => {
    const sync = () => {
      const id = idFromHash(window.location.hash);
      setOpen(id && spotById(id) ? id : null);
      if (!id) {
        pushed.current = false;
        tried.current = false;
      }
    };
    sync();
    window.addEventListener("popstate", sync);
    window.addEventListener("hashchange", sync);
    return () => {
      window.removeEventListener("popstate", sync);
      window.removeEventListener("hashchange", sync);
    };
  }, []);

  // Build the 3D village once fonts are ready; three.js loads only on this page.
  const events = useRef({ onHover: setHover, onOpen: openSpot, onInteract: () => setTouched(true) });
  useEffect(() => {
    let alive = true;
    let made: VillageScene | null = null;
    (async () => {
      try {
        const [{ VillageScene }] = await Promise.all([import("./scene/village"), fontsReady()]);
        if (!alive || !host.current || !tag.current) return;
        const reduced = !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
        setStill(reduced);
        made = await VillageScene.start(host.current, tag.current, {
          onHover: (id) => events.current.onHover(id),
          onOpen: (id) => events.current.onOpen(id),
          onInteract: () => events.current.onInteract(),
        }, reduced, () => alive);
        if (!made) return;
        scene.current = made;
        setStatus("ready");
      } catch (err) {
        console.error("The winter village could not start:", err);
        if (alive) setStatus("failed");
      }
    })();
    return () => {
      alive = false;
      made?.dispose();
      scene.current = null;
    };
  }, []);

  useEffect(() => {
    setShown((s) => (open ? { id: open, leaving: false } : s && { ...s, leaving: true }));
  }, [open]);

  // The card says how much room it leaves; the scene flies to the building and says where on the screen its roof will be.
  const place = useCallback((id: string, free: Area) => scene.current?.open(id, free) ?? null, []);
  const gone = useCallback(() => {
    scene.current?.close();
    setShown(null);
  }, []);

  // Start the music on the first click, tap or key press (pointerup, not pointerdown: on a
  // touch screen only the lift counts as a gesture that may start sound).
  useEffect(() => {
    const m = new WinterMusic();
    music.current = m;
    const first = (e: Event) => {
      if ((e.target as Element | null)?.closest?.(".wv-music")) return; // the button decides for itself
      window.removeEventListener("pointerup", first, true);
      window.removeEventListener("keydown", first, true);
      if (musicWanted()) {
        m.start();
        setPlaying(m.isPlaying);
      }
    };
    window.addEventListener("pointerup", first, true);
    window.addEventListener("keydown", first, true);
    return () => {
      window.removeEventListener("pointerup", first, true);
      window.removeEventListener("keydown", first, true);
      m.dispose();
      music.current = null;
    };
  }, []);

  const toggleMusic = () => {
    const m = music.current;
    if (!m) return;
    if (m.isPlaying) m.stop();
    else m.start();
    setMusicWanted(m.isPlaying);
    setPlaying(m.isPlaying);
  };

  // The carols fade out while an app runs, since many apps make sound of their own, and pick up
  // again afterwards if they were playing. This doesn't change the visitor's saved choice.
  const hushed = useRef(false);
  const onTry = useCallback((on: boolean) => {
    setAppOn(on);
    if (on) tried.current = true;
    const m = music.current;
    if (!m) return;
    if (on) {
      hushed.current = m.isPlaying;
      m.stop();
    } else if (hushed.current) {
      hushed.current = false;
      m.start();
    }
    setPlaying(m.isPlaying);
  }, []);

  // Some apps are 3D scenes too. Stop drawing the village behind them, so they get the graphics chip to themselves.
  useEffect(() => {
    scene.current?.hold(appOn);
  }, [appOn, status]);

  const lit = spotById(hover);

  return (
    <main className="wv" data-status={status}>
      <div ref={host} className="wv-stage" />

      {/* Not drawn on the page, but screen readers still need a heading that says where they are. */}
      <h1 className="sr-only">Brian Wong — Winter Village</h1>

      {status === "loading" && <div className="wv-loading">Folding the village&hellip;</div>}

      <p className={"wv-hint" + (touched || open || status !== "ready" ? " gone" : "")} aria-hidden="true">
        <span className="pointer-fine">Scroll to zoom in and drag to look around. Click a building to open it{still ? "" : ", or anywhere else to throw a snowball"}.</span>
        <span className="pointer-coarse">Pinch to zoom in and drag to look around. Tap a building to open it{still ? "" : ", or anywhere else to throw a snowball"}.</span>
      </p>

      <div
        ref={tag}
        className="wv-tag"
        hidden={!lit || !!open}
        aria-hidden="true"
        style={lit ? ({ "--acc": lit.accent } as React.CSSProperties) : undefined}
      >
        {lit && (
          <>
            <b>{lit.name}</b>
            <span>{lit.tagline}</span>
          </>
        )}
      </div>

      <nav className={"wv-dir" + (status === "failed" ? " shown" : "")} aria-label="Places in the village">
        <h2>{status === "failed" ? "This browser can't draw the village, so here's everything in it" : "Everything in the village"}</h2>
        <ul>
          {SPOTS.map((s) => (
            <li key={s.id}>
              <button
                type="button"
                onFocus={() => scene.current?.focus(s.id)}
                onBlur={() => scene.current?.focus(null)}
                onClick={() => openSpot(s.id)}
              >
                {s.name}
                <span>{s.tagline}</span>
              </button>
            </li>
          ))}
        </ul>
      </nav>

      <MusicButton playing={playing} onToggle={toggleMusic} />

      {shown && (
        <WinterCard
          key={shown.id}
          target={shown.id === ABOUT_ID ? "about" : APPS.find((a) => a.id === shown.id)!}
          onClose={close}
          onPlace={(free) => place(shown.id, free)}
          village={status === "ready"}
          leaving={shown.leaving}
          onGone={gone}
          onTry={onTry}
        />
      )}
    </main>
  );
}
