"use client";

import { useEffect, useId, useRef, useState } from "react";
import AboutBio from "@/components/AboutBio";
import type { AppCard } from "@/lib/apps";
import TryView from "./TryView";

/**
 * The paper card that opens when you step into a building in the winter
 * village. For an app: its walkthrough footage pinned up like a photo, what it
 * is, and a PLAY or LAUNCH button. For the cabin: Brian's bio.
 *
 * Apps with a `tryUrl` also get a TRY IT HERE button. It grows the card to fill
 * the screen and runs the live app inside it (see TryView). `onTry` is told
 * when an app starts and stops, so the village can hush its music.
 *
 * It's a modal dialog: focus moves to Close when it opens, Tab stays inside,
 * and Escape, Close or a click outside the card closes it. Focus goes back to
 * wherever it was before. While an app is running, Escape goes back to the card
 * and a click outside does nothing, so a stray click can't end someone's game.
 */
export default function WinterCard({ target, onClose, onTry }: { target: AppCard | "about"; onClose: () => void; onTry?: (on: boolean) => void }) {
  const app = target === "about" ? null : target;
  const accent = app?.accent ?? "#c8463d";
  const titleId = useId();
  const card = useRef<HTMLDivElement>(null);
  const closeBtn = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const onTryRef = useRef(onTry);
  onTryRef.current = onTry;
  const tryBtn = useRef<HTMLButtonElement>(null);
  const [trying, setTrying] = useState(false);
  const tryingRef = useRef(trying);
  tryingRef.current = trying;

  // The cleanup runs on Back and also when the whole card closes, so the music always comes back.
  useEffect(() => {
    if (!trying) return;
    onTryRef.current?.(true);
    return () => {
      onTryRef.current?.(false);
      tryBtn.current?.focus();
    };
  }, [trying]);

  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    closeBtn.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        if (tryingRef.current) setTrying(false);
        else onCloseRef.current();
        return;
      }
      if (e.key !== "Tab" || !card.current) return;
      const f = card.current.querySelectorAll<HTMLElement>("a[href], button, video[controls], iframe");
      if (!f.length) return;
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      if (before && document.contains(before)) before.focus();
    };
  }, []);

  return (
    <div className="wv-panel" onClick={(e) => { if (e.target === e.currentTarget && !trying) onClose(); }}>
      <div
        ref={card}
        className={"wv-card" + (trying ? " trying" : "")}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        style={{ "--acc": accent } as React.CSSProperties}
      >
        {app?.tryUrl && trying ? (
          <TryView app={app} url={app.tryUrl} titleId={titleId} onBack={() => setTrying(false)} onClose={onClose} />
        ) : (
          <div className="wv-card-inner">
            <button ref={closeBtn} type="button" className="wv-close" onClick={onClose}>
              Close <span aria-hidden="true">✕</span>
            </button>
            {app ? <AppBody app={app} titleId={titleId} tryBtn={tryBtn} onTry={() => setTrying(true)} /> : <AboutBody titleId={titleId} />}
          </div>
        )}
      </div>
    </div>
  );
}

function AppBody({ app, titleId, tryBtn, onTry }: { app: AppCard; titleId: string; tryBtn: React.Ref<HTMLButtonElement>; onTry: () => void }) {
  const footage = app.reel ?? app.live;
  const video = useRef<HTMLVideoElement>(null);
  const reduced = typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  useEffect(() => {
    if (reduced) video.current?.pause();
  }, [reduced]);

  return (
    <div className={"wv-card-grid" + (footage ? "" : " no-photo")}>
      {footage && (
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
      )}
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
            <button ref={tryBtn} type="button" className="wv-go wv-try-open" aria-label={`Try ${app.name} here`} onClick={onTry}>
              <b>TRY IT HERE</b>
              <span>opens in this card</span>
            </button>
          )}
          <Go app={app} />
        </div>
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
      <span>{where} ↗</span>
    </a>
  );
}

function AboutBody({ titleId }: { titleId: string }) {
  return (
    <div className="wv-about">
      <div className="wv-avatar" aria-hidden="true">
        👋
      </div>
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
