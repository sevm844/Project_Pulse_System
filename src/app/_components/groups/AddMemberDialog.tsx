"use client";

import { useEffect, useMemo, useState } from "react";
import { apiFetch } from "../../_lib/api";
import { errorMessage } from "../../_lib/groups";
import { classLabel } from "../../_lib/academics";
import CloseX from "../CloseX";

type Student = { user_id: number; fname: string; lname: string; email: string; student_number?: string | null; course?: string | null; section?: string | null };

const fieldClass =
  "mt-2 w-full rounded-lg border border-[#dfe8df] bg-white px-3 py-2.5 text-sm text-[#203028] outline-none focus:border-[#123f2b] focus:ring-2 focus:ring-[#d7f7d8]";

// Puts a student into a group that already exists (for example one who pressed Leave by mistake). Only students with no open group are listed.
// When the titles are settled (`needsReason`, the Dean's exception) a written reason is required and recorded as a critical audit entry.
export default function AddMemberDialog({
  groupName,
  needsReason = false,
  busy,
  error,
  onCancel,
  onSubmit,
}: {
  groupName: string;
  needsReason?: boolean;
  busy: boolean;
  error: string;
  onCancel: () => void;
  onSubmit: (userId: number, reason: string) => void;
}) {
  const [students, setStudents] = useState<Student[] | null>(null);
  const [loadError, setLoadError] = useState("");
  const [search, setSearch] = useState("");
  const [chosen, setChosen] = useState<number | null>(null);
  const [reason, setReason] = useState("");

  useEffect(() => {
    let cancelled = false;

    apiFetch<Student[]>("/students/available")
      .then((list) => !cancelled && setStudents(list))
      .catch((err) => !cancelled && setLoadError(errorMessage(err, "The student list could not be loaded.")));

    return () => {
      cancelled = true;
    };
  }, []);

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return students ?? [];

    return (students ?? []).filter((s) => `${s.fname} ${s.lname} ${s.email} ${s.student_number ?? ""}`.toLowerCase().includes(q));
  }, [students, search]);

  const valid = chosen !== null && (!needsReason || reason.trim().length >= 5);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
      <div role="dialog" aria-modal="true" aria-label="Add member" className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-lg font-semibold text-[#203028]">Add a student</h3>
            <p className="mt-1 text-sm text-[#59645d]">to {groupName}. The student gets an invitation to accept.</p>
          </div>
          <CloseX onClick={onCancel} label="Close" />
        </div>

        {needsReason && (
          <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
            The titles of this group are settled, so membership is normally locked. This is recorded as a critical entry.
          </p>
        )}

        <label className="mt-4 block text-xs font-semibold text-[#203028]">
          Find the student
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Name, e-mail or student number" className={fieldClass} />
        </label>

        <div className="mt-3 max-h-56 overflow-y-auto rounded-lg border border-[#edf2ec]">
          {loadError ? (
            <p className="px-3 py-3 text-xs text-red-600">{loadError}</p>
          ) : students === null ? (
            <p className="px-3 py-3 text-xs text-[#7b877f]">Loading...</p>
          ) : shown.length === 0 ? (
            <p className="px-3 py-3 text-xs text-[#7b877f]">No free student found. A student who is in another open group is not listed.</p>
          ) : (
            <ul className="divide-y divide-[#edf2ec]">
              {shown.map((s) => (
                <li key={s.user_id}>
                  <button
                    type="button"
                    onClick={() => setChosen(s.user_id)}
                    className={`flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm transition hover:bg-[#f3f7f1] ${chosen === s.user_id ? "bg-[#edf9e9]" : ""}`}
                  >
                    <span className="min-w-0">
                      <span className="block truncate font-semibold text-[#203028]">{s.fname} {s.lname}</span>
                      <span className="block truncate text-[11px] text-[#7b877f]">{s.email}</span>
                    </span>
                    <span className="shrink-0 text-[11px] text-[#59645d]">{chosen === s.user_id ? "Selected" : classLabel(s.course, s.section)}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {needsReason && (
          <label className="mt-4 block text-xs font-semibold text-[#203028]">
            Reason (required)
            <textarea value={reason} onChange={(event) => setReason(event.target.value)} rows={2} maxLength={300} className={fieldClass} />
          </label>
        )}

        {error && (
          <p role="alert" className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-600">
            {error}
          </p>
        )}

        <div className="mt-5 flex justify-end gap-2">
          <button type="button" onClick={onCancel} className="rounded-full border border-[#dfe8df] px-5 py-2 text-xs font-semibold hover:bg-[#f3f7f1]">
            Cancel
          </button>
          <button
            type="button"
            disabled={!valid || busy}
            onClick={() => chosen !== null && onSubmit(chosen, reason.trim())}
            className="rounded-full bg-[#123f2b] px-5 py-2 text-xs font-semibold text-white hover:bg-[#0f3324] disabled:opacity-50"
          >
            {busy ? "Adding..." : "Add student"}
          </button>
        </div>
      </div>
    </div>
  );
}
