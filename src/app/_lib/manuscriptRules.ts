import { apiFetch } from "./api";

// The Dean's manuscript rules: the group rule (someone must type within 5 days) and the member rule (everyone within 7 days). The server works it all out
// from the typing record (GET /manuscript-rules); the screens only show it.

export type RuleStatus = "ok" | "warning" | "breached";

export type RuleClock = {
  limit: number;
  last_edit: string | null;
  days_since: number;
  status: RuleStatus;
  breaches: number;
};

export type RuleMember = RuleClock & { user_id: number; name: string; since: string };

export type RuleBreach = { kind: "group" | "member"; name: string | null; user_id: number | null; from: string; to: string | null; days: number };

export type GroupRules = {
  project_id: number;
  group_id: number;
  group_name: string;
  start_date: string;
  end_date: string;
  group: RuleClock;
  members: RuleMember[];
  breaches: RuleBreach[];
};

export type RulesResponse = {
  rules: { group_days: number; member_days: number; min_chars: number };
  summary: { groups: number; groups_over: number; members_over: number; groups_warned: number; groups_ok: number };
  groups: GroupRules[];
};

export const fetchManuscriptRules = () => apiFetch<RulesResponse>("/manuscript-rules");

export const statusColor = (status: RuleStatus) => (status === "breached" ? "text-red-700" : status === "warning" ? "text-amber-700" : "text-[#2f6b3c]");

export function sinceText(clock: { last_edit: string | null; days_since: number }) {
  if (!clock.last_edit) return `No edit yet (${clock.days_since} ${clock.days_since === 1 ? "day" : "days"} since the start)`;
  if (clock.days_since === 0) return "Last edit today";
  if (clock.days_since === 1) return "Last edit yesterday";

  return `Last edit ${clock.days_since} days ago`;
}

export function verdict(clock: RuleClock) {
  if (clock.status === "breached") return `limit of ${clock.limit} days passed`;
  if (clock.status === "warning") return `1 day left before the ${clock.limit}-day limit`;

  return `within the ${clock.limit}-day limit`;
}

/** The members who are over or at their limit, for the one-line summary of a group. */
export const membersOver = (info: GroupRules) => info.members.filter((m) => m.status === "breached");
export const membersWarned = (info: GroupRules) => info.members.filter((m) => m.status === "warning");
