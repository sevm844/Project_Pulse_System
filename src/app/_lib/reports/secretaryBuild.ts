import { classLabel } from "../academics";
import { compareNames } from "../alphabet";
import { ALL_TERMS, termLabel } from "../terms";
import type { Cell, ReportDoc, ReportSection, ReportTable, SecretaryReportKey } from "./model";

// The four reports of the Dean's Secretary (she keeps the capstone records by hand and gives them to the registrar). Like the Dean's reports, each one is a pure
// builder: the dataset from `GET /secretary-reports/data` in, one neutral document out (drawn on the screen, as a PDF and as a CSV).

export type SecretaryMember = { user_id: number; name: string; student_number: string | null; role: string; accepted: boolean };
export type SecretaryDefense = {
  type: string;
  date: string | null;
  time: string | null;
  venue: string | null;
  status: string;
  result: string | null;
  decided_by_dean: boolean;
  panel: { name: string; role: string }[];
};
export type SecretaryGroup = {
  group_id: number;
  project_id: number | null;
  group_name: string;
  course: string;
  section: string;
  school_year: string | null;
  semester: string | null;
  status: string; // Active | Closed | Pending Closure | Archived
  title: string | null;
  members: SecretaryMember[];
  advisers: { appdev: string | null; capstone: string | null; technical: string | null };
  defenses: SecretaryDefense[];
  final_defense_passed: boolean;
  certificate_no: string | null;
  outputs_total: number;
  outputs_received: number;
  archived_at: string | null;
};
export type SecretaryData = { groups: SecretaryGroup[] };

export type SecretaryFilters = {
  term: string; // "All terms" or a term label
  course: string; // "All" or a course code
  section: string; // "All" or a section code
  type: string; // "All" or a kind of defense (the panel record)
  includeClosed: boolean; // archived and closed teams
};

export const defaultSecretaryFilters = (): SecretaryFilters => ({ term: ALL_TERMS, course: "All", section: "All", type: "All", includeClosed: true });

const DEFENSE_ORDER = ["Proposal Defense", "Alpha Defense", "Beta Defense", "Omega Defense", "Final Defense"];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

const termOf = (g: SecretaryGroup) => termLabel({ school_year: g.school_year, semester: g.semester });
const isOpen = (g: SecretaryGroup) => g.status === "Active";

export const longDate = (date: string | null) => {
  if (!date) return "";
  const d = new Date(`${date}T00:00:00`);

  return `${MONTHS[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
};

const clock = (time: string | null) => {
  if (!time) return "";
  const [h, m] = time.split(":").map(Number);

  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h >= 12 ? "PM" : "AM"}`;
};

function filterGroups(groups: SecretaryGroup[], f: SecretaryFilters): SecretaryGroup[] {
  return groups.filter(
    (g) =>
      (f.term === ALL_TERMS || termOf(g) === f.term) &&
      (f.course === "All" || g.course === f.course) &&
      (f.section === "All" || g.section === f.section) &&
      (f.includeClosed || isOpen(g)),
  );
}

// Course, then section, then team name A to Z.
const byClassThenName = (a: SecretaryGroup, b: SecretaryGroup) => compareNames(classLabel(a.course, a.section), classLabel(b.course, b.section)) || compareNames(a.group_name, b.group_name);

// A team's members that count: the ones who accepted the invitation, the leader first and then A to Z.
const membersOf = (g: SecretaryGroup) =>
  g.members.filter((m) => m.accepted).sort((a, b) => Number(b.role === "Leader") - Number(a.role === "Leader") || compareNames(a.name, b.name));

const personLine = (m: SecretaryMember) => `${m.name}${m.student_number ? ` (${m.student_number})` : ""}${m.role === "Leader" ? " - Leader" : ""}`;

function filterWords(f: SecretaryFilters, withType: boolean): string[] {
  const out = [`Term: ${f.term === ALL_TERMS ? "all terms" : f.term}`, `Course: ${f.course === "All" ? "all" : f.course}`, `Section: ${f.section === "All" ? "all" : f.section}`];
  if (withType) out.push(`Defense: ${f.type === "All" ? "all kinds" : f.type}`);
  out.push(`Archived and closed teams: ${f.includeClosed ? "included" : "not included"}`);

  return out;
}

const table = (caption: string | undefined, columns: ReportTable["columns"], rows: Cell[][], emptyText?: string): ReportTable => ({ caption, columns, rows, emptyText });

// The result of a kind of defense for a team, in the words of the registrar's sheet: the newest defense of that kind that was not cancelled.
function resultOf(g: SecretaryGroup, type: string): string {
  const mine = g.defenses.filter((d) => d.type === type && d.status !== "Cancelled").sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""));
  const latest = mine[0];

  if (!latest) return "";
  if (latest.result) return latest.result;

  return latest.date ? `Scheduled ${longDate(latest.date)}` : "Scheduled";
}

// ------------------------------------------------------------------ 1. Team Master Record

function teamMaster(data: SecretaryData, f: SecretaryFilters): ReportDoc {
  const groups = filterGroups(data.groups, f).sort(byClassThenName);
  const students = new Set(groups.flatMap((g) => membersOf(g).map((m) => m.user_id))).size;

  return {
    key: "team-master",
    title: "Team Master Record",
    subtitle: "Every capstone team with its members and its advisers",
    orientation: "landscape",
    filters: filterWords(f, false),
    sections: [
      {
        stats: [
          { label: "Teams", value: groups.length },
          { label: "Students", value: students },
          { label: "Without a Capstone adviser", value: groups.filter((g) => !g.advisers.capstone).length },
          { label: "Without a Technical adviser", value: groups.filter((g) => !g.advisers.technical).length },
        ],
        tables: [
          table(
            undefined,
            [
              { label: "No.", width: 24, align: "center" },
              { label: "Team", width: 64 },
              { label: "Course / Section", width: 56 },
              { label: "Capstone project title", width: "*" },
              { label: "Members (student number)", width: 130 },
              { label: "AppDev adviser", width: 68 },
              { label: "Capstone adviser", width: 68 },
              { label: "Technical adviser", width: 68 },
              { label: "Status", width: 44 },
            ],
            groups.map((g, i) => [
              i + 1,
              g.group_name,
              classLabel(g.course, g.section),
              g.title ?? "Not chosen yet",
              membersOf(g).map(personLine).join("\n"),
              g.advisers.appdev ?? "Not assigned",
              g.advisers.capstone ?? "Not named yet",
              g.advisers.technical ?? "Not named yet",
              g.status,
            ]),
            "No team matches these choices.",
          ),
        ],
      },
    ],
  };
}

// ------------------------------------------------------------------ 2. Defense Panel Record

function panelRecord(data: SecretaryData, f: SecretaryFilters): ReportDoc {
  const groups = filterGroups(data.groups, f);
  const rows = groups
    .flatMap((g) => g.defenses.filter((d) => d.status !== "Cancelled" && (f.type === "All" || d.type === f.type)).map((d) => ({ g, d })))
    .sort((a, b) => (a.d.date ?? "").localeCompare(b.d.date ?? "") || (a.d.time ?? "").localeCompare(b.d.time ?? "") || compareNames(a.g.group_name, b.g.group_name));

  const membersOfPanel = (d: SecretaryDefense) => d.panel.filter((p) => p.role !== "Chair").sort((a, b) => compareNames(a.name, b.name));
  const widest = Math.max(2, ...rows.map(({ d }) => membersOfPanel(d).length));
  const memberColumns = Array.from({ length: widest }, (_, i) => `Panel ${i + 1}`);

  const sections: ReportSection[] = [
    {
      stats: [
        { label: "Defenses", value: rows.length },
        { label: "Passed", value: rows.filter(({ d }) => d.result === "Passed" || d.result === "Passed with Revisions").length },
        { label: "Failed", value: rows.filter(({ d }) => d.result === "Failed").length },
        { label: "Waiting for a result", value: rows.filter(({ d }) => !d.result).length },
      ],
      tables: [
        table(
          undefined,
          [
            { label: "Date", width: 58 },
            { label: "Time", width: 44 },
            { label: "Team", width: 62 },
            { label: "Defense", width: 54 },
            { label: "Venue", width: 44 },
            { label: "Panel chair", width: "*" },
            ...memberColumns.map((label) => ({ label, width: "*" as const })),
            { label: "Result", width: 56 },
          ],
          rows.map(({ g, d }) => {
            const members = membersOfPanel(d);
            const chair = d.panel.find((p) => p.role === "Chair");

            return [
              longDate(d.date),
              clock(d.time),
              g.group_name,
              d.type,
              d.venue ?? "",
              d.decided_by_dean ? "Decided by the Dean (Capstone Monitoring Form)" : (chair?.name ?? ""),
              ...memberColumns.map((_, i) => (d.decided_by_dean ? "" : (members[i]?.name ?? ""))),
              d.result ?? "Waiting",
            ];
          }),
          "No defense matches these choices.",
        ),
      ],
    },
  ];

  return {
    key: "defense-panel-record",
    title: "Defense Panel Record",
    subtitle: "Who sat on the panel of each defense, and how it ended",
    orientation: "landscape",
    filters: filterWords(f, true),
    sections,
  };
}

// ------------------------------------------------------------------ 3. Defense Results for the Registrar

function registrarResults(data: SecretaryData, f: SecretaryFilters): ReportDoc {
  const groups = filterGroups(data.groups, f).sort(byClassThenName);
  const classes = new Map<string, SecretaryGroup[]>();
  for (const g of groups) classes.set(classLabel(g.course, g.section), [...(classes.get(classLabel(g.course, g.section)) ?? []), g]);

  const columns: ReportTable["columns"] = [
    { label: "No.", width: 22, align: "center" },
    { label: "Student", width: "*" },
    { label: "Student number", width: 52 },
    { label: "Team", width: 58 },
    ...DEFENSE_ORDER.map((label) => ({ label: label.replace(" Defense", ""), width: 52, align: "center" as const })),
  ];

  let students = 0;
  const tables = [...classes.entries()].map(([label, list]) => {
    const rows: Cell[][] = [];

    for (const g of list) {
      for (const m of membersOf(g)) {
        rows.push([rows.length + 1, m.name, m.student_number ?? "", g.group_name, ...DEFENSE_ORDER.map((type) => resultOf(g, type))]);
      }
    }

    students += rows.length;

    // Students A to Z inside the section, numbered again.
    return table(label, columns, rows.sort((a, b) => compareNames(String(a[1]), String(b[1]))).map((row, i) => [i + 1, ...row.slice(1)]), "No student.");
  });

  return {
    key: "registrar-results",
    title: "Defense Results for the Registrar",
    subtitle: "The result of every student's defenses, by section",
    orientation: "landscape",
    filters: filterWords(f, false),
    sections: [
      {
        stats: [
          { label: "Students", value: students },
          { label: "Teams", value: groups.length },
          { label: "Final Defense passed", value: groups.filter((g) => g.final_defense_passed).length },
        ],
        note: "A student has the result of the team's defense. Alpha, Beta and Omega are decided by the Dean on the Capstone Monitoring Form.",
        tables: tables.length > 0 ? tables : [table(undefined, columns, [], "No student matches these choices.")],
      },
    ],
  };
}

// ------------------------------------------------------------------ 4. Capstone Completion List

const isComplete = (g: SecretaryGroup) => g.final_defense_passed && Boolean(g.certificate_no) && g.outputs_received >= g.outputs_total;

function missingOf(g: SecretaryGroup): string {
  const out: string[] = [];
  if (!g.final_defense_passed) out.push("Final Defense not passed yet");
  if (!g.certificate_no) out.push("Certificate of Editing/Originality not issued");
  if (g.outputs_received < g.outputs_total) out.push(`Final outputs received: ${g.outputs_received} of ${g.outputs_total}`);

  return out.join("\n");
}

function completionList(data: SecretaryData, f: SecretaryFilters): ReportDoc {
  const groups = filterGroups(data.groups, f).sort(byClassThenName);
  const done = groups.filter(isComplete);
  // A team that was closed will not finish; only the teams still working are listed as "not yet complete".
  const waiting = groups.filter((g) => !isComplete(g) && (isOpen(g) || g.status === "Archived"));

  const completed: Cell[][] = [];
  for (const g of done) {
    const finalDefense = g.defenses.filter((d) => d.type === "Final Defense" && d.status !== "Cancelled" && d.result).sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""))[0];

    for (const m of membersOf(g)) {
      completed.push([m.name, m.student_number ?? "", classLabel(g.course, g.section), g.group_name, g.title ?? "", finalDefense ? `${finalDefense.result}, ${longDate(finalDefense.date)}` : "", g.certificate_no ?? ""]);
    }
  }
  completed.sort((a, b) => compareNames(String(a[2]), String(b[2])) || compareNames(String(a[0]), String(b[0])));

  return {
    key: "completion-list",
    title: "Capstone Completion List",
    subtitle: "Students whose team passed its Final Defense, has its certificate and handed in every final output",
    orientation: "portrait",
    filters: filterWords(f, false),
    sections: [
      {
        stats: [
          { label: "Students who completed", value: completed.length },
          { label: "Teams that completed", value: done.length },
          { label: "Teams not yet complete", value: waiting.length },
        ],
      },
      {
        heading: "Completed",
        tables: [
          table(
            undefined,
            [
              { label: "No.", width: 22, align: "center" },
              { label: "Student", width: "*" },
              { label: "Student number", width: 56 },
              { label: "Course / Section", width: 54 },
              { label: "Team", width: 56 },
              { label: "Capstone project title", width: "*" },
              { label: "Final Defense", width: 70 },
              { label: "Certificate no.", width: 56 },
            ],
            completed.map((row, i) => [i + 1, ...row]),
            "No student has completed yet.",
          ),
        ],
      },
      {
        heading: "Not yet complete",
        note: "What each team still needs before its students can be listed as completed.",
        tables: [
          table(
            undefined,
            [
              { label: "Team", width: 70 },
              { label: "Course / Section", width: 58 },
              { label: "Members", width: "*" },
              { label: "Still missing", width: "*" },
            ],
            waiting.map((g) => [g.group_name, classLabel(g.course, g.section), membersOf(g).map((m) => m.name).join("\n"), missingOf(g)]),
            "Every team is complete.",
          ),
        ],
      },
    ],
  };
}

export type { SecretaryReportKey };

export function buildSecretaryReport(key: SecretaryReportKey, data: SecretaryData, f: SecretaryFilters): ReportDoc {
  switch (key) {
    case "team-master":
      return teamMaster(data, f);
    case "defense-panel-record":
      return panelRecord(data, f);
    case "registrar-results":
      return registrarResults(data, f);
    default:
      return completionList(data, f);
  }
}

// The terms that have a team, newest first (for the Term filter).
export function termsOfGroups(groups: SecretaryGroup[]): string[] {
  const seen = new Map<string, SecretaryGroup>();
  for (const g of groups) if (!seen.has(termOf(g))) seen.set(termOf(g), g);

  return [...seen.entries()]
    .sort(([, a], [, b]) => (b.school_year ?? "").localeCompare(a.school_year ?? "") || (b.semester ?? "").localeCompare(a.semester ?? ""))
    .map(([label]) => label);
}
