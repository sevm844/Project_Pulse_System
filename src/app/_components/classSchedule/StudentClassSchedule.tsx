"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  addMySuspension,
  clock12,
  confirmMyTimetable,
  dayLabel,
  fetchMyClassSchedule,
  minutesOf,
  removeSuspension,
  saveMyExtras,
  saveMyTimetable,
  type MyClassSchedule,
  type Slot,
} from "../../_lib/classSchedule";
import { errorMessage } from "../../_lib/groups";
import { formatDateTime } from "../../_lib/requirements";
import PulseLoader from "../PulseLoader";
import SlotEditor from "./SlotEditor";
import SuspensionsPanel from "./SuspensionsPanel";
import WeekGrid from "./WeekGrid";

const sameSlots = (a: Slot[], b: Slot[]) => {
  const key = (list: Slot[]) =>
    JSON.stringify([...list].sort((x, y) => x.weekday - y.weekday || x.start.localeCompare(y.start)).map((s) => [s.weekday, s.start, s.end, s.subject.trim()]));

  return key(a) === key(b);
};

// Why a draft cannot be saved yet, or null.
function problem(slots: Slot[]): string | null {
  for (const slot of slots) {
    if (!slot.subject.trim()) return "Every class needs a subject.";
    if (!slot.start || !slot.end) return "Every class needs a start and an end time.";
    if (minutesOf(slot.end) <= minutesOf(slot.start)) return `${slot.subject.trim()}: a class must end after it starts.`;
    if (minutesOf(slot.start) < 6 * 60 || minutesOf(slot.end) > 22 * 60) return `${slot.subject.trim()}: classes are between 6:00 AM and 10:00 PM.`;
  }

  return null;
}

// The student's side of the Class Schedule tab: the section's weekly timetable. The group LEADER enters it once (it repeats every week), the other leaders of the
// section confirm it, and everyone in the group reads it. A defense is never scheduled over a class, so this is what the Dean schedules around.
export default function StudentClassSchedule() {
  const [data, setData] = useState<MyClassSchedule | null>(null);
  const [draft, setDraft] = useState<Slot[]>([]);
  const [extras, setExtras] = useState<Slot[]>([]);
  const [busy, setBusy] = useState<"save" | "extras" | "confirm" | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const apply = useCallback((next: MyClassSchedule) => {
    setData(next);
    setDraft(next.timetable?.slots ?? []);
    setExtras(next.extras ?? []);
  }, []);

  const load = useCallback(async () => {
    try {
      apply(await fetchMyClassSchedule());
      setError("");
    } catch (err) {
      setError(errorMessage(err, "Your class schedule could not be loaded."));
    }
  }, [apply]);

  useEffect(() => {
    queueMicrotask(() => void load());
  }, [load]);

  const isLeader = data?.is_leader === true;
  const saved = useMemo(() => data?.timetable?.slots ?? [], [data?.timetable?.slots]);
  const dirty = useMemo(() => !sameSlots(draft, saved), [draft, saved]);
  const extrasDirty = useMemo(() => !sameSlots(extras, data?.extras ?? []), [extras, data?.extras]);

  async function run<T>(kind: "save" | "extras" | "confirm", action: () => Promise<T>, message: string) {
    setBusy(kind);
    setError("");
    setNotice("");

    try {
      const next = await action();
      if (next && typeof next === "object" && "group" in (next as object)) apply(next as unknown as MyClassSchedule);
      setNotice(message);
    } catch (err) {
      setError(errorMessage(err, "That did not work. Please try again."));
    }

    setBusy(null);
  }

  if (!data && !error) return <PulseLoader page />;

  if (data && !data.group) {
    return <p className="mx-auto max-w-3xl py-10 text-center text-sm text-[#7b877f]">You are not in a group yet, so there is no class schedule to enter. It appears here once you join a group.</p>;
  }

  const group = data?.group;
  const timetable = data?.timetable;
  const today = new Date().toISOString().slice(0, 10);
  const late = data?.deadline && !timetable && data.deadline < today;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <h3 className="text-base font-semibold text-[#203028]">
          {group ? `${group.label} · ${group.semester}, ${group.school_year}` : "Class schedule"}
        </h3>
        <p className="mt-1 max-w-2xl text-sm leading-6 text-[#59645d]">
          The weekly class schedule of your section. It repeats every week, so it is entered once. The Dean uses it to schedule your defense when you have no class.
          {isLeader ? "" : " Only the group leader can enter or change it."}
        </p>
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

      {data?.deadline && (
        <p className={`text-sm font-semibold ${late ? "text-[#b42318]" : "text-[#4f6f4a]"}`}>
          {timetable ? `The Dean asked for it by ${dayLabel(data.deadline)}.` : late ? `The Dean asked for it by ${dayLabel(data.deadline)}. It is late.` : `The Dean asks for it by ${dayLabel(data.deadline)}.`}
        </p>
      )}

      {timetable ? (
        <div className="rounded-xl border border-[#edf2ec] bg-[#fbfdfb] px-4 py-3 text-xs leading-5 text-[#59645d]">
          Entered by <span className="font-semibold text-[#203028]">{timetable.submitted_by ?? "a leader"}</span>
          {timetable.updated_by && timetable.updated_by !== timetable.submitted_by ? `, last changed by ${timetable.updated_by}` : ""} · {formatDateTime(timetable.updated_at)} ·{" "}
          <span className="font-semibold text-[#203028]">
            confirmed by {timetable.confirmed} of {timetable.leaders} group {timetable.leaders === 1 ? "leader" : "leaders"}
          </span>
          {isLeader && !timetable.confirmed_by_me && (
            <span className="mt-2 flex flex-wrap items-center gap-3">
              <span className="font-semibold text-[#8a5a00]">Please check it. Is it correct for your section?</span>
              <button
                type="button"
                disabled={busy !== null}
                onClick={() => void run("confirm", () => confirmMyTimetable(), "Thank you. You confirmed the class schedule.")}
                className="rounded-lg bg-[#123f2b] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#0f3324] disabled:opacity-60"
              >
                {busy === "confirm" ? "Saving..." : "This is correct"}
              </button>
            </span>
          )}
        </div>
      ) : (
        <p className="rounded-xl border border-dashed border-[#cfe0d3] bg-[#fbfdfb] px-4 py-3 text-sm text-[#59645d]">
          Your section has no class schedule yet.{isLeader ? " Add every class below, then save it." : " Your group leader enters it."}
        </p>
      )}

      <WeekGrid slots={isLeader ? draft : saved} extras={isLeader ? extras : data?.extras ?? []} />

      {isLeader && (
        <div className="rounded-2xl border border-[#dfe8df] bg-white p-4">
          <h4 className="text-sm font-semibold text-[#203028]">{timetable ? "Change the class schedule" : "Enter the class schedule"}</h4>
          <p className="mt-0.5 text-xs text-[#7b877f]">One row for each class in a week. Every group of your section sees the same schedule.</p>

          <div className="mt-3">
            <SlotEditor value={draft} onChange={setDraft} disabled={busy !== null} />
          </div>

          {problem(draft) && dirty && <p className="mt-3 text-xs text-[#b42318]">{problem(draft)}</p>}

          <div className="mt-3 flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={!dirty || draft.length === 0 || problem(draft) !== null || busy !== null}
              onClick={() => void run("save", () => saveMyTimetable(draft), "The class schedule was saved. The other group leaders of your section were asked to confirm it.")}
              className="rounded-lg bg-[#123f2b] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#0f3324] disabled:opacity-50"
            >
              {busy === "save" ? "Saving..." : "Save the class schedule"}
            </button>
            {dirty && (
              <button type="button" disabled={busy !== null} onClick={() => setDraft(saved)} className="text-xs font-semibold text-[#59645d] underline">
                Undo my changes
              </button>
            )}
          </div>
        </div>
      )}

      {isLeader && (
        <details className="rounded-2xl border border-[#dfe8df] bg-white p-4" open={extras.length > 0}>
          <summary className="cursor-pointer text-sm font-semibold text-[#203028]">Classes only our group has (optional)</summary>
          <p className="mt-1 text-xs text-[#7b877f]">For a member with a class that is not in the section&apos;s schedule (for example a retake). The Dean will not schedule your defense over it.</p>
          <div className="mt-3">
            <SlotEditor value={extras} onChange={setExtras} disabled={busy !== null} addLabel="Add a class for our group" />
          </div>
          {problem(extras) && extrasDirty && <p className="mt-3 text-xs text-[#b42318]">{problem(extras)}</p>}
          <button
            type="button"
            disabled={!extrasDirty || problem(extras) !== null || busy !== null}
            onClick={() => void run("extras", () => saveMyExtras(extras), "Your group's own classes were saved.")}
            className="mt-3 rounded-lg bg-[#123f2b] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#0f3324] disabled:opacity-50"
          >
            {busy === "extras" ? "Saving..." : "Save these classes"}
          </button>
        </details>
      )}

      {!isLeader && (data?.extras ?? []).length > 0 && (
        <p className="text-xs text-[#7b877f]">
          Classes only your group has: {(data?.extras ?? []).map((s) => `${s.subject} (${clock12(s.start)} to ${clock12(s.end)})`).join(", ")}.
        </p>
      )}

      <SuspensionsPanel
        items={data?.suspensions ?? []}
        canAdd={isLeader}
        canRemove={(item) => isLeader && !item.everyone}
        onAdd={async (body) => {
          await addMySuspension(body);
          await load();
          setNotice("The day was marked as no class. The Dean was told.");
        }}
        onRemove={async (id) => {
          await removeSuspension(id);
          await load();
        }}
        hint="When classes of your section are suspended, mark that date. The time then counts as free, so a defense can be scheduled. The Dean is told about every mark."
      />
    </div>
  );
}
