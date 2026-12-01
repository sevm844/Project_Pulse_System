"use client";

import { useState } from "react";
import { clock12, dayLabel, type Suspension } from "../../_lib/classSchedule";
import { errorMessage } from "../../_lib/groups";

const field = "rounded-lg border border-[#dfe8df] bg-white px-2.5 py-2 text-xs outline-none focus:border-[#123f2b] focus:ring-2 focus:ring-[#d7f7d8]";

// "No class" marks: when a class is suspended, that date (all day or some hours) counts as free, so a defense can be scheduled in it.
// Everyone sees the marks, and every mark says who made it.
export default function SuspensionsPanel({
  items,
  canAdd,
  canRemove,
  onAdd,
  onRemove,
  heading = "Days with no class",
  hint = "When classes are suspended, mark that date. The time then counts as free for a defense.",
}: {
  items: Suspension[];
  canAdd: boolean;
  canRemove: (item: Suspension) => boolean;
  onAdd: (body: { date: string; start?: string; end?: string; reason?: string }) => Promise<void>;
  onRemove: (id: number) => Promise<void>;
  heading?: string;
  hint?: string;
}) {
  const [date, setDate] = useState("");
  const [allDay, setAllDay] = useState(true);
  const [start, setStart] = useState("13:00");
  const [end, setEnd] = useState("17:00");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function add() {
    setBusy(true);
    setError("");

    try {
      await onAdd({ date, ...(allDay ? {} : { start, end }), reason: reason.trim() || undefined });
      setDate("");
      setReason("");
    } catch (err) {
      setError(errorMessage(err, "The day could not be marked."));
    }

    setBusy(false);
  }

  return (
    <div>
      <h4 className="text-sm font-semibold text-[#203028]">{heading}</h4>
      <p className="mt-0.5 text-xs text-[#7b877f]">{hint}</p>

      {items.length === 0 ? (
        <p className="mt-3 text-xs text-[#7b877f]">No day is marked.</p>
      ) : (
        <ul className="mt-3 divide-y divide-[#edf2ec] rounded-xl border border-[#edf2ec]">
          {items.map((item) => (
            <li key={item.suspension_id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 text-xs">
              <span className="min-w-0">
                <span className="block font-semibold text-[#203028]">
                  {dayLabel(item.date)}
                  {item.start && item.end ? ` · ${clock12(item.start)} to ${clock12(item.end)}` : " · all day"}
                </span>
                <span className="block text-[#7b877f]">
                  {item.for}
                  {item.reason ? ` · ${item.reason}` : ""}
                  {item.by ? ` · marked by ${item.by}` : ""}
                </span>
              </span>
              {canRemove(item) && (
                <button
                  type="button"
                  onClick={() => void onRemove(item.suspension_id).catch((err) => setError(errorMessage(err, "The mark could not be removed.")))}
                  aria-label="Remove this mark"
                  title="Remove this mark"
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-[#9b3b3b] transition hover:bg-[#fbeaea]"
                >
                  <svg aria-hidden="true" viewBox="0 0 24 24" className="h-[17px] w-[17px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 12.5h9l1-12.5M10 11v5M14 11v5" />
                  </svg>
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      {canAdd && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <input type="date" value={date} onChange={(event) => setDate(event.target.value)} aria-label="Date with no class" className={field} />
          <label className="flex items-center gap-1.5 text-xs text-[#59645d]">
            <input type="checkbox" checked={allDay} onChange={(event) => setAllDay(event.target.checked)} className="h-4 w-4 accent-[#123f2b]" />
            All day
          </label>
          {!allDay && (
            <>
              <input type="time" step={900} value={start} onChange={(event) => setStart(event.target.value)} aria-label="From" className={field} />
              <span className="text-xs text-[#7b877f]">to</span>
              <input type="time" step={900} value={end} onChange={(event) => setEnd(event.target.value)} aria-label="To" className={field} />
            </>
          )}
          <input value={reason} onChange={(event) => setReason(event.target.value)} maxLength={200} placeholder="Reason (optional)" aria-label="Reason" className={`min-w-[10rem] flex-1 ${field}`} />
          <button
            type="button"
            disabled={!date || busy}
            onClick={() => void add()}
            className="rounded-lg bg-[#123f2b] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#0f3324] disabled:opacity-50"
          >
            {busy ? "Saving..." : "Mark as no class"}
          </button>
        </div>
      )}

      {error && (
        <p role="alert" className="mt-2 text-xs text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}
