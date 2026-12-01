"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import PulseLoader from "../PulseLoader";
import RowToggle from "../RowToggle";
import { classLabel } from "../../_lib/academics";
import { openRemovalLetter } from "../../_lib/api";
import { focusId, readFocus, scrollToFocus } from "../../_lib/focus";
import { errorMessage } from "../../_lib/groups";
import { formatDateTime } from "../../_lib/requirements";
import { fetchRemovals, type ApiRemoval } from "../../_lib/removals";

// The records of students removed from their groups: who, from which group, by whom, why, and the signed letter of the group (every member, the student removed too).
// The Dean's Secretary keeps it and the Dean reads it. Newest first. Read only.
export default function RemovedStudents() {
  const [rows, setRows] = useState<ApiRemoval[] | null>(null);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [openId, setOpenId] = useState<number | null>(null);
  const [opening, setOpening] = useState<number | null>(null);
  const focused = useRef(false);

  useEffect(() => {
    let cancelled = false;

    fetchRemovals()
      .then((list) => !cancelled && setRows(list))
      .catch((err) => !cancelled && setError(errorMessage(err, "Unable to load the records.")));

    return () => {
      cancelled = true;
    };
  }, []);

  // A notice about one removal opens that record.
  useEffect(() => {
    if (!rows || focused.current) return;
    focused.current = true;

    const wanted = readFocus().removal;
    if (!wanted || !rows.some((row) => row.removal_id === wanted)) return;

    queueMicrotask(() => setOpenId(wanted));
    scrollToFocus(focusId.removal(wanted));
  }, [rows]);

  const needle = query.trim().toLowerCase();
  const shown = useMemo(
    () => (rows ?? []).filter((row) => `${row.student} ${row.student_number ?? ""} ${row.group_name} ${row.removed_by ?? ""} ${row.reason_category ?? ""}`.toLowerCase().includes(needle)),
    [rows, needle],
  );

  async function viewLetter(row: ApiRemoval) {
    setOpening(row.removal_id);
    setError("");

    try {
      await openRemovalLetter(row.removal_id, row.letter_name);
    } catch (err) {
      setError(errorMessage(err, "The letter could not be opened."));
    }

    setOpening(null);
  }

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <p className="max-w-2xl text-sm leading-6 text-[#7b877f]">
        Students who were removed from their groups. Each record keeps the reason and the signed letter of the group, in which every member, including the student removed, confirms that they know of the removal.
      </p>

      <div className="flex flex-wrap items-center gap-3 border-b border-[#edf2ec] pb-3">
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          aria-label="Search removed students"
          placeholder="Search by student, student number, group or reason"
          className="min-w-0 flex-1 rounded-lg border border-[#dfe8df] bg-white px-3 py-1.5 text-xs outline-none focus:ring-2 focus:ring-[#d7f7d8] sm:max-w-sm"
        />
        {rows && (
          <p className="ml-auto text-xs text-[#7b877f]">
            {rows.length} {rows.length === 1 ? "record" : "records"}
          </p>
        )}
      </div>

      {error && (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">
          {error}
        </p>
      )}

      {!rows && !error && <PulseLoader page />}

      {rows && shown.length === 0 && !error && (
        <p className="py-10 text-center text-sm text-[#9aa59e]">{rows.length === 0 ? "No student has been removed from a group." : "No record matches."}</p>
      )}

      <ul className="space-y-3">
        {shown.map((row) => {
          const open = openId === row.removal_id;

          return (
            <li id={focusId.removal(row.removal_id)} key={row.removal_id} className="overflow-hidden rounded-xl border border-[#dfe8df] bg-white shadow-[0_6px_18px_rgba(31,42,36,0.05)]">
              <button type="button" onClick={() => setOpenId(open ? null : row.removal_id)} aria-expanded={open} className="group flex w-full items-center gap-4 px-5 py-3.5 text-left">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-[#203028]">{row.student}</span>
                  <span className="mt-0.5 block truncate text-xs text-[#59645d]">
                    {row.group_name} · {classLabel(row.course, row.section)} · Removed {formatDateTime(row.removed_at)}
                  </span>
                </span>
                <span className={`w-32 shrink-0 text-xs font-semibold ${row.has_letter ? "text-[#2f6b3c]" : "text-amber-700"}`}>{row.has_letter ? "Letter on file" : "No letter on file"}</span>
                <RowToggle open={open} />
              </button>

              {open && (
                <div className="border-t border-[#edf2ec] bg-[#fbfdfb] px-5 py-4">
                  <dl className="grid grid-cols-[8rem_minmax(0,1fr)] gap-x-4 gap-y-2 text-xs">
                    <dt className="font-semibold text-[#203028]">Student</dt>
                    <dd className="text-[#59645d]">
                      {row.student}
                      {row.student_number ? ` · ${row.student_number}` : ""}
                      {row.was_leader ? " · was the group leader" : ""}
                    </dd>
                    <dt className="font-semibold text-[#203028]">Group</dt>
                    <dd className="text-[#59645d]">{row.group_name}</dd>
                    <dt className="font-semibold text-[#203028]">Removed by</dt>
                    <dd className="text-[#59645d]">
                      {row.removed_by ?? "Not recorded"}
                      {row.exception ? " · Dean's exception after the titles were settled" : ""}
                    </dd>
                    <dt className="font-semibold text-[#203028]">Reason</dt>
                    <dd className="text-[#59645d]">{row.reason_category ?? "Not recorded"}</dd>
                    {row.reason && (
                      <>
                        <dt className="font-semibold text-[#203028]">Details</dt>
                        <dd className="whitespace-pre-line text-[#59645d]">{row.reason}</dd>
                      </>
                    )}
                    <dt className="font-semibold text-[#203028]">Signed letter</dt>
                    <dd>
                      {row.has_letter ? (
                        <button
                          type="button"
                          disabled={opening === row.removal_id}
                          onClick={() => void viewLetter(row)}
                          className="rounded-lg border border-[#dfe8df] bg-white px-3 py-1.5 text-xs font-semibold text-[#123f2b] hover:bg-[#edf9e9] disabled:opacity-60"
                        >
                          {opening === row.removal_id ? "Opening..." : `Open the letter (${row.letter_name})`}
                        </button>
                      ) : (
                        <span className="text-amber-700">This removal was made before letters were required, so no letter is on file.</span>
                      )}
                    </dd>
                  </dl>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
