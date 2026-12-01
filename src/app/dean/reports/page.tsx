"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import DeanShell from "../_components/DeanShell";
import { CATEGORIES, REPORTS, type ReportInfo } from "../../_lib/reports/catalogue";
import { fetchPrintedCopies, type PrintedCopy } from "../../_lib/reports/data";
import { formatDateTime } from "../../_lib/requirements";

// The Dean's report centre: the reports in their own categories. Each one opens its own page with choices, a preview of the paper, and Print / Save as PDF.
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
  const [copies, setCopies] = useState<PrintedCopy[] | null>(null);

  useEffect(() => {
    let cancelled = false;

    fetchPrintedCopies(10)
      .then((rows) => !cancelled && setCopies(rows))
      .catch(() => !cancelled && setCopies([]));

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <DeanShell title="Reports">
      <div className="space-y-8">
        <div className="rounded-2xl bg-[#154530] px-6 py-6 text-white shadow-[0_12px_30px_rgba(18,63,43,0.25)]">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[#a8e87a]">Reports</p>
          <h2 className="mt-1 text-2xl font-semibold tracking-tight">Printable reports</h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-[#d7f7d8]">
            Pick a report, choose what to include, check the preview, then print it or save it as a PDF. Every printed copy has a number, the date and the page count.
          </p>
        </div>

        {CATEGORIES.map((category) => (
          <section key={category} className="space-y-3" aria-label={category}>
            <div className="flex items-end gap-4">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wide text-[#123f2b]">{category}</h3>
                <p className="mt-0.5 text-xs text-[#7b877f]">{CATEGORY_TEXT[category]}</p>
              </div>
              <span className="mb-1.5 h-px flex-1 bg-[#dfe8df]" aria-hidden />
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              {REPORTS.filter((r) => r.category === category).map((report) => (
                <Link
                  key={report.key}
                  href={`/dean/reports/${report.key}`}
                  className="group block rounded-2xl border border-[#dfe8df] bg-white p-6 shadow-[0_8px_24px_rgba(31,42,36,0.06)] transition hover:-translate-y-0.5 hover:border-[#123f2b]"
                >
                  <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#154530] text-white">
                    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                      <path d={ICONS[report.key]} />
                    </svg>
                  </span>
                  <p className="mt-4 text-lg font-semibold text-[#203028]">{report.title}</p>
                  <p className="mt-1.5 text-sm leading-6 text-[#59645d]">{report.about}</p>
                  <p className="mt-3 text-[11px] text-[#7b877f]">Letter · {report.orientation}</p>
                  <span className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-[#2f6b3c] group-hover:underline">
                    Open <span aria-hidden>→</span>
                  </span>
                </Link>
              ))}
            </div>
          </section>
        ))}

        <section className="space-y-3" aria-label="Recently printed">
          <div className="flex items-end gap-4">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wide text-[#123f2b]">Recently printed</h3>
              <p className="mt-0.5 text-xs text-[#7b877f]">Every printed copy has a number. This is the record of who printed what, and when.</p>
            </div>
            <span className="mb-1.5 h-px flex-1 bg-[#dfe8df]" aria-hidden />
          </div>

          <div className="overflow-hidden rounded-2xl border border-[#dfe8df] bg-white">
            {copies === null ? (
              <p className="px-5 py-6 text-sm text-[#7b877f]">Loading...</p>
            ) : copies.length === 0 ? (
              <p className="px-5 py-6 text-sm text-[#7b877f]">No report has been printed yet.</p>
            ) : (
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#edf2ec] bg-[#fbfdfb] text-xs text-[#7b877f]">
                  <tr>
                    <th className="px-5 py-3 font-medium">Number</th>
                    <th className="px-5 py-3 font-medium">Report</th>
                    <th className="px-5 py-3 font-medium">Filters</th>
                    <th className="px-5 py-3 font-medium">Printed</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#edf2ec]">
                  {copies.map((copy) => (
                    <tr key={copy.print_id}>
                      <td className="whitespace-nowrap px-5 py-3 font-semibold text-[#203028]">{copy.number}</td>
                      <td className="px-5 py-3 text-[#203028]">{copy.title}</td>
                      <td className="max-w-xs truncate px-5 py-3 text-xs text-[#7b877f]" title={copy.filters ?? undefined}>
                        {copy.filters ?? ""}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3 text-xs text-[#59645d]">
                        {copy.printed_by ? `${copy.printed_by} · ` : ""}
                        {formatDateTime(copy.printed_at)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </section>
      </div>
    </DeanShell>
  );
}
