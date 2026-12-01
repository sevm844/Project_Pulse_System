"use client";

import { sortedByName } from "../../_lib/alphabet";
import PulseLoader from "../../_components/PulseLoader";
import { useCallback, useEffect, useState } from "react";
import { classLabel } from "../../_lib/academics";
import SecretaryShell from "../_components/SecretaryShell";
import CertificateList from "../../_components/certificates/CertificateList";
import GroupRemovals from "../../_components/records/GroupRemovals";
import OutputList from "../../_components/records/OutputList";
import RowToggle from "../../_components/RowToggle";
import { apiFetch, downloadProjectDocuments } from "../../_lib/api";
import { fetchFinalRecords, matchesSearch, type ApiFinalRecord } from "../../_lib/finalOutputs";
import { errorMessage } from "../../_lib/groups";
import { focusId } from "../../_lib/focus";
import { useFocusGroup } from "../../_lib/useFocusGroup";

export default function GroupFoldersPage() {
  const [records, setRecords] = useState<ApiFinalRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [openId, setOpenId] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setRecords(await fetchFinalRecords(false));
      setError("");
    } catch (err) {
      setError(errorMessage(err, "Unable to load the final output records."));
    }

    setLoading(false);
  }, []);

  useEffect(() => {
    queueMicrotask(() => void load());
  }, [load]);

  async function archive(record: ApiFinalRecord) {
    if (!window.confirm(`Archive ${record.group_name}? You can restore it later from Archived Capstone Projects.`)) return;

    setBusy(true);

    try {
      await apiFetch(`/projects/${record.project_id}/archive`, { method: "POST", body: JSON.stringify({}) });
      setNotice(`${record.group_name} was archived.`);
      setOpenId(null);
      await load();
    } catch (err) {
      setError(errorMessage(err, "Unable to archive the project."));
    }

    setBusy(false);
  }

  const visible = sortedByName(records, (record) => record.group_name).filter((record) => matchesSearch(record, query));

  // A notice about one group (?group=5) opens its folder and scrolls to it.
  useFocusGroup(!loading, records.map((record) => record.group_id), (groupId) => setOpenId(records.find((record) => record.group_id === groupId)?.project_id ?? null));

  return (
    <SecretaryShell title="Final Output Records" card>
      <div className="mx-auto max-w-4xl">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <p className="max-w-xl text-sm leading-6 text-[#7b877f]">
            One folder per group with its final outputs. Mark each as received here, then archive the project when the
            folder is complete.
          </p>
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search group, title or adviser"
            aria-label="Search final output records"
            className="w-64 rounded-lg border border-[#dfe8df] bg-white px-3 py-2 text-xs outline-none focus:ring-2 focus:ring-[#d7f7d8]"
          />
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
            {records.length === 0 ? "No groups yet." : "No group matches your search."}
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
                    <p className="truncate text-sm font-semibold text-[#203028]">{record.group_name}</p>
                    <p className="mt-0.5 truncate text-xs text-[#7b877f]">
                      {classLabel(record.course, record.section)} · {record.project_title ?? "No title chosen yet"}
                    </p>
                  </div>

                  <div className="flex w-40 shrink-0 items-center gap-3 text-xs text-[#59645d]">
                    <span className={`h-2 w-2 shrink-0 rounded-full ${record.complete ? "bg-emerald-500" : "bg-[#dfe5e1]"}`} />
                    <span>
                      {record.received} of {record.total} received
                    </span>
                  </div>
                  <RowToggle open={open} />
                </button>

                {open && (
                  <div className="space-y-4 rounded-xl border border-[#edf2ec] bg-[#fbfdfb] p-4">
                    <p className="text-xs text-[#7b877f]">
                      {record.adviser ? `Adviser ${record.adviser}` : "No adviser yet"}
                      {record.school_year ? ` · ${record.school_year}` : ""}
                    </p>

                    <OutputList outputs={record.outputs} onReceived={() => void load()} onError={setError} />

                    <button
                      type="button"
                      onClick={() => void downloadProjectDocuments(record.project_id, record.group_name).catch((err) => setError(errorMessage(err, "There are no documents to download for this group yet.")))}
                      className="text-xs font-semibold text-[#4f8f58] hover:underline"
                    >
                      Download this group&apos;s documents (ZIP)
                    </button>

                    <div className="border-t border-[#edf2ec] pt-4">
                      <CertificateList projectId={record.project_id} heading="Certificate of Editing/Originality" hideWhenEmpty />

                    <GroupRemovals groupId={record.group_id} />
                      {!record.has_certificate && (
                        <p className="text-xs text-[#7b877f]">
                          No certificate of editing/originality yet. The Grammarian issues it after the Dean sends the final manuscript; the
                          project can be archived once it is issued.
                        </p>
                      )}
                    </div>

                    {record.complete && (
                      <div className="border-t border-[#edf2ec] pt-4">
                        <button
                          type="button"
                          disabled={busy || !record.has_certificate}
                          onClick={() => void archive(record)}
                          title={record.has_certificate ? undefined : "The certificate of editing/originality must be issued first"}
                          className="rounded-lg bg-[#123f2b] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0f3324] disabled:opacity-40"
                        >
                          Archive this project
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
