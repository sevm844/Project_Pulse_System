"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import PulseLoader from "../PulseLoader";
import { Field, Fields, SectionHeading } from "../records/CardParts";
import { compareNames } from "../../_lib/alphabet";
import { classLabel } from "../../_lib/academics";
import { focusId, readFocus, scrollToFocus } from "../../_lib/focus";
import { errorMessage } from "../../_lib/groups";
import { formatDateTime } from "../../_lib/requirements";
import { fetchDeanVideos, type DeanVideoRow } from "../../_lib/video";

type Show = "all" | "sent" | "missing";

// The Video tab of the Dean: every team with the YouTube link of its video (or "No video sent yet"), by academic year, teams A to Z. He only watches it: there is no
// approval, and nothing depends on it. The Dean's Secretary and the advisers do not see it.
export default function DeanVideos() {
  const [rows, setRows] = useState<DeanVideoRow[] | null>(null);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [show, setShow] = useState<Show>("all");
  const focused = useRef(false);

  useEffect(() => {
    let cancelled = false;

    fetchDeanVideos()
      .then((list) => !cancelled && setRows(list))
      .catch((err) => !cancelled && setError(errorMessage(err, "Unable to load the videos.")));

    return () => {
      cancelled = true;
    };
  }, []);

  // A notice about one team (?video=<group>) scrolls to its row.
  useEffect(() => {
    if (!rows || focused.current) return;
    focused.current = true;

    const wanted = readFocus().video;
    if (wanted) scrollToFocus(focusId.video(wanted));
  }, [rows]);

  const needle = query.trim().toLowerCase();
  const sent = (rows ?? []).filter((row) => row.video).length;

  const years = useMemo(() => {
    const shown = (rows ?? [])
      .filter((row) => (show === "all" ? true : show === "sent" ? row.video : !row.video))
      .filter((row) => `${row.group_name} ${row.title ?? ""} ${row.course} ${row.section}`.toLowerCase().includes(needle));
    const byYear = new Map<string, DeanVideoRow[]>();

    for (const row of shown) byYear.set(row.school_year ?? "No academic year", [...(byYear.get(row.school_year ?? "No academic year") ?? []), row]);

    return [...byYear.entries()]
      .sort(([a], [b]) => b.localeCompare(a))
      .map(([year, list]) => [year, list.sort((a, b) => compareNames(a.group_name, b.group_name))] as const);
  }, [rows, show, needle]);

  const tab = (on: boolean) =>
    `rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${on ? "border-[#123f2b] bg-[#123f2b] text-white" : "border-[#dfe8df] bg-white text-[#59645d] hover:bg-[#edf9e9]"}`;

  return (
    <div className="space-y-5">
      <p className="max-w-2xl text-sm leading-6 text-[#7b877f]">The YouTube link of each team&apos;s video. Each team has one video; you only watch it. It is not sent to the Dean&apos;s Secretary.</p>

      <div className="flex flex-wrap items-center gap-3 border-b border-[#edf2ec] pb-3">
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          aria-label="Search teams"
          placeholder="Search team, title, course or section"
          className="min-w-0 flex-1 rounded-lg border border-[#dfe8df] bg-white px-3 py-1.5 text-xs outline-none focus:ring-2 focus:ring-[#d7f7d8] sm:max-w-xs"
        />
        <div className="flex gap-2" role="tablist" aria-label="Show">
          <button type="button" role="tab" aria-selected={show === "all"} onClick={() => setShow("all")} className={tab(show === "all")}>
            All teams
          </button>
          <button type="button" role="tab" aria-selected={show === "sent"} onClick={() => setShow("sent")} className={tab(show === "sent")}>
            Video sent
          </button>
          <button type="button" role="tab" aria-selected={show === "missing"} onClick={() => setShow("missing")} className={tab(show === "missing")}>
            No video yet
          </button>
        </div>
        {rows && (
          <p className="ml-auto text-xs font-semibold text-[#203028]">
            {sent} of {rows.length} teams sent a video
          </p>
        )}
      </div>

      {error && (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">
          {error}
        </p>
      )}

      {!rows && !error && <PulseLoader page />}

      {rows && years.length === 0 && !error && <p className="py-10 text-center text-sm text-[#9aa59e]">{rows.length === 0 ? "No team yet." : "No team matches."}</p>}

      {years.map(([year, list]) => (
        <section key={year} aria-label={`Academic year ${year}`}>
          <SectionHeading>
            AY {year} ({list.length} {list.length === 1 ? "team" : "teams"})
          </SectionHeading>

          <ul className="space-y-3">
            {list.map((row) => (
              <li id={focusId.video(row.group_id)} key={row.group_id} className="rounded-xl border border-[#edf2ec] bg-white p-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#203028]">{row.group_name}</p>
                    <p className="mt-0.5 break-words text-xs text-[#7b877f]">
                      {classLabel(row.course, row.section)} · {row.title ?? "No title chosen yet"}
                    </p>
                  </div>

                  {row.video ? (
                    <a href={row.video.url} target="_blank" rel="noopener noreferrer" className="rounded-full border border-[#dfe8df] px-3 py-1 text-xs font-semibold hover:bg-[#f3f7f1]">
                      Open video
                    </a>
                  ) : (
                    <span className="text-xs text-[#9aa59e]">No video sent yet</span>
                  )}
                </div>

                {row.video && (
                  <Fields>
                    <Field label="Sent by">{row.video.submitted_by ?? "Not recorded"}</Field>
                    <Field label="First sent">{formatDateTime(row.video.sent_at)}</Field>
                    <Field label="Last changed">{formatDateTime(row.video.updated_at)}</Field>
                  </Fields>
                )}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
