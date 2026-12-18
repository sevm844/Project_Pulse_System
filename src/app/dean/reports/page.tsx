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
  "Program overview": "Where the groups stand.",
  Defenses: "When defenses happen and how they went.",
  "People and workload": "Who carries how much.",
};

// Short, plain descriptions for this page (the report page itself keeps the full sentence).
const SHORT: Record<ReportInfo["key"], string> = {
  "program-status": "How many groups are at each stage, by course and section, and which are at risk.",
  "group-directory": "Every group with its members, advisers, title, stage and status.",
  "defense-schedule": "The defenses day by day, with time, venue and panel.",
  "defense-results": "Passed, failed and waiting, by defense and by group.",
  workload: "Groups per adviser and defenses per panelist.",
};

const STEPS = ["Choose a report", "Pick what to include", "Print or save as PDF"];

export default function DeanReportsPage() {
  return (
    <DeanShell title="Reports" fitViewport hideContentTitle>
      <div className="mx-auto flex h-full min-h-0 w-full max-w-6xl flex-col gap-8 overflow-y-auto py-2 lg:overflow-hidden">
        <header className="shrink-0">
          <h2 className="text-2xl font-semibold tracking-tight text-[#123f2b]">Reports</h2>
          <p className="mt-1 text-sm text-[#59645d]">Open a report to see exactly how it will print.</p>
          <ol className="mt-4 flex flex-wrap gap-x-6 gap-y-1 text-sm text-[#59645d]">
            {STEPS.map((step, index) => (
              <li key={step} className="flex items-center gap-2">
                <span className="text-xs font-semibold text-[#2f6b3c]">{index + 1}</span>
                {step}
              </li>
            ))}
          </ol>
        </header>

        <div className="grid min-h-0 flex-1 gap-x-8 gap-y-8 lg:grid-cols-3">
          {CATEGORIES.map((category) => (
            <section key={category} className="flex min-h-0 flex-col gap-3" aria-label={category}>
              <div className="shrink-0">
                <h3 className="text-sm font-semibold text-[#123f2b]">{category}</h3>
                <p className="mt-0.5 text-xs text-[#7b877f]">{CATEGORY_TEXT[category]}</p>
              </div>

              <div className="flex min-h-0 flex-1 flex-col gap-3">
                {REPORTS.filter((r) => r.category === category).map((report) => (
                  <Link
                    key={report.key}
                    href={`/dean/reports/${report.key}`}
                    className="group flex min-h-[8.5rem] flex-1 flex-col rounded-xl border border-[#e3eadd] bg-white p-5 transition hover:border-[#123f2b] hover:shadow-[0_6px_18px_rgba(18,63,43,0.08)]"
                  >
                    <div className="flex items-center gap-3">
                      <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5 shrink-0 text-[#2f6b3c]" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                        <path d={ICONS[report.key]} />
                      </svg>
                      <p className="text-[15px] font-semibold leading-snug text-[#203028]">{report.title}</p>
                    </div>
                    <p className="mt-2.5 text-sm leading-6 text-[#59645d]">{SHORT[report.key]}</p>
                    <div className="mt-auto flex items-center justify-between pt-3">
                      <span className="text-xs capitalize text-[#7b877f]">{report.orientation}</span>
                      <span className="text-sm font-medium text-[#2f6b3c] transition group-hover:translate-x-0.5">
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
