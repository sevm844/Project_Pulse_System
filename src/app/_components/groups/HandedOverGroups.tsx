"use client";

import { useEffect, useState } from "react";
import { classLabel } from "../../_lib/academics";
import { compareNames } from "../../_lib/alphabet";
import { fetchAdvising, type AdvisingRow } from "../../_lib/advisers";
import { formatDate } from "../../_lib/requirements";
import { Field, Fields, SectionHeading } from "../records/CardParts";

// The AppDev adviser's record of the groups she handed over to their Capstone and Technical advisers (after the Proposal Defense). It is a RECORD only: the group is
// removed from her completely, so there is nothing to open here, only who took over and when. Nothing is drawn when she has handed over no group.
export default function HandedOverGroups() {
  const [rows, setRows] = useState<AdvisingRow[]>([]);

  useEffect(() => {
    let cancelled = false;

    fetchAdvising()
      .then((advising) => !cancelled && setRows(advising.handed_off))
      .catch(() => undefined);

    return () => {
      cancelled = true;
    };
  }, []);

  if (rows.length === 0) return null;

  const sorted = [...rows].sort((a, b) => compareNames(a.group_name, b.group_name));

  return (
    <section aria-label="Groups handed over" className="mt-6 rounded-2xl border border-[#dfe8df] bg-white p-5 shadow-[0_8px_24px_rgba(31,42,36,0.06)]">
      <SectionHeading>Handed over to the Capstone and Technical advisers ({rows.length})</SectionHeading>
      <p className="-mt-1 mb-4 max-w-2xl text-xs leading-5 text-[#7b877f]">
        Your record of the groups you advised in AppDev and handed over after their Proposal Defense. You no longer have access to these groups or their work; their new advisers have taken over.
      </p>

      <ul className="space-y-3">
        {sorted.map((row) => (
          <li key={row.group_id} className="rounded-xl border border-[#edf2ec] bg-white p-3">
            <p className="text-sm font-semibold text-[#203028]">{row.group_name}</p>
            <p className="mt-0.5 break-words text-xs text-[#7b877f]">
              {classLabel(row.course, row.section)}
              {row.school_year ? ` · ${row.school_year}` : ""} · {row.project_title ?? "No title chosen"}
            </p>
            <Fields>
              <Field label="Capstone adviser">{row.capstone_adviser ?? "Not named"}</Field>
              <Field label="Technical adviser">{row.technical_adviser ?? "Not named"}</Field>
              <Field label="Handed over on">{row.handed_off_at ? formatDate(row.handed_off_at) : "Not recorded"}</Field>
            </Fields>
          </li>
        ))}
      </ul>
    </section>
  );
}
