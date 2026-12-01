"use client";

import { useEffect, useState } from "react";
import { errorMessage } from "../../_lib/groups";
import { formatDate } from "../../_lib/requirements";
import { fetchManuscriptRules, membersOver, membersWarned, sinceText, statusColor, verdict, type GroupRules, type RulesResponse } from "../../_lib/manuscriptRules";

// The Dean's manuscript rules, shown to the Dean (every group, on the Manuscripts page) and to the students (their own group). Plain words and plain
// colours: green = fine, amber = one day left, red = the limit is passed and it is recorded.

/** Loads the rules once for the page that shows them. */
export function useManuscriptRules(enabled = true) {
  const [data, setData] = useState<RulesResponse | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;

    fetchManuscriptRules()
      .then((response) => !cancelled && setData(response))
      .catch((err) => !cancelled && setError(errorMessage(err, "The manuscript rules could not be loaded.")));

    return () => {
      cancelled = true;
    };
  }, [enabled]);

  return { data, error };
}

export type RuleFilter = "all" | "group" | "member" | "warning";

/** Does this group belong in the chosen filter? */
export function matchesFilter(info: GroupRules | undefined, filter: RuleFilter) {
  if (filter === "all") return true;
  if (!info) return false;
  if (filter === "group") return info.group.status === "breached";
  if (filter === "member") return membersOver(info).length > 0;

  return info.group.status === "warning" || membersWarned(info).length > 0;
}

/** The strip on top of the Dean's Manuscripts page: the numbers, and a click shows only those groups. */
export function RulesSummary({ data, filter, onFilter }: { data: RulesResponse; filter: RuleFilter; onFilter: (filter: RuleFilter) => void }) {
  const { summary, rules } = data;
  const items: { key: RuleFilter; label: string; value: number; tone: string }[] = [
    { key: "group", label: `Groups past ${rules.group_days} days`, value: summary.groups_over, tone: summary.groups_over > 0 ? "text-red-700" : "text-[#2f6b3c]" },
    { key: "member", label: `Members past ${rules.member_days} days`, value: summary.members_over, tone: summary.members_over > 0 ? "text-red-700" : "text-[#2f6b3c]" },
    { key: "warning", label: "One day left", value: summary.groups_warned, tone: summary.groups_warned > 0 ? "text-amber-700" : "text-[#2f6b3c]" },
    { key: "all", label: "All groups followed", value: summary.groups, tone: "text-[#203028]" },
  ];

  return (
    <section aria-label="Manuscript rules" className="rounded-xl border border-[#dfe8df] bg-white p-4 shadow-[0_6px_18px_rgba(31,42,36,0.05)]">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-sm font-bold text-[#203028]">Manuscript rules</h2>
        <p className="text-xs text-[#7b877f]">
          Group: someone types at least once every {rules.group_days} days · Member: everyone every {rules.member_days} days · a day counts after {rules.min_chars}+ characters
        </p>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {items.map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => onFilter(filter === item.key ? "all" : item.key)}
            aria-pressed={filter === item.key}
            className={`rounded-lg border px-3 py-2.5 text-left transition hover:bg-[#f4faf3] ${filter === item.key && item.key !== "all" ? "border-[#123f2b] bg-[#f4faf3]" : "border-[#edf2ec]"}`}
          >
            <span className={`block text-2xl font-semibold leading-none ${item.tone}`}>{item.value}</span>
            <span className="mt-1.5 block text-xs text-[#59645d]">{item.label}</span>
          </button>
        ))}
      </div>
      <p className="mt-2.5 text-[11px] text-[#7b877f]">The clock of a group starts the day it passes its Proposal Defense. Every broken rule is recorded, even after the group catches up.</p>
    </section>
  );
}

/** The two lines on a group's row: the group rule and the member rule. */
export function RuleLines({ info }: { info: GroupRules }) {
  const over = membersOver(info);
  const warned = membersWarned(info);
  const fine = info.members.length - over.length - warned.length;

  return (
    <>
      <dt className="font-semibold text-[#203028]">Group rule</dt>
      <dd className={`font-semibold ${statusColor(info.group.status)}`}>
        {sinceText(info.group)} · {verdict(info.group)}
        {info.group.breaches > 0 && <span className="font-normal text-[#59645d]"> · broken {info.group.breaches} {info.group.breaches === 1 ? "time" : "times"} so far</span>}
      </dd>

      <dt className="font-semibold text-[#203028]">Member rule</dt>
      <dd className="space-y-0.5">
        <p className={`font-semibold ${over.length > 0 ? "text-red-700" : warned.length > 0 ? "text-amber-700" : "text-[#2f6b3c]"}`}>
          {fine + warned.length} of {info.members.length} within {info.members[0]?.limit ?? 7} days
          {over.length > 0 && ` · ${over.length} past the limit`}
        </p>
        {over.length > 0 && <p className="font-normal text-red-700">Past the limit: {over.map((m) => `${m.name} (${m.last_edit ? `${m.days_since} days` : "never typed"})`).join(", ")}</p>}
        {warned.length > 0 && <p className="font-normal text-amber-700">One day left: {warned.map((m) => m.name).join(", ")}</p>}
      </dd>
    </>
  );
}

/** The members' table and the list of recorded breaches of one group. */
export function RulesDetail({ info, showTitle = true, bare = false }: { info: GroupRules; showTitle?: boolean; bare?: boolean }) {
  return (
    <section aria-label="Manuscript rules of this group" className={bare ? "" : "rounded-xl border border-[#dfe8df] bg-white p-4"}>
      {showTitle && <h4 className="text-sm font-bold text-[#203028]">Rules of this group</h4>}
      <p className="mt-0.5 text-xs text-[#7b877f]">Counted from {formatDate(info.start_date)} (the day the Proposal Defense was passed).</p>

      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[34rem] text-left text-xs">
          <thead>
            <tr className="border-b border-[#edf2ec] text-[#7b877f]">
              <th className="py-1.5 pr-3 font-semibold">Who</th>
              <th className="py-1.5 pr-3 font-semibold">Last edit</th>
              <th className="py-1.5 pr-3 font-semibold">Days without editing</th>
              <th className="py-1.5 pr-3 font-semibold">Status</th>
              <th className="py-1.5 font-semibold">Times broken</th>
            </tr>
          </thead>
          <tbody>
            <tr className="border-b border-[#f1f5f0]">
              <td className="py-2 pr-3 font-semibold text-[#203028]">The whole group ({info.group.limit}-day rule)</td>
              <td className="py-2 pr-3 text-[#59645d]">{info.group.last_edit ? formatDate(info.group.last_edit) : "No edit yet"}</td>
              <td className="py-2 pr-3 text-[#59645d]">{info.group.days_since}</td>
              <td className={`py-2 pr-3 font-semibold ${statusColor(info.group.status)}`}>{verdict(info.group)}</td>
              <td className="py-2 text-[#59645d]">{info.group.breaches}</td>
            </tr>
            {info.members.map((member) => (
              <tr key={member.user_id} className="border-b border-[#f1f5f0] last:border-0">
                <td className="py-2 pr-3 text-[#203028]">
                  {member.name} <span className="text-[#7b877f]">({member.limit}-day rule)</span>
                </td>
                <td className="py-2 pr-3 text-[#59645d]">{member.last_edit ? formatDate(member.last_edit) : "No edit yet"}</td>
                <td className="py-2 pr-3 text-[#59645d]">{member.days_since}</td>
                <td className={`py-2 pr-3 font-semibold ${statusColor(member.status)}`}>{verdict(member)}</td>
                <td className="py-2 text-[#59645d]">{member.breaches}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h5 className="mt-4 text-xs font-bold uppercase tracking-wide text-[#59645d]">Recorded breaches</h5>
      {info.breaches.length === 0 ? (
        <p className="mt-1.5 text-xs text-[#7b877f]">None. Every rule has been kept so far.</p>
      ) : (
        <ul className="mt-1.5 space-y-1 text-xs text-[#59645d]">
          {info.breaches.map((b, index) => (
            <li key={`${b.kind}-${b.user_id}-${b.from}-${index}`} className="flex flex-wrap gap-x-2">
              <span className="font-semibold text-[#203028]">{b.kind === "group" ? `Group (${info.group.limit}-day rule)` : `${b.name} (${info.members[0]?.limit ?? 7}-day rule)`}</span>
              <span>
                no edit from {formatDate(b.from)} {b.to ? `to ${formatDate(b.to)}` : "until today"}
              </span>
              <span className={b.to ? "text-[#7b877f]" : "font-semibold text-red-700"}>
                {b.days} {b.days === 1 ? "day" : "days"} {b.to ? "(ended)" : "(still going)"}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** The student's own card: the same facts for their group, so the rule is visible and fair. */
export function StudentRulesCard() {
  const { data } = useManuscriptRules();
  const info = data?.groups[0];

  if (!data || !info) return null;

  return (
    <section className="mb-6 rounded-xl border border-[#dfe8df] bg-white p-4 shadow-[0_6px_18px_rgba(31,42,36,0.05)]" aria-label="Manuscript rules">
      <h2 className="text-sm font-bold text-[#203028]">Manuscript rules from the Dean</h2>
      <p className="mt-0.5 text-xs text-[#7b877f]">
        At least one of you must type in the manuscript every {data.rules.group_days} days, and each of you every {data.rules.member_days} days. Typing counts after {data.rules.min_chars} characters in a day.
        Every day counts, Sundays too. A broken rule is recorded and the Dean is told.
      </p>
      <dl className="mt-3 grid grid-cols-[6.5rem_minmax(0,1fr)] gap-x-4 gap-y-2 text-xs">
        <RuleLines info={info} />
      </dl>
      <div className="mt-3">
        <RulesDetail info={info} showTitle={false} bare />
      </div>
    </section>
  );
}
