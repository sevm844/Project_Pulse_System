"use client";

import { useEffect, useState } from "react";
import { downloadRemovalLetter, openRemovalLetter } from "../../_lib/api";
import { formatName } from "../../_lib/finalOutputs";
import { errorMessage } from "../../_lib/groups";
import { fetchRemovals, type ApiRemoval } from "../../_lib/removals";
import { formatDateTime } from "../../_lib/requirements";
import { Field, Fields, SectionHeading } from "./CardParts";

// The students removed from one team, with the reason and the signed letter of the team (every member, the student removed too). It sits inside the team's record,
// under its final outputs and certificate, with the same card and buttons. Nothing is drawn when nobody was removed from the team.
export default function GroupRemovals({ groupId }: { groupId: number }) {
  const [rows, setRows] = useState<ApiRemoval[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    fetchRemovals()
      .then((list) => !cancelled && setRows(list.filter((row) => row.group_id === groupId)))
      .catch((err) => !cancelled && setError(errorMessage(err, "Unable to load the removed students.")));

    return () => {
      cancelled = true;
    };
  }, [groupId]);

  async function run(action: () => Promise<void>) {
    setError("");

    try {
      await action();
    } catch (err) {
      setError(errorMessage(err, "The letter could not be opened."));
    }
  }

  if (rows.length === 0 && !error) return null;

  const button = "rounded-full border border-[#dfe8df] px-3 py-1 text-xs font-semibold hover:bg-[#f3f7f1]";

  return (
    <section aria-label="Removed students">
      <SectionHeading>Removed students ({rows.length})</SectionHeading>

      {error && (
        <p role="alert" className="mb-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-600">
          {error}
        </p>
      )}

      <ul className="space-y-3">
        {rows.map((row) => (
          <li key={row.removal_id} className="rounded-xl border border-[#edf2ec] bg-white p-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#203028]">
                  {row.student}
                  {row.student_number ? <span className="ml-2 text-[11px] font-normal text-[#7b877f]">{row.student_number}</span> : null}
                  {row.was_leader ? <span className="ml-2 text-[11px] font-normal text-[#7b877f]">was the group leader</span> : null}
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                {row.has_letter ? (
                  <>
                    <button type="button" onClick={() => void run(() => openRemovalLetter(row.removal_id, row.letter_name))} className={button}>
                      View
                    </button>
                    <button type="button" onClick={() => void run(() => downloadRemovalLetter(row.removal_id, row.letter_name))} className={button}>
                      {formatName(row.letter_name)}
                    </button>
                  </>
                ) : (
                  <span className="text-[11px] text-amber-700">No letter on file (removed before letters were required)</span>
                )}
              </div>
            </div>

            <Fields>
              <Field label="Removed by">
                {row.removed_by ?? "Not recorded"}
                {row.exception ? <span className="block font-normal text-[#7b877f]">Dean&apos;s exception after the titles were settled</span> : null}
              </Field>
              <Field label="Removed on">{formatDateTime(row.removed_at)}</Field>
              <Field label="Reason">{row.reason_category ?? "Not recorded"}</Field>
              {row.reason && (
                <Field label="Details" wide>
                  <span className="whitespace-pre-line font-normal text-[#59645d]">{row.reason}</span>
                </Field>
              )}
            </Fields>
          </li>
        ))}
      </ul>
    </section>
  );
}
