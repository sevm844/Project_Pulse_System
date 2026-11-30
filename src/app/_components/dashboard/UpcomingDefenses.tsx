"use client";

import Link from "next/link";
import { useMemo } from "react";
import { useCalendarEvents, type CalendarRole } from "../../_lib/calendarEvents";
import { formatDate } from "../../_lib/requirements";
import { todayInManila } from "../../_lib/defenses";
import CardHeading from "../CardHeading";
import DashboardCard from "../DashboardCard";
import PulseLoader from "../PulseLoader";

// The next defenses with a date, soonest first (from the same dates the calendar draws).
export default function UpcomingDefenses({ role, href, limit = 4 }: { role: CalendarRole; href: string; limit?: number }) {
  const { events, loading } = useCalendarEvents(role);

  const next = useMemo(() => {
    const today = todayInManila();

    return events
      .filter((event) => event.kind === "Defense" && !event.done && event.date >= today)
      .sort((a, b) => (a.date + (a.time ?? "")).localeCompare(b.date + (b.time ?? "")))
      .slice(0, limit);
  }, [events, limit]);

  return (
    <DashboardCard className="p-5">
      <CardHeading
        title="Upcoming Defenses"
        tone="mint"
        right={
          <Link href={href} className="text-xs font-semibold text-[#a8e87a] hover:underline">
            Open
          </Link>
        }
      />

      {loading && <PulseLoader size={40} />}
      {!loading && next.length === 0 && <p className="py-4 text-sm text-[#7b877f]">No defense has a date yet. Scheduled defenses show here.</p>}

      {!loading && next.length > 0 && (
        <ul className="divide-y divide-[#edf2ec]">
          {next.map((event) => (
            <li key={event.id}>
              <Link href={event.href} className="block px-1 py-3 transition hover:bg-[#f7fbf6]">
                <span className="block truncate text-[13px] font-semibold text-[#203028]">{event.title}</span>
                <span className="mt-0.5 block text-xs text-[#7b877f]">
                  {formatDate(event.date)}
                  {event.detail ? ` · ${event.detail}` : ""}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </DashboardCard>
  );
}
