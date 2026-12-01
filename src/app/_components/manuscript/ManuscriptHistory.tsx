"use client";

import type { JSONContent } from "@tiptap/react";
import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { ClockIcon } from "./ClockIcon";
import SharedDocuments from "./SharedDocuments";
import ManuscriptTimeline from "./ManuscriptTimeline";
import ManuscriptCompare from "./ManuscriptCompare";
import ManuscriptExportDialog from "./ManuscriptExportDialog";
import ManuscriptReview from "./ManuscriptReview";
import ManuscriptView from "./ManuscriptView";
import { openVersionPdf } from "../../_lib/api";
import { errorMessage, type ApiGroup } from "../../_lib/groups";
import {
  decideManuscriptVersion,
  fetchManuscriptComments,
  fetchManuscriptVersion,
  fetchManuscriptVersions,
  type ManuscriptComment,
  type ManuscriptDecision,
  type ManuscriptVersion,
} from "../../_lib/manuscript";
import { formatDateTime } from "../../_lib/requirements";

// Every frozen version of a group's manuscript: who saved it, when, and who edited it. Open one to read it as it was.
// Students can also take an older version back as their draft.
export default function ManuscriptHistory({
  projectId,
  reloadKey = 0,
  onUseAsDraft,
  canReview = false,
  canDecide = false,
  showActivity = false,
  plainDownload = false,
  group,
}: {
  projectId: number;
  reloadKey?: number;
  onUseAsDraft?: (content: JSONContent, versionNo: number) => void;
  // The adviser and the Dean write review comments; students only read and reply.
  canReview?: boolean;
  // Only the group's own adviser approves a version or asks for changes (the Dean and the Grammarian read the result).
  canDecide?: boolean;
  // The adviser and the Dean also see who in the group worked on it, day by day.
  showActivity?: boolean;
  // Download as just the manuscript (no title page, contents or page numbers): for the Dean and the Grammarian, who check it elsewhere.
  plainDownload?: boolean;
  // Fills in the title page when a version is downloaded. Students do not pass it: their own group is loaded.
  group?: ApiGroup | null;
}) {
  const [versions, setVersions] = useState<ManuscriptVersion[] | null>(null);
  const [error, setError] = useState("");
  const [open, setOpen] = useState<(ManuscriptVersion & { content: JSONContent }) | null>(null);
  const [opening, setOpening] = useState<number | null>(null);
  const [confirmRestore, setConfirmRestore] = useState(false);
  const [timelineOpen, setTimelineOpen] = useState(false);
  // Comparing needs two versions; `to` is the one the comparison opens on (the one before it is the older side).
  const [compareTo, setCompareTo] = useState<number | null>(null);
  const [reviewNo, setReviewNo] = useState<number | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [comments, setComments] = useState<ManuscriptComment[]>([]);
  // The version the adviser is deciding on, what they chose and the note for the group.
  const [deciding, setDeciding] = useState<{ no: number; decision: ManuscriptDecision } | null>(null);
  const [decisionNote, setDecisionNote] = useState("");
  const [decisionBusy, setDecisionBusy] = useState(false);
  const [decisionError, setDecisionError] = useState("");

  const load = useCallback(async () => {
    try {
      setVersions(await fetchManuscriptVersions(projectId));
      setError("");
    } catch (err) {
      setError(errorMessage(err, "Unable to load the history."));
    }

    // The comment counts are a convenience: the list still works if they cannot be loaded.
    try {
      setComments(await fetchManuscriptComments(projectId));
    } catch {
      setComments([]);
    }
  }, [projectId]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load, reloadKey]);

  async function view(versionNo: number) {
    setOpening(versionNo);
    setError("");

    try {
      setOpen(await fetchManuscriptVersion(projectId, versionNo));
      setConfirmRestore(false);
    } catch (err) {
      setError(errorMessage(err, "Unable to open this version."));
    }

    setOpening(null);
  }

  async function saveDecision() {
    if (!deciding) return;
    setDecisionBusy(true);
    setDecisionError("");

    try {
      await decideManuscriptVersion(projectId, deciding.no, deciding.decision, decisionNote);
      setDeciding(null);
      setDecisionNote("");
      await load();
    } catch (err) {
      setDecisionError(errorMessage(err, "Unable to save your decision."));
    }

    setDecisionBusy(false);
  }

  if (versions === null && !error) return <p className="text-sm text-[#7b877f]">Loading versions...</p>;

  return (
    <div>
      {showActivity && (
        <>
          {timelineOpen && <ManuscriptTimeline projectId={projectId} onClose={() => setTimelineOpen(false)} />}
          <SharedDocuments projectId={projectId} />
        </>
      )}

      {error && (
        <p role="alert" className="mb-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-600">
          {error}
        </p>
      )}

      {versions && versions.length === 0 && (
        <p className="rounded-xl bg-[#f8faf7] p-4 text-sm text-[#7b877f]">No version has been submitted yet.</p>
      )}

      {/* The title of the block and the two tools that cover the WHOLE manuscript (not one version): its edit history, and a side-by-side comparison of any two versions. */}
      <div className="mb-3 flex flex-wrap items-end justify-between gap-3 border-b border-[#edf2ec] pb-3">
        <div>
          <h4 className="text-sm font-semibold text-[#203028]">
            Submitted versions{versions && versions.length > 0 ? ` (${versions.length})` : ""}
          </h4>
          <p className="mt-0.5 text-xs text-[#7b877f]">Frozen copies of the manuscript, newest first.</p>
        </div>

        <div className="flex flex-wrap gap-2">
          {showActivity && (
            <button
              type="button"
              onClick={() => setTimelineOpen(true)}
              title="Every edit since the start, who made it, and what each one changed"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#dfe8df] bg-white px-3 py-1.5 text-xs font-semibold text-[#123f2b] transition hover:bg-[#edf9e9]"
            >
              <ClockIcon /> Version history
            </button>
          )}
          <button
            type="button"
            disabled={!versions || versions.length < 2}
            onClick={() => versions && setCompareTo(Math.max(...versions.map((v) => v.version_no)))}
            title={versions && versions.length >= 2 ? "Compare any two submitted versions" : "Needs at least two submitted versions"}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#dfe8df] bg-white px-3 py-1.5 text-xs font-semibold text-[#123f2b] transition hover:bg-[#edf9e9] disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-white"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M8 4H5.5A1.5 1.5 0 0 0 4 5.5v13A1.5 1.5 0 0 0 5.5 20H8M16 4h2.5A1.5 1.5 0 0 1 20 5.5v13a1.5 1.5 0 0 1-1.5 1.5H16M12 3v18" />
            </svg>
            Compare versions
          </button>
        </div>
      </div>

      <ol className="space-y-3">
        {(versions ?? []).map((version) => {
          const others = version.editors.filter((name) => name !== version.saved_by);
          const mine = comments.filter((c) => c.version_no === version.version_no);
          const openCount = mine.filter((c) => c.status === "Open").length;
          const hasPrevious = (versions ?? []).some((v) => v.version_no < version.version_no);

          return (
            <li key={version.version_no} className="rounded-xl border border-[#edf2ec] bg-white p-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#203028]">Version {version.version_no}</p>
                  <p className="mt-0.5 text-xs text-[#59645d]">
                    {version.saved_by ?? "Unknown"} · {formatDateTime(version.saved_at)}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#7b877f]">
                    {version.word_count.toLocaleString("en-PH")} words
                    {others.length > 0 && ` · also edited by ${others.join(", ")}`}
                  </p>
                  {version.note && <p className="mt-1.5 break-words text-xs italic text-[#59645d]">&ldquo;{version.note}&rdquo;</p>}
                  {version.review && (
                    <p className={`mt-1.5 break-words text-xs font-semibold ${version.review.decision === "Approved" ? "text-emerald-700" : "text-amber-700"}`}>
                      {version.review.decision === "Approved" ? "Approved" : "Changes requested"} by {version.review.decided_by}
                      {version.review.decided_at ? ` · ${formatDateTime(version.review.decided_at)}` : ""}
                      {version.review.note && <span className="block font-normal italic text-[#59645d]">&ldquo;{version.review.note}&rdquo;</span>}
                    </p>
                  )}
                  {canDecide && deciding?.no !== version.version_no && (
                    <div className="mt-2 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setDeciding({ no: version.version_no, decision: "Approved" });
                          setDecisionNote("");
                          setDecisionError("");
                        }}
                        className="rounded-full border border-emerald-300 px-3 py-1 text-xs font-semibold text-emerald-800 hover:bg-emerald-50"
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setDeciding({ no: version.version_no, decision: "Needs Changes" });
                          setDecisionNote("");
                          setDecisionError("");
                        }}
                        className="rounded-full border border-amber-300 px-3 py-1 text-xs font-semibold text-amber-800 hover:bg-amber-50"
                      >
                        Needs changes
                      </button>
                    </div>
                  )}
                  {canDecide && deciding?.no === version.version_no && (
                    <div className="mt-2 rounded-lg border border-[#dfe8df] bg-[#f8faf7] p-3">
                      <p className="text-xs font-semibold text-[#203028]">
                        {deciding.decision === "Approved" ? `Approve version ${version.version_no}?` : `What should the group change in version ${version.version_no}?`}
                      </p>
                      <textarea
                        value={decisionNote}
                        onChange={(event) => setDecisionNote(event.target.value)}
                        rows={2}
                        maxLength={500}
                        aria-label="Note for the group"
                        placeholder={deciding.decision === "Approved" ? "A note for the group (optional)" : "Required: tell the group what to fix"}
                        className="mt-2 w-full rounded-lg border border-[#dfe8df] bg-white px-3 py-2 text-xs outline-none focus:border-[#123f2b]"
                      />
                      {decisionError && (
                        <p role="alert" className="mt-2 text-xs text-red-600">
                          {decisionError}
                        </p>
                      )}
                      <div className="mt-2 flex justify-end gap-2">
                        <button type="button" onClick={() => setDeciding(null)} className="rounded-full border border-[#dfe8df] px-3 py-1 text-xs font-semibold hover:bg-white">
                          Cancel
                        </button>
                        <button
                          type="button"
                          disabled={decisionBusy}
                          onClick={() => void saveDecision()}
                          className="rounded-full bg-[#123f2b] px-4 py-1 text-xs font-semibold text-white hover:bg-[#0f3324] disabled:opacity-60"
                        >
                          {decisionBusy ? "Saving..." : deciding.decision === "Approved" ? "Approve" : "Send to the group"}
                        </button>
                      </div>
                    </div>
                  )}
                  {mine.length > 0 && (
                    <p className={`mt-1.5 text-[11px] font-semibold ${openCount > 0 ? "text-amber-700" : "text-emerald-700"}`}>
                      {openCount > 0 ? `${openCount} open ${openCount === 1 ? "comment" : "comments"}` : `${mine.length} ${mine.length === 1 ? "comment" : "comments"} resolved`}
                    </p>
                  )}
                </div>
                <div className="flex shrink-0 flex-col gap-1.5">
                  <button
                    type="button"
                    disabled={opening !== null}
                    onClick={() => void view(version.version_no)}
                    className="rounded-full border border-[#dfe8df] px-3 py-1 text-xs font-semibold hover:bg-[#f3f7f1] disabled:opacity-60"
                  >
                    {opening === version.version_no ? "Opening..." : "View"}
                  </button>
                  {(canReview || mine.length > 0) && (
                    <button
                      type="button"
                      onClick={() => setReviewNo(version.version_no)}
                      className="rounded-full border border-amber-300 bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800 hover:bg-amber-100"
                    >
                      {canReview ? "Review" : "Comments"}
                    </button>
                  )}
                  {version.has_pdf && (
                    <button
                      type="button"
                      onClick={() => void openVersionPdf(projectId, version.version_no)}
                      title="The exact look of the document, as a PDF"
                      className="rounded-full border border-[#dfe8df] px-3 py-1 text-xs font-semibold hover:bg-[#f3f7f1]"
                    >
                      Exact PDF
                    </button>
                  )}
                  {hasPrevious && (
                    <button
                      type="button"
                      onClick={() => setCompareTo(version.version_no)}
                      title="See what changed since the version before this one"
                      className="rounded-full border border-[#cfe0d3] bg-[#f3f8f4] px-3 py-1 text-xs font-semibold text-[#123f2b] hover:bg-[#e8f1ea]"
                    >
                      Compare
                    </button>
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ol>

      {compareTo !== null && versions && versions.length >= 2 && (
        <ManuscriptCompare projectId={projectId} versions={versions} initialTo={compareTo} onClose={() => setCompareTo(null)} />
      )}

      {downloading && open && (
        <ManuscriptExportDialog
          projectId={projectId}
          group={group}
          loadMyGroup={!group && Boolean(onUseAsDraft)}
          startPlain={plainDownload}
          label={`Version ${open.version_no}`}
          getContent={() => open.content}
          onClose={() => setDownloading(false)}
        />
      )}

      {reviewNo !== null && (
        <ManuscriptReview
          projectId={projectId}
          versionNo={reviewNo}
          version={versions?.find((v) => v.version_no === reviewNo)}
          canComment={canReview}
          onClose={() => setReviewNo(null)}
          onChanged={() => void load()}
        />
      )}

      {open && createPortal(
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 p-4">
          <div role="dialog" aria-modal="true" aria-label={`Manuscript version ${open.version_no}`} className="flex max-h-[92vh] w-full max-w-4xl flex-col rounded-2xl bg-white shadow-xl">
            <div className="flex items-start justify-between gap-4 border-b border-[#edf2ec] px-5 py-4">
              <div>
                <h3 className="text-lg font-semibold text-[#203028]">Version {open.version_no}</h3>
                <p className="mt-0.5 text-xs text-[#59645d]">
                  Saved by {open.saved_by ?? "Unknown"} · {formatDateTime(open.saved_at)} · {open.word_count.toLocaleString("en-PH")} words
                </p>
                {open.editors.length > 0 && <p className="mt-0.5 text-[11px] text-[#7b877f]">Edited by {open.editors.join(", ")}</p>}
                {open.note && <p className="mt-1 text-xs italic text-[#59645d]">&ldquo;{open.note}&rdquo;</p>}
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <button type="button" onClick={() => setDownloading(true)} className="rounded-full border border-[#cfe0d3] bg-[#f3f8f4] px-4 py-1.5 text-xs font-semibold text-[#123f2b] hover:bg-[#e8f1ea]">
                  Download
                </button>
                <button type="button" onClick={() => setOpen(null)} className="rounded-full border border-[#dfe8df] px-4 py-1.5 text-xs font-semibold hover:bg-[#f3f7f1]">
                  Close
                </button>
              </div>
            </div>

            <ManuscriptView content={open.content} />

            {onUseAsDraft && (
              <div className="flex flex-wrap items-center justify-end gap-3 border-t border-[#edf2ec] px-5 py-3">
                {confirmRestore ? (
                  <>
                    <p className="mr-auto text-xs text-[#59645d]">
                      The draft your whole group is editing will be replaced, for everyone. Submit it as a version first if you want to keep it.
                    </p>
                    <button type="button" onClick={() => setConfirmRestore(false)} className="rounded-full border border-[#dfe8df] px-4 py-1.5 text-xs font-semibold hover:bg-[#f3f7f1]">
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onUseAsDraft(open.content, open.version_no);
                        setOpen(null);
                      }}
                      className="rounded-full bg-[#123f2b] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#0f3324]"
                    >
                      Replace my draft
                    </button>
                  </>
                ) : (
                  <button type="button" onClick={() => setConfirmRestore(true)} className="rounded-full border border-[#dfe8df] px-4 py-1.5 text-xs font-semibold hover:bg-[#f3f7f1]">
                    Use this version as my draft
                  </button>
                )}
              </div>
            )}
          </div>
        </div>,
        document.body,
      )}
    </div>
  );
}
