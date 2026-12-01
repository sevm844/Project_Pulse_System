"use client";

import { WEEKDAYS, type Slot } from "../../_lib/classSchedule";

const field = "rounded-lg border border-[#dfe8df] bg-white px-2.5 py-2 text-xs outline-none focus:border-[#123f2b] focus:ring-2 focus:ring-[#d7f7d8] disabled:opacity-60";

// The weekly classes as a list of rows (the day, from, to, the subject). It repeats every week, so it is entered once.
export default function SlotEditor({
  value,
  onChange,
  disabled = false,
  addLabel = "Add a class",
}: {
  value: Slot[];
  onChange: (next: Slot[]) => void;
  disabled?: boolean;
  addLabel?: string;
}) {
  const set = (index: number, patch: Partial<Slot>) => onChange(value.map((slot, i) => (i === index ? { ...slot, ...patch } : slot)));

  return (
    <div>
      {value.length === 0 && <p className="mb-2 text-xs text-[#7b877f]">No class yet.</p>}

      <ul className="space-y-2">
        {value.map((slot, index) => (
          <li key={index} className="flex flex-wrap items-center gap-2 rounded-xl border border-[#edf2ec] bg-[#fbfdfb] p-2">
            <select value={slot.weekday} disabled={disabled} onChange={(event) => set(index, { weekday: Number(event.target.value) })} aria-label="Day" className={`w-32 ${field}`}>
              {WEEKDAYS.slice(1).map((name, i) => (
                <option key={name} value={i + 1}>
                  {name}
                </option>
              ))}
            </select>
            <input type="time" step={900} value={slot.start} disabled={disabled} onChange={(event) => set(index, { start: event.target.value })} aria-label="From" className={field} />
            <span className="text-xs text-[#7b877f]">to</span>
            <input type="time" step={900} value={slot.end} disabled={disabled} onChange={(event) => set(index, { end: event.target.value })} aria-label="To" className={field} />
            <input
              value={slot.subject}
              disabled={disabled}
              maxLength={120}
              onChange={(event) => set(index, { subject: event.target.value })}
              placeholder="Subject"
              aria-label="Subject"
              className={`min-w-[8rem] flex-1 ${field}`}
            />
            <button
              type="button"
              disabled={disabled}
              onClick={() => onChange(value.filter((_, i) => i !== index))}
              aria-label="Remove this class"
              title="Remove this class"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-[#9b3b3b] transition hover:bg-[#fbeaea] disabled:opacity-50"
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" className="h-[17px] w-[17px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 12.5h9l1-12.5M10 11v5M14 11v5" />
              </svg>
            </button>
          </li>
        ))}
      </ul>

      <button
        type="button"
        disabled={disabled}
        onClick={() => onChange([...value, { weekday: value.at(-1)?.weekday ?? 1, start: "08:00", end: "10:00", subject: "" }])}
        className="mt-2 rounded-lg border border-[#dfe8df] px-3 py-1.5 text-xs font-semibold text-[#123f2b] transition hover:bg-[#edf9e9] disabled:opacity-50"
      >
        + {addLabel}
      </button>
    </div>
  );
}
