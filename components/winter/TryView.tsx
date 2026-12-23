"use client";

import { useEffect, useRef, useState } from "react";
import type { AppCard } from "@/lib/apps";

/**
 * The live app, running inside its card in the winter village. It's the real
 * site in an iframe, so everything in it works.
 *
 * The bar above the app always shows a way back, a link to the full site and
 * Close. It has to stay on screen: once the visitor clicks into the app, key
 * presses go to the app, so Escape can no longer close the card.
 */
export default function TryView({
  app,
  url,
  titleId,
  onBack,
  onClose,
}: {
  app: AppCard;
  url: string;
  titleId: string;
  onBack: () => void;
  onClose: () => void;
}) {
  const back = useRef<HTMLButtonElement>(null);
  const [loaded, setLoaded] = useState(false);

  // The button that opened this view is gone, so put focus on the first control here.
  useEffect(() => {
    back.current?.focus();
  }, []);

  return (
    <div className="wv-try">
      <div className="wv-try-bar">
        <button ref={back} type="button" className="wv-try-btn" onClick={onBack}>
          <span aria-hidden="true">←</span> Back
        </button>
        <h2 id={titleId}>{app.name}</h2>
        <a className="wv-try-btn" href={app.link} target="_blank" rel="noopener noreferrer" aria-label={`Open the full ${app.name} site (opens in a new tab)`}>
          Open full site <span aria-hidden="true">↗</span>
        </a>
        <button type="button" className="wv-try-btn" onClick={onClose}>
          Close <span aria-hidden="true">✕</span>
        </button>
      </div>
      <div className="wv-try-stage">
        {/* Sits behind the iframe, which is see-through until the app starts to draw. */}
        {!loaded && (
          <p className="wv-try-wait" role="status">
            Opening {app.name}&hellip;
          </p>
        )}
        <iframe src={url} title={`${app.name}, running live`} allow="autoplay; fullscreen; clipboard-write" onLoad={() => setLoaded(true)} />
      </div>
      {/* Tabbing past the end of the app lands here, outside the reach of the card's own Tab handling. Send it back to the top. */}
      <span tabIndex={0} onFocus={() => back.current?.focus()} />
    </div>
  );
}
