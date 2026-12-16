"use client";

import { useEffect, useState } from "react";
import GoldenTicketArt from "./GoldenTicketArt";
import { goldenTicketPictureUrl } from "../../_lib/api";

// The face of the Golden Ticket: the picture the Dean uploaded when there is one, otherwise the design built into the web app.
// `version` changes whenever the Dean replaces the picture, so the new one is fetched. While the picture loads an empty frame of the same shape is shown
// (no flash of the built-in design); if it cannot be read the built-in design is shown instead.
export default function TicketFace({ custom, version, locked = false, preview }: { custom: boolean; version: number | null; locked?: boolean; preview?: string | null }) {
  const [src, setSrc] = useState<string | null | undefined>(undefined);

  useEffect(() => {
    if (!custom || preview) return;
    let cancelled = false;
    let made: string | null = null;

    goldenTicketPictureUrl()
      .then((url) => {
        made = url;
        if (cancelled) URL.revokeObjectURL(url);
        else setSrc(url);
      })
      .catch(() => {
        if (!cancelled) setSrc(null);
      });

    return () => {
      cancelled = true;
      if (made) URL.revokeObjectURL(made);
    };
  }, [custom, version, preview]);

  const shown = preview ?? (custom ? src : null);

  if (!custom && !preview) return <GoldenTicketArt locked={locked} />;
  if (shown === undefined) return <div aria-hidden="true" className="w-full rounded-xl bg-[#f1f5f0]" style={{ aspectRatio: "2.2 / 1" }} />;
  if (shown === null) return <GoldenTicketArt locked={locked} />;

  return (
    <div className="relative w-full overflow-hidden rounded-xl" style={{ filter: locked ? "grayscale(1) brightness(0.92)" : undefined, opacity: locked ? 0.55 : 1, boxShadow: locked ? "none" : "0 18px 40px rgba(28,33,66,0.25)" }}>
      <style>{`
        @keyframes gt-sweep { 0% { transform: translateX(-130%) skewX(-18deg); } 55%, 100% { transform: translateX(260%) skewX(-18deg); } }
        @media (prefers-reduced-motion: reduce) { .gt-shine { display: none; } }
      `}</style>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={shown} alt={locked ? "Golden Ticket, not given yet" : "Golden Ticket for the Capstone Final Defense"} className="block h-auto w-full" draggable={false} />
      {!locked && (
        <span
          aria-hidden="true"
          className="gt-shine pointer-events-none absolute inset-y-0 left-0 w-1/3"
          style={{ background: "linear-gradient(90deg, transparent, rgba(255,255,255,0.45), transparent)", animation: "gt-sweep 4.5s ease-in-out infinite" }}
        />
      )}
    </div>
  );
}
