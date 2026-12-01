"use client";

import { useCallback, useEffect, useState } from "react";
import {
  addDeanSuspension,
  clock12,
  dayLabel,
  fetchClassOverview,
  fetchClassSection,
  minutesOf,
  remindLeaders,
  removeSuspension,
  saveClassSection,
  setClassDeadline,
  type ClassOverview,
  type SectionDetail,
  type SectionRow,
  type Slot,
} from "../../_lib/classSchedule";
import { errorMessage } from "../../_lib/groups";
import { formatDateTime } from "../../_lib/requirements";
import { currentTerm, termLabel } from "../../_lib/terms";
import PulseLoader from "../PulseLoader";
import RowToggle from "../RowToggle";
import SlotEditor from "./SlotEditor";
import SuspensionsPanel from "./SuspensionsPanel";
import WeekGrid from "./WeekGrid";

type TermKey = { school_year: string; semester: string };
const keyOf = (t: TermKey) => `${t.school_year}|${t.semester}`;

function problem(slots: Slot[]): string | null {
  for (const slot of slots) {
    if (!slot.subject.trim()) return "Every class needs a subject.";
    if (!slot.start || !slot.end) return "Every class needs a start and an end time.";
    if (minutesOf(slot.end) <= minutesOf(slot.start)) return `${slot.subject.trim()}: a class must end after it starts.`;
    if (minutesOf(slot.start) < 6 * 60 || minutesOf(slot.end) > 22 * 60) return `${slot.subject.trim()}: classes are between 6:00 AM and 10:00 PM.`;
  }

  return null;
}

// The Class Schedule tab of the Dean (and, read only, of an adviser): every section of a term, whether its timetable is in and confirmed, its weekly grid, the days with
// no class, and the Dean's deadline and reminder. Rows are closed until clicked.
export default function DeanClassSchedule({ role }: { role: "Dean" | "Adviser" }) {
  const canEdit = role === "Dean";
  const [term, setTerm] = useState<TermKey>(() => {
    const now = currentTerm();

    return { school_year: now.school_year ?? "", semester: now.semester ?? "" };
  });
  const [overview, setOverview] = useState<ClassOverview | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [detail, setDetail] = useState<SectionDetail | null>(null);
  const [draft, setDraft] = useState<Slot[]>([]);
  const [saving, setSaving] = useState(false);
  const [dueOn, setDueOn] = useState("");
  const [reminding, setReminding] = useState(false);

  const load = useCallback(
    async (wanted: TermKey) => {
      try {
        const next = await fetchClassOverview(wanted);
        // The term that was asked for has no group: open the newest term that has some.
        if (next.sections.length === 0 && next.terms.length > 0 && !next.terms.some((t) => keyOf(t) === keyOf(wanted))) {
          setTerm(next.terms[0]);
          return;
        }
        setOverview(next);
        setDueOn(next.deadline ?? "");
        setError("");
      } catch (err) {
        setError(errorMessage(err, "The class schedules could not be loaded."));
      }
    },
    [],
  );

  useEffect(() => {
    queueMicrotask(() => void load(term));
  }, [term, load]);

  async function openSection(row: SectionRow) {
    const key = `${row.course}|${row.section}`;

    if (openKey === key) {
      setOpenKey(null);
      return;
    }

    setOpenKey(key);
    setDetail(null);
    setNotice("");

    try {
      const next = await fetchClassSection(row.course, row.section, term);
      setDetail(next);
      setDraft(next.timetable?.slots ?? []);
    } catch (err) {
      setError(errorMessage(err, "This section could not be opened."));
    }
  }

  async function refreshOpen() {
    const row = overview?.sections.find((s) => `${s.course}|${s.section}` === openKey);
    await load(term);

    if (row) {
      const next = await fetchClassSection(row.course, row.section, term);
      setDetail(next);
      setDraft(next.timetable?.slots ?? []);
    }
  }

  async function saveSection() {
    if (!detail) return;
    setSaving(true);
    setError("");
    setNotice("");

    try {
      const next = await saveClassSection(detail.course, detail.section, term, draft);
      setDetail(next);
      setDraft(next.timetable?.slots ?? []);
      await load(term);
      setNotice(`The class schedule of ${detail.label} was saved. The group leaders of that section were told.`);
    } catch (err) {
      setError(errorMessage(err, "The class schedule could not be saved."));
    }

    setSaving(false);
  }

  async function saveDeadline(value: string | null) {
    setError("");
    setNotice("");

    try {
      await setClassDeadline(term, value);
      await load(term);
      setNotice(value ? "The deadline was saved. The leaders of the sections without a class schedule were told." : "The deadline was removed.");
    } catch (err) {
      setError(errorMessage(err, "The deadline could not be saved."));
    }
  }

  async function remind() {
    setReminding(true);
    setError("");
    setNotice("");

    try {
      const result = await remindLeaders(term);
      setNotice(result.reminded > 0 ? `${result.reminded} group ${result.reminded === 1 ? "leader was" : "leaders were"} reminded.` : "Every section already has a class schedule.");
    } catch (err) {
      setError(errorMessage(err, "The reminder could not be sent."));
    }

    setReminding(false);
  }

  if (!overview && !error) return <PulseLoader page />;

  const sections = overview?.sections ?? [];
  const missing = sections.filter((s) => !s.has_timetable).length;
  const terms = overview?.terms.length ? overview.terms : [term];
  const today = new Date().toISOString().slice(0, 10);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <p className="max-w-2xl text-sm leading-6 text-[#7b877f]">
          When each section has class, so a defense is never scheduled over it. A group leader enters the weekly schedule of the section once, and the other leaders confirm it.
          {canEdit ? " A defense over a class is refused when you schedule it." : " You read the sections of your groups."}
        </p>
        <select
          value={keyOf(term)}
          onChange={(event) => {
            const [school_year, semester] = event.target.value.split("|");
            setTerm({ school_year, semester });
            setOpenKey(null);
          }}
          aria-label="School term"
          className="rounded-lg border border-[#dfe8df] bg-white px-3 py-2 text-xs outline-none"
        >
          {terms.map((t) => (
            <option key={keyOf(t)} value={keyOf(t)}>
              {termLabel(t)}
            </option>
          ))}
        </select>
      </div>

      {error && (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700">
          {notice}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-x-6 gap-y-3 rounded-2xl border border-[#dfe8df] bg-[#fbfdfb] px-4 py-3">
        <p className="text-sm text-[#203028]">
          <span className="font-semibold">{sections.length - missing}</span> of <span className="font-semibold">{sections.length}</span> sections have a class schedule
          {missing > 0 ? <span className="text-[#8a5a00]"> · {missing} still missing</span> : ""}
        </p>

        {canEdit ? (
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-2 text-xs font-semibold text-[#59645d]">
              Deadline
              <input type="date" value={dueOn} onChange={(event) => setDueOn(event.target.value)} className="rounded-lg border border-[#dfe8df] bg-white px-2.5 py-1.5 text-xs outline-none focus:border-[#123f2b]" />
            </label>
            <button
              type="button"
              disabled={!dueOn || dueOn === (overview?.deadline ?? "")}
              onClick={() => void saveDeadline(dueOn)}
              className="rounded-lg border border-[#dfe8df] bg-white px-3 py-1.5 text-xs font-semibold text-[#123f2b] transition hover:bg-[#edf9e9] disabled:opacity-50"
            >
              Save the deadline
            </button>
            {overview?.deadline && (
              <button type="button" onClick={() => void saveDeadline(null)} className="text-xs font-semibold text-[#59645d] underline">
                Remove
              </button>
            )}
            <button
              type="button"
              disabled={reminding || missing === 0}
              onClick={() => void remind()}
              className="rounded-lg bg-[#123f2b] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#0f3324] disabled:opacity-50"
            >
              {reminding ? "Sending..." : "Remind the leaders"}
            </button>
          </div>
        ) : (
          overview?.deadline && <p className="ml-auto text-xs font-semibold text-[#59645d]">Deadline: {dayLabel(overview.deadline)}</p>
        )}
      </div>

      {sections.length === 0 ? (
        <p className="py-10 text-center text-sm text-[#9aa59e]">No group in this term yet. The sections appear here once groups are created.</p>
      ) : (
        <ul className="space-y-3">
          {sections.map((row) => {
            const key = `${row.course}|${row.section}`;
            const open = openKey === key;
            const late = overview?.deadline && !row.has_timetable && overview.deadline < today;

            return (
              <li key={key} id={`class-section-${key}`} className="overflow-hidden rounded-xl border border-[#dfe8df] bg-white">
                <button type="button" onClick={() => void openSection(row)} aria-expanded={open} className="group flex w-full items-center gap-4 px-4 py-3.5 text-left transition hover:bg-[#fbfdfb]">
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold text-[#203028]">{row.label}</span>
                    <span className="mt-0.5 block text-xs text-[#7b877f]">
                      {row.groups} {row.groups === 1 ? "group" : "groups"}
                      {row.has_timetable && row.submitted_by ? ` · entered by ${row.submitted_by}` : ""}
                      {row.updated_at ? ` · ${formatDateTime(row.updated_at)}` : ""}
                    </span>
                  </span>
                  <span className="hidden w-40 shrink-0 text-xs text-[#59645d] sm:block">
                    {row.has_timetable ? `${row.slots} classes · confirmed ${row.confirmed} of ${row.leaders}` : ""}
                  </span>
                  <span className={`w-28 shrink-0 text-xs font-semibold ${row.has_timetable ? "text-[#2f6f3a]" : late ? "text-[#b42318]" : "text-[#8a5a00]"}`}>
                    {row.has_timetable ? "Entered" : late ? "Late" : "Not yet"}
                  </span>
                  <RowToggle open={open} />
                </button>

                {open && (
                  <div className="space-y-6 border-t border-[#edf2ec] bg-[#fbfdfb] p-5">
                    {!detail ? (
                      <p className="text-sm text-[#7b877f]">Loading...</p>
                    ) : (
                      <>
                        <div>
                          <WeekGrid slots={canEdit ? draft : detail.timetable?.slots ?? []} />
                          {detail.timetable && (
                            <p className="mt-2 text-xs text-[#7b877f]">
                              Entered by {detail.timetable.submitted_by ?? "a leader"}
                              {detail.timetable.updated_by && detail.timetable.updated_by !== detail.timetable.submitted_by ? `, last changed by ${detail.timetable.updated_by}` : ""} ·{" "}
                              {formatDateTime(detail.timetable.updated_at)} · confirmed by {detail.timetable.confirmed} of {detail.timetable.leaders} group leaders.
                            </p>
                          )}
                        </div>

                        {canEdit && (
                          <div className="rounded-2xl border border-[#dfe8df] bg-white p-4">
                            <h4 className="text-sm font-semibold text-[#203028]">{detail.timetable ? "Correct the class schedule" : "Enter the class schedule yourself"}</h4>
                            <p className="mt-0.5 text-xs text-[#7b877f]">Use this when the leaders have not entered it or it is wrong. The leaders of the section are told, and they confirm it again.</p>
                            <div className="mt-3">
                              <SlotEditor value={draft} onChange={setDraft} disabled={saving} />
                            </div>
                            {problem(draft) && <p className="mt-3 text-xs text-[#b42318]">{problem(draft)}</p>}
                            <button
                              type="button"
                              disabled={saving || draft.length === 0 || problem(draft) !== null || JSON.stringify(draft) === JSON.stringify(detail.timetable?.slots ?? [])}
                              onClick={() => void saveSection()}
                              className="mt-3 rounded-lg bg-[#123f2b] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#0f3324] disabled:opacity-50"
                            >
                              {saving ? "Saving..." : "Save the class schedule"}
                            </button>
                          </div>
                        )}

                        {detail.groups.some((g) => g.extras.length > 0) && (
                          <div>
                            <h4 className="text-sm font-semibold text-[#203028]">Classes only one group has</h4>
                            <ul className="mt-2 space-y-1 text-xs text-[#59645d]">
                              {detail.groups
                                .filter((g) => g.extras.length > 0)
                                .map((g) => (
                                  <li key={g.group_id}>
                                    <span className="font-semibold text-[#203028]">{g.group_name}:</span>{" "}
                                    {g.extras.map((s) => `${s.subject} (${["", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"][s.weekday]} ${clock12(s.start)} to ${clock12(s.end)})`).join(", ")}
                                  </li>
                                ))}
                            </ul>
                          </div>
                        )}

                        <SuspensionsPanel
                          items={detail.suspensions}
                          canAdd={canEdit}
                          canRemove={() => canEdit}
                          heading={`Days with no class: ${detail.label}`}
                          hint="Marks for this section and marks for everyone. Add one when classes of this section are suspended."
                          onAdd={async (body) => {
                            await addDeanSuspension({ scope: "section", course: detail.course, section: detail.section, ...body });
                            await refreshOpen();
                          }}
                          onRemove={async (id) => {
                            await removeSuspension(id);
                            await refreshOpen();
                          }}
                        />
                      </>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <div className="rounded-2xl border border-[#dfe8df] bg-white p-4">
        <SuspensionsPanel
          items={overview?.suspensions ?? []}
          canAdd={canEdit}
          canRemove={() => canEdit}
          heading="Days with no class (all sections)"
          hint={canEdit ? "A date marked here is free for every section, for example when the university suspends classes. To free one section only, open the section above." : "Every mark, for one section or for everyone."}
          onAdd={async (body) => {
            await addDeanSuspension({ scope: "all", ...body });
            await load(term);
            setNotice("The day was marked as no class for everyone. The group leaders were told.");
          }}
          onRemove={async (id) => {
            await removeSuspension(id);
            await load(term);
          }}
        />
      </div>
    </div>
  );
}
