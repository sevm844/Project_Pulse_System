"use client";

import Link from "next/link";
import DeanShell from "../_components/DeanShell";
import { CATEGORIES, REPORTS, type ReportInfo } from "../../_lib/reports/catalogue";

// The Dean's report centre, on one screen: a dark panel on the left says what to do (three steps), and the reports are a plain list on the right, grouped by
// category. Each row shows a small picture of the paper it prints on (portrait or landscape). Each report opens its own page with choices, a preview and Print / Save as PDF.
const CATEGORY_TEXT: Record<(typeof CATEGORIES)[number], string> = {
  "Program overview": "Where the groups stand",
  Defenses: "When defenses happen and how they went",
  "People and workload": "Who carries how much",
};

// Short, plain descriptions for this page (the report page itself keeps the full sentence).
const SHORT: Record<ReportInfo["key"], string> = {
  "program-status": "How many groups are at each stage, by course and section, and which are at risk.",
  "group-directory": "Every group with its members, advisers, title, stage and status.",
  "defense-schedule": "The defenses day by day, with time, venue and panel.",
  "defense-results": "Passed, failed and waiting, by defense and by group.",
  workload: "Groups per adviser and defenses per panelist.",
};

const STEPS = [
  { title: "Choose a report", text: "Pick one from the list." },
  { title: "Pick what to include", text: "Set the term, course or dates." },
  { title: "Print or save as PDF", text: "Every copy gets its own number." },
];

// A small sheet of paper, drawn with plain boxes: it only shows the shape the report prints on.
function PaperThumb({ landscape }: { landscape: boolean }) {
  return (
    <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-lg bg-[#eef5ea]" aria-hidden="true">
      <span className={`flex flex-col gap-1 rounded-[3px] border border-[#cfdcc6] bg-white p-1.5 shadow-sm ${landscape ? "h-8 w-11" : "h-11 w-8"}`}>
        <span className="h-0.5 w-1/2 rounded bg-[#154530]" />
        <span className="h-0.5 w-full rounded bg-[#dfe8d6]" />
        <span className="h-0.5 w-full rounded bg-[#dfe8d6]" />
        <span className="h-0.5 w-3/4 rounded bg-[#dfe8d6]" />
      </span>
    </span>
  );
}

export default function DeanReportsPage() {
  return (
    <DeanShell title="Reports" fitViewport hideContentTitle>
      <div className="mx-auto flex h-full min-h-0 w-full max-w-6xl flex-col gap-6 overflow-y-auto lg:flex-row lg:overflow-hidden overflow-x-hidden">
        <aside className="shrink-0 rounded-2xl bg-[#154530] p-7 text-white lg:w-72 lg:self-stretch">
          <h2 className="text-2xl font-semibold tracking-tight">Reports</h2>
          <p className="mt-1.5 text-sm leading-6 text-[#cfe9d0]">Ready to print for the Dean&apos;s office.</p>
          <ol className="mt-8 flex flex-col gap-6">
            {STEPS.map((step, index) => (
              <li key={step.title} className="flex gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-[#a8e87a] text-xs font-semibold text-[#a8e87a]">{index + 1}</span>
                <span>
                  <span className="block text-sm font-semibold">{step.title}</span>
                  <span className="mt-0.5 block text-xs leading-5 text-[#cfe9d0]">{step.text}</span>
                </span>
              </li>
            ))}
          </ol>
        </aside>

        <div className="flex min-h-0 flex-1 flex-col justify-center gap-7 lg:overflow-y-auto lg:overflow-x-hidden lg:pr-1">
          {CATEGORIES.map((category) => (
            <section key={category} aria-label={category}>
              <div className="flex items-baseline gap-3 border-b border-[#e3eadd] pb-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#123f2b]">{category}</h3>
                <p className="text-xs text-[#7b877f]">{CATEGORY_TEXT[category]}</p>
              </div>
              <div className="divide-y divide-[#eef2ea]">
                {REPORTS.filter((r) => r.category === category).map((report) => (
                  <Link
                    key={report.key}
                    href={`/dean/reports/${report.key}`}
                    className="group flex items-center gap-4 rounded-xl px-3 py-3.5 transition hover:bg-[#f3f8ef]"
                  >
                    <PaperThumb landscape={report.orientation === "landscape"} />
                    <span className="min-w-0 flex-1">
                      <span className="block text-[15px] font-semibold text-[#203028]">{report.title}</span>
                      <span className="mt-0.5 block text-sm leading-5 text-[#59645d]">{SHORT[report.key]}</span>
                    </span>
                    <span className="hidden shrink-0 text-xs capitalize text-[#7b877f] sm:block">{report.orientation}</span>
                    <span className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[#123f2b] px-4 py-1.5 text-sm font-semibold text-[#123f2b] transition group-hover:bg-[#123f2b] group-hover:text-white">
                      Open <span aria-hidden>→</span>
                    </span>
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
