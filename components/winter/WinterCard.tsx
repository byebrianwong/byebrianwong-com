"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import AboutBio from "@/components/AboutBio";
import type { AppCard } from "@/lib/apps";
import TryView from "./TryView";

/** The scene's picture of a free part of the window, and a point in it, both in pixels. */
type Free = { x: number; y: number; w: number; h: number };
type Point = { x: number; y: number };

/**
 * The card that comes out of a building in the winter village. For an app: its
 * walkthrough footage pinned up like a photo, what it is, and a PLAY or LAUNCH
 * button. For the cabin: Brian's bio.
 *
 * It's a folded sheet of card. It shoots out of the building's roof, lands
 * beside the building (above it on a phone), swings open at the fold, and its
 * photo, trees and words pop up in turn. Closing folds it shut and sends it
 * back in. `onPlace` tells the scene how much of the window is left for the
 * building and hears back where the roof is; without a scene the card just
 * rises from below. The motion itself is all CSS (`.wv-slot` in globals.css),
 * and with reduced motion there is none.
 *
 * Apps with a `tryUrl` also get a TRY IT HERE button, which runs the live app on
 * a sheet over the card (see TryView). The card stays where it is underneath,
 * out of sight, so going back to it doesn't play its way in again. `onTry` is
 * told when an app starts and stops, so the village can go quiet and hold still.
 *
 * It's a modal dialog: focus moves to Close when it opens, Tab stays inside,
 * and Escape, Close or a click outside the card closes it. Focus goes back to
 * wherever it was before.
 */
export default function WinterCard({ target, onClose, onPlace, village = false, leaving = false, onGone, onTry }: {
  target: AppCard | "about";
  onClose: () => void;
  onPlace?: (free: Free) => Point | null;
  /** Whether the village is drawn yet. A shared link opens the card before it is, and the building once it is. */
  village?: boolean;
  /** Play the way out. `onGone` is called when it's done, or at once with reduced motion. */
  leaving?: boolean;
  onGone?: () => void;
  onTry?: (on: boolean) => void;
}) {
  const app = target === "about" ? null : target;
  const accent = app?.accent ?? "#c8463d";
  const titleId = useId();
  const slot = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const closeBtn = useRef<HTMLButtonElement>(null);
  const opened = useRef(false);
  const tryBtn = useRef<HTMLButtonElement>(null);
  const [trying, setTrying] = useState(false);
  // The app goes as soon as the card starts to leave, so the card can be seen folding away.
  const running = trying && !leaving;
  const latest = useRef({ onClose, onPlace, onGone, onTry, running });
  latest.current = { onClose, onPlace, onGone, onTry, running };

  // Before the first paint: find the roof, and set how far it is from where the card will end up.
  useLayoutEffect(() => {
    const el = slot.current!;
    const measure = () => {
      const r = el.getBoundingClientRect(), W = window.innerWidth, H = window.innerHeight, beside = r.left > W * 0.3;
      // The site's buttons take the top corner.
      const free = beside ? { x: 0, y: 56, w: r.left, h: H - 56 } : { x: 0, y: 12, w: W, h: Math.max(140, r.top - 12) };
      const roof = latest.current.onPlace?.(free);
      el.dataset.side = beside ? "left" : "top";
      el.toggleAttribute("data-roof", !!roof);
      if (!roof) return;
      el.style.setProperty("--fx", `${Math.round(roof.x - (r.left + r.width / 2))}px`);
      el.style.setProperty("--fy", `${Math.round(roof.y - (r.top + r.height / 2))}px`);
    };
    measure();
    // Set once: it changes the timing of the way in.
    if (!opened.current) el.classList.toggle("alone", !el.hasAttribute("data-roof"));
    opened.current = true;
    if (leaving) return;
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [leaving, village]);

  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    closeBtn.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (latest.current.running) return; // the app's sheet looks after its own keys
      if (e.key === "Escape") { e.preventDefault(); latest.current.onClose(); return; }
      if (e.key !== "Tab" || !card.current) return;
      const f = card.current.querySelectorAll<HTMLElement>("a[href], button, video[controls]");
      if (!f.length) return;
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      if (before && document.contains(before)) before.focus({ preventScroll: true });
    };
  }, []);

  // The cleanup runs on Back and also when the card closes or is swapped for another, so the village always wakes up again.
  useEffect(() => {
    if (!running) return;
    latest.current.onTry?.(true);
    return () => {
      latest.current.onTry?.(false);
      tryBtn.current?.focus({ preventScroll: true });
    };
  }, [running]);

  useEffect(() => {
    if (!leaving) return;
    const t = setTimeout(() => latest.current.onGone?.(), reducedMotion() ? 0 : LEAVE_MS);
    return () => clearTimeout(t);
  }, [leaving]);

  // The open card tilts a little with the mouse, so its layers slide over each other.
  const tilt = (e: React.PointerEvent) => {
    if (e.pointerType !== "mouse" || !card.current || reducedMotion()) return;
    card.current.style.setProperty("--ry", `${((e.clientX / window.innerWidth) * 2 - 1) * 5}deg`);
    card.current.style.setProperty("--rx", `${-((e.clientY / window.innerHeight) * 2 - 1) * 4}deg`);
  };

  return (
    <>
      <div
        className={"wv-panel" + (leaving ? " leaving" : "") + (running ? " covered" : "")}
        inert={leaving || running}
        onClick={(e) => { if (!card.current?.contains(e.target as Node)) onClose(); }}
        onPointerMove={tilt}
      >
        <div ref={slot} className="wv-slot" style={{ "--acc": accent } as React.CSSProperties}>
          <div className="wv-fly">
            <div ref={card} className={"wv-card" + (app ? "" : " wv-card-about")} role="dialog" aria-modal="true" aria-labelledby={titleId}>
              <span className="wv-tail" aria-hidden="true" />
              <div className="wv-leaf wv-leaf-top">
                <div className="wv-face">
                  <button ref={closeBtn} type="button" className="wv-close" onClick={onClose}>
                    Close <span aria-hidden="true">✕</span>
                  </button>
                  {app ? <Picture app={app} paused={running} /> : <div className="wv-avatar" aria-hidden="true">👋</div>}
                </div>
                <Cover />
              </div>
              <Popups />
              <div className="wv-leaf wv-leaf-bottom">
                <div className="wv-face">
                  {app ? <AppBody app={app} titleId={titleId} tryBtn={tryBtn} onTry={() => setTrying(true)} /> : <AboutBody titleId={titleId} />}
                </div>
                <div className="wv-cover" aria-hidden="true" />
              </div>
            </div>
          </div>
        </div>
      </div>
      {running && app?.tryUrl && <TryView app={app} url={app.tryUrl} onBack={() => setTrying(false)} onClose={onClose} />}
    </>
  );
}

/** How long the way out takes, to match `.wv-panel.leaving` in globals.css. */
const LEAVE_MS = 520;
const reducedMotion = () => typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/** The outside of the folded card, which you see as it flies out. */
function Cover() {
  return (
    <div className="wv-cover" aria-hidden="true">
      <svg viewBox="-50 -50 100 100">
        {[0, 60, 120, 180, 240, 300].map((a) => (
          <path key={a} transform={`rotate(${a})`} d="M-2.4 0V-42L0 -46L2.4 -42V0ZM0 -24L-11 -34L-9 -37L0 -29L9 -37L11 -34ZM0 -12L-9 -20L-7 -23L0 -17L7 -23L9 -20Z" />
        ))}
      </svg>
    </div>
  );
}

const PINE = "M0 -100L15 -72L9 -74L23 -46L14 -49L31 -18L6 -23V0H-6V-23L-31 -18L-14 -49L-23 -46L-9 -74L-15 -72Z";
/** Paper trees and a snowdrift that stand up along the fold. */
function Popups() {
  return (
    <div className="wv-pops" aria-hidden="true">
      {[[3, 0.74, "#3f7d5c"], [9.5, 1, "#2f6b55"], [89, 0.86, "#24574a"], [96, 0.62, "#3f7d5c"]].map(([x, s, c], i) => (
        <svg key={i} className="wv-pine" viewBox="-36 -106 72 108" style={{ left: `${x}%`, "--s": s, "--i": i } as React.CSSProperties}>
          <path d={PINE} fill="#fdfbf6" stroke="#fdfbf6" strokeWidth="9" strokeLinejoin="round" />
          <path d={PINE} fill={c as string} />
          <path d="M0 -100L9 -83L3 -86L0 -80L-4 -86L-9 -83ZM17 -58L23 -46L15 -49L10 -56ZM-17 -58L-23 -46L-15 -49L-9 -55Z" fill="#fdfbf6" />
        </svg>
      ))}
      <svg className="wv-drift" viewBox="0 0 600 40" preserveAspectRatio="none">
        <path d="M0 40V22C40 4 82 8 128 20S214 34 268 22S360 8 414 19S516 32 600 12V40Z" />
      </svg>
    </div>
  );
}

/** The app's footage, pinned up like a photo. An app without any shows its symbol. It's paused while the real app covers it. */
function Picture({ app, paused }: { app: AppCard; paused: boolean }) {
  const footage = app.reel ?? app.live;
  const video = useRef<HTMLVideoElement>(null);
  const reduced = reducedMotion();
  useEffect(() => {
    if (reduced || paused) video.current?.pause();
    else video.current?.play().catch(() => {}); // refused or interrupted: the poster stays up
  }, [reduced, paused]);
  return (
    <div className="wv-stand">
      <span className="wv-rays" aria-hidden="true" />
      {footage ? (
        <figure className="wv-photo">
          <video
            ref={video}
            src={footage.video}
            poster={footage.poster}
            muted
            loop
            playsInline
            autoPlay={!reduced}
            controls={reduced}
            preload="metadata"
            aria-label={`A recording of ${app.name} in use`}
          />
          <figcaption>{app.reel?.url ?? app.live?.url ?? new URL(app.link, "https://x.invalid").host}</figcaption>
        </figure>
      ) : (
        <div className="wv-photo wv-symbol" aria-hidden="true">{app.icon}</div>
      )}
    </div>
  );
}

function AppBody({ app, titleId, tryBtn, onTry }: { app: AppCard; titleId: string; tryBtn: React.Ref<HTMLButtonElement>; onTry: () => void }) {
  return (
    <div className="wv-card-text">
      <p className="wv-kick">
        {app.type}
        {app.game && !/game/i.test(app.type) ? " game" : ""} · {app.year}
      </p>
      <h2 id={titleId}>{app.name}</h2>
      <p className="wv-tagline">{app.tagline}</p>
      <p className="wv-blurb">{app.blurb}</p>
      {app.facts && app.facts.length > 0 && (
        <ul className="wv-facts" aria-label="By the numbers">
          {app.facts.map((f) => (
            <li key={f.label}>
              <b>{f.value}</b> {f.label.toLowerCase()}
            </li>
          ))}
        </ul>
      )}
      <div className="wv-actions">
        {app.tryUrl && (
          <button ref={tryBtn} type="button" className="wv-go wv-go-try" aria-label={`Try ${app.name} here`} onClick={onTry}>
            <b>TRY IT HERE</b>
            <span>no new tab</span>
          </button>
        )}
        <Go app={app} />
      </div>
    </div>
  );
}

/** Opens the real app in a new tab. Games say PLAY; everything else says LAUNCH. */
function Go({ app }: { app: AppCard }) {
  if (app.link === "#") {
    return (
      <span className="wv-go soon" aria-disabled="true">
        <b>COMING SOON</b>
      </span>
    );
  }
  const url = new URL(app.link);
  const where = url.host + (url.pathname === "/" ? "" : url.pathname);
  return (
    <a
      className="wv-go"
      href={app.link}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`${app.game ? "Play" : "Launch"} ${app.name} (opens in a new tab)`}
    >
      <b>{app.game ? "PLAY" : "LAUNCH"}</b>
      <span className="wv-where">{where} ↗</span>
      <span className="wv-newtab">new tab ↗</span>
    </a>
  );
}

function AboutBody({ titleId }: { titleId: string }) {
  return (
    <div className="wv-card-text">
      <p className="wv-kick">The log cabin by the rink</p>
      <h2 id={titleId}>Hi, I&apos;m Brian</h2>
      <div className="wv-bio">
        <AboutBio />
      </div>
      <a className="wv-go" href="https://github.com/byebrianwong" target="_blank" rel="noopener noreferrer" aria-label="Brian on GitHub (opens in a new tab)">
        <b>GITHUB</b>
        <span>github.com/byebrianwong ↗</span>
      </a>
    </div>
  );
}
