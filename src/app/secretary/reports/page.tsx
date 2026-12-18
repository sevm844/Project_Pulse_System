"use client";

import Link from "next/link";
import SecretaryShell from "../_components/SecretaryShell";
import { SECRETARY_REPORTS, type SecretaryReportInfo } from "../../_lib/reports/secretaryCatalogue";

// The Dean's Secretary's report centre, laid out like the Dean's: a dark panel on the left says what to do (three steps) and the reports are a plain list on the right,
// each with a small picture of the paper it prints on. Each report opens its own page with choices, a preview and Print / Save as PDF (every printed copy has a number).
const SHORT: Record<SecretaryReportInfo["key"], string> = {
  "team-master": "Every team with its members, student numbers, title and advisers.",
  "defense-panel-record": "Each defense with its date, venue, panel and result.",
  "registrar-results": "Every student's defense results, section by section, for the registrar.",
  "completion-list": "The students who completed the capstone, and what the other teams still need.",
};

const STEPS = [
  { title: "Choose a report", text: "Pick one from the list." },
  { title: "Pick what to include", text: "Set the term, course or section." },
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

export default function SecretaryReportsPage() {
  return (
    <SecretaryShell title="Reports" fitViewport hideContentTitle>
      <div className="mx-auto flex h-full min-h-0 w-full max-w-6xl flex-col gap-6 overflow-y-auto overflow-x-hidden lg:flex-row lg:overflow-hidden">
        <aside className="shrink-0 rounded-2xl bg-[#154530] p-7 text-white lg:w-72 lg:self-stretch">
          <h2 className="text-2xl font-semibold tracking-tight">Reports</h2>
          <p className="mt-1.5 text-sm leading-6 text-[#cfe9d0]">Capstone records for the registrar and the Dean.</p>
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

        <div className="flex min-h-0 flex-1 flex-col justify-center lg:overflow-y-auto lg:overflow-x-hidden lg:pr-1">
          <div className="divide-y divide-[#eef2ea]">
            {SECRETARY_REPORTS.map((report) => (
              <Link
                key={report.key}
                href={`/secretary/reports/${report.key}`}
                className="group flex items-center gap-4 rounded-xl px-3 py-5 transition hover:bg-[#f3f8ef]"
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
        </div>
      </div>
    </SecretaryShell>
  );
}
