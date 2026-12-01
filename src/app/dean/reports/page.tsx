"use client";

import Link from "next/link";
import DeanShell from "../_components/DeanShell";
import { CATEGORIES, REPORTS, type ReportInfo } from "../../_lib/reports/catalogue";

// The Dean's report centre, all on one screen: the reports in their own categories, one column for each. Each report opens its own page with choices, a preview of
// the paper, and Print / Save as PDF. (On a phone, where there is no room for three columns, the page scrolls.)
const ICONS: Record<ReportInfo["key"], string> = {
  "program-status": "M4 20V10M10 20V4M16 20v-7M22 20H2",
  "group-directory": "M4 6h16M4 12h16M4 18h10",
  "defense-schedule": "M8 2v3M16 2v3M4 8h16M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z",
  "defense-results": "M12 3.5 5 6v5.5c0 4.2 2.8 7.2 7 9 4.2-1.8 7-4.8 7-9V6l-7-2.5ZM9 12l2.2 2.2L15.2 10",
  workload: "M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3 19c0-3 2.7-5 6-5s6 2 6 5M16 6a2.5 2.5 0 0 1 0 5M18 19c0-2-1-3.5-2.5-4.3",
};

const CATEGORY_TEXT: Record<(typeof CATEGORIES)[number], string> = {
  "Program overview": "Where the program and its groups stand.",
  Defenses: "When the defenses are, and how they went.",
  "People and workload": "Who carries how much.",
};

export default function DeanReportsPage() {
  return (
    <DeanShell title="Reports" fitViewport hideContentTitle>
      <div className="mx-auto flex h-full min-h-0 w-full max-w-6xl flex-col gap-5 overflow-y-auto lg:overflow-hidden">
        <div className="shrink-0 rounded-2xl bg-[#154530] px-6 py-5 text-white shadow-[0_12px_30px_rgba(18,63,43,0.25)]">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[#a8e87a]">Reports</p>
          <h2 className="mt-1 text-2xl font-semibold tracking-tight">Printable reports</h2>
          <p className="mt-1.5 max-w-2xl text-sm leading-6 text-[#d7f7d8]">
            Pick a report, choose what to include, check the preview, then print it or save it as a PDF. Every printed copy has a number, the date and the page count.
          </p>
        </div>

        <div className="grid min-h-0 flex-1 gap-5 lg:grid-cols-3">
          {CATEGORIES.map((category) => (
            <section key={category} className="flex min-h-0 flex-col gap-3" aria-label={category}>
              <div className="shrink-0 border-b border-[#dfe8df] pb-2">
                <h3 className="text-xs font-bold uppercase tracking-wide text-[#123f2b]">{category}</h3>
                <p className="mt-0.5 text-xs text-[#7b877f]">{CATEGORY_TEXT[category]}</p>
              </div>

              <div className="flex min-h-0 flex-1 flex-col gap-4">
                {REPORTS.filter((r) => r.category === category).map((report) => (
                  <Link
                    key={report.key}
                    href={`/dean/reports/${report.key}`}
                    className="group flex min-h-[10rem] flex-1 flex-col rounded-2xl border border-[#dfe8df] bg-white p-5 shadow-[0_8px_24px_rgba(31,42,36,0.06)] transition hover:-translate-y-0.5 hover:border-[#123f2b]"
                  >
                    <div className="flex items-center gap-3">
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#154530] text-white">
                        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                          <path d={ICONS[report.key]} />
                        </svg>
                      </span>
                      <p className="text-base font-semibold leading-snug text-[#203028]">{report.title}</p>
                    </div>
                    <p className="mt-3 text-sm leading-6 text-[#59645d]">{report.about}</p>
                    <div className="mt-auto flex items-center justify-between pt-3">
                      <span className="text-[11px] text-[#7b877f]">Letter · {report.orientation}</span>
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2f6b3c] group-hover:underline">
                        Open <span aria-hidden>→</span>
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          ))}
        </div>
      </div>
    </DeanShell>
  );
}
