import { apiFetch } from "./api";

// The records of students removed from their groups, with the signed letter of the group. Read by the Dean's Secretary and the Dean.
export type ApiRemoval = {
  removal_id: number;
  group_id: number;
  group_name: string;
  course: string | null;
  section: string | null;
  student: string;
  student_number: string | null;
  was_leader: boolean;
  removed_by: string | null;
  exception: boolean;
  reason_category: string | null;
  reason: string | null;
  removed_at: string;
  has_letter: boolean;
  letter_name: string | null;
};

export const fetchRemovals = () => apiFetch<ApiRemoval[]>("/member-removals");
