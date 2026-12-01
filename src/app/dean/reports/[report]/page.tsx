"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import DeanShell from "../../_components/DeanShell";
import PulseLoader from "../../../_components/PulseLoader";
import ReportFilterBar from "../../../_components/reports/ReportFilterBar";
import ReportPaper from "../../../_components/reports/ReportPaper";
import { useAcademics } from "../../../_lib/academics";
import { todayInManila } from "../../../_lib/defenses";
import { errorMessage } from "../../../_lib/groups";
import { reportInfo } from "../../../_lib/reports/catalogue";
import { buildReport, defaultFilters, termsInData, type ReportFilters } from "../../../_lib/reports/build";
import { emptyData, issuePrintNumber, loadReportData, type ReportData } from "../../../_lib/reports/data";
import { downloadReportCsv, openReportPdf, warmReportPdf } from "../../../_lib/reports/pdf";
import { ALL_TERMS, currentTerm, termLabel } from "../../../_lib/terms";
import { getStoredUserName } from "../../../_utils/authStorage";

const nowText = () =>
  new Date().toLocaleString("en-PH", { timeZone: "Asia/Manila", month: "long", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });

// One report of the Dean: its choices, a preview of the printed paper, and the buttons that make the PDF or the CSV.
export default function DeanReportPage() {
  const { report } = useParams<{ report: string }>();
  const info = reportInfo(report);
  const academics = useAcademics();
  const [data, setData] = useState<ReportData | null>(null);
  const [filters, setFilters] = useState<ReportFilters | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [signature, setSignature] = useState(false);
  const [busy, setBusy] = useState(false);
  const [step, setStep] = useState("");
  const [generatedAt] = useState(nowText);

  // The PDF library, the fonts and the logo are loaded in the background now, so Print only has to draw the pages.
  useEffect(() => {
    void warmReportPdf().catch(() => undefined);
  }, []);

  useEffect(() => {
    if (!info) return;
    let cancelled = false;

    loadReportData(info)
      .then((loaded) => {
        if (cancelled) return;
        setData(loaded);

        // The term the groups are in now (or all of them when none is): like every other list of the Dean.
        const terms = termsInData(loaded.groups);
        const wanted = termLabel(currentTerm());
        setFilters({ ...defaultFilters(todayInManila()), term: terms.includes(wanted) ? wanted : ALL_TERMS });
      })
      .catch((err) => !cancelled && setError(errorMessage(err, "The report could not be loaded.")));

    return () => {
      cancelled = true;
    };
  }, [info]);

  const doc = useMemo(
    () => (info && data && filters ? buildReport(info.key, data ?? emptyData, filters, { today: todayInManila(), courseCodes: academics.codes }) : null),
    [info, data, filters, academics.codes],
  );

  if (!info) {
    return (
      <DeanShell title="Reports" card>
        <p className="py-10 text-center text-sm text-[#7b877f]">
          This report does not exist. <Link href="/dean/reports" className="font-semibold text-[#123f2b] underline">Back to all reports</Link>
        </p>
      </DeanShell>
    );
  }

  const preparedBy = getStoredUserName() ?? "the Dean";

  async function printIt() {
    if (!doc || !info) return;
    setBusy(true);
    setError("");
    setNotice("");
    setStep("Getting the report number...");

    // The tab is opened first, while the click is still fresh, or the browser blocks it as a pop-up.
    const tab = window.open("", "_blank");

    try {
      // The reference number of this copy (and the log of who printed what) is asked for while the PDF library finishes loading. A failure, or a server that
      // takes more than a few seconds, must not stop the printing: the copy is then made without a number.
      const [copy] = await Promise.all([
        Promise.race([issuePrintNumber(info.key, doc.filters.join("; ")).catch(() => null), new Promise<null>((resolve) => setTimeout(() => resolve(null), 6000))]),
        warmReportPdf().catch(() => null),
      ]);
      setStep("Drawing the pages...");
      await openReportPdf(doc, { number: copy?.number ?? null, preparedBy, generatedAt: nowText(), signature }, tab);
      setNotice(copy ? `The report is open in a new tab, ready to print or save. Its number is ${copy.number}.` : "The report is open in a new tab, ready to print or save. It has no report number this time.");
    } catch (err) {
      tab?.close();
      setError(errorMessage(err, "The report could not be made."));
    }

    setBusy(false);
    setStep("");
  }

  return (
    <DeanShell title={info.title} fitViewport hideContentTitle>
      {/* One frame that fits the screen: the top part stays where it is, only the preview below scrolls (on a phone the whole frame scrolls instead). */}
      <div className="mx-auto flex h-full min-h-0 w-full max-w-6xl flex-col gap-3 overflow-y-auto rounded-2xl border border-[#dfe8df] bg-white p-4 shadow-[0_16px_42px_rgba(31,42,36,0.07)] sm:p-5 lg:overflow-hidden">
        <div className="flex shrink-0 flex-wrap items-start justify-between gap-x-6 gap-y-3">
          <div className="min-w-0">
            <Link href="/dean/reports" className="text-xs font-semibold text-[#4f8f58] hover:underline">
              ← All reports
            </Link>
            <h2 className="mt-1 text-xl font-semibold tracking-tight text-[#203028]">{info.title}</h2>
            <p className="mt-0.5 max-w-xl text-xs leading-5 text-[#59645d]">{info.about}</p>
          </div>

          {data && filters && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <label className="flex items-center gap-2 text-xs text-[#59645d]">
                <input type="checkbox" checked={signature} onChange={(event) => setSignature(event.target.checked)} className="h-4 w-4 accent-[#123f2b]" />
                Add a signature line
              </label>
              <button
                type="button"
                disabled={!doc}
                onClick={() => doc && downloadReportCsv(doc, null)}
                className="rounded-lg border border-[#dfe8df] bg-white px-4 py-2.5 text-xs font-semibold text-[#123f2b] transition hover:bg-[#edf9e9] disabled:opacity-60"
              >
                Export CSV
              </button>
              <button
                type="button"
                disabled={!doc || busy}
                onClick={() => void printIt()}
                className="inline-flex items-center gap-2 rounded-lg bg-[#123f2b] px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-[#0f3324] disabled:opacity-60"
              >
                <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M7 9V4h10v5M7 17H5a1 1 0 0 1-1-1v-5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v5a1 1 0 0 1-1 1h-2M7 14h10v6H7z" />
                </svg>
                {busy ? step || "Making the report..." : "Print / Save as PDF"}
              </button>
            </div>
          )}
        </div>

        {error && (
          <p role="alert" className="shrink-0 rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-600">
            {error}
          </p>
        )}
        {notice && (
          <p role="status" className="shrink-0 rounded-lg border border-green-200 bg-green-50 px-4 py-2.5 text-sm text-green-700">
            {notice}
          </p>
        )}

        {!data || !filters ? (
          error ? null : <PulseLoader page />
        ) : (
          <>
            <div className="shrink-0">
              <ReportFilterBar
                controls={info.controls}
                value={filters}
                onChange={setFilters}
                terms={termsInData(data.groups)}
                courseCodes={academics.codes}
                sectionsOf={academics.sectionsOf}
              />
            </div>

            <div className="min-h-[20rem] flex-1 rounded-xl bg-[#eef2ee] p-3 sm:p-5 lg:min-h-0 lg:overflow-y-auto">
              {doc && <ReportPaper doc={doc} preparedBy={preparedBy} generatedAt={generatedAt} />}
              <p className="mt-3 text-center text-[11px] text-[#7b877f]">Letter size, {info.orientation}. This is how it will print.</p>
            </div>
          </>
        )}
      </div>
    </DeanShell>
  );
}
