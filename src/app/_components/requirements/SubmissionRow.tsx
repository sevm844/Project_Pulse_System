"use client";

import { useEffect, useState } from "react";
import { classLabel } from "../../_lib/academics";
import { apiFetch, downloadSubmission, openSubmissionInTab } from "../../_lib/api";
import { errorMessage } from "../../_lib/groups";
import RowToggle from "../RowToggle";
import { focusId, scrollToFocus } from "../../_lib/focus";
import VersionHistory from "./VersionHistory";
import {
  describeStatus,
  formatDate,
  formatDateTime,
  isOverdue,
  submissionMoment,
  toneDot,
  type ApiRequirement,
  type ApiSubmission,
  type ApiSubmissionRow,
  type StaffRole,
} from "../../_lib/requirements";
import { matchesGroupFilter, type GroupFacts, type GroupFilter } from "./GroupFilterBar";

export function rowFacts(
  requirement: ApiRequirement,
  row: ApiSubmissionRow,
): GroupFacts {
  return {
    name: row.group_name,
    course: row.course,
    section: row.section,
    status: describeStatus(requirement, row.submission).label,
  };
}

export function filterRows(
  requirement: ApiRequirement,
  rows: ApiSubmissionRow[],
  filter: GroupFilter,
) {
  // The group whose file was sent or reviewed last is on top; groups that sent nothing yet follow, by name.
  return rows
    .filter((row) => matchesGroupFilter(rowFacts(requirement, row), filter))
    .sort((a, b) => submissionMoment(b.submission) - submissionMoment(a.submission) || a.group_name.localeCompare(b.group_name));
}

export default function SubmissionRow({
  role,
  requirement,
  row,
  autoOpen = false,
  onChanged,
  onError,
}: {
  role: StaffRole;
  requirement: ApiRequirement;
  row: ApiSubmissionRow;
  autoOpen?: boolean;
  onChanged: (message: string) => void;
  onError: (message: string) => void;
}) {
  const submission = row.submission;
  const status = describeStatus(requirement, submission);
  const overdue = !submission && isOverdue(requirement.due_date);

  const [remarks, setRemarks] = useState("");
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  // Which file action is running ("open" or "save"), and why the last one failed: shown right under the buttons.
  const [fileAction, setFileAction] = useState<"open" | "save" | null>(null);
  const [fileError, setFileError] = useState("");
  // Every group starts closed, like the Title Proposal list: open only the team you are working on.
  // A notice may name this group: then it starts open and is scrolled into view.
  const [expanded, setExpanded] = useState(autoOpen);

  useEffect(() => {
    if (autoOpen) scrollToFocus(focusId.group(row.group_id));
  }, [autoOpen, row.group_id]);

  async function send(path: string, body: object | null, message: string) {
    setBusy(true);
    onError("");

    try {
      await apiFetch(`/submissions/${submission?.submission_id}/${path}`, {
        method: "PUT",
        // A decision names the version it was made on, so a newer upload is never approved by mistake.
        body: body
          ? JSON.stringify({ ...body, version_no: submission?.version_no })
          : undefined,
      });

      setAsking(false);
      setRemarks("");
      onChanged(`${row.group_name}: ${message}`);
    } catch (err) {
      onError(errorMessage(err, "Unable to save."));
    }

    setBusy(false);
  }

  // The file opens in a new tab (PDF, picture or Word); only kinds a browser cannot show are saved to the computer.
  async function openFile(current: ApiSubmission) {
    if (fileAction) return;
    setFileAction("open");
    setFileError("");

    try {
      await openSubmissionInTab(current.submission_id, current.file_name);
    } catch (err) {
      setFileError(errorMessage(err, "Unable to open the file."));
    }

    setFileAction(null);
  }

  async function saveFile(current: ApiSubmission) {
    if (fileAction) return;
    setFileAction("save");
    setFileError("");

    try {
      await downloadSubmission(current.submission_id, current.file_name);
    } catch (err) {
      setFileError(errorMessage(err, "Unable to download the file."));
    }

    setFileAction(null);
  }

  // Which decision (if any) belongs to this role for this submission right now.
  const reviewPath = role === "Grammarian" ? "grammar-review" : "review";
  const canDecide = Boolean(
    submission &&
    (((role === "Adviser" || role === "Dean") &&
      submission.status === "Submitted") ||
      (role === "Grammarian" &&
        submission.status === "Approved" &&
        submission.grammar_status === null)),
  );
  const canReceive =
    role === "Secretary" &&
    submission?.status === "Approved" &&
    !submission.received_at &&
    (!requirement.needs_grammar_check ||
      submission.grammar_status === "Approved");

  return (
    <li id={focusId.group(row.group_id)} className="px-4 py-3.5">
      <button
        type="button"
        onClick={() => setExpanded(!expanded)}
        aria-expanded={expanded}
        className="group flex w-full items-center gap-4 text-left"
      >
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-[#203028]">
            {row.group_name}
          </p>
          <p className="mt-0.5 text-xs text-[#7b877f]">
            {classLabel(row.course, row.section)}
            {role !== "Adviser" && row.adviser ? ` · ${row.adviser}` : ""}
            {submission
              ? ` · Version ${submission.version_no} · ${submission.submitted_by ? `Submitted by ${submission.submitted_by} · ` : "Submitted "}${formatDateTime(submission.submitted_at)}`
              : ""}
          </p>
        </div>

        {role === "Secretary" ? (
          // The Dean's Secretary only keeps final outputs: no workflow status, only whether she has received it.
          <span className={`w-32 shrink-0 text-xs ${submission?.received_at ? "font-semibold text-[#2f6f3a]" : "text-[#9aa59e]"}`}>
            {submission?.received_at ? "Received" : submission ? "Not yet received" : ""}
          </span>
        ) : (
        <span
          className={`flex w-32 shrink-0 items-center gap-2 text-xs ${overdue ? "text-[#b42318]" : "text-[#59645d]"}`}
        >
          <span
            className={`h-2 w-2 shrink-0 rounded-full ${overdue ? "bg-rose-500" : toneDot[status.tone]}`}
          />
          {overdue ? "Overdue" : status.label}
        </span>
        )}
        <RowToggle open={expanded} />
      </button>

      {expanded && (
        <div>
          {(submission?.has_file || submission?.link_url) && (
            <div className="mt-2 flex gap-4">
              {submission?.has_file && (
                <button
                  type="button"
                  disabled={fileAction !== null}
                  onClick={() => void openFile(submission)}
                  className="text-xs font-semibold text-[#4f8f58] hover:underline disabled:opacity-60"
                >
                  {fileAction === "open" ? "Opening..." : "Open file"}
                </button>
              )}
              {submission?.has_file && (
                <button
                  type="button"
                  disabled={fileAction !== null}
                  onClick={() => void saveFile(submission)}
                  className="text-xs font-semibold text-[#4f8f58] hover:underline disabled:opacity-60"
                >
                  {fileAction === "save" ? "Downloading..." : "Download"}
                </button>
              )}
              {submission?.link_url && (
                <a
                  href={submission.link_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs font-semibold text-[#4f8f58] hover:underline"
                >
                  Open link
                </a>
              )}
            </div>
          )}
          {fileAction && <p className="mt-1 text-[11px] text-[#7b877f]">A large file can take up to half a minute. Please wait.</p>}
          {fileError && (
            <p role="alert" className="mt-1 text-[11px] text-[#b42318]">
              {fileError}
            </p>
          )}

          {submission && (
            <p className="mt-1.5 text-[11px] text-[#9aa59e]">
              {submission.submitted_by ? `Submitted by ${submission.submitted_by}` : "Submitted"} · {formatDateTime(submission.submitted_at)}
              {submission.notes ? ` · “${submission.notes}”` : ""}
            </p>
          )}

          {submission && (
            <div className="mt-1.5">
              <VersionHistory
                submissionId={submission.submission_id}
                versionNo={submission.version_no}
              />
            </div>
          )}

          {!submission && (
            <p className="mt-2 text-xs text-[#9aa59e]">
              This group has not submitted yet.
            </p>
          )}

          {submission?.review_remarks &&
            submission.status === "Needs Revision" && (
              <p className="mt-1.5 text-[11px] text-[#7b877f]">
                Revision asked: {submission.review_remarks}
              </p>
            )}

          {canDecide && (
            <div className="mt-3">
              {asking ? (
                <div className="space-y-2">
                  <textarea
                    value={remarks}
                    onChange={(event) => setRemarks(event.target.value)}
                    placeholder="What should the students fix? (required)"
                    rows={2}
                    maxLength={2000}
                    className="w-full resize-none rounded-lg border border-[#dfe8df] bg-white px-3 py-2 text-xs outline-none focus:ring-2 focus:ring-[#d7f7d8]"
                  />
                  <div className="flex gap-2 text-xs font-semibold">
                    <button
                      type="button"
                      disabled={busy || !remarks.trim()}
                      onClick={() =>
                        void send(
                          reviewPath,
                          { status: "Needs Revision", remarks: remarks.trim() },
                          "sent back for revision.",
                        )
                      }
                      className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-rose-700 hover:bg-rose-100 disabled:opacity-40"
                    >
                      Send back
                    </button>
                    <button
                      type="button"
                      onClick={() => setAsking(false)}
                      className="rounded-lg px-3 py-1.5 text-[#59645d] hover:bg-[#f3f7f1]"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex gap-2 text-xs font-semibold">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void send(reviewPath, { status: "Approved" }, "approved.")
                    }
                    className="rounded-lg bg-[#123f2b] px-3 py-1.5 text-white hover:bg-[#0f3324] disabled:opacity-40"
                  >
                    Approve
                  </button>
                  <button
                    type="button"
                    onClick={() => setAsking(true)}
                    className="rounded-lg border border-[#dfe8df] px-3 py-1.5 text-[#59645d] hover:bg-[#f3f7f1]"
                  >
                    Request revision
                  </button>
                </div>
              )}
            </div>
          )}

          {canReceive && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void send("receive", null, "marked as received.")}
              className="mt-3 rounded-lg bg-[#123f2b] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0f3324] disabled:opacity-40"
            >
              Mark as received
            </button>
          )}

          {role === "Secretary" && submission?.received_at && (
            <p className="mt-1.5 text-[11px] text-[#2f6f3a]">
              Received {formatDate(submission.received_at)}
            </p>
          )}
        </div>
      )}
    </li>
  );
}
