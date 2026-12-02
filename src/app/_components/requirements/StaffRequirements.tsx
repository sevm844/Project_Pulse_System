"use client";

import PulseLoader from "../PulseLoader";
import { useCallback, useEffect, useState } from "react";
import { apiFetch, downloadRequirementAttachment } from "../../_lib/api";
import { errorMessage } from "../../_lib/groups";
import AdviserTitleReview from "../groups/AdviserTitleReview";
import {
  attentionCount,
  attentionLabel,
  describeFileRules,
  formatDate,
  newestAssignmentsFirst,
  type ApiRequirement,
  type ApiSubmissionRow,
  type StaffRole,
} from "../../_lib/requirements";
import { REQUIREMENT_STAGES } from "../../_utils/projectWorkflow";
import RequirementDialog from "./RequirementDialog";
import FormsShelf from "./FormsShelf";
import StaffConsultation from "../consultation/StaffConsultation";
import { readFocus } from "../../_lib/focus";
import DeanVideos from "./DeanVideos";
import RequirementsExplorer from "./RequirementsExplorer";
import RowToggle from "../RowToggle";
import SubmissionRow, { filterRows, rowFacts } from "./SubmissionRow";
import GroupFilterBar, {
  matchesGroupFilter,
  NO_GROUP_FILTER,
  type GroupFacts,
  type GroupFilter,
} from "./GroupFilterBar";

const copy: Record<StaffRole, { blurb: string; empty: string }> = {
  Adviser: {
    blurb:
      "Ask your groups for chapters, forms or links, then review what they send.",
    empty:
      "No requirements yet. Create one and your groups will see it right away.",
  },
  Dean: {
    blurb:
      "Set requirements for every group or one course, and watch progress across the program.",
    empty:
      "No requirements yet. Create one and students will see it right away.",
  },
  Secretary: {
    blurb:
      "Final outputs from every group. Mark each one as received once it is approved.",
    empty:
      "No final outputs yet. They appear when an adviser or the Dean marks a requirement as a final output.",
  },
  Grammarian: {
    blurb: "The final manuscript of each team, after its adviser approved it. Check it, then approve it or send it back with remarks.",
    empty:
      "Nothing to check yet. A team's final manuscript appears here once its adviser approves it.",
  },
};

function attention(role: StaffRole, requirement: ApiRequirement) {
  return attentionLabel(role, attentionCount(role, requirement));
}

function scopeLabel(requirement: ApiRequirement, role: StaffRole) {
  if (requirement.sections && requirement.sections.length > 0)
    return requirement.sections.join(", ");
  if (requirement.scope === "Adviser")
    return role === "Adviser" ? "All my sections" : "One adviser's groups";
  if (requirement.scope === "Course") return `${requirement.course} groups`;
  return "All groups";
}

function FlatRequirements({ role }: { role: StaffRole }) {
  const [requirements, setRequirements] = useState<ApiRequirement[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [stage, setStage] = useState("All");
  const [openId, setOpenId] = useState<number | null>(null);
  const [rows, setRows] = useState<ApiSubmissionRow[]>([]);
  const [rowsLoading, setRowsLoading] = useState(false);
  const [dialog, setDialog] = useState<{ requirement?: ApiRequirement } | null>(
    null,
  );
  // Filters for the groups inside the open assignment (they start again on "All" for each one).
  const [filter, setFilter] = useState<GroupFilter>(NO_GROUP_FILTER);
  // The Grammarian has her filters (course, section, status, group) at the TOP of the page, for every requirement at once, and her requirements are plain (no card).
  const topFilters = role === "Grammarian";
  const [rowsById, setRowsById] = useState<Record<number, ApiSubmissionRow[]>>({});
  // One requirement (the final manuscript): its title stands above the filters. With several, each one has its own heading under the filters.
  const singleTitle = topFilters && requirements.length === 1;
  const facts: GroupFacts[] = requirements.flatMap((requirement) => (rowsById[requirement.requirement_id] ?? []).map((row) => rowFacts(requirement, row)));

  const canCreate = role === "Adviser" || role === "Dean";

  const loadRequirements = useCallback(async () => {
    try {
      setRequirements(newestAssignmentsFirst(await apiFetch<ApiRequirement[]>("/requirements")));
      setError("");
    } catch (err) {
      setError(errorMessage(err, "Unable to load requirements."));
    }

    setLoading(false);
  }, []);

  const loadRows = useCallback(async (id: number) => {
    setRowsLoading(true);

    try {
      setRows(
        await apiFetch<ApiSubmissionRow[]>(`/requirements/${id}/submissions`),
      );
    } catch (err) {
      setRows([]);
      setError(errorMessage(err, "Unable to load submissions."));
    }

    setRowsLoading(false);
  }, []);

  useEffect(() => {
    queueMicrotask(() => void loadRequirements());
  }, [loadRequirements]);

  // The groups of every requirement, loaded at once: the Grammarian's page shows them directly (no row to open), and the filters at the top look at all of them.
  useEffect(() => {
    if (!topFilters || requirements.length === 0) return;
    let cancelled = false;

    Promise.all(requirements.map(async (requirement) => [requirement.requirement_id, await apiFetch<ApiSubmissionRow[]>(`/requirements/${requirement.requirement_id}/submissions`)] as const))
      .then((lists) => !cancelled && setRowsById(Object.fromEntries(lists)))
      .catch((err) => !cancelled && setError(errorMessage(err, "Unable to load the documents.")));

    return () => {
      cancelled = true;
    };
  }, [topFilters, requirements]);

  function toggle(id: number) {
    if (openId === id) {
      setOpenId(null);
      return;
    }

    setOpenId(id);
    if (!topFilters) setFilter(NO_GROUP_FILTER);
    setRows([]);
    setNotice("");

    // The Title Proposal has no uploaded files: it shows the title review instead.
    if (
      requirements.find((item) => item.requirement_id === id)?.kind !==
      "Title Proposal"
    )
      void loadRows(id);
  }

  // Called after a review, so the counts and the open table stay accurate.
  async function refresh(message?: string) {
    if (message) setNotice(message);
    const openIsTitle =
      requirements.find((item) => item.requirement_id === openId)?.kind ===
      "Title Proposal";
    await Promise.all([
      loadRequirements(),
      openId && !openIsTitle ? loadRows(openId) : Promise.resolve(),
    ]);
    // The Grammarian's page shows every requirement at once: its rows come again through the effect that follows `requirements`.
  }

  async function remove(requirement: ApiRequirement) {
    if (!window.confirm(`Delete "${requirement.title}"?`)) return;

    try {
      await apiFetch(`/requirements/${requirement.requirement_id}`, {
        method: "DELETE",
      });
      setOpenId(null);
      await refresh("Requirement deleted.");
    } catch (err) {
      setError(errorMessage(err, "Unable to delete the requirement."));
    }
  }

  const visible = requirements.filter(
    (item) => stage === "All" || item.stage === stage,
  );

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-4">
        {!singleTitle && (
          <p className="max-w-xl text-sm leading-6 text-[#7b877f]">
            {copy[role].blurb}
          </p>
        )}

        {canCreate && (
          <button
            type="button"
            onClick={() => setDialog({})}
            className="rounded-lg bg-[#123f2b] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#0f3324]"
          >
            New assignment
          </button>
        )}
      </div>

      {singleTitle && (
        <div className="mt-6">
          <h3 className="text-base font-bold text-[#203028]">{requirements[0].title}</h3>
          <p className="mt-1 max-w-xl text-sm leading-6 text-[#7b877f]">{copy[role].blurb}</p>
          {requirements[0].description && <p className="mt-1 max-w-3xl text-xs leading-5 text-[#59645d]">{requirements[0].description}</p>}
        </div>
      )}

      {topFilters && facts.length > 0 && (
        <div className="mt-4 overflow-hidden rounded-xl border border-[#edf2ec]">
          <GroupFilterBar groups={facts} filter={filter} onChange={setFilter} shown={facts.filter((item) => matchesGroupFilter(item, filter)).length} />
        </div>
      )}

      {!topFilters && (
      <div className="mt-6 flex items-center justify-between gap-3 border-b border-[#edf2ec] pb-3">
        <p className="text-xs text-[#9aa59e]">
          {visible.length} requirement{visible.length === 1 ? "" : "s"}
        </p>

        {/* The Dean's Secretary only keeps final outputs, so she has no stage filter. */}
        {role !== "Secretary" && (
          <select
            value={stage}
            onChange={(event) => setStage(event.target.value)}
            aria-label="Filter by stage"
            className="rounded-lg border border-[#dfe8df] bg-white px-3 py-1.5 text-xs text-[#59645d] outline-none"
          >
            {["All", ...REQUIREMENT_STAGES].map((item) => (
              <option key={item} value={item}>
                {item === "All" ? "All stages" : item}
              </option>
            ))}
          </select>
        )}
      </div>
      )}

      {error && (
        <p role="alert" className="mt-4 text-sm text-[#b42318]">
          {error}
        </p>
      )}

      {notice && (
        <p role="status" className="mt-4 text-sm text-[#2f6f3a]">
          {notice}
        </p>
      )}

      {loading && <PulseLoader page />}

      {!loading && topFilters && requirements.length === 0 && !error && <p className="mt-12 text-center text-sm text-[#9aa59e]">{copy[role].empty}</p>}

      {!loading && !topFilters && visible.length === 0 && !error && (
        <p className="mt-12 text-center text-sm text-[#9aa59e]">
          {requirements.length === 0
            ? copy[role].empty
            : "No requirements for this stage."}
        </p>
      )}

      {topFilters &&
        !loading &&
        requirements.map((requirement) => {
          const list = rowsById[requirement.requirement_id] ?? [];
          const shownRows = filterRows(requirement, list, filter);

          return (
            <section key={requirement.requirement_id} className={singleTitle ? "mt-4" : "mt-6"} aria-label={requirement.title}>
              {singleTitle ? (
                <p className="border-b border-[#dfe8df] pb-2 text-xs text-[#7b877f]">
                  {shownRows.length} of {list.length} {list.length === 1 ? "group" : "groups"}
                </p>
              ) : (
                <>
                  <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-[#dfe8df] pb-2">
                    <h3 className="text-base font-bold text-[#203028]">{requirement.title}</h3>
                    <p className="text-xs text-[#7b877f]">
                      {shownRows.length} of {list.length} {list.length === 1 ? "group" : "groups"}
                    </p>
                  </div>
                  {requirement.description && <p className="mt-2 max-w-3xl text-xs leading-5 text-[#59645d]">{requirement.description}</p>}
                </>
              )}

              {list.length === 0 && <p className="py-6 text-xs text-[#9aa59e]">No approved documents are waiting for a grammar check.</p>}
              {list.length > 0 && shownRows.length === 0 && <p className="py-6 text-xs text-[#9aa59e]">No group matches these filters.</p>}

              <ul className="divide-y divide-[#edf2ec]">
                {shownRows.map((row) => (
                  <SubmissionRow key={row.project_id} role={role} requirement={requirement} row={row} onChanged={(message) => void refresh(message)} onError={setError} />
                ))}
              </ul>
            </section>
          );
        })}

      <ul className={topFilters ? "hidden" : "mt-2 divide-y divide-[#edf2ec]"}>
        {(topFilters ? [] : visible).map((requirement) => {
          const stats = requirement.stats;
          const open = openId === requirement.requirement_id;
          const flag = attention(role, requirement);
          const progress =
            stats && stats.groups > 0
              ? Math.round((stats.submitted / stats.groups) * 100)
              : 0;
          const canEdit =
            role === "Dean" ||
            (role === "Adviser" && requirement.scope === "Adviser");
          const isTitle = requirement.kind === "Title Proposal";

          return (
            <li key={requirement.requirement_id}>
              <button
                type="button"
                onClick={() => toggle(requirement.requirement_id)}
                aria-expanded={open}
                className="group flex w-full items-center justify-between gap-6 py-4 text-left"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-[#203028]">
                    {requirement.title}
                  </p>
                  <p className="mt-0.5 text-xs text-[#7b877f]">
                    {requirement.due_date
                      ? `Due ${formatDate(requirement.due_date)}`
                      : "No due date"}
                    {` · ${scopeLabel(requirement, role)}`}
                    {requirement.needs_grammar_check ? " · Grammar check" : ""}
                    {requirement.is_final_output ? " · Final output" : ""}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-5">
                  {flag && (
                    <span className="text-[11px] font-semibold text-amber-700">
                      {flag}
                    </span>
                  )}

                  {stats && (
                    <div className="hidden w-32 sm:block">
                      <div className="h-1 rounded-full bg-[#edf2ec]">
                        <div
                          className="h-1 rounded-full bg-[#4f8f58]"
                          style={{ width: `${progress}%` }}
                        />
                      </div>
                      <p className="mt-1.5 text-right text-[11px] text-[#9aa59e]">
                        {stats.submitted} of {stats.groups} submitted
                      </p>
                    </div>
                  )}

                  <RowToggle open={open} />
                </div>
              </button>

              {open && (
                <div className={topFilters ? "mb-4" : "mb-4 rounded-xl border border-[#edf2ec] bg-[#fbfdfb]"}>
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#edf2ec] px-4 py-3">
                    <p className="max-w-xl text-xs leading-5 text-[#59645d]">
                      {requirement.description || "No instructions were added."}
                      {requirement.created_by
                        ? ` — ${requirement.created_by}`
                        : ""}
                      {requirement.kind === "Standard" &&
                        requirement.submission_type === "File" && (
                          <span className="mt-1 block text-[#9aa59e]">
                            {describeFileRules(requirement)}
                          </span>
                        )}
                      {requirement.attachments.map((file) => (
                        <button
                          key={file.attachment_id}
                          type="button"
                          onClick={() =>
                            void downloadRequirementAttachment(
                              requirement.requirement_id,
                              file.attachment_id,
                              file.name,
                            ).catch((err) =>
                              setError(
                                errorMessage(err, "Unable to open the file."),
                              ),
                            )
                          }
                          className="mt-1 block font-semibold text-[#4f8f58] hover:underline"
                        >
                          Template: {file.name}
                        </button>
                      ))}
                    </p>

                    {canEdit && (
                      <div className="flex gap-3 text-xs font-semibold">
                        <button
                          type="button"
                          onClick={() => setDialog({ requirement })}
                          className="text-[#4f8f58] hover:underline"
                        >
                          Edit
                        </button>
                        {!isTitle && (
                          <button
                            type="button"
                            onClick={() => void remove(requirement)}
                            className="text-[#b42318] hover:underline"
                          >
                            Delete
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {isTitle && role === "Adviser" && (
                    <AdviserTitleReview
                      sections={requirement.sections}
                      onChanged={() => void loadRequirements()}
                    />
                  )}

                  {!isTitle && rowsLoading && (
                    <p className="px-4 py-6 text-xs text-[#7b877f]">
                      Loading submissions...
                    </p>
                  )}

                  {!isTitle && !rowsLoading && rows.length === 0 && (
                    <p className="px-4 py-6 text-xs text-[#9aa59e]">
                      {role === "Grammarian"
                        ? "No approved documents are waiting for a grammar check."
                        : "No groups to show yet."}
                    </p>
                  )}

                  {!isTitle && !topFilters && !rowsLoading && rows.length > 1 && (
                    <GroupFilterBar
                      hideStatus={role === "Secretary"}
                      groups={rows.map((row) => rowFacts(requirement, row))}
                      filter={filter}
                      onChange={setFilter}
                      shown={filterRows(requirement, rows, filter).length}
                    />
                  )}

                  {!isTitle &&
                    !rowsLoading &&
                    rows.length > 0 &&
                    filterRows(requirement, rows, filter).length === 0 && (
                      <p className="px-4 py-6 text-xs text-[#9aa59e]">
                        No group matches these filters.
                      </p>
                    )}

                  <ul className="divide-y divide-[#edf2ec]">
                    {!isTitle &&
                      filterRows(requirement, rows, filter).map((row) => (
                        <SubmissionRow
                          key={row.project_id}
                          role={role}
                          requirement={requirement}
                          row={row}
                          onChanged={(message) => void refresh(message)}
                          onError={setError}
                        />
                      ))}
                  </ul>
                </div>
              )}
            </li>
          );
        })}
      </ul>

      {dialog && canCreate && (
        <RequirementDialog
          role={role as "Adviser" | "Dean"}
          requirement={dialog.requirement}
          onClose={() => setDialog(null)}
          onSaved={() => {
            setDialog(null);
            void refresh(
              dialog.requirement
                ? "Assignment updated."
                : "Assignment created.",
            );
          }}
        />
      )}
    </div>
  );
}

// Adviser and Dean browse course > section > assignment > group. The Dean's Secretary and Grammarian keep their flat queue.
export default function StaffRequirements({ role }: { role: StaffRole }) {
  const [view, setView] = useState<"assignments" | "forms" | "consultation" | "video">("assignments");

  // A notice about a consultation form (?form=5) opens the Consultation tab.
  useEffect(() => {
    if (readFocus().form) queueMicrotask(() => setView("consultation"));
    // The Dean's Video tab: opened by a notice about a team's video, or by the address ?tab=video.
    else if (role === "Dean" && (readFocus().video || new URLSearchParams(window.location.search).get("tab") === "video")) queueMicrotask(() => setView("video"));
  }, [role]);

  if (role !== "Adviser" && role !== "Dean") return <FlatRequirements role={role} />;

  const tab = (active: boolean) =>
    `-mb-px border-b-2 pb-3 text-sm transition ${
      active ? "border-[#123f2b] font-semibold text-[#203028]" : "border-transparent text-[#7b877f] hover:text-[#203028]"
    }`;

  return (
    <div>
      <div className="mb-6 flex gap-6 border-b border-[#edf2ec]" role="tablist">
        <button type="button" role="tab" aria-selected={view === "assignments"} onClick={() => setView("assignments")} className={tab(view === "assignments")}>
          Assignments
        </button>
        <button type="button" role="tab" aria-selected={view === "forms"} onClick={() => setView("forms")} className={tab(view === "forms")}>
          Forms
        </button>
        <button type="button" role="tab" aria-selected={view === "consultation"} onClick={() => setView("consultation")} className={tab(view === "consultation")}>
          Consultation
        </button>
        {role === "Dean" && (
          <button type="button" role="tab" aria-selected={view === "video"} onClick={() => setView("video")} className={tab(view === "video")}>
            Video
          </button>
        )}
      </div>
      {view === "forms" ? <FormsShelf role={role} /> : view === "consultation" ? <StaffConsultation role={role} /> : view === "video" && role === "Dean" ? <DeanVideos /> : <RequirementsExplorer role={role} />}
    </div>
  );
}
