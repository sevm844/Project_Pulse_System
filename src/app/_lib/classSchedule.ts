import { apiFetch } from "./api";

// Class schedules (the "Class Schedule" tab of the Defense pages): a section has ONE weekly timetable per term, entered by a group leader and confirmed by the other
// leaders; a defense is never scheduled over a class. A "no class" mark frees one date.

export type Slot = { weekday: number; start: string; end: string; subject: string };

export type Suspension = {
  suspension_id: number;
  date: string;
  start: string | null;
  end: string | null;
  for: string;
  everyone: boolean;
  reason: string | null;
  by: string | null;
};

export type Timetable = {
  timetable_id: number;
  slots: Slot[];
  submitted_by: string | null;
  updated_by: string | null;
  updated_at: string;
  leaders: number;
  confirmed: number;
  confirmed_by_me: boolean;
};

export type MyClassSchedule = {
  group: { group_id: number; group_name: string; course: string; section: string; label: string; school_year: string; semester: string } | null;
  is_leader?: boolean;
  timetable?: Timetable | null;
  extras?: Slot[];
  suspensions?: Suspension[];
  deadline?: string | null;
};

export type SectionRow = {
  course: string;
  section: string;
  label: string;
  groups: number;
  leaders: number;
  has_timetable: boolean;
  slots: number;
  submitted_by: string | null;
  updated_at: string | null;
  confirmed: number;
};

export type ClassOverview = {
  terms: { school_year: string; semester: string }[];
  sections: SectionRow[];
  deadline: string | null;
  suspensions: Suspension[];
};

export type SectionDetail = {
  course: string;
  section: string;
  label: string;
  school_year: string;
  semester: string;
  timetable: Timetable | null;
  groups: { group_id: number; group_name: string; extras: Slot[] }[];
  suspensions: Suspension[];
};

export type ClassBusy = Record<string, { label: string; has_timetable: boolean; weekly: Slot[]; suspensions: { date: string; start: string | null; end: string | null }[] }>;

export const WEEKDAYS = ["", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
export const SHORT_DAYS = ["", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export const minutesOf = (time: string) => {
  const [h, m] = time.split(":").map(Number);

  return h * 60 + m;
};

// "13:00" -> "1:00 PM"
export function clock12(time: string) {
  const m = minutesOf(time);
  const hour = Math.floor(m / 60);

  return `${hour % 12 || 12}:${String(m % 60).padStart(2, "0")} ${hour >= 12 ? "PM" : "AM"}`;
}

export const dayLabel = (date: string) =>
  new Date(`${date}T00:00:00`).toLocaleDateString("en-US", { weekday: "short", month: "long", day: "numeric", year: "numeric" });

const term = (t: { school_year: string; semester: string }) => `school_year=${encodeURIComponent(t.school_year)}&semester=${encodeURIComponent(t.semester)}`;

// ---- the student (leader) side
export const fetchMyClassSchedule = () => apiFetch<MyClassSchedule>("/class-schedule/mine", { cache: "no-store" });
export const saveMyTimetable = (slots: Slot[]) => apiFetch<MyClassSchedule>("/class-schedule/mine/timetable", { method: "PUT", body: JSON.stringify({ slots }) });
export const confirmMyTimetable = () => apiFetch<MyClassSchedule>("/class-schedule/mine/confirm", { method: "POST" });
export const saveMyExtras = (extras: Slot[]) => apiFetch<MyClassSchedule>("/class-schedule/mine/extras", { method: "PUT", body: JSON.stringify({ extras }) });
export const addMySuspension = (body: { date: string; start?: string; end?: string; reason?: string }) =>
  apiFetch<{ suspension_id: number }>("/class-schedule/mine/suspensions", { method: "POST", body: JSON.stringify(body) });

// ---- the Dean (and the adviser, read only)
export const fetchClassOverview = (t: { school_year: string; semester: string }) => apiFetch<ClassOverview>(`/class-schedule/overview?${term(t)}`, { cache: "no-store" });
export const fetchClassSection = (course: string, section: string, t: { school_year: string; semester: string }) =>
  apiFetch<SectionDetail>(`/class-schedule/section?course=${encodeURIComponent(course)}&section=${encodeURIComponent(section)}&${term(t)}`, { cache: "no-store" });
export const saveClassSection = (course: string, section: string, t: { school_year: string; semester: string }, slots: Slot[]) =>
  apiFetch<SectionDetail>("/class-schedule/section", { method: "PUT", body: JSON.stringify({ course, section, ...t, slots }) });
export const addDeanSuspension = (body: { scope: "all" | "section"; course?: string; section?: string; date: string; start?: string; end?: string; reason?: string }) =>
  apiFetch<{ suspension_id: number }>("/class-schedule/suspensions", { method: "POST", body: JSON.stringify(body) });
export const removeSuspension = (id: number) => apiFetch<{ deleted: boolean }>(`/class-schedule/suspensions/${id}`, { method: "DELETE" });
export const setClassDeadline = (t: { school_year: string; semester: string }, dueOn: string | null) =>
  apiFetch<{ deadline: string | null }>("/class-schedule/deadline", { method: "PUT", body: JSON.stringify({ ...t, due_on: dueOn }) });
export const remindLeaders = (t: { school_year: string; semester: string }) => apiFetch<{ reminded: number }>("/class-schedule/remind", { method: "POST", body: JSON.stringify(t) });

// ---- what the defense schedule sheet needs (every group's classes), keyed by project id
export const fetchClassBusy = () => apiFetch<ClassBusy>("/class-schedule/busy", { cache: "no-store" });
