"use client";

import { DEFENSE_TYPES } from "../../_lib/defenses";
import type { Control } from "../../_lib/reports/catalogue";
import type { ReportFilters } from "../../_lib/reports/build";
import { ALL_TERMS } from "../../_lib/terms";

const field = "mt-1.5 block w-full rounded-lg border border-[#dfe8df] bg-white px-3 py-2 text-xs font-normal text-[#203028] outline-none focus:border-[#123f2b] focus:ring-2 focus:ring-[#d7f7d8]";

// The choices that narrow a report. Only the ones that belong to the report are shown; a section list always follows the chosen course.
export default function ReportFilterBar({
  controls,
  value,
  onChange,
  terms,
  courseCodes,
  sectionsOf,
}: {
  controls: Control[];
  value: ReportFilters;
  onChange: (next: ReportFilters) => void;
  terms: string[];
  courseCodes: string[];
  sectionsOf: (course: string) => string[];
}) {
  const set = (patch: Partial<ReportFilters>) => onChange({ ...value, ...patch });
  const has = (c: Control) => controls.includes(c);

  return (
    <div className="flex flex-wrap items-end gap-3 rounded-2xl border border-[#dfe8df] bg-[#fbfdfb] p-4">
      {has("term") && (
        <label className="min-w-[11rem] flex-1 text-xs font-semibold text-[#59645d]">
          Term
          <select value={value.term} onChange={(event) => set({ term: event.target.value })} className={field}>
            {[ALL_TERMS, ...terms].map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
      )}

      {has("dates") && (
        <>
          <label className="text-xs font-semibold text-[#59645d]">
            From
            <input type="date" value={value.from} max={value.to || undefined} onChange={(event) => set({ from: event.target.value })} className={field} />
          </label>
          <label className="text-xs font-semibold text-[#59645d]">
            To
            <input type="date" value={value.to} min={value.from || undefined} onChange={(event) => set({ to: event.target.value })} className={field} />
          </label>
        </>
      )}

      {has("course") && (
        <label className="min-w-[8rem] text-xs font-semibold text-[#59645d]">
          Course
          <select value={value.course} onChange={(event) => set({ course: event.target.value, section: "All" })} className={field}>
            {["All", ...courseCodes].map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
      )}

      {has("section") && (
        <label className="min-w-[8rem] text-xs font-semibold text-[#59645d]">
          Section
          <select value={value.section} onChange={(event) => set({ section: event.target.value })} className={field}>
            {["All", ...sectionsOf(value.course)].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
      )}

      {has("type") && (
        <label className="min-w-[10rem] text-xs font-semibold text-[#59645d]">
          Defense
          <select value={value.type} onChange={(event) => set({ type: event.target.value })} className={field}>
            {["All", ...DEFENSE_TYPES].map((t) => (
              <option key={t} value={t}>
                {t === "All" ? "All kinds" : t}
              </option>
            ))}
          </select>
        </label>
      )}

      {has("status") && (
        <label className="min-w-[11rem] text-xs font-semibold text-[#59645d]">
          Show
          <select value={value.status} onChange={(event) => set({ status: event.target.value as ReportFilters["status"] })} className={field}>
            <option value="active">Scheduled and completed</option>
            <option value="scheduled">Scheduled only</option>
            <option value="all">Everything, cancelled too</option>
          </select>
        </label>
      )}

      {has("includeClosed") && (
        <label className="flex items-center gap-2 pb-2 text-xs font-semibold text-[#59645d]">
          <input type="checkbox" checked={value.includeClosed} onChange={(event) => set({ includeClosed: event.target.checked })} className="h-4 w-4 accent-[#123f2b]" />
          Include archived and closed groups
        </label>
      )}
    </div>
  );
}
