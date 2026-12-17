"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import CloseX from "../CloseX";
import TicketFace from "./TicketFace";
import { celebrate } from "../../_lib/confetti";
import { fetchMyGoldenTicket, type MyGoldenTicket } from "../../_lib/goldenTicket";
import { formatDateTime } from "../../_lib/requirements";

const GOLD_CONFETTI = ["#f0b323", "#ffe680", "#f6c23c", "#e39a14", "#1c2142"];

// The student's dashboard: a small gold "Golden Ticket" button in the top card. Pressing it opens the ticket the Dean gave the team after the Omega Defense.
// The very first time a team sees its ticket in a browser (the Dean has just given it) it opens by itself with gold confetti, so nobody misses it; after that it only opens when
// the button is pressed. A team that already passed Omega but has no ticket yet sees the ticket greyed out ("waiting for the Dean"); a team before Omega sees no button at all.
export default function StudentGoldenTicket() {
  const [data, setData] = useState<MyGoldenTicket | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;

    fetchMyGoldenTicket()
      .then((result) => {
        if (!cancelled) setData(result);
      })
      .catch(() => {
        // The ticket is a bonus: if it cannot be read, the dashboard simply does not show it.
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const ticket = data?.ticket ?? null;

  // First sight of this ticket in this browser: open it at once and celebrate (once per ticket and browser).
  useEffect(() => {
    if (!ticket) return;
    const key = `golden-ticket-seen:${ticket.given_at}`;

    try {
      if (window.localStorage.getItem(key)) return;
      window.localStorage.setItem(key, "1");
    } catch {
      // Storage may be blocked: then it simply opens by itself every time, which is harmless.
    }

    queueMicrotask(() => setOpen(true));
    const timer = window.setTimeout(() => celebrate(GOLD_CONFETTI), 600);
    return () => window.clearTimeout(timer);
  }, [ticket]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  if (!data || (!ticket && !data.omega_passed)) return null;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-2 rounded-lg border border-[#f6c23c] bg-[#fff3d1] px-4 py-2.5 text-xs font-semibold text-[#1c2142] shadow-sm transition hover:bg-[#ffe9a8]"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true" className="h-4 w-4 text-[#b8800d]" fill="currentColor">
          <path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4 6.1 20.5l1.2-6.5L2.5 9.4l6.6-.9z" />
        </svg>
        Golden Ticket
      </button>

      {open &&
        createPortal(
          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[#1f2a24]/60 p-3 sm:p-6" onClick={() => setOpen(false)}>
            <style>{`
              @keyframes gt-drop { 0% { opacity: 0; transform: translateY(-28px) rotate(-3deg) scale(0.96); } 60% { opacity: 1; transform: translateY(4px) rotate(0.6deg) scale(1.01); } 100% { opacity: 1; transform: none; } }
              @media (prefers-reduced-motion: reduce) { .gt-drop { animation: none !important; } }
            `}</style>
            <section
              role="dialog"
              aria-modal="true"
              aria-label="Golden Ticket"
              onClick={(event) => event.stopPropagation()}
              className="max-h-[94dvh] w-full max-w-4xl overflow-y-auto rounded-2xl border border-[#e8d9a6] bg-gradient-to-b from-[#fffaf0] to-white p-5 shadow-[0_24px_70px_rgba(31,42,36,0.35)] sm:p-6"
            >
              <div className="mb-4 flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
                <div>
                  <h2 className="text-lg font-semibold tracking-tight text-[#203028]">{ticket ? "Your Golden Ticket" : "Your Golden Ticket is coming"}</h2>
                  <p className="text-xs text-[#7b877f]">{ticket ? "Capstone Final Defense" : "You passed the three mini defenses"}</p>
                </div>
                <CloseX onClick={() => setOpen(false)} />
              </div>

              <div className="mx-auto max-w-3xl">
                <div className="gt-drop" style={ticket ? { animation: "gt-drop 0.9s cubic-bezier(0.22, 1, 0.36, 1) both" } : undefined}>
                  <TicketFace custom={data.design?.custom ?? false} version={data.design?.version ?? null} locked={!ticket} />
                </div>
              </div>

              <p className="mx-auto mt-4 max-w-3xl text-center text-sm leading-6 text-[#59645d]">
                {ticket ? (
                  <>
                    Congratulations, <span className="font-semibold text-[#203028]">{data.group_name}</span>! You passed the three mini defenses, so you may now prepare for your Final Defense.
                    <span className="mt-1 block text-xs text-[#7b877f]">
                      Given {ticket.given_by ? `by ${ticket.given_by} · ` : ""}
                      {formatDateTime(ticket.given_at)}
                    </span>
                  </>
                ) : (
                  "The Dean gives your team the Golden Ticket after your Omega Defense. You will get a notice when it arrives."
                )}
              </p>
            </section>
          </div>,
          document.body,
        )}
    </>
  );
}
