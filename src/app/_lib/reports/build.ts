import { classLabel } from "../academics";
import { compareNames } from "../alphabet";
import { DEFENSE_TYPES, type ApiDefense } from "../defenses";
import type { ApiGroup } from "../groups";
import { PHASE_CHOICES, placeOf } from "../phase";
import { ALL_TERMS, termLabel } from "../terms";
import type { MonitoringRowStatus, ReportData } from "./data";
import type { Cell, ReportDoc, ReportKey, ReportSection, ReportTable } from "./model";
import { reportInfo } from "./catalogue";

// The five reports: each turns the lists the system already has into one neutral document (see model.ts). Filters are applied here, in the browser, so changing one
// is instant and what is on the screen is exactly what is printed.

export type ReportFilters = {
  term: string; // "All terms" or a term label
  course: string; // "All" or a course code
  section: string; // "All" or a section code
  includeClosed: boolean; // archived and closed groups
  from: string; // YYYY-MM-DD
  to: string;
  type: string; // "All" or a kind of defense
  status: "active" | "scheduled" | "all"; // scheduled and completed | scheduled only | everything including cancelled
};

export type BuildContext = { today: string; courseCodes: string[] };

const addDays = (date: string, days: number) => {
  const d = new Date(`${date}T00:00:00`);
  d.setDate(d.getDate() + days);

  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

export const defaultFilters = (today: string): ReportFilters => ({
  term: ALL_TERMS,
  course: "All",
  section: "All",
  includeClosed: true,
  from: today,
  to: addDays(today, 30),
  type: "All",
  status: "active",
});

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

const parts = (date: string) => {
  const d = new Date(`${date}T00:00:00`);

  return { d, month: MONTHS[d.getMonth()], day: d.getDate(), year: d.getFullYear(), weekday: DAYS[d.getDay()] };
};

export const longDate = (date: string) => {
  const p = parts(date);

  return `${p.month} ${p.day}, ${p.year}`;
};
const fullDay = (date: string) => {
  const p = parts(date);

  return `${p.weekday}, ${p.month} ${p.day}, ${p.year}`;
};
const shortDay = (date: string) => {
  const p = parts(date);

  return `${p.month.slice(0, 3)} ${p.day}`;
};

const clock = (time: string | null) => {
  if (!time) return "";
  const [h, m] = time.split(":").map(Number);

  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h >= 12 ? "PM" : "AM"}`;
};

const termOf = (g: ApiGroup) => termLabel({ school_year: g.school_year, semester: g.semester });
const isArchived = (g: ApiGroup) => Boolean(g.archived_at);
const statusOf = (g: ApiGroup) => (isArchived(g) ? "Archived" : g.group_status);

// A group's place in the whole capstone, as the lists everywhere else say it; a finished group that was put away says so.
function placeOfGroup(g: ApiGroup, progress: Map<number, ReportData["progress"][number]>) {
  if (isArchived(g)) return "Archived";

  return placeOf(g.project ? ((g.project as unknown as { proposal_stage?: string }).proposal_stage ?? "Title Proposal") : "Title Proposal", progress.get(g.group_id));
}

function filterGroups(groups: ApiGroup[], f: ReportFilters): ApiGroup[] {
  return groups.filter(
    (g) =>
      (f.term === ALL_TERMS || termOf(g) === f.term) &&
      (f.course === "All" || g.course === f.course) &&
      (f.section === "All" || g.section === f.section) &&
      (f.includeClosed || (!isArchived(g) && g.group_status !== "Closed")),
  );
}

const membersOf = (g: ApiGroup) =>
  [...(((g as unknown as { members?: { name: string; role_in_group: string; user_id: number }[] }).members) ?? [])].sort(
    (a, b) => Number(b.role_in_group === "Leader") - Number(a.role_in_group === "Leader") || compareNames(a.name, b.name),
  );

function filterWords(f: ReportFilters, controls: string[]): string[] {
  const out: string[] = [];
  if (controls.includes("term")) out.push(`Term: ${f.term === ALL_TERMS ? "all terms" : f.term}`);
  if (controls.includes("dates")) out.push(`Dates: ${longDate(f.from)} to ${longDate(f.to)}`);
  if (controls.includes("course")) out.push(`Course: ${f.course === "All" ? "all" : f.course}`);
  if (controls.includes("section")) out.push(`Section: ${f.section === "All" ? "all" : f.section}`);
  if (controls.includes("type")) out.push(`Defense: ${f.type === "All" ? "all kinds" : f.type}`);
  if (controls.includes("status")) out.push(`Showing: ${f.status === "active" ? "scheduled and completed" : f.status === "scheduled" ? "scheduled only" : "everything, cancelled too"}`);
  if (controls.includes("includeClosed")) out.push(`Archived and closed groups: ${f.includeClosed ? "included" : "not included"}`);

  return out;
}

const table = (caption: string | undefined, columns: ReportTable["columns"], rows: Cell[][], emptyText?: string): ReportTable => ({ caption, columns, rows, emptyText });

// ------------------------------------------------------------------ 1. Program Status Summary

function programStatus(data: ReportData, f: ReportFilters, ctx: BuildContext): ReportDoc {
  const progress = new Map(data.progress.map((p) => [p.group_id, p]));
  const groups = filterGroups(data.groups, f);
  const ids = new Set(groups.map((g) => g.group_id));
  const risks = data.risks.filter((r) => ids.has(r.group_id));
  const archived = groups.filter(isArchived).length;
  const closed = groups.filter((g) => !isArchived(g) && g.group_status === "Closed").length;
  const pending = groups.filter((g) => !isArchived(g) && g.group_status === "Pending Closure").length;
  const students = new Set(groups.flatMap((g) => membersOf(g).map((m) => m.user_id))).size;

  const courses = [...ctx.courseCodes.filter((c) => groups.some((g) => g.course === c)), ...[...new Set(groups.map((g) => g.course))].filter((c) => !ctx.courseCodes.includes(c))];
  const stages = [...PHASE_CHOICES, "Archived"];
  const byStage = stages.map((stage) => {
    const here = groups.filter((g) => placeOfGroup(g, progress) === stage);

    return [stage, ...courses.map((c) => here.filter((g) => g.course === c).length || ""), here.length || ""] as Cell[];
  });
  byStage.push(["Total", ...courses.map((c) => groups.filter((g) => g.course === c).length), groups.length]);

  const sections = new Map<string, ApiGroup[]>();
  for (const g of groups) sections.set(`${g.course}|${g.section}`, [...(sections.get(`${g.course}|${g.section}`) ?? []), g]);
  const bySection = [...sections.entries()]
    .map(([, list]) => ({ label: classLabel(list[0].course, list[0].section), list }))
    .sort((a, b) => compareNames(a.label, b.label))
    .map(({ label, list }) => [
      label,
      list.length,
      new Set(list.flatMap((g) => membersOf(g).map((m) => m.user_id))).size,
      list.filter((g) => g.project?.project_title).length,
      list.filter((g) => !g.adviser).length,
      list.filter((g) => risks.some((r) => r.group_id === g.group_id)).length,
    ]);

  const riskRows = [...risks]
    .sort((a, b) => Number(b.severity === "high") - Number(a.severity === "high") || compareNames(a.group_name, b.group_name))
    .map((r) => [r.group_name, classLabel(r.course, r.section), r.adviser ?? "Not assigned", r.current_phase, r.reasons.map((x) => x.text).join("; ")]);

  const sectionsOut: ReportSection[] = [
    {
      stats: [
        { label: "Groups", value: groups.length },
        { label: "Students", value: students },
        { label: "Active", value: groups.length - archived - closed - pending },
        { label: "Archived", value: archived },
        { label: "Closed", value: closed + pending },
        { label: "Without an adviser", value: groups.filter((g) => !g.adviser).length },
        { label: "At risk", value: risks.length },
      ],
    },
    {
      heading: "Where the groups are",
      note: "Each group once, in the stage it is in now.",
      tables: [
        table(
          undefined,
          [{ label: "Stage", width: "*" }, ...courses.map((c) => ({ label: c, width: 46, align: "center" as const })), { label: "Total", width: 46, align: "center" as const }],
          byStage,
        ),
      ],
    },
    {
      heading: "By course and section",
      tables: [
        table(
          undefined,
          [
            { label: "Course / Section", width: "*" },
            { label: "Groups", width: 46, align: "center" },
            { label: "Students", width: 50, align: "center" },
            { label: "With a title", width: 56, align: "center" },
            { label: "No adviser", width: 54, align: "center" },
            { label: "At risk", width: 44, align: "center" },
          ],
          bySection,
          "No group matches these filters.",
        ),
      ],
    },
    {
      heading: "Groups at risk",
      note: "Late, stuck or waiting too long. Most serious first.",
      tables: [
        table(
          undefined,
          [{ label: "Group", width: 80 }, { label: "Course / Section", width: 60 }, { label: "AppDev adviser", width: 80 }, { label: "Where it is", width: 80 }, { label: "Why", width: "*" }],
          riskRows,
          "No group is at risk.",
        ),
      ],
    },
  ];

  return { key: "program-status", title: "Program Status Summary", subtitle: "Capstone program", orientation: "portrait", filters: filterWords(f, reportInfo("program-status")!.controls), sections: sectionsOut };
}

// ------------------------------------------------------------------ 2. Group Directory

function groupDirectory(data: ReportData, f: ReportFilters): ReportDoc {
  const progress = new Map(data.progress.map((p) => [p.group_id, p]));
  const groups = filterGroups(data.groups, f).sort((a, b) => compareNames(a.group_name, b.group_name));

  const rows = groups.map((g) => [
    g.group_name,
    classLabel(g.course, g.section),
    termOf(g),
    membersOf(g)
      .map((m) => `${m.name}${m.role_in_group === "Leader" ? " (leader)" : ""}`)
      .join("\n"),
    g.adviser?.name ?? "Not assigned",
    g.capstone_adviser?.name ?? "",
    g.technical_adviser?.name ?? "",
    g.project?.project_title ?? "No title chosen yet",
    placeOfGroup(g, progress),
    statusOf(g),
  ]);

  return {
    key: "group-directory",
    title: "Group Directory",
    subtitle: `${groups.length} group${groups.length === 1 ? "" : "s"}, A to Z`,
    orientation: "landscape",
    filters: filterWords(f, reportInfo("group-directory")!.controls),
    sections: [
      {
        tables: [
          table(
            undefined,
            [
              { label: "Group", width: 62 },
              { label: "Course / Section", width: 50 },
              { label: "Term", width: 58 },
              { label: "Members", width: 112 },
              { label: "AppDev adviser", width: 62 },
              { label: "Capstone adviser", width: 62 },
              { label: "Technical adviser", width: 62 },
              { label: "Title", width: "*" },
              { label: "Where it is", width: 52 },
              { label: "Status", width: 44 },
            ],
            rows,
            "No group matches these filters.",
          ),
        ],
      },
    ],
  };
}

// ------------------------------------------------------------------ 3. Defense Schedule

const isMini = (d: ApiDefense) => d.uses_monitoring_form === true || ["Alpha Defense", "Beta Defense", "Omega Defense"].includes(d.defense_type);

function panelText(d: ApiDefense) {
  if (isMini(d)) return "The Dean decides, on the Capstone Monitoring Form";
  if (d.panel.length === 0) return "No panel yet";

  return [...d.panel]
    .sort((a, b) => Number(b.role === "Chair") - Number(a.role === "Chair") || compareNames(a.name, b.name))
    .map((p) => `${p.name ?? "A panelist"}${p.role === "Chair" ? " (chair)" : ""}`)
    .join(", ");
}

function defenseSchedule(data: ReportData, f: ReportFilters): ReportDoc {
  const list = data.defenses
    .filter(
      (d) =>
        d.defense_date &&
        d.defense_date >= f.from &&
        d.defense_date <= f.to &&
        (f.course === "All" || d.course === f.course) &&
        (f.section === "All" || d.section === f.section) &&
        (f.type === "All" || d.defense_type === f.type) &&
        (f.status === "all" || (f.status === "scheduled" ? d.status === "Scheduled" : d.status !== "Cancelled")),
    )
    .sort((a, b) => (a.defense_date ?? "").localeCompare(b.defense_date ?? "") || (a.defense_time ?? "").localeCompare(b.defense_time ?? "") || compareNames(a.group_name, b.group_name));

  const days = [...new Set(list.map((d) => d.defense_date as string))];
  const venues = new Set(list.map((d) => (d.venue ?? "").trim()).filter(Boolean));

  const sections: ReportSection[] = [
    {
      stats: [
        { label: "Defenses", value: list.length },
        { label: "Days", value: days.length },
        { label: "Groups", value: new Set(list.map((d) => d.project_id)).size },
        { label: "Venues used", value: venues.size },
      ],
    },
  ];

  for (const day of days) {
    sections.push({
      heading: fullDay(day),
      tables: [
        table(
          undefined,
          [
            { label: "Time", width: 78 },
            { label: "Group", width: 84 },
            { label: "Course / Section", width: 56 },
            { label: "Defense", width: 66 },
            { label: "Venue", width: 70 },
            { label: "Panel", width: "*" },
            { label: "Status", width: 62 },
          ],
          list
            .filter((d) => d.defense_date === day)
            .map((d) => [
              `${clock(d.defense_time)}${d.end_time ? ` to ${clock(d.end_time)}` : ""}`,
              d.group_name,
              classLabel(d.course, d.section),
              d.defense_type,
              d.venue ?? "",
              panelText(d),
              d.status === "Completed" ? (d.result ?? "Completed") : d.status,
            ]),
        ),
      ],
    });
  }

  if (days.length === 0) sections.push({ note: "No defense matches these filters." });

  return { key: "defense-schedule", title: "Defense Schedule", subtitle: "Capstone defenses", orientation: "landscape", filters: filterWords(f, reportInfo("defense-schedule")!.controls), sections };
}

// ------------------------------------------------------------------ 4. Defense Results

function formSummary(row: MonitoringRowStatus): string {
  if (row.state === "passed") return "Passed";
  if (row.state === "failed") return row.adviser_signed ? "Failed" : "Failed (no adviser approval)";
  if (row.state === "pending") return row.adviser_signed ? "Adviser approved, waiting for the Dean" : "Waiting for the adviser";

  return row.adviser_signed ? "Adviser approved, not scheduled yet" : "";
}

function defenseResults(data: ReportData, f: ReportFilters): ReportDoc {
  const groups = filterGroups(data.groups, f);
  const byProject = new Map(groups.filter((g) => g.project).map((g) => [g.project!.project_id, g]));
  const defenses = data.defenses.filter((d) => byProject.has(d.project_id));
  const live = defenses.filter((d) => d.status !== "Cancelled");

  const count = (rows: ApiDefense[], pick: (d: ApiDefense) => boolean) => rows.filter(pick).length;
  const stats = [
    { label: "Held", value: count(live, (d) => d.status === "Completed") },
    { label: "Passed", value: count(live, (d) => d.result === "Passed") },
    { label: "Passed with revisions", value: count(live, (d) => d.result === "Passed with Revisions") },
    { label: "Failed", value: count(live, (d) => d.result === "Failed") },
    { label: "Waiting", value: count(live, (d) => d.status === "Scheduled") },
  ];

  const byType = DEFENSE_TYPES.map((type) => {
    const all = defenses.filter((d) => d.defense_type === type);
    const here = all.filter((d) => d.status !== "Cancelled");

    return [
      type,
      count(here, (d) => d.status === "Scheduled") || "",
      count(here, (d) => d.result === "Passed") || "",
      count(here, (d) => d.result === "Passed with Revisions") || "",
      count(here, (d) => d.result === "Failed") || "",
      count(all, (d) => d.status === "Cancelled") || "",
    ] as Cell[];
  });

  const cellFor = (projectId: number, type: string): string => {
    const latest = live.filter((d) => d.project_id === projectId && d.defense_type === type).sort((a, b) => b.defense_id - a.defense_id)[0];
    if (!latest) return "";
    if (latest.status === "Completed") return latest.result ?? "Held";

    return latest.defense_date ? `Scheduled ${shortDay(latest.defense_date)}` : "Scheduled";
  };

  const byGroup = groups
    .filter((g) => g.project && live.some((d) => d.project_id === g.project!.project_id))
    .sort((a, b) => compareNames(a.group_name, b.group_name))
    .map((g) => [g.group_name, classLabel(g.course, g.section), ...DEFENSE_TYPES.map((t) => cellFor(g.project!.project_id, t))]);

  const forms = data.monitoring
    .map((m) => ({ m, g: groups.find((x) => x.project?.project_id === m.project_id) }))
    .filter((x): x is { m: typeof x.m; g: ApiGroup } => Boolean(x.g))
    .sort((a, b) => compareNames(a.g.group_name, b.g.group_name))
    .map(({ m, g }) => [g.group_name, classLabel(g.course, g.section), formSummary(m.rows.Alpha), formSummary(m.rows.Beta), formSummary(m.rows.Omega)]);

  return {
    key: "defense-results",
    title: "Defense Results",
    subtitle: "Capstone defenses",
    orientation: "portrait",
    filters: filterWords(f, reportInfo("defense-results")!.controls),
    sections: [
      { stats },
      {
        heading: "By kind of defense",
        tables: [
          table(
            undefined,
            [
              { label: "Defense", width: "*" },
              { label: "Waiting", width: 52, align: "center" },
              { label: "Passed", width: 52, align: "center" },
              { label: "With revisions", width: 62, align: "center" },
              { label: "Failed", width: 52, align: "center" },
              { label: "Cancelled", width: 58, align: "center" },
            ],
            byType,
          ),
        ],
      },
      {
        heading: "By group",
        note: "The latest defense of each kind. Groups with no defense yet are not listed.",
        tables: [
          table(
            undefined,
            [{ label: "Group", width: 64 }, { label: "Course / Section", width: 48 }, ...DEFENSE_TYPES.map((t) => ({ label: t.replace(" Defense", ""), width: "*" as const }))],
            byGroup,
            "No defense has been scheduled for these groups.",
          ),
        ],
      },
      {
        heading: "Capstone Monitoring Form: Alpha, Beta and Omega",
        note: "The Dean's signature on the form is the only way a group passes these three defenses; no adviser approval before the defense means it fails.",
        tables: [
          table(
            undefined,
            [{ label: "Group", width: 64 }, { label: "Course / Section", width: 48 }, { label: "Alpha", width: "*" }, { label: "Beta", width: "*" }, { label: "Omega", width: "*" }],
            forms,
            "No group has reached the Alpha, Beta or Omega stage.",
          ),
        ],
      },
    ],
  };
}

// ------------------------------------------------------------------ 5. Adviser and Panelist Workload

function workload(data: ReportData, f: ReportFilters): ReportDoc {
  const groups = filterGroups(data.groups, f);
  const advisers = new Map<string, { app: Set<number>; cap: Set<number>; tech: Set<number>; students: Set<number> }>();
  const entry = (name: string) => {
    if (!advisers.has(name)) advisers.set(name, { app: new Set(), cap: new Set(), tech: new Set(), students: new Set() });

    return advisers.get(name)!;
  };

  for (const g of groups) {
    if (g.adviser) {
      entry(g.adviser.name).app.add(g.group_id);
      for (const m of membersOf(g)) entry(g.adviser.name).students.add(m.user_id);
    }
    if (g.capstone_adviser) entry(g.capstone_adviser.name).cap.add(g.group_id);
    if (g.technical_adviser) entry(g.technical_adviser.name).tech.add(g.group_id);
  }

  const adviserRows = [...advisers.entries()]
    .sort(([a], [b]) => compareNames(a, b))
    .map(([name, v]) => [name, v.app.size || "", v.cap.size || "", v.tech.size || "", v.students.size || "", new Set([...v.app, ...v.cap, ...v.tech]).size]);

  const projects = new Set(groups.filter((g) => g.project).map((g) => g.project!.project_id));
  const panels = data.defenses.filter((d) => projects.has(d.project_id) && d.status !== "Cancelled" && !isMini(d));
  const panelists = new Map<string, { scheduled: number; held: number; chair: number; perDay: Map<string, number> }>();

  for (const d of panels) {
    for (const p of d.panel) {
      const name = p.name ?? "A panelist";
      const v = panelists.get(name) ?? { scheduled: 0, held: 0, chair: 0, perDay: new Map() };
      if (d.status === "Scheduled") v.scheduled += 1;
      if (d.status === "Completed") v.held += 1;
      if (p.role === "Chair") v.chair += 1;
      if (d.defense_date) v.perDay.set(d.defense_date, (v.perDay.get(d.defense_date) ?? 0) + 1);
      panelists.set(name, v);
    }
  }

  const panelistRows = [...panelists.entries()]
    .sort(([a], [b]) => compareNames(a, b))
    .map(([name, v]) => {
      const busiest = [...v.perDay.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0];

      return [name, v.scheduled || "", v.held || "", v.chair || "", busiest ? `${busiest[1]} on ${shortDay(busiest[0])}` : ""];
    });

  return {
    key: "workload",
    title: "Adviser and Panelist Workload",
    subtitle: "Capstone program",
    orientation: "portrait",
    filters: filterWords(f, reportInfo("workload")!.controls),
    sections: [
      {
        stats: [
          { label: "Advisers", value: advisers.size },
          { label: "Panelists", value: panelists.size },
          { label: "Groups", value: groups.length },
        ],
      },
      {
        heading: "Advisers",
        note: "How many groups each adviser has in each role. Students are counted in the AppDev adviser's groups.",
        tables: [
          table(
            undefined,
            [
              { label: "Adviser", width: "*" },
              { label: "AppDev", width: 50, align: "center" },
              { label: "Capstone", width: 54, align: "center" },
              { label: "Technical", width: 56, align: "center" },
              { label: "Students", width: 54, align: "center" },
              { label: "All groups", width: 56, align: "center" },
            ],
            adviserRows,
            "No group has an adviser yet.",
          ),
        ],
      },
      {
        heading: "Panelists",
        note: "Defenses with a panel, not cancelled. Alpha, Beta and Omega have no panel, so they are not counted. A panelist with several defenses in one day may need a check.",
        tables: [
          table(
            undefined,
            [
              { label: "Panelist", width: "*" },
              { label: "Waiting", width: 52, align: "center" },
              { label: "Held", width: 44, align: "center" },
              { label: "As chair", width: 52, align: "center" },
              { label: "Most in one day", width: 88, align: "center" },
            ],
            panelistRows,
            "No panelist has a defense yet.",
          ),
        ],
      },
    ],
  };
}

// ------------------------------------------------------------------ the entry point

export function buildReport(key: ReportKey, data: ReportData, f: ReportFilters, ctx: BuildContext): ReportDoc {
  switch (key) {
    case "program-status":
      return programStatus(data, f, ctx);
    case "group-directory":
      return groupDirectory(data, f);
    case "defense-schedule":
      return defenseSchedule(data, f);
    case "defense-results":
      return defenseResults(data, f);
    default:
      return workload(data, f);
  }
}

// The terms that have a group, newest first (for the Term filter).
export function termsInData(groups: ApiGroup[]): string[] {
  const seen = new Map<string, ApiGroup>();
  for (const g of groups) if (!seen.has(termOf(g))) seen.set(termOf(g), g);

  return [...seen.entries()]
    .sort(([, a], [, b]) => (b.school_year ?? "").localeCompare(a.school_year ?? "") || (b.semester ?? "").localeCompare(a.semester ?? ""))
    .map(([label]) => label);
}
