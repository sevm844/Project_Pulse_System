"use client";

import { useAcademics } from "../../_lib/academics";
import { classLabel } from "../../_lib/academics";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import DeanShell from "../_components/DeanShell";
import Card from "../_components/Card";
import { apiFetch } from "../../_lib/api";
import { formatDate } from "../../_lib/requirements";
import {
  archiveGroup,
  closeGroup,
  restoreGroup,
  errorMessage,
  NO_ADVISER_YET,
  NO_TITLE_YET,
  type ApiDeanProject,
} from "../../_lib/groups";
import { GroupStatusNote, StageBadge } from "../../_components/ProposalStage";
import TermSelect from "../../_components/TermSelect";
import MoveAdviserGroups from "../../_components/groups/MoveAdviserGroups";
import { ProgressMini } from "../../_components/progress/ProgressViews";
import { useProgress } from "../../_components/progress/useProgress";
import { ALL_TERMS, defaultTerm, termLabel, termsOf } from "../../_lib/terms";
import { PHASE_CHOICES, placeOf as phaseOf } from "../../_lib/phase";

const inputClass =
  "mt-2 w-full rounded-xl border border-[#dfe8df] bg-white px-3 py-2.5 text-sm font-normal outline-none focus:ring-2 focus:ring-[#d7f7d8]";

export default function DeanProjectsPage() {
  const academics = useAcademics();
  const [projects, setProjects] = useState<ApiDeanProject[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const progressItems = useProgress().items;
  const progressByGroup = useMemo(() => new Map(progressItems.map((item) => [item.group_id, item])), [progressItems]);
  const [searchQuery, setSearchQuery] = useState("");
  const [courseFilter, setCourseFilter] = useState("All");
  const [stageFilter, setStageFilter] = useState("All");
  const [adviserFilter, setAdviserFilter] = useState("All");
  // null = not chosen yet: the list opens on the current school term.
  const [termChoice, setTermChoice] = useState<string | null>(null);
  // Finished groups that were put away are shown only when this is ticked (then the board lists only those).
  const [showArchived, setShowArchived] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [busyGroup, setBusyGroup] = useState<number | null>(null);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let cancelled = false;

    apiFetch<ApiDeanProject[]>(showArchived ? "/dean/projects?archived=1" : "/dean/projects")
      .then((rows) => {
        if (!cancelled) setProjects(rows);
      })
      .catch((err) => {
        if (!cancelled) setError(errorMessage(err, "Unable to load projects."));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [showArchived, reloadKey]);

  // A group whose members all left waits for the Dean (or its adviser) to confirm that it is closed. Its history is kept.
  async function confirmClosure(project: ApiDeanProject) {
    setBusyGroup(project.group_id);
    setError("");
    setNotice("");

    try {
      await closeGroup(project.group_id);
      setNotice(`${project.group_name} was closed. Its history is kept.`);
      setReloadKey((key) => key + 1);
    } catch (err) {
      setError(errorMessage(err, "That did not work. Please try again."));
    }

    setBusyGroup(null);
  }

  // Put a finished group away, or bring it back. Nothing is deleted.
  async function putAway(project: ApiDeanProject, restore: boolean) {
    if (!restore && !window.confirm(`Archive ${project.group_name}? It is finished. It leaves the working lists (nothing is deleted, the students still see their project) and you can bring it back from "Show archived groups".`)) return;

    setBusyGroup(project.group_id);
    setError("");
    setNotice("");

    try {
      await (restore ? restoreGroup(project.group_id) : archiveGroup(project.group_id));
      setNotice(restore ? `${project.group_name} is back in the working list.` : `${project.group_name} was archived.`);
      setReloadKey((key) => key + 1);
    } catch (err) {
      setError(errorMessage(err, "That did not work. Please try again."));
    }

    setBusyGroup(null);
  }

  const advisers = useMemo(
    () => [...new Set(projects.map((project) => project.adviser).filter(Boolean))] as string[],
    [projects],
  );

  const terms = useMemo(() => termsOf(projects), [projects]);
  // Archived groups are mostly from earlier years, so that view opens on every term.
  const term = termChoice ?? (showArchived ? ALL_TERMS : defaultTerm(projects));

  const filteredProjects = useMemo(() => {
    const query = searchQuery.toLowerCase().trim();

    // Groups are listed A to Z by name so a group is easy to find (numbers inside a name count as numbers: Team 2 before Team 10).
    return [...projects].sort((a, b) => a.group_name.localeCompare(b.group_name, undefined, { numeric: true, sensitivity: "base" })).filter((project) => {
      const searchable = [
        project.course,
        project.section,
        project.group_name,
        project.title,
        project.adviser,
        project.stage,
      ]
        .join(" ")
        .toLowerCase();

      return (
        (!query || searchable.includes(query)) &&
        (term === ALL_TERMS || termLabel(project) === term) &&
        (courseFilter === "All" || project.course === courseFilter) &&
        (stageFilter === "All" || phaseOf(project.stage, progressByGroup.get(project.group_id)) === stageFilter) &&
        (adviserFilter === "All" ||
          (adviserFilter === NO_ADVISER_YET
            ? !project.adviser
            : project.adviser === adviserFilter))
      );
    });
  }, [adviserFilter, courseFilter, progressByGroup, projects, searchQuery, stageFilter, term]);

  // The proposal stages end at "Ready for Proposal Defense"; after that the group is somewhere in the defenses, so the real place comes from the progress tracker.
  const placeOf = (project: (typeof projects)[number]) => phaseOf(project.stage, progressByGroup.get(project.group_id));
  const ready = projects.filter((project) => placeOf(project) === "Ready for Proposal Defense" || placeOf(project) === "Proposal Defense").length;

  // What the Dean can act on: groups with nobody left, then groups with no adviser.
  const needsAttention = [
    ...projects
      .filter((project) => project.group_status === "Pending Closure")
      .map((project) => ({ project, reason: "Every member left - confirm closure" })),
    ...projects
      .filter((project) => !project.adviser && project.group_status === "Active")
      .map((project) => ({ project, reason: "No adviser assigned" })),
  ];

  function resetFilters() {
    setSearchQuery("");
    setCourseFilter("All");
    setStageFilter("All");
    setAdviserFilter("All");
    setTermChoice(null);
  }

  return (
    <DeanShell title="Projects Monitoring">
      <div className="space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight text-[#203028]">
              Projects Monitoring
            </h2>
            <p className="mt-2 max-w-3xl text-sm leading-6 text-[#59645d]">
              Monitor every capstone group: its adviser, chosen title, and
              current proposal stage.
            </p>
          </div>
          <Link href="/dean/removed-students" className="rounded-lg border border-[#dfe8df] bg-white px-4 py-2.5 text-xs font-semibold text-[#123f2b] transition hover:bg-[#edf9e9]">
            Removed students (records)
          </Link>
        </div>

        {error && (
          <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">
            {error}
          </p>
        )}

        <div className="overflow-x-auto rounded-2xl border border-[#bfe8b9] bg-[linear-gradient(90deg,#ffffff_0%,#f2fdeb_48%,#e4f8d8_100%)] p-4 shadow-[0_10px_28px_rgba(32,48,40,0.08)]">
          <div className="flex min-w-[640px] divide-x divide-[#cfe8c8]">
            {[
              ["Total Projects", projects.length, "Registered groups"],
              ["Ready for Defense", ready, "Proposal Defense next"],
              ["Advisers", advisers.length, "With assigned groups"],
            ].map(([label, value, caption]) => (
              <div key={label} className="flex-1 px-4 py-2">
                <p className="text-[11px] font-semibold text-[#2f6f3a]">{label}</p>

                <div className="mt-1 flex items-end gap-2 whitespace-nowrap">
                  <p className="text-2xl font-semibold leading-none text-[#0f1f16]">
                    {loading ? "-" : value}
                  </p>
                  <p className="pb-0.5 text-[10px] leading-4 text-[#59645d]">
                    {caption}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <Card className="p-5">
          <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
            <div>
              <h3 className="text-base font-semibold text-[#203028]">
                Project Filters
              </h3>
              <p className="mt-1 text-xs text-[#7b877f]">
                Opens on the current school term. Narrow by term, course, stage, or adviser.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-4">
              <label className="flex items-center gap-2 text-xs font-semibold text-[#59645d]">
                <input type="checkbox" checked={showArchived} onChange={(event) => setShowArchived(event.target.checked)} className="h-4 w-4 accent-[#123f2b]" />
                Show archived groups
              </label>
              <button
                type="button"
                onClick={resetFilters}
                className="w-fit rounded-lg border border-[#dfe8df] px-4 py-2 text-xs font-semibold hover:bg-[#f3f7f1]"
              >
                Reset Filters
              </button>
            </div>
          </div>

          <div className="mt-5 grid gap-3 md:grid-cols-2 xl:grid-cols-5">
            <label className="text-xs font-semibold text-[#59645d]">
              Term
              <TermSelect terms={terms} value={term} onChange={setTermChoice} className={inputClass} />
            </label>

            <label className="text-xs font-semibold text-[#59645d]">
              Search
              <input
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder="Search group, project, adviser..."
                className={inputClass}
              />
            </label>

            <label className="text-xs font-semibold text-[#59645d]">
              Course
              <select value={courseFilter} onChange={(event) => setCourseFilter(event.target.value)} className={inputClass}>
                {["All", ...academics.codes].map((course) => (
                  <option key={course}>{course}</option>
                ))}
              </select>
            </label>

            <label className="text-xs font-semibold text-[#59645d]">
              Stage
              <select value={stageFilter} onChange={(event) => setStageFilter(event.target.value)} className={inputClass}>
                {["All", ...PHASE_CHOICES].map((stage) => (
                  <option key={stage}>{stage}</option>
                ))}
              </select>
            </label>

            <label className="text-xs font-semibold text-[#59645d]">
              Adviser
              <select value={adviserFilter} onChange={(event) => setAdviserFilter(event.target.value)} className={inputClass}>
                {["All", NO_ADVISER_YET, ...advisers].map((adviser) => (
                  <option key={adviser}>{adviser}</option>
                ))}
              </select>
            </label>
          </div>
        </Card>

        <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
          <Card className="overflow-hidden">
            <div className="border-b border-[#edf2ec] px-5 py-4">
              <h3 className="text-base font-semibold text-[#203028]">
                {showArchived ? "Archived Groups" : "Project Board"}
              </h3>
              {error && <p role="alert" className="mt-1 text-xs text-[#b42318]">{error}</p>}
              {notice && <p role="status" className="mt-1 text-xs text-[#2f6f3a]">{notice}</p>}
              <p className="mt-1 text-xs text-[#7b877f]">
                {filteredProjects.length} project
                {filteredProjects.length === 1 ? "" : "s"} found
              </p>
            </div>

            <div className="divide-y divide-[#edf2ec]">
              {filteredProjects.length === 0 ? (
                <div className="px-5 py-12 text-center">
                  <p className="text-sm font-semibold text-[#203028]">
                    {loading ? "Loading projects..." : "No projects found."}
                  </p>
                  {!loading && (
                    <p className="mt-1 text-xs text-[#7b877f]">
                      Groups appear here once an adviser creates them.
                    </p>
                  )}
                </div>
              ) : (
                filteredProjects.map((project) => (
                  <div key={project.project_id} className="px-5 py-4">
                    <div className="grid gap-4 lg:grid-cols-[1fr_170px] lg:items-start">
                      <div>
                        <h4 className="inline-block rounded-lg border border-[#cfe0d3] bg-[#eef6ef] px-3 py-1.5 font-semibold text-[#123f2b]">
                          {project.group_name}
                        </h4>

                        <p
                          className={`mt-2 text-sm ${
                            project.title ? "text-[#59645d]" : "text-[#7b877f]"
                          }`}
                        >
                          {project.title || NO_TITLE_YET}
                        </p>

                        <div className="mt-2">
                          <StageBadge stage={placeOf(project)} />
                          <GroupStatusNote status={project.group_status} />
                        </div>

                        <p className="mt-2 text-xs text-[#7b877f]">
                          {classLabel(project.course, project.section)} • Adviser: {project.adviser || NO_ADVISER_YET}
                        </p>

                        {progressByGroup.get(project.group_id) && (
                          <div className="mt-2">
                            <ProgressMini progress={progressByGroup.get(project.group_id)!} />
                          </div>
                        )}
                      </div>

                      <div className="flex flex-col gap-2 lg:items-end">
                        <Link
                          href={`/dean/projects/${project.group_id}`}
                          className="rounded-lg bg-[#123f2b] px-4 py-2 text-center text-xs font-semibold text-white hover:bg-[#0f3324]"
                        >
                          Open Profile
                        </Link>
                        {showArchived ? (
                          <button
                            type="button"
                            disabled={busyGroup === project.group_id}
                            onClick={() => void putAway(project, true)}
                            className="rounded-lg border border-[#cfe0d3] bg-white px-4 py-2 text-center text-xs font-semibold text-[#123f2b] hover:bg-[#e8f1ea] disabled:opacity-60"
                          >
                            Restore
                          </button>
                        ) : (
                          project.can_archive && (
                            <button
                              type="button"
                              disabled={busyGroup === project.group_id}
                              onClick={() => void putAway(project, false)}
                              className="rounded-lg border border-[#cfe0d3] bg-white px-4 py-2 text-center text-xs font-semibold text-[#123f2b] hover:bg-[#e8f1ea] disabled:opacity-60"
                            >
                              Archive
                            </button>
                          )
                        )}
                        {showArchived && project.archived_at && <p className="text-[11px] text-[#7b877f]">Archived {formatDate(project.archived_at)}</p>}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </Card>

          <aside className="space-y-5 xl:sticky xl:top-6 xl:self-start">
            <Card className="p-5">
              <h3 className="text-base font-semibold text-[#203028]">
                Needs Your Attention
              </h3>

              <div className="mt-4 space-y-3">
                {needsAttention.length === 0 ? (
                  <p className="rounded-xl bg-emerald-50 p-3 text-sm font-semibold text-emerald-700">
                    Nothing needs your action right now.
                  </p>
                ) : (
                  needsAttention.slice(0, 6).map(({ project, reason }) => (
                    <div key={`${project.project_id}-${reason}`} className="rounded-xl border border-[#edf2ec] bg-white p-3">
                      <Link href={`/dean/projects/${project.group_id}`} className="block hover:underline">
                        <p className="text-sm font-semibold text-[#203028]">
                          {project.group_name}
                        </p>
                        <p className="mt-1 text-xs text-[#7b877f]">
                          {reason}
                        </p>
                      </Link>
                      {project.group_status === "Pending Closure" && (
                        <button
                          type="button"
                          disabled={busyGroup === project.group_id}
                          onClick={() => void confirmClosure(project)}
                          className="mt-2 rounded-full border border-[#dfe8df] px-3 py-1 text-[11px] font-semibold text-[#203028] hover:bg-[#edf9e9] disabled:opacity-60"
                        >
                          {busyGroup === project.group_id ? "Closing..." : "Confirm closure"}
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>
            </Card>

            <Card className="p-5">
              <h3 className="text-base font-semibold text-[#203028]">
                Move an Adviser&apos;s Groups
              </h3>
              <div className="mt-2">
                <MoveAdviserGroups onMoved={() => setReloadKey((key) => key + 1)} />
              </div>
            </Card>

            <Card className="p-5">
              <h3 className="text-base font-semibold text-[#203028]">
                Adviser Load
              </h3>

              <div className="mt-4 space-y-3">
                {advisers.length === 0 && (
                  <p className="text-sm text-[#7b877f]">No adviser has a group yet.</p>
                )}

                {advisers.map((adviser) => {
                  const count = projects.filter((project) => project.adviser === adviser).length;

                  return (
                    <div key={adviser} className="rounded-xl bg-[#f8faf7] p-3">
                      <div className="flex items-center justify-between">
                        <p className="text-sm font-semibold text-[#203028]">{adviser}</p>
                        <p className="text-xs text-[#7b877f]">
                          {count} project{count === 1 ? "" : "s"}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>
          </aside>
        </div>
      </div>
    </DeanShell>
  );
}
