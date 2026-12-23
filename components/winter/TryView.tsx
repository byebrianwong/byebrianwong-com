"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { AppCard } from "@/lib/apps";

/**
 * The live app, running on a sheet of paper that covers its card in the winter
 * village. It's the real site in an iframe, so everything in it works. On a
 * phone it fills the screen.
 *
 * The bar above the app always shows a way back, a link to the full site and
 * Close. It has to stay on screen: once the visitor clicks into the app, key
 * presses go to the app, so Escape can no longer leave it. A click on the
 * village around the sheet does nothing, so a stray click can't end a game.
 */
export default function TryView({
  app,
  url,
  onBack,
  onClose,
}: {
  app: AppCard;
  url: string;
  onBack: () => void;
  onClose: () => void;
}) {
  const titleId = useId();
  const sheet = useRef<HTMLDivElement>(null);
  const back = useRef<HTMLButtonElement>(null);
  const [loaded, setLoaded] = useState(false);
  const latest = useRef(onBack);
  latest.current = onBack;

  useEffect(() => {
    back.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.preventDefault(); latest.current(); return; }
      // Shift + Tab from the first control goes to the app, the last one. Tabbing forwards out of the app is handled below.
      if (e.key === "Tab" && e.shiftKey && document.activeElement === back.current) {
        e.preventDefault();
        sheet.current?.querySelector("iframe")?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className="wv-app" style={{ "--acc": app.accent } as React.CSSProperties}>
      <div ref={sheet} className="wv-sheet" role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <div className="wv-sheet-bar">
          <button ref={back} type="button" className="wv-sheet-btn" onClick={onBack}>
            <span aria-hidden="true">←</span> Back
          </button>
          <h2 id={titleId}>{app.name}</h2>
          <a className="wv-sheet-btn" href={app.link} target="_blank" rel="noopener noreferrer" aria-label={`Open the full ${app.name} site (opens in a new tab)`}>
            Full site <span aria-hidden="true">↗</span>
          </a>
          <button type="button" className="wv-sheet-btn" onClick={onClose}>
            Close <span aria-hidden="true">✕</span>
          </button>
        </div>
        <div className="wv-sheet-app">
          {/* Sits behind the iframe, which is see-through until the app starts to draw. */}
          {!loaded && (
            <p className="wv-sheet-wait" role="status">
              Opening {app.name}&hellip;
            </p>
          )}
          <iframe src={url} title={`${app.name}, running live`} allow="autoplay; fullscreen; clipboard-write" onLoad={() => setLoaded(true)} />
        </div>
        {/* Tabbing past the end of the app lands here. Send it back to the top, so it stays on the sheet. */}
        <span tabIndex={0} onFocus={() => back.current?.focus()} />
      </div>
    </div>
  );
}
