/* eslint-disable @typescript-eslint/no-require-imports -- Node test runner uses CommonJS. */
// The Dean's five printable reports: what each one counts, lists and sorts. The builders are pure (lists in, one document out), so they are tested on small fixtures.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

const root = path.resolve("src/app/_lib");

// A tiny loader: each .ts file is compiled on its own and its relative imports are loaded the same way (the few that need the browser are replaced).
const overrides = { academics: { classLabel: (course, section) => `${course} ${String(section).replace(/^[A-Za-z]+(?=\d)/, "")}` } };
const cache = new Map();

function load(file) {
  if (cache.has(file)) return cache.get(file).exports;
  const mod = { exports: {} };
  cache.set(file, mod);
  const out = ts.transpileModule(fs.readFileSync(file, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
  const req = (spec) => {
    if (!spec.startsWith(".")) return require(spec);
    const resolved = path.resolve(path.dirname(file), spec);
    const key = path.relative(root, resolved).replace(/\\/g, "/");
    if (overrides[key]) return overrides[key];

    return load(`${resolved}.ts`);
  };
  new Function("module", "exports", "require", out)(mod, mod.exports, req);

  return mod.exports;
}

const { buildReport, defaultFilters, termsInData } = load(path.join(root, "reports/build.ts"));
const { docToCsv } = load(path.join(root, "reports/model.ts"));

const ctx = { today: "2026-12-01", courseCodes: ["BSCS", "BSIS", "BSIT"] };
const all = { ...defaultFilters("2026-12-01"), term: "All terms" };
const empty = { groups: [], progress: [], risks: [], defenses: [], monitoring: [] };

const member = (id, name, leader = false) => ({ user_id: id, name, role_in_group: leader ? "Leader" : "Member" });
const group = (id, name, extra = {}) => ({
  group_id: id, group_name: name, course: "BSIT", section: "IT4-1", school_year: "2026-2027", semester: "1st Semester", group_status: "Active", archived_at: null,
  adviser: { user_id: 1, name: "Ana Reyes" }, capstone_adviser: null, technical_adviser: null,
  project: { project_id: id * 10, project_title: null, proposal_stage: "Title Proposal" },
  members: [member(id * 100 + 1, "Zed Last"), member(id * 100 + 2, "Amy Lead", true)],
  ...extra,
});

const groups = [
  group(3, "Team Zeta", { project: { project_id: 30, project_title: "A System", proposal_stage: "Ready for Proposal Defense" } }),
  group(1, "Team Alpha", { course: "BSCS", section: "CS4-1", adviser: null }),
  group(2, "Team 10", { group_status: "Closed" }),
  group(4, "Team Beta", { archived_at: "2026-11-01T00:00:00Z", school_year: "2025-2026", semester: "2nd Semester" }),
];
const progress = [{ project_id: 30, group_id: 3, current_phase: "Beta Defense" }];
const cell = (table, row, col) => table.rows[row][col];

test("the Program Status Summary counts every group once, in the stage it is in now", () => {
  const doc = buildReport("program-status", { ...empty, groups, progress, risks: [{ project_id: 30, group_id: 3, group_name: "Team Zeta", course: "BSIT", section: "IT4-1", adviser: "Ana Reyes", current_phase: "Beta Defense", severity: "high", reasons: [{ code: "a", text: "A defense date passed with no result", severity: "high" }] }] }, all, ctx);
  const stats = Object.fromEntries(doc.sections[0].stats.map((s) => [s.label, s.value]));
  assert.deepEqual(stats, { Groups: 4, Students: 8, Active: 2, Archived: 1, Closed: 1, "Without an adviser": 1, "At risk": 1 });
  const byStage = doc.sections[1].tables[0];
  const row = (stage) => byStage.rows.find((r) => r[0] === stage);
  assert.equal(row("Beta Defense")[byStage.columns.findIndex((c) => c.label === "BSIT")], 1); // Team Zeta is at Beta, not at "Ready for Proposal Defense"
  assert.equal(row("Archived").at(-1), 1);
  assert.equal(row("Total").at(-1), 4);
  assert.equal(doc.sections[3].tables[0].rows[0][0], "Team Zeta");
  assert.match(doc.sections[3].tables[0].rows[0][4], /A defense date passed/);
});

test("closed and archived groups can be left out, and a section filter follows the course", () => {
  const doc = buildReport("program-status", { ...empty, groups, progress }, { ...all, includeClosed: false }, ctx);
  assert.equal(doc.sections[0].stats[0].value, 2);
  assert.match(doc.filters.join(" "), /Archived and closed groups: not included/);
  const one = buildReport("program-status", { ...empty, groups, progress }, { ...all, course: "BSCS" }, ctx);
  assert.equal(one.sections[0].stats[0].value, 1);
});

test("the term filter keeps one term; the terms offered are newest first", () => {
  const doc = buildReport("program-status", { ...empty, groups, progress }, { ...all, term: "2025-2026 · 2nd Semester" }, ctx);
  assert.equal(doc.sections[0].stats[0].value, 1);
  assert.deepEqual(termsInData(groups), ["2026-2027 · 1st Semester", "2025-2026 · 2nd Semester"]);
});

test("the Group Directory lists the groups A to Z with the leader first and the status", () => {
  const doc = buildReport("group-directory", { ...empty, groups, progress }, all, ctx);
  const t = doc.sections[0].tables[0];
  assert.deepEqual(t.rows.map((r) => r[0]), ["Team 10", "Team Alpha", "Team Beta", "Team Zeta"]); // Team 10 before Team Alpha (numbers first), then A to Z
  assert.equal(cell(t, 3, 3), "Amy Lead (leader)\nZed Last");
  assert.equal(cell(t, 0, 9), "Closed");
  assert.equal(cell(t, 2, 9), "Archived");
  assert.equal(cell(t, 1, 4), "Not assigned");
  assert.equal(cell(t, 3, 7), "A System");
  assert.equal(cell(t, 0, 7), "No title chosen yet");
  assert.equal(cell(t, 3, 8), "Beta Defense");
});

const defense = (id, project, type, date, time, extra = {}) => ({
  defense_id: id, project_id: project, group_name: `G${project}`, course: "BSIT", section: "IT4-1", defense_type: type, defense_date: date, defense_time: time, end_time: "10:00",
  venue: "Room 1", status: "Scheduled", result: null, panel: [], ...extra,
});
const panel = (...names) => names.map((n, i) => ({ panelist_id: i + 1, name: n, role: i === 0 ? "Chair" : "Member" }));

test("the Defense Schedule is day by day, filtered by dates and kind, with the panel chair first", () => {
  const defenses = [
    defense(1, 30, "Proposal Defense", "2026-12-03", "09:00", { panel: panel("Chair Cruz", "Ben Abad") }),
    defense(2, 10, "Proposal Defense", "2026-12-03", "08:00", { panel: panel("Chair Cruz") }),
    defense(3, 20, "Alpha Defense", "2026-12-04", "08:00", { uses_monitoring_form: true }),
    defense(4, 20, "Proposal Defense", "2027-02-01", "08:00"),
    defense(5, 20, "Final Defense", "2026-12-05", "08:00", { status: "Cancelled" }),
  ];
  const doc = buildReport("defense-schedule", { ...empty, defenses }, { ...all, from: "2026-12-01", to: "2026-12-31" }, ctx);
  assert.deepEqual(doc.sections.slice(1).map((s) => s.heading), ["Thursday, December 3, 2026", "Friday, December 4, 2026"]);
  const first = doc.sections[1].tables[0];
  assert.equal(first.rows[0][1], "G10"); // 8:00 before 9:00
  assert.equal(first.rows[1][5], "Chair Cruz (chair), Ben Abad");
  assert.match(doc.sections[2].tables[0].rows[0][5], /The Dean decides/);
  assert.equal(doc.sections[0].stats[0].value, 3); // the cancelled one and the one outside the dates are left out
  assert.equal(buildReport("defense-schedule", { ...empty, defenses }, { ...all, from: "2026-12-01", to: "2026-12-31", status: "all" }, ctx).sections[0].stats[0].value, 4);
  assert.equal(buildReport("defense-schedule", { ...empty, defenses }, { ...all, from: "2026-12-01", to: "2026-12-31", type: "Alpha Defense" }, ctx).sections[0].stats[0].value, 1);
  assert.equal(buildReport("defense-schedule", { ...empty, defenses: [] }, all, ctx).sections.at(-1).note, "No defense matches these filters.");
});

test("the Defense Results count by kind and by group, and read the Monitoring Form", () => {
  const defenses = [
    defense(1, 30, "Proposal Defense", "2026-11-01", "08:00", { status: "Completed", result: "Passed" }),
    defense(2, 30, "Alpha Defense", "2026-11-20", "08:00", { status: "Completed", result: "Failed" }),
    defense(3, 10, "Proposal Defense", "2026-11-02", "08:00", { status: "Completed", result: "Passed with Revisions" }),
    defense(4, 10, "Beta Defense", "2026-12-20", "08:00"),
    defense(5, 10, "Final Defense", "2026-12-21", "08:00", { status: "Cancelled" }),
  ];
  const row = (state, adviser, dean) => ({ state, date: null, adviser_signed: adviser, dean_signed: dean });
  const monitoring = [{ project_id: 30, group_id: 3, rows: { Alpha: row("failed", false, false), Beta: row("not_scheduled", false, false), Omega: row("not_scheduled", false, false) } },
    { project_id: 10, group_id: 1, rows: { Alpha: row("passed", true, true), Beta: row("pending", true, false), Omega: row("pending", false, false) } }];
  const doc = buildReport("defense-results", { ...empty, groups, progress, defenses, monitoring }, all, ctx);
  const stats = Object.fromEntries(doc.sections[0].stats.map((s) => [s.label, s.value]));
  assert.deepEqual(stats, { Held: 3, Passed: 1, "Passed with revisions": 1, Failed: 1, Waiting: 1 });
  const byType = doc.sections[1].tables[0];
  assert.deepEqual(byType.rows[0], ["Proposal Defense", "", 1, 1, "", ""]);
  assert.deepEqual(byType.rows[4], ["Final Defense", "", "", "", "", 1]); // the cancelled one is counted as cancelled only
  const byGroup = doc.sections[2].tables[0];
  assert.deepEqual(byGroup.rows.map((r) => r[0]), ["Team Alpha", "Team Zeta"]);
  assert.equal(cell(byGroup, 1, 2), "Passed");
  assert.equal(cell(byGroup, 1, 3), "Failed");
  assert.equal(cell(byGroup, 0, 4), "Scheduled Dec 20");
  const forms = doc.sections[3].tables[0];
  assert.deepEqual(forms.rows[0].slice(2), ["Passed", "Adviser approved, waiting for the Dean", "Waiting for the adviser"]);
  assert.equal(cell(forms, 1, 2), "Failed (no adviser approval)");
});

test("the Workload counts each adviser's groups by role and each panelist's defenses", () => {
  const roleGroups = [
    group(1, "G1", { capstone_adviser: { user_id: 2, name: "Ben Cruz" }, technical_adviser: { user_id: 3, name: "Cara Dee" } }),
    group(2, "G2", { capstone_adviser: { user_id: 2, name: "Ben Cruz" } }),
  ];
  const defenses = [
    defense(1, 10, "Proposal Defense", "2026-12-03", "08:00", { panel: panel("Pat Lim", "Raj Soto") }),
    defense(2, 20, "Proposal Defense", "2026-12-03", "09:00", { panel: panel("Pat Lim"), status: "Completed", result: "Passed" }),
    defense(3, 20, "Final Defense", "2026-12-04", "09:00", { panel: panel("Raj Soto", "Pat Lim") }),
    defense(4, 10, "Alpha Defense", "2026-12-05", "09:00", { panel: [], uses_monitoring_form: true }),
  ];
  const doc = buildReport("workload", { ...empty, groups: roleGroups, defenses }, all, ctx);
  const advisers = doc.sections[1].tables[0].rows;
  assert.deepEqual(advisers.map((r) => r[0]), ["Ana Reyes", "Ben Cruz", "Cara Dee"]);
  assert.deepEqual(advisers[0], ["Ana Reyes", 2, "", "", 4, 2]);
  assert.deepEqual(advisers[1], ["Ben Cruz", "", 2, "", "", 2]);
  const panelists = doc.sections[2].tables[0].rows;
  assert.deepEqual(panelists.map((r) => r[0]), ["Pat Lim", "Raj Soto"]);
  assert.deepEqual(panelists[0], ["Pat Lim", 2, 1, 2, "2 on Dec 3"]); // 3 defenses: 2 waiting, 1 held; chair of the first two
  assert.equal(panelists[1][3], 1); // Raj chaired only the Final Defense
});

test("the CSV has the title, the filters and every table", () => {
  const doc = buildReport("group-directory", { ...empty, groups: [groups[0]], progress }, all, ctx);
  const csv = docToCsv(doc);
  assert.match(csv, /^"Group Directory"/);
  assert.match(csv, /"Filters: Term: all terms/);
  assert.match(csv, /"Group","Course \/ Section","Term","Members"/);
  assert.match(csv, /"Amy Lead \(leader\) \| Zed Last"/);
});
