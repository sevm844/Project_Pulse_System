"use client";

import { useState } from "react";
import { apiFetch, downloadSubmission, openSubmissionInTab } from "../../_lib/api";
import { outputDot, type ApiFinalOutput } from "../../_lib/finalOutputs";
import { errorMessage } from "../../_lib/groups";
import { formatDate, formatDateTime } from "../../_lib/requirements";

// The name of a file's format on its download button: PDF, Word, Excel, PowerPoint, ZIP or Picture ("Download" when unknown).
const FORMATS: Record<string, string> = { pdf: "PDF", doc: "Word", docx: "Word", xls: "Excel", xlsx: "Excel", ppt: "PowerPoint", pptx: "PowerPoint", zip: "ZIP", png: "Picture", jpg: "Picture", jpeg: "Picture" };
const formatName = (fileName: string | null) => FORMATS[(fileName ?? "").split(".").pop()?.toLowerCase() ?? ""] ?? "Download";

// The final outputs of one group. With onReceived, ready outputs can be marked received on the spot.
export default function OutputList({
  outputs,
  onReceived,
  onError,
  table = false,
}: {
  outputs: ApiFinalOutput[];
  onReceived?: () => void;
  onError: (message: string) => void;
  // The look of a certificate card (one card per output, the buttons on the right), for a record that is only read (the archive).
  table?: boolean;
}) {
  const [busyId, setBusyId] = useState<number | null>(null);

  async function open(output: ApiFinalOutput) {
    if (!output.submission_id) return;

    try {
      await openSubmissionInTab(output.submission_id, output.file_name);
    } catch (err) {
      onError(errorMessage(err, "Unable to open the file."));
    }
  }

  // The file as it was handed in, saved to the computer (its own format: the system does not convert a student's file).
  async function save(output: ApiFinalOutput) {
    if (!output.submission_id) return;

    try {
      await downloadSubmission(output.submission_id, output.file_name);
    } catch (err) {
      onError(errorMessage(err, "Unable to download the file."));
    }
  }

  async function receive(output: ApiFinalOutput) {
    if (!output.submission_id) return;

    setBusyId(output.submission_id);

    try {
      await apiFetch(`/submissions/${output.submission_id}/receive`, { method: "PUT" });
      onReceived?.();
    } catch (err) {
      onError(errorMessage(err, "Unable to mark it as received."));
    }

    setBusyId(null);
  }

  if (outputs.length === 0) {
    return <p className="text-xs text-[#7b877f]">No final outputs apply to this group yet.</p>;
  }

  if (table) {
    // The same card as a certificate (see CertificateList): the details on the left, the buttons on the right.
    return (
      <ul className="space-y-3">
        {outputs.map((output) => (
          <li key={output.requirement_id} className="rounded-xl border border-[#edf2ec] bg-white p-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#203028]">
                  {output.title}
                  {output.version_no && output.version_no > 1 ? <span className="ml-2 text-[11px] font-normal text-[#7b877f]">Version {output.version_no}</span> : null}
                </p>
                <p className="mt-0.5 text-xs text-[#59645d]">
                  {output.submitted_at
                    ? `${output.submitted_by ? `Submitted by ${output.submitted_by} · ` : "Submitted "}${formatDateTime(output.submitted_at)}`
                    : "Nothing submitted"}
                </p>
                <p className="mt-0.5 flex items-center gap-2 text-[11px] text-[#7b877f]">
                  <span className={`h-2 w-2 shrink-0 rounded-full ${outputDot[output.state]}`} />
                  {output.received_at ? `Received ${formatDate(output.received_at)}` : output.state}
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                {/* The same buttons as a certificate: View, then the file in its own format (PDF, Word...). */}
                {output.has_file && (
                  <>
                    <button type="button" onClick={() => void open(output)} className="rounded-full border border-[#dfe8df] px-3 py-1 text-xs font-semibold hover:bg-[#f3f7f1]">
                      View
                    </button>
                    <button type="button" onClick={() => void save(output)} className="rounded-full border border-[#dfe8df] px-3 py-1 text-xs font-semibold hover:bg-[#f3f7f1]">
                      {formatName(output.file_name)}
                    </button>
                  </>
                )}
                {output.link_url && (
                  <a href={output.link_url} target="_blank" rel="noopener noreferrer" className="rounded-full border border-[#dfe8df] px-3 py-1 text-xs font-semibold hover:bg-[#f3f7f1]">
                    View
                  </a>
                )}
              </div>
            </div>
          </li>
        ))}
      </ul>
    );
  }

  return (
    <ul className="divide-y divide-[#edf2ec]">
      {outputs.map((output) => (
        <li key={output.requirement_id} className="flex flex-wrap items-center justify-between gap-3 py-2.5 text-xs">
          <div className="min-w-0">
            <p className="truncate font-semibold text-[#203028]">{output.title}</p>
            <p className="mt-0.5 flex items-center gap-2 text-[#7b877f]">
              <span className={`h-2 w-2 rounded-full ${outputDot[output.state]}`} />
              {output.state}
              {output.received_at ? ` · ${formatDate(output.received_at)}` : ""}
              {output.version_no && output.version_no > 1 ? ` · version ${output.version_no}` : ""}
            </p>
            {output.submitted_at && (
              <p className="mt-0.5 text-[11px] text-[#9aa59e]">
                {output.submitted_by ? `Submitted by ${output.submitted_by} · ` : "Submitted "}
                {formatDateTime(output.submitted_at)}
              </p>
            )}
          </div>

          <div className="flex items-center gap-4 font-semibold">
            {output.has_file && (
              <button type="button" onClick={() => void open(output)} className="text-[#4f8f58] hover:underline">
                Open file
              </button>
            )}

            {output.link_url && (
              <a href={output.link_url} target="_blank" rel="noopener noreferrer" className="text-[#4f8f58] hover:underline">
                Open link
              </a>
            )}

            {onReceived && output.state === "Ready to receive" && (
              <button
                type="button"
                disabled={busyId === output.submission_id}
                onClick={() => void receive(output)}
                className="rounded-lg bg-[#123f2b] px-3 py-1.5 text-white hover:bg-[#0f3324] disabled:opacity-40"
              >
                Mark as received
              </button>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}
