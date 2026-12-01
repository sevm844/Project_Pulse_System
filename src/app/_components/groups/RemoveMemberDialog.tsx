"use client";

import { useRef, useState } from "react";
import { REMOVAL_REASONS, type RemovalReason } from "../../_lib/groups";

const fieldClass =
  "mt-2 w-full rounded-lg border border-[#dfe8df] bg-white px-3 py-2.5 text-sm text-[#203028] outline-none focus:border-[#123f2b] focus:ring-2 focus:ring-[#d7f7d8]";

const MAX_MB = 10;

// Removing someone needs a stated reason AND the signed letter of the group, in which every member, the student being removed too, confirms that they know of
// the removal. The reason and the letter are kept as a record that the Dean's Secretary and the Dean can read later. Once the group is past the Title Proposal
// stage the normal removal is blocked, so the Dean uses `exception`, which asks for written details as well.
export default function RemoveMemberDialog({
  memberName,
  groupName,
  exception = false,
  busy,
  error,
  onCancel,
  onSubmit,
}: {
  memberName: string;
  groupName: string;
  exception?: boolean;
  busy: boolean;
  error: string;
  onCancel: () => void;
  onSubmit: (category: RemovalReason, details: string, letter: File) => void;
}) {
  const [category, setCategory] = useState<RemovalReason | "">("");
  const [details, setDetails] = useState("");
  const [letter, setLetter] = useState<File | null>(null);
  const [fileError, setFileError] = useState("");
  const [signed, setSigned] = useState(false);
  const picker = useRef<HTMLInputElement>(null);

  const needsDetails = exception || category === "Other";
  const valid = category !== "" && (!needsDetails || details.trim().length >= 5) && letter !== null && signed;

  function choose(file: File | undefined) {
    setFileError("");

    if (!file) return;
    if (file.size > MAX_MB * 1024 * 1024) {
      setFileError(`This file is larger than ${MAX_MB} MB. Please upload a smaller scan.`);
      return;
    }

    setLetter(file);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
      <div role="dialog" aria-modal="true" aria-label="Remove member" className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
        <h3 className="text-lg font-semibold text-[#203028]">
          {exception ? "Exception: remove" : "Remove"} {memberName}
        </h3>
        <p className="mt-2 text-sm text-[#59645d]">
          from {groupName}. A reason and the signed letter of the group are required. Both are kept in the records of the Dean&apos;s Secretary.
        </p>

        {exception && (
          <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
            The titles of this group are settled, so membership is normally locked. Use this only for a
            genuine emergency, such as someone dropping out mid-process. It is recorded as a critical entry.
          </p>
        )}

        <label className="mt-4 block text-xs font-semibold text-[#203028]">
          Reason
          <select value={category} onChange={(event) => setCategory(event.target.value as RemovalReason | "")} className={fieldClass}>
            <option value="">Choose a reason</option>
            {REMOVAL_REASONS.map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
        </label>

        <label className="mt-4 block text-xs font-semibold text-[#203028]">
          Details {needsDetails ? "(required)" : "(optional)"}
          <textarea value={details} onChange={(event) => setDetails(event.target.value)} rows={3} maxLength={300} className={fieldClass} />
        </label>

        <div className="mt-4">
          <p className="text-xs font-semibold text-[#203028]">Signed letter of the group (required)</p>
          <p className="mt-1 text-xs leading-5 text-[#7b877f]">
            A letter stating that the group agrees to the removal, signed by every member, including the student being removed. Supported file types: PDF, Word, picture (up to {MAX_MB} MB).
          </p>

          <input ref={picker} type="file" accept=".pdf,.doc,.docx,.jpg,.jpeg,.png" className="sr-only" onChange={(event) => choose(event.target.files?.[0])} />
          <div className="mt-2 flex items-center gap-3">
            <button type="button" onClick={() => picker.current?.click()} className="rounded-lg border border-[#dfe8df] bg-white px-4 py-2 text-xs font-semibold text-[#123f2b] hover:bg-[#edf9e9]">
              {letter ? "Choose another file" : "Choose a file"}
            </button>
            <span className="min-w-0 truncate text-xs text-[#59645d]">{letter ? letter.name : "No file chosen"}</span>
          </div>
          {fileError && <p className="mt-1.5 text-xs text-red-600">{fileError}</p>}
        </div>

        <label className="mt-4 flex items-start gap-2.5 text-xs leading-5 text-[#59645d]">
          <input type="checkbox" checked={signed} onChange={(event) => setSigned(event.target.checked)} className="mt-0.5 h-4 w-4 shrink-0 accent-[#123f2b]" />
          <span>I confirm that every member of the group, including {memberName}, has read and signed this letter and is aware of the removal.</span>
        </label>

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
            onClick={() => category && letter && onSubmit(category, details.trim(), letter)}
            className="rounded-full bg-[#b3261e] px-5 py-2 text-xs font-semibold text-white hover:bg-[#8f1e18] disabled:opacity-50"
          >
            {busy ? "Removing..." : "Remove member"}
          </button>
        </div>
      </div>
    </div>
  );
}
