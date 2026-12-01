"use client";

import { sortedByName } from "../../_lib/alphabet";
import PulseLoader from "../../_components/PulseLoader";
import { useCallback, useEffect, useMemo, useState } from "react";
import { classLabel } from "../../_lib/academics";
import SecretaryShell from "../_components/SecretaryShell";
import CertificateList from "../../_components/certificates/CertificateList";
import { SectionHeading } from "../../_components/records/CardParts";
import GroupRemovals from "../../_components/records/GroupRemovals";
import OutputList from "../../_components/records/OutputList";
import RowToggle from "../../_components/RowToggle";
import { apiFetch } from "../../_lib/api";
import { downloadCsv, fetchFinalRecords, matchesSearch, type ApiFinalRecord } from "../../_lib/finalOutputs";
import { errorMessage } from "../../_lib/groups";
import { focusId } from "../../_lib/focus";
import { useFocusGroup } from "../../_lib/useFocusGroup";
import { formatDate } from "../../_lib/requirements";
import { fetchRemovals } from "../../_lib/removals";
import { academicYearOptions } from "../../_lib/terms";

export default function ArchiveRecordsPage() {
  const [records, setRecords] = useState<ApiFinalRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [openId, setOpenId] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  // The archive is kept by academic year. null = the newest year that has something (chosen once the records are loaded).
  const [yearChoice, setYearChoice] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [archived, removals] = await Promise.all([fetchFinalRecords(true), fetchRemovals().catch(() => [])]);

      // A team that had a student removed already has its place here (under its academic year), even though it is not archived yet: its final outputs
      // join it when the project is archived. Teams with no removal stay on Final Output Records until they are archived.
      const withRemoval = new Set(removals.map((removal) => removal.group_id));
      const waiting = withRemoval.size > 0 ? (await fetchFinalRecords(false)).filter((row) => withRemoval.has(row.group_id)) : [];

      setRecords(sortedByName([...archived, ...waiting], (row) => row.group_name));
      setError("");
    } catch (err) {
      setError(errorMessage(err, "Unable to load the archived projects."));
    }

    setLoading(false);
  }, []);

  useEffect(() => {
    queueMicrotask(() => void load());
  }, [load]);

  async function restore(record: ApiFinalRecord) {
    if (!window.confirm(`Restore ${record.group_name} to the active records?`)) return;

    try {
      await apiFetch(`/projects/${record.project_id}/archive`, { method: "DELETE" });
      setNotice(`${record.group_name} was restored to Final Output Records.`);
      setOpenId(null);
      await load();
    } catch (err) {
      setError(errorMessage(err, "Unable to restore the project."));
    }
  }

  function exportCsv() {
    downloadCsv(`archived-capstone-projects-${year}.csv`, [
      ["Group", "Course", "Section", "Academic year", "Title", "Adviser", "Archived on", "Archived by", "Remarks"],
      ...visible.map((record) => [
        record.group_name,
        record.course,
        record.section,
        record.school_year,
        record.project_title,
        record.adviser,
        record.archived_at ? formatDate(record.archived_at) : null,
        record.archived_by,
        record.archive_remarks,
      ]),
    ]);
  }

  // Every academic year that has an archived project, plus the current and the last academic year (so the last batch always has its place, even when it is still empty),
  // newest first.
  const years = useMemo(() => {
    const options = academicYearOptions();
    const found = records.map((record) => record.school_year).filter((year): year is string => Boolean(year));

    return [...new Set([...found, options[0], options[1]])].sort((a, b) => b.localeCompare(a));
  }, [records]);
  const countOf = (year: string) => records.filter((record) => record.school_year === year).length;
  const year = yearChoice ?? years.find((item) => countOf(item) > 0) ?? years[0];
  const inYear = records.filter((record) => record.school_year === year);
  const visible = inYear.filter((record) => matchesSearch(record, query));

  // A notice about one group (?group=5) opens its folder and scrolls to it.
  useFocusGroup(!loading, records.map((record) => record.group_id), (groupId) => {
    const found = records.find((record) => record.group_id === groupId);

    // The notice's group may be in another academic year: show that year first.
    if (found?.school_year) setYearChoice(found.school_year);
    setOpenId(found?.project_id ?? null);
  });

  return (
    <SecretaryShell title="Archived Capstone Projects" card>
      <div className="mx-auto max-w-4xl">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <p className="max-w-xl text-sm leading-6 text-[#7b877f]">
            Finished projects whose final outputs were all received, kept by academic year. A team that had a student removed is kept here from that day, and its final outputs join it when the project is archived.
          </p>

          <div className="flex gap-2">
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search group, title or adviser"
              aria-label="Search archived capstone projects"
              className="w-56 rounded-lg border border-[#dfe8df] bg-white px-3 py-2 text-xs outline-none focus:ring-2 focus:ring-[#d7f7d8]"
            />
            <button
              type="button"
              onClick={exportCsv}
              disabled={visible.length === 0}
              className="rounded-lg border border-[#dfe8df] px-3 py-2 text-xs font-semibold text-[#59645d] hover:bg-[#f3f7f1] disabled:opacity-40"
            >
              Export CSV
            </button>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap gap-2" role="tablist" aria-label="Academic year">
          {years.map((item) => (
            <button
              key={item}
              type="button"
              role="tab"
              aria-selected={item === year}
              onClick={() => {
                setYearChoice(item);
                setOpenId(null);
                setNotice("");
              }}
              className={`rounded-lg border px-4 py-2 text-xs font-semibold transition ${
                item === year ? "border-[#123f2b] bg-[#123f2b] text-white" : "border-[#dfe8df] bg-white text-[#59645d] hover:bg-[#edf9e9]"
              }`}
            >
              AY {item} ({countOf(item)})
            </button>
          ))}
        </div>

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

        {!loading && visible.length === 0 && !error && (
          <p className="mt-12 text-center text-sm text-[#9aa59e]">
            {inYear.length === 0
              ? `No project of academic year ${year} is kept here yet. A team appears when its project is archived from Final Output Records, or when a student is removed from it.`
              : "No archived project matches your search."}
          </p>
        )}

        <ul className="mt-6 divide-y divide-[#edf2ec] border-t border-[#edf2ec]">
          {visible.map((record) => {
            const open = openId === record.project_id;

            return (
              <li key={record.project_id} id={focusId.group(record.group_id)}>
                <button
                  type="button"
                  onClick={() => {
                    setNotice("");
                    setOpenId(open ? null : record.project_id);
                  }}
                  aria-expanded={open}
                  className="group flex w-full items-center gap-4 py-4 text-left"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-[#203028]">
                      {record.project_title ?? record.group_name}
                    </p>
                    <p className="mt-0.5 truncate text-xs text-[#7b877f]">
                      {record.group_name} · {classLabel(record.course, record.section)}
                      {record.school_year ? ` · ${record.school_year}` : ""}
                    </p>
                  </div>

                  <span className="w-36 shrink-0 text-xs text-[#9aa59e]">
                    {record.archived_at ? `Archived ${formatDate(record.archived_at)}` : "Not archived yet"}
                  </span>
                  <RowToggle open={open} />
                </button>

                {open && (
                  <div className="space-y-6 rounded-xl border border-[#edf2ec] bg-[#fbfdfb] p-5">
                    <p className="text-xs text-[#7b877f]">
                      {record.adviser ? `Adviser ${record.adviser} · ` : ""}
                      {record.archived_at
                        ? `Archived by ${record.archived_by ?? "the Dean's Secretary"}${record.archive_remarks ? ` · “${record.archive_remarks}”` : ""}`
                        : "Kept here because a student was removed from this team. Its final outputs join it when the project is archived."}
                    </p>

                    <section aria-label="Final outputs">
                      <SectionHeading>Final outputs ({record.received} of {record.total} received)</SectionHeading>
                      <OutputList table outputs={record.outputs} onError={setError} />
                    </section>

                    <CertificateList projectId={record.project_id} heading="Certificate of Editing/Originality" hideWhenEmpty />

                    <GroupRemovals groupId={record.group_id} />

                    {record.archived_at && (
                      <div className="border-t border-[#edf2ec] pt-4">
                        <button
                          type="button"
                          onClick={() => void restore(record)}
                          className="text-xs font-semibold text-[#59645d] hover:text-[#203028] hover:underline"
                        >
                          Restore to Final Output Records
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </SecretaryShell>
  );
}
