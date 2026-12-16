"use client";

import PulseLoader from "../PulseLoader";
import { useEffect, useRef, useState, type ReactNode } from "react";
import ConsultationPaper from "./ConsultationPaper";
import RowToggle from "../RowToggle";
import { fetchConsultationForm, consultationStatusClass, consultationStatusLabel, type ConsultationForm } from "../../_lib/consultation";
import { errorMessage } from "../../_lib/groups";
import { focusId } from "../../_lib/focus";
import { formatDateTime } from "../../_lib/requirements";

// One consultation form as a closed row (title, who/when, status, Open), like every other row that opens. Opened, it shows the form as the paper, the return
// note if it was sent back, the downloads, and whatever the person can do with it (given as children). The signature pictures are fetched when the row is opened.
export default function ConsultationFormRow({
  form,
  title,
  meta,
  startOpen = false,
  children,
}: {
  form: ConsultationForm;
  title: string;
  meta: string;
  startOpen?: boolean;
  children?: (full: ConsultationForm) => ReactNode;
}) {
  const [open, setOpen] = useState(startOpen);
  const [full, setFull] = useState<ConsultationForm | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const loadedAt = useRef("");

  // Load (or reload when the form changed) the whole form with its pictures while the row is open.
  useEffect(() => {
    if (!open || loadedAt.current === form.updated_at) return;
    loadedAt.current = form.updated_at;
    let cancelled = false;

    fetchConsultationForm(form.form_id)
      .then((data) => {
        if (!cancelled) {
          setFull(data);
          setError("");
        }
      })
      .catch((err) => {
        loadedAt.current = "";
        if (!cancelled) setError(errorMessage(err, "Unable to open this form."));
      });

    return () => {
      cancelled = true;
    };
  }, [open, form.form_id, form.updated_at]);

  async function download(format: "pdf" | "docx") {
    if (!full) return;
    setBusy(true);

    try {
      const { downloadConsultationForm } = await import("../../_lib/manuscriptExport/consultation");
      await downloadConsultationForm(full, format);
    } catch (err) {
      setError(errorMessage(err, "The file could not be made. Please try again."));
    }

    setBusy(false);
  }

  // While a changed form is being fetched again the last copy stays on screen (no flicker).
  const shown = full;

  return (
    <li id={focusId.form(form.form_id)} className="bg-white">
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="group flex w-full items-center gap-4 px-4 py-3.5 text-left transition hover:bg-[#fbfdfb]">
        <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5 shrink-0 text-[#59645d]" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
          <path d="M14 3v5h5" />
          <path d="M9 13h6M9 17h4" />
        </svg>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-[#203028]">{title}</p>
          <p className="mt-0.5 text-xs text-[#7b877f]">{meta}</p>
        </div>
        <span className={`w-28 shrink-0 text-xs font-semibold ${consultationStatusClass[form.status]}`}>{consultationStatusLabel(form)}</span>
        <RowToggle open={open} />
      </button>

      {open && (
        <div className="space-y-4 border-t border-[#edf2ec] bg-[#fbfdfb] px-4 py-4">
          {form.status === "Returned" && form.return_note && (
            <p className="rounded-lg border border-[#f1d6d3] bg-[#fdf3f2] px-4 py-3 text-sm leading-6 text-[#7a2a22]">
              <span className="font-semibold">Returned{form.returned_by ? ` by ${form.returned_by}` : ""}:</span> {form.return_note}
            </p>
          )}

          {error && (
            <p role="alert" className="text-xs font-semibold text-[#b42318]">
              {error}
            </p>
          )}
          {!shown && !error && <PulseLoader size={40} />}

          {shown && (
            <>
              <ConsultationPaper form={shown} />
              <div className="flex flex-wrap items-center gap-2">
                <button type="button" disabled={busy} onClick={() => void download("pdf")} className="h-9 rounded-lg border border-[#dfe8df] bg-white px-4 text-xs font-semibold hover:bg-[#f3f7f1] disabled:opacity-50">
                  {busy ? "Making..." : "Download PDF"}
                </button>
                <button type="button" disabled={busy} onClick={() => void download("docx")} className="h-9 rounded-lg border border-[#dfe8df] bg-white px-4 text-xs font-semibold hover:bg-[#f3f7f1] disabled:opacity-50">
                  Download Word
                </button>
                {form.sent_at && <span className="text-xs text-[#7b877f]">Sent {formatDateTime(form.sent_at)}</span>}
              </div>
              {children?.(shown)}
            </>
          )}
        </div>
      )}
    </li>
  );
}
