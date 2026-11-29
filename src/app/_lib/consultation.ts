import { apiFetch } from "./api";

// Form F-ACAD-08, "Students' Consultation with Teachers Individual Report". The Dean's Secretary gives a group a form, the students write their
// consultations on it and send it to the adviser who signs, the adviser's signature sends it to the Dean, who notes it as Department Chairperson.
export type ConsultationStatus = "Given" | "With Adviser" | "With Dean" | "Noted" | "Returned";

export type ConsultationRow = {
  row_id: number;
  consult_date: string;
  names: string;
  course_year: string | null;
  matter: string;
  remarks: string | null;
};

export type ConsultationForm = {
  form_id: number;
  project_id: number;
  group_id: number | null;
  group_name: string;
  course: string;
  section: string;
  school_year: string;
  semester: string;
  form_no: number;
  college: string;
  status: ConsultationStatus;
  faculty: string | null;
  faculty_role: string | null;
  given_by: string | null;
  given_at: string | null;
  created_at: string;
  updated_at: string;
  sent_at: string | null;
  adviser_signed: boolean;
  adviser_signed_at: string | null;
  dean_signed: boolean;
  dean_signed_at: string | null;
  dean_name: string | null;
  return_note: string | null;
  returned_by: string | null;
  rows: ConsultationRow[];
  // The signature pictures come only with one form on its own (never in a list).
  adviser_signature?: string | null;
  dean_signature?: string | null;
};

export type MyConsultation = {
  project_id: number;
  group_name: string;
  course: string;
  section: string;
  course_year: string;
  members: { user_id: number; name: string }[];
  signer: { name: string | null; role: string } | null;
  forms: ConsultationForm[];
  max_rows: number;
  can_start_another: boolean;
};

export type ConsultationGroup = {
  group_id: number;
  project_id: number;
  group_name: string;
  course: string;
  section: string;
  forms: number;
  unsent: number;
  adviser: string | null;
};

// The text of one line is kept short so the whole form always fits on one page (the server enforces the same numbers).
export const MATTER_MAX = 200;
export const REMARKS_MAX = 100;

export type ConsultationRowInput = { consult_date: string; member_ids: number[]; matter: string; remarks: string };

export const consultationStatusClass: Record<ConsultationStatus, string> = {
  Given: "text-[#59645d]",
  "With Adviser": "text-[#b7791f]",
  "With Dean": "text-[#b7791f]",
  Noted: "text-[#2f6f3a]",
  Returned: "text-[#b42318]",
};

// Plain words for the status, from the reader's side.
export const consultationStatusLabel = (form: Pick<ConsultationForm, "status">) =>
  ({ Given: "To fill in", "With Adviser": "With adviser", "With Dean": "With the Dean", Noted: "Noted", Returned: "Returned" })[form.status];

export const formTerm = (form: Pick<ConsultationForm, "school_year" | "semester" | "form_no">) => `${form.school_year}, ${form.semester} · Form ${form.form_no}`;

// The student's side
export const fetchMyConsultation = () => apiFetch<MyConsultation>("/my-consultation-forms");
export const startAnotherConsultationForm = () => apiFetch<ConsultationForm>("/my-consultation-forms/extra", { method: "POST" });
export const addConsultationRow = (formId: number, input: ConsultationRowInput) =>
  apiFetch<ConsultationForm>(`/my-consultation-forms/${formId}/rows`, { method: "POST", body: JSON.stringify(input) });
export const updateConsultationRow = (rowId: number, input: ConsultationRowInput) =>
  apiFetch<ConsultationForm>(`/my-consultation-forms/rows/${rowId}`, { method: "PUT", body: JSON.stringify(input) });
export const deleteConsultationRow = (rowId: number) => apiFetch<ConsultationForm>(`/my-consultation-forms/rows/${rowId}`, { method: "DELETE" });
export const sendConsultationForm = (formId: number) => apiFetch<ConsultationForm>(`/my-consultation-forms/${formId}/send`, { method: "POST" });
export const takeBackConsultationForm = (formId: number) => apiFetch<ConsultationForm>(`/my-consultation-forms/${formId}/take-back`, { method: "POST" });

// The Dean's Secretary (and the Dean): giving forms
export const fetchConsultationGroups = (schoolYear: string, semester: string) =>
  apiFetch<ConsultationGroup[]>(`/consultation-forms/groups?school_year=${encodeURIComponent(schoolYear)}&semester=${encodeURIComponent(semester)}`);
export const giveConsultationForms = (projectIds: number[], schoolYear: string, semester: string) =>
  apiFetch<{ given: number; skipped: { project_id: number; reason: string }[] }>("/consultation-forms", {
    method: "POST",
    body: JSON.stringify({ project_ids: projectIds, school_year: schoolYear, semester }),
  });

// Staff
export const fetchConsultationForms = () => apiFetch<ConsultationForm[]>("/consultation-forms");
export const fetchConsultationForm = (formId: number) => apiFetch<ConsultationForm>(`/consultation-forms/${formId}`);
export const signConsultationForm = (formId: number) => apiFetch<ConsultationForm>(`/consultation-forms/${formId}/sign`, { method: "POST" });
export const noteConsultationForm = (formId: number) => apiFetch<ConsultationForm>(`/consultation-forms/${formId}/note`, { method: "POST" });
export const returnConsultationForm = (formId: number, note: string) =>
  apiFetch<ConsultationForm>(`/consultation-forms/${formId}/return`, { method: "POST", body: JSON.stringify({ note }) });
