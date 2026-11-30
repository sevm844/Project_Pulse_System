"use client";

import { sortedByName } from "../../_lib/alphabet";
import PulseLoader from "../PulseLoader";
import { useCallback, useEffect, useMemo, useState } from "react";
import { fetchConsultationGroups, giveConsultationForms, type ConsultationGroup } from "../../_lib/consultation";
import { useAcademics } from "../../_lib/academics";
import { errorMessage } from "../../_lib/groups";
import { academicYearOptions, currentTerm } from "../../_lib/terms";

const SEMESTERS = ["1st Semester", "2nd Semester", "Summer"];

// The Dean's Secretary gives the consultation form to groups: choose the academic year and semester, tick the groups (or a whole section) and press "Give form".
// Each group's students get a notice. A group that still has a form it has not sent is skipped, so nobody gets two blank forms at once.
export default function GiveConsultationForms({ onGiven }: { onGiven: () => void }) {
  const academics = useAcademics();
  const start = currentTerm();
  const [schoolYear, setSchoolYear] = useState(start.school_year ?? academicYearOptions()[0]);
  const [semester, setSemester] = useState(start.semester ?? SEMESTERS[0]);
  const [groups, setGroups] = useState<ConsultationGroup[] | null>(null);
  const [course, setCourse] = useState("All");
  const [section, setSection] = useState("All");
  const [search, setSearch] = useState("");
  const [picked, setPicked] = useState<number[]>([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);

  const load = useCallback(async () => {
    try {
      setGroups(await fetchConsultationGroups(schoolYear, semester));
      setError("");
    } catch (err) {
      setError(errorMessage(err, "Unable to load the groups."));
    }
  }, [schoolYear, semester]);

  useEffect(() => {
    if (open) queueMicrotask(() => void load());
  }, [open, load]);

  const shown = useMemo(() => {
    const needle = search.trim().toLowerCase();

    return sortedByName(groups ?? [], (g) => g.group_name).filter((g) => (course === "All" || g.course === course) && (section === "All" || g.section === section) && (!needle || g.group_name.toLowerCase().includes(needle)));
  }, [groups, course, section, search]);

  // A group with a form it has not sent cannot be given another one.
  const givable = shown.filter((g) => g.unsent === 0);
  const allPicked = givable.length > 0 && givable.every((g) => picked.includes(g.project_id));
  const years = academicYearOptions();
  const yearChoices = years.includes(schoolYear) ? years : [schoolYear, ...years];

  async function give() {
    setBusy(true);
    setError("");
    setNotice("");

    try {
      const result = await giveConsultationForms(picked, schoolYear, semester);
      setNotice(`Form given to ${result.given} group${result.given === 1 ? "" : "s"}.${result.skipped.length ? ` ${result.skipped.length} skipped: ${result.skipped.map((s) => s.reason).join(" ")}` : ""}`);
      setPicked([]);
      await load();
      onGiven();
    } catch (err) {
      setError(errorMessage(err, "Unable to give the form."));
    }

    setBusy(false);
  }

  const select = "h-9 rounded-lg border border-[#dfe8df] bg-white px-2.5 text-sm outline-none focus:border-[#4ac214]";

  return (
    <div className="rounded-xl border border-[#dfe8df] bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-[#203028]">Give the consultation form to groups</p>
          <p className="mt-0.5 text-xs text-[#7b877f]">The students get a notice, fill the form in and send it to their adviser.</p>
        </div>
        <button type="button" onClick={() => setOpen(!open)} className="h-9 rounded-lg border border-[#123f2b] bg-white px-4 text-xs font-semibold text-[#123f2b] hover:bg-[#edf9e9]">
          {open ? "Close" : "Give form"}
        </button>
      </div>

      {open && (
        <div className="mt-4 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <select value={schoolYear} onChange={(event) => setSchoolYear(event.target.value)} aria-label="Academic Year" className={select}>
              {yearChoices.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
            <select value={semester} onChange={(event) => setSemester(event.target.value)} aria-label="Semester" className={select}>
              {SEMESTERS.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
            <select
              value={course}
              onChange={(event) => {
                setCourse(event.target.value);
                setSection("All");
              }}
              aria-label="Course"
              className={select}
            >
              <option value="All">All courses</option>
              {academics.codes.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
            <select value={section} onChange={(event) => setSection(event.target.value)} aria-label="Section" className={select}>
              <option value="All">All sections</option>
              {(course === "All" ? academics.allSections : academics.sectionsOf(course)).map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search a group" aria-label="Search a group" className={`${select} w-48`} />
          </div>

          {!groups && !error && <PulseLoader size={40} />}

          {groups && (
            <>
              <label className="flex items-center gap-2 text-sm font-semibold text-[#203028]">
                <input
                  type="checkbox"
                  checked={allPicked}
                  disabled={givable.length === 0}
                  onChange={(event) => setPicked(event.target.checked ? Array.from(new Set([...picked, ...givable.map((g) => g.project_id)])) : picked.filter((id) => !givable.some((g) => g.project_id === id)))}
                  className="h-4 w-4 accent-[#123f2b]"
                />
                Tick every group shown ({givable.length})
              </label>
              <ul className="max-h-72 divide-y divide-[#edf2ec] overflow-auto rounded-lg border border-[#edf2ec]">
                {shown.length === 0 && <li className="px-4 py-3 text-sm text-[#7b877f]">No group matches.</li>}
                {shown.map((group) => (
                  <li key={group.project_id} className="flex items-center gap-3 px-4 py-2.5 text-sm">
                    <input
                      type="checkbox"
                      aria-label={`Give the form to ${group.group_name}`}
                      checked={picked.includes(group.project_id)}
                      disabled={group.unsent > 0}
                      onChange={(event) => setPicked(event.target.checked ? [...picked, group.project_id] : picked.filter((id) => id !== group.project_id))}
                      className="h-4 w-4 accent-[#123f2b]"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="font-semibold text-[#203028]">{group.group_name}</span>
                      <span className="text-[#7b877f]"> · {group.section}{group.adviser ? ` · ${group.adviser}` : ""}</span>
                    </span>
                    <span className="text-xs text-[#7b877f]">{group.unsent > 0 ? "Has a form to fill in" : group.forms > 0 ? `${group.forms} form${group.forms === 1 ? "" : "s"} this term` : "No form yet"}</span>
                  </li>
                ))}
              </ul>
              <button type="button" disabled={busy || picked.length === 0} onClick={() => void give()} className="h-9 rounded-lg bg-[#123f2b] px-5 text-xs font-semibold text-white hover:bg-[#0f3324] disabled:opacity-40">
                {busy ? "Giving..." : `Give form to ${picked.length} group${picked.length === 1 ? "" : "s"}`}
              </button>
            </>
          )}
        </div>
      )}

      {notice && (
        <p role="status" className="mt-3 text-sm text-[#2f6f3a]">
          {notice}
        </p>
      )}
      {error && (
        <p role="alert" className="mt-3 text-sm text-[#b42318]">
          {error}
        </p>
      )}
    </div>
  );
}
