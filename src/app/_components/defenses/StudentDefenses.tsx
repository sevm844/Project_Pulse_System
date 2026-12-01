"use client";

import PulseLoader from "../PulseLoader";
import { useEffect, useState, type ReactNode } from "react";
import { focusId, readFocus, scrollToFocus } from "../../_lib/focus";
import { apiFetch } from "../../_lib/api";
import { defenseState, formatTime, todayInManila, type ApiDefense } from "../../_lib/defenses";
import { errorMessage } from "../../_lib/groups";
import { formatDate } from "../../_lib/requirements";

// What the group sees: when, where, who is on the panel, and the result once it is recorded. The next defense stands out on top; the others sit in a grid that
// uses the whole width of the page, in the same width as the tabs above it.

const DAY = 24 * 60 * 60 * 1000;

// "Today", "Tomorrow", "In 6 days" for a date (Manila), or "" when it has passed.
function untilText(date: string | null) {
  if (!date) return "";
  const days = Math.round((new Date(`${date}T00:00:00Z`).getTime() - new Date(`${todayInManila()}T00:00:00Z`).getTime()) / DAY);

  if (days < 0) return "";
  if (days === 0) return "Today";
  if (days === 1) return "Tomorrow";

  return `In ${days} days`;
}

const panelText = (defense: ApiDefense) =>
  defense.uses_monitoring_form
    ? "The Dean decides, on your Capstone Monitoring Form"
    : defense.panel.length > 0
      ? [...defense.panel].sort((a, b) => Number(b.role === "Chair") - Number(a.role === "Chair")).map((m) => `${m.name}${m.role === "Chair" ? " (chair)" : ""}`).join(", ")
      : "";

function Line({ icon, children }: { icon: string; children: ReactNode }) {
  return (
    <p className="flex items-start gap-2.5 text-sm leading-6 text-[#59645d]">
      <svg aria-hidden="true" viewBox="0 0 24 24" className="mt-1 h-4 w-4 shrink-0 text-[#7b877f]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d={icon} />
      </svg>
      <span className="min-w-0">{children}</span>
    </p>
  );
}

const ICON = {
  calendar: "M8 2v3M16 2v3M4 8h16M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z",
  clock: "M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17ZM12 7.5V12l3 2",
  pin: "M12 21s6.5-5.6 6.5-10.5a6.5 6.5 0 0 0-13 0C5.5 15.4 12 21 12 21zM12 12.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4z",
  people: "M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3 19c0-3 2.7-5 6-5s6 2 6 5M16 6a2.5 2.5 0 0 1 0 5M18 19c0-2-1-3.5-2.5-4.3",
};

export default function StudentDefenses() {
  const [defenses, setDefenses] = useState<ApiDefense[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    async function load() {
      try {
        const list = await apiFetch<ApiDefense[]>("/defenses");
        setDefenses(list);

        // A notice may name one defense (?defense=7): scroll to its card.
        const wanted = readFocus().defense;
        if (wanted && list.some((item) => item.defense_id === wanted)) scrollToFocus(focusId.defense(wanted));
      } catch (err) {
        setError(errorMessage(err, "Unable to load your defenses."));
      }
    }

    void load();
  }, []);

  const upcoming = (defenses ?? [])
    .filter((item) => item.status === "Scheduled")
    .sort((a, b) => (a.defense_date ?? "").localeCompare(b.defense_date ?? "") || (a.defense_time ?? "").localeCompare(b.defense_time ?? ""));
  const next = upcoming[0];
  const later = upcoming.slice(1);
  const earlier = (defenses ?? [])
    .filter((item) => item.status !== "Scheduled")
    .sort((a, b) => (b.defense_date ?? "").localeCompare(a.defense_date ?? ""));

  return (
    <div className="mx-auto max-w-6xl">
      {error && (
        <p role="alert" className="text-sm text-[#b42318]">
          {error}
        </p>
      )}

      {defenses === null && !error && <PulseLoader page />}

      {defenses?.length === 0 && (
        <div className="rounded-2xl border border-dashed border-[#cfe0d3] bg-[#fbfdfb] px-6 py-14 text-center">
          <p className="text-base font-semibold text-[#203028]">No defense scheduled yet</p>
          <p className="mt-1 text-sm text-[#7b877f]">Your adviser or the Dean will schedule it. It will appear here.</p>
        </div>
      )}

      {next && (
        <section aria-label="Your next defense">
          <div id={focusId.defense(next.defense_id)} className="overflow-hidden rounded-2xl bg-[#154530] p-6 text-white shadow-[0_12px_30px_rgba(18,63,43,0.22)] sm:p-7">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-[#a8e87a]">Your next defense</p>
                <h2 className="mt-1 text-2xl font-semibold tracking-tight">{next.defense_type}</h2>
              </div>
              {untilText(next.defense_date) && <p className="rounded-xl bg-white/10 px-4 py-2 text-lg font-semibold text-[#a8e87a]">{untilText(next.defense_date)}</p>}
            </div>

            <dl className="mt-5 grid gap-x-8 gap-y-4 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <dt className="text-[11px] font-medium uppercase tracking-wide text-white/60">Date</dt>
                <dd className="mt-0.5 text-sm font-semibold">{formatDate(next.defense_date)}</dd>
              </div>
              <div>
                <dt className="text-[11px] font-medium uppercase tracking-wide text-white/60">Time</dt>
                <dd className="mt-0.5 text-sm font-semibold">
                  {formatTime(next.defense_time)}
                  {next.end_time ? ` to ${formatTime(next.end_time)}` : ""}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] font-medium uppercase tracking-wide text-white/60">Venue</dt>
                <dd className="mt-0.5 text-sm font-semibold">{next.venue || "To be announced"}</dd>
              </div>
              <div>
                <dt className="text-[11px] font-medium uppercase tracking-wide text-white/60">{next.uses_monitoring_form ? "Decided by" : "Panel"}</dt>
                <dd className="mt-0.5 text-sm font-semibold">{panelText(next) || "To be announced"}</dd>
              </div>
            </dl>
          </div>
        </section>
      )}

      {later.length > 0 && (
        <section className="mt-8" aria-label="Coming up">
          <h2 className="text-base font-semibold text-[#203028]">Coming up</h2>
          <ul className="mt-3 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {later.map((defense) => (
              <DefenseCard key={defense.defense_id} defense={defense} />
            ))}
          </ul>
        </section>
      )}

      {earlier.length > 0 && (
        <section className="mt-8" aria-label="Earlier">
          <h2 className="text-base font-semibold text-[#203028]">Earlier</h2>
          <ul className="mt-3 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {earlier.map((defense) => (
              <DefenseCard key={defense.defense_id} defense={defense} />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function DefenseCard({ defense }: { defense: ApiDefense }) {
  const state = defenseState(defense);
  const cancelled = defense.status === "Cancelled";
  const people = panelText(defense);

  return (
    <li id={focusId.defense(defense.defense_id)} className={`flex flex-col rounded-2xl border border-[#dfe8df] bg-white p-5 shadow-[0_6px_18px_rgba(31,42,36,0.05)] ${cancelled ? "opacity-70" : ""}`}>
      <div className="flex items-start justify-between gap-3">
        <h3 className="text-base font-semibold text-[#203028]">{defense.defense_type}</h3>
        <span className="flex shrink-0 items-center gap-2 text-xs font-semibold text-[#59645d]">
          <span className={`h-2 w-2 rounded-full ${state.dot}`} />
          {state.label}
        </span>
      </div>

      <div className="mt-3 space-y-1.5 border-t border-[#edf2ec] pt-3">
        <Line icon={ICON.calendar}>{formatDate(defense.defense_date)}</Line>
        <Line icon={ICON.clock}>
          {formatTime(defense.defense_time)}
          {defense.end_time ? ` to ${formatTime(defense.end_time)}` : ""}
        </Line>
        {defense.venue && <Line icon={ICON.pin}>{defense.venue}</Line>}
        {people && <Line icon={ICON.people}>{people}</Line>}
      </div>

      {defense.status === "Completed" && defense.remarks && (
        <p className="mt-3 border-l-2 border-[#a8e87a] pl-3 text-xs leading-5 text-[#59645d]">{defense.remarks}</p>
      )}
    </li>
  );
}
