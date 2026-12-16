"use client";

import { useEffect, useState } from "react";
import TicketFace from "./TicketFace";
import { celebrate } from "../../_lib/confetti";
import { fetchMyGoldenTicket, type MyGoldenTicket } from "../../_lib/goldenTicket";
import { formatDateTime } from "../../_lib/requirements";

const GOLD_CONFETTI = ["#f0b323", "#ffe680", "#f6c23c", "#e39a14", "#1c2142"];

// The student's dashboard: the Golden Ticket the Dean gave the team after the Omega Defense. Before the Dean gives it, a team that already passed Omega sees the ticket greyed
// out with a short line ("waiting for the Dean"); a team that has not reached Omega sees nothing (no teaser to clutter the page). The first time a ticket is seen in a browser it
// drops in with a burst of confetti; after that it only shines now and then.
export default function StudentGoldenTicket() {
  const [data, setData] = useState<MyGoldenTicket | null>(null);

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

  // The celebration plays once per ticket and browser.
  useEffect(() => {
    if (!ticket) return;
    const key = `golden-ticket-seen:${ticket.given_at}`;

    try {
      if (window.localStorage.getItem(key)) return;
      window.localStorage.setItem(key, "1");
    } catch {
      // Storage may be blocked: then the celebration just plays every time, which is harmless.
    }

    const timer = window.setTimeout(() => celebrate(GOLD_CONFETTI), 500);
    return () => window.clearTimeout(timer);
  }, [ticket]);

  if (!data || (!ticket && !data.omega_passed)) return null;

  return (
    <section aria-label="Golden Ticket" className="rounded-2xl border border-[#e8d9a6] bg-gradient-to-b from-[#fffaf0] to-white p-5 shadow-[0_16px_42px_rgba(31,42,36,0.07)] sm:p-6">
      <style>{`
        @keyframes gt-drop { 0% { opacity: 0; transform: translateY(-28px) rotate(-3deg) scale(0.96); } 60% { opacity: 1; transform: translateY(4px) rotate(0.6deg) scale(1.01); } 100% { opacity: 1; transform: none; } }
        @media (prefers-reduced-motion: reduce) { .gt-drop { animation: none !important; } }
      `}</style>

      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="text-lg font-semibold tracking-tight text-[#203028]">{ticket ? "Your Golden Ticket" : "Your Golden Ticket is coming"}</h2>
        <p className="text-xs text-[#7b877f]">{ticket ? "Capstone Final Defense" : "You passed the three mini defenses"}</p>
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
  );
}
