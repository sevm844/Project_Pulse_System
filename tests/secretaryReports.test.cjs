/* eslint-disable @typescript-eslint/no-require-imports -- Node test runner uses CommonJS. */
// The Dean's Secretary's four reports: what each one lists, counts and sorts. The builders are pure (the dataset in, one document out).
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

const root = path.resolve("src/app/_lib");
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

const { buildSecretaryReport, defaultSecretaryFilters, termsOfGroups } = load(path.join(root, "reports/secretaryBuild.ts"));

const all = defaultSecretaryFilters();
const person = (id, name, number, leader = false, accepted = true) => ({ user_id: id, name, student_number: number, role: leader ? "Leader" : "Member", accepted });
const defense = (type, date, result, panel = [], extra = {}) => ({ type, date, time: "09:00", venue: "Room 1", status: result ? "Completed" : "Scheduled", result, decided_by_dean: false, panel, ...extra });

const group = (over) => ({
  group_id: 1,
  project_id: 1,
  group_name: "Team Beta",
  course: "BSIT",
  section: "IT4-1",
  school_year: "2026-2027",
  semester: "1st Semester",
  status: "Active",
  title: "Beta System",
  members: [person(2, "Zed Last", "2400002"), person(1, "Ann First", "2400001", true), person(3, "Pending Person", "2400003", false, false)],
  advisers: { appdev: "Santos", capstone: "Cruz", technical: null },
  defenses: [],
  final_defense_passed: false,
  certificate_no: null,
  outputs_total: 2,
  outputs_received: 1,
  archived_at: null,
  ...over,
});

const alpha = group({ group_id: 2, group_name: "Team Alpha", section: "IT4-2", title: null, advisers: { appdev: "Santos", capstone: null, technical: null }, members: [person(4, "Bea Second", "2400004", true)] });
const done = group({
  group_id: 3,
  group_name: "Team Done",
  members: [person(5, "Cy Third", "2400005", true)],
  defenses: [
    defense("Proposal Defense", "2026-09-01", "Passed", [{ name: "Chair One", role: "Chair" }, { name: "Zoe Panel", role: "Member" }, { name: "Abe Panel", role: "Member" }]),
    defense("Alpha Defense", "2026-10-01", "Passed", [], { decided_by_dean: true }),
    defense("Final Defense", "2026-12-01", "Passed with Revisions", [{ name: "Chair One", role: "Chair" }, { name: "Abe Panel", role: "Member" }]),
  ],
  final_defense_passed: true,
  certificate_no: "GC-2026-0003",
  outputs_total: 2,
  outputs_received: 2,
});
const closed = group({ group_id: 4, group_name: "Team Closed", status: "Closed", members: [person(6, "Dee Gone", "2400006", true)] });
const data = { groups: [group({}), alpha, done, closed] };

const rowsOf = (doc, section = 0, tableAt = 0) => doc.sections[section].tables[tableAt].rows;
const stat = (doc, label) => doc.sections[0].stats.find((s) => s.label === label).value;

test("Team Master Record lists each team with its accepted members, leader first, and its advisers", () => {
  const doc = buildSecretaryReport("team-master", data, all);
  const rows = rowsOf(doc);

  assert.equal(doc.orientation, "landscape");
  assert.equal(rows.length, 4);
  // Sorted by course and section, then team name.
  assert.deepEqual(rows.map((r) => r[1]), ["Team Beta", "Team Closed", "Team Done", "Team Alpha"]);
  const beta = rows.find((r) => r[1] === "Team Beta");
  assert.equal(beta[4], "Ann First (2400001) - Leader\nZed Last (2400002)", "the leader first, the one who has not accepted is left out");
  assert.equal(beta[5], "Santos");
  assert.equal(beta[7], "Not named yet");
  assert.equal(rows.find((r) => r[1] === "Team Alpha")[3], "Not chosen yet");
  assert.equal(stat(doc, "Teams"), 4);
  assert.equal(stat(doc, "Without a Technical adviser"), 4);
});

test("Team Master Record leaves out archived and closed teams when asked, and follows the course and section choice", () => {
  const open = buildSecretaryReport("team-master", data, { ...all, includeClosed: false });
  assert.deepEqual(rowsOf(open).map((r) => r[1]).sort(), ["Team Alpha", "Team Beta", "Team Done"]);

  const one = buildSecretaryReport("team-master", data, { ...all, section: "IT4-2" });
  assert.deepEqual(rowsOf(one).map((r) => r[1]), ["Team Alpha"]);
});

test("Defense Panel Record shows the chair and the panel members A to Z, and says when the Dean decided", () => {
  const doc = buildSecretaryReport("defense-panel-record", data, all);
  const rows = rowsOf(doc);

  assert.equal(rows.length, 3);
  assert.deepEqual(rows.map((r) => r[3]), ["Proposal Defense", "Alpha Defense", "Final Defense"], "by date");
  const proposal = rows[0];
  assert.equal(proposal[5], "Chair One");
  assert.equal(proposal[6], "Abe Panel", "Panel 1 is first A to Z");
  assert.equal(proposal[7], "Zoe Panel");
  assert.match(rows[1][5], /Decided by the Dean/);
  assert.equal(rows[2][8], "Passed with Revisions");
  assert.equal(stat(doc, "Passed"), 3);
});

test("Defense Panel Record can show one kind of defense", () => {
  const doc = buildSecretaryReport("defense-panel-record", data, { ...all, type: "Final Defense" });
  assert.equal(rowsOf(doc).length, 1);
});

test("Defense Results for the Registrar has one table per section, with each student's results", () => {
  const doc = buildSecretaryReport("registrar-results", data, all);
  const tables = doc.sections[0].tables;

  assert.deepEqual(tables.map((t) => t.caption), ["BSIT 4-1", "BSIT 4-2"]);
  const first = tables[0].rows;
  // Students A to Z inside a section, numbered again: Ann, Cy, Dee, Zed.
  assert.deepEqual(first.map((r) => r[1]), ["Ann First", "Cy Third", "Dee Gone", "Zed Last"]);
  assert.deepEqual(first.map((r) => r[0]), [1, 2, 3, 4]);
  const cy = first.find((r) => r[1] === "Cy Third");
  assert.equal(cy[2], "2400005");
  assert.deepEqual(cy.slice(4), ["Passed", "Passed", "", "", "Passed with Revisions"]);
  assert.equal(stat(doc, "Students"), 5);
});

test("a scheduled defense is shown as scheduled, a cancelled one counts as not held", () => {
  const g = group({ defenses: [defense("Proposal Defense", "2026-12-20", null), { ...defense("Alpha Defense", "2026-12-21", "Passed"), status: "Cancelled" }] });
  const doc = buildSecretaryReport("registrar-results", { groups: [g] }, all);
  const row = rowsOf(doc, 0, 0)[0];

  assert.match(row[4], /^Scheduled December 20, 2026$/);
  assert.equal(row[5], "");
});

test("Capstone Completion List lists the students who completed and what the others still miss", () => {
  const doc = buildSecretaryReport("completion-list", data, all);
  const completed = rowsOf(doc, 1);

  assert.equal(completed.length, 1);
  assert.equal(completed[0][1], "Cy Third");
  assert.equal(completed[0][6], "Passed with Revisions, December 1, 2026");
  assert.equal(completed[0][7], "GC-2026-0003");
  assert.equal(stat(doc, "Students who completed"), 1);

  const missing = rowsOf(doc, 2);
  assert.deepEqual(missing.map((r) => r[0]).sort(), ["Team Alpha", "Team Beta"], "a closed team is not listed as waiting");
  const beta = missing.find((r) => r[0] === "Team Beta");
  assert.match(beta[3], /Final Defense not passed yet/);
  assert.match(beta[3], /Certificate of Editing\/Originality not issued/);
  assert.match(beta[3], /Final outputs received: 1 of 2/);
});

test("a team needs its certificate and all its final outputs to be complete", () => {
  const noCertificate = { groups: [{ ...done, certificate_no: null }] };
  const partial = { groups: [{ ...done, outputs_received: 1 }] };

  assert.equal(stat(buildSecretaryReport("completion-list", noCertificate, all), "Students who completed"), 0);
  assert.equal(stat(buildSecretaryReport("completion-list", partial, all), "Students who completed"), 0);
});

test("the terms of the filter are newest first, and the term choice narrows every report", () => {
  const old = group({ group_id: 9, group_name: "Team Old", school_year: "2025-2026" });
  const groups = [group({}), old];

  assert.deepEqual(termsOfGroups(groups), ["2026-2027 · 1st Semester", "2025-2026 · 1st Semester"]);
  assert.equal(rowsOf(buildSecretaryReport("team-master", { groups }, { ...all, term: "2025-2026 · 1st Semester" })).length, 1);
});
