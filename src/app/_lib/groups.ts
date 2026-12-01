import { ApiError, apiFetch } from "./api";
import type { ProposalStage } from "../_utils/projectWorkflow";

export type GroupStatus = "Active" | "Pending Closure" | "Closed";

export type ApiGroupMember = {
  member_id: number;
  user_id: number;
  name: string;
  role_in_group: string;
  joined_at: string | null;
  accepted_at: string | null;
};

export type ApiGroup = {
  group_id: number;
  group_code: string;
  group_name: string;
  course: string;
  section: string;
  school_year: string | null;
  semester: string | null;
  // 'Pending Closure' = every member left and the Adviser or Dean still has to confirm closing it.
  group_status: GroupStatus;
  // Why a closed group was closed; null while it is open.
  closed_reason: string | null;
  // When a finished group was put away from the working lists (null = a working group). can_archive: finished, so the adviser or the Dean may put it away.
  archived_at?: string | null;
  can_archive?: boolean;
  created_at: string | null;
  adviser: { user_id: number; name: string } | null;
  // The Capstone and Technical advisers named after the Proposal Defense (null until then).
  // For an adviser: what she may do on THIS group (one list, every group she holds a role on).
  my_access?: { level: "full" | "proposal"; label: string; roles: string[] };
  capstone_adviser?: { user_id: number; name: string } | null;
  technical_adviser?: { user_id: number; name: string } | null;
  proposal_passed?: boolean;
  project: {
    project_id: number;
    project_title: string | null;
    project_description: string | null;
    project_status: string | null;
    proposal_stage: ProposalStage;
    // True once the group left the Title Proposal stage: the adviser can no longer add or remove people (only the Dean, as an exception).
    membership_locked?: boolean;
    chosen_title_id: number | null;
    // The Dean's note when the group was sent back to the adviser; null once the adviser sends it again.
    dean_return: { note: string; returned_by: string | null; returned_at: string | null } | null;
    // The Dean's sign-off; null until the Dean has endorsed the approved titles.
    endorsement: {
      signed_by: string | null;
      signed_at: string | null;
      notes: string | null;
      titles: { title_id: number; proposed_title: string }[];
    } | null;
  } | null;
  members: ApiGroupMember[];
  // Only present on GET /my-group.
  my_membership?: {
    member_id: number;
    role_in_group: string;
    accepted_at: string | null;
  } | null;
};

export type ApiTitleSubmission = {
  title_id: number;
  project_id: number;
  proposed_title: string;
  project_description: string | null;
  technology_stack: string | null;
  // The proposal as written in the text editor (the editor's JSON); null on proposals sent before the editor existed.
  proposal_content: Record<string, unknown> | null;
  title_status: "Pending" | "Approved" | "Needs Revision" | "Rejected";
  submitted_at: string | null;
  // The student who sent it; null on proposals sent before this was recorded.
  submitted_by: { user_id: number; name: string } | null;
  review_remarks: string | null;
  reviewed_by: { user_id: number; name: string } | null;
  reviewed_at: string | null;
};

// One row of GET /dean/projects.
export type ApiDeanProject = {
  project_id: number;
  group_id: number;
  group_name: string;
  course: string;
  section: string;
  school_year: string | null;
  semester: string | null;
  adviser: string | null;
  title: string | null;
  stage: ProposalStage;
  group_status: GroupStatus;
  status: string | null;
  archived_at?: string | null;
  can_archive?: boolean;
};

export const NO_TITLE_YET = "No title chosen yet";
export const NO_ADVISER_YET = "Not assigned";
// Courses, their degree names and their sections are NOT listed here: the one list is on the server (config/academics.php), read through _lib/academics.ts.

// A group is confirmed once every member has accepted the invitation.
export function isGroupConfirmed(group: ApiGroup) {
  return (
    group.members.length > 0 &&
    group.members.every((member) => Boolean(member.accepted_at))
  );
}

// The logged-in student's group, or null when they have not been added to one yet.
// (Older servers answered 404 for that case, so it is still treated as null.)
export async function fetchMyGroup(): Promise<ApiGroup | null> {
  try {
    return await apiFetch<ApiGroup | null>("/my-group");
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) return null;
    throw err;
  }
}

// ---- Module 2 actions. Each returns the updated group.
const post = (path: string, body?: unknown) =>
  apiFetch<ApiGroup>(path, { method: "POST", body: body === undefined ? undefined : JSON.stringify(body) });

// Adviser: Title Proposal -> Client Consultation (the Dean has no step: he signs on paper when the group meets him).
export const startConsultation = (groupId: number) => post(`/groups/${groupId}/start-consultation`);
// Adviser: Client Consultation -> Ready for Proposal Defense, with the one title the group will defend.
export const chooseGroupTitle = (groupId: number, titleId: number) => post(`/groups/${groupId}/choose-title`, { title_id: titleId });

export const REMOVAL_REASONS = ["Shifting courses", "Transferring schools", "Financial hardship", "Other"] as const;
export type RemovalReason = (typeof REMOVAL_REASONS)[number];

export const leaveGroup = (groupId: number, reason: string) =>
  apiFetch<{ message: string }>(`/groups/${groupId}/leave`, { method: "POST", body: JSON.stringify({ reason: reason || undefined }) });

// Removing a student needs the signed letter of the group (a file) and the confirmation that every member, the one removed too, signed it.
export const removeGroupMember = (groupId: number, userId: number, reasonCategory: RemovalReason, reason: string, exception: boolean, letter: File) => {
  const body = new FormData();
  body.append("reason_category", reasonCategory);
  if (reason) body.append("reason", reason);
  body.append("letter", letter);
  body.append("all_signed", "1");

  return apiFetch<ApiGroup>(`/groups/${groupId}/members/${userId}/${exception ? "exception-remove" : "remove"}`, { method: "POST", body });
};

// Adviser or Dean: put a free student into an existing group (for example one who pressed Leave by mistake). `reason` is required after the titles are settled (Dean only).
export const addGroupMember = (groupId: number, userId: number, reason?: string) =>
  post(`/groups/${groupId}/members`, { user_id: userId, reason: reason || undefined });

export const setGroupLeader = (groupId: number, userId: number) =>
  apiFetch<ApiGroup>(`/groups/${groupId}/leader`, { method: "PUT", body: JSON.stringify({ user_id: userId }) });

// Why the Dean closes a group that still has members (the same list the server accepts).
export const CLOSE_REASONS = ["Failed and will retake", "Stopped the project", "Group disbanded", "Other"] as const;
export type CloseReason = (typeof CLOSE_REASONS)[number];

// A group with no members left is confirmed closed by its adviser or the Dean (no reason needed). Only the Dean can close a
// group that still has members, and then a reason is required.
export const closeGroup = (groupId: number, reasonCategory?: CloseReason, reason?: string) =>
  post(`/groups/${groupId}/close`, reasonCategory ? { reason_category: reasonCategory, reason: reason || undefined } : undefined);

// Adviser (her working group) or Dean: put a FINISHED group away from the working lists, or bring it back. Nothing is deleted and the students still see their project.
export const archiveGroup = (groupId: number) => post(`/groups/${groupId}/archive`);
export const restoreGroup = (groupId: number) => post(`/groups/${groupId}/unarchive`);

// Dean only: undo a close. Needs a reason; the students and adviser are told. Defenses cancelled by the close stay cancelled.
export const reopenGroup = (groupId: number, reason: string) => post(`/groups/${groupId}/reopen`, { reason });

export function errorMessage(err: unknown, fallback: string) {
  return err instanceof ApiError ? err.message : fallback;
}

// The letter for interview is a form on the Forms shelf. The adviser only reminds the group to do it.
export function remindGroupAboutLetter(groupId: number) {
  return apiFetch<{ reminded: boolean; students: number }>(`/groups/${groupId}/letter-reminder`, { method: "POST" });
}
