"use client";

import RowToggle from "../../_components/RowToggle";
import Link from "next/link";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import AdviserShell from "../_components/AdviserShell";
import Card from "../_components/Card";
import StatusBadge from "../_components/StatusBadge";
import { HeroCard } from "../../_components/DashboardCard";
import StudentImportDialog from "../../_components/students/StudentImportDialog";
import GroupAdvisers from "../../_components/groups/GroupAdvisers";
import RemoveMemberDialog from "../../_components/groups/RemoveMemberDialog";
import AddMemberDialog from "../../_components/groups/AddMemberDialog";
import { GroupStatusNote, StageBadge } from "../../_components/ProposalStage";
import GroupTimeline from "../../_components/health/GroupTimeline";
import TimelineStrip from "../../_components/health/TimelineStrip";
import { ProgressMini } from "../../_components/progress/ProgressViews";
import { useProgress } from "../../_components/progress/useProgress";
import type { UserProfile } from "../../_lib/types";
import { classLabel, useAcademics } from "../../_lib/academics";
import { apiFetch } from "../../_lib/api";
import { formatDate } from "../../_lib/requirements";
import {
  archiveGroup,
  restoreGroup,
  closeGroup,
  errorMessage,
  isGroupConfirmed,
  NO_TITLE_YET,
  removeGroupMember,
  addGroupMember,
  setGroupLeader,
  type ApiGroup,
  type ApiGroupMember,
  type RemovalReason,
} from "../../_lib/groups";
import CloseX from "../../_components/CloseX";
import { focusId, readFocus, scrollToFocus } from "../../_lib/focus";
import { getStoredUserEmail, getStoredUserName } from "../../_utils/authStorage";
import { academicYearOptions, currentTerm } from "../../_lib/terms";
import { GROUP_SEMESTERS, MAX_GROUP_SIZE, buildSelectedGroupMembers, isSchoolYear } from "../../_utils/studentSelection";

// The search list shows this many students at a time, however many accounts exist.
const PICKER_LIMIT = 6;
import { PHASE_CHOICES, placeOf as phaseOf } from "../../_lib/phase";
import HandedOverGroups from "../../_components/groups/HandedOverGroups";

function generateInternalGroupCode() {
  return `ADV-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
}

export default function AssignedGroupsPage() {
  const academics = useAcademics();
  const [course, setCourse] = useState("All");
  const [section, setSection] = useState("All");
  const [stage, setStage] = useState("All");
  const [groups, setGroups] = useState<ApiGroup[]>([]);
  const [groupsError, setGroupsError] = useState("");
  const [groupsLoaded, setGroupsLoaded] = useState(false);
  const [groupName, setGroupName] = useState("");
  const [schoolYear, setSchoolYear] = useState(() => currentTerm().school_year ?? "");
  // The course and the section of a new group come from the one list; the section choices always belong to the chosen course.
  const [pickedCourse, setCreateCourse] = useState("");
  const [pickedSection, setCreateSection] = useState("");
  const createCourse = pickedCourse || academics.codes[0] || "";
  const createSectionChoices = academics.sectionsOf(createCourse);
  const createSection = createSectionChoices.includes(pickedSection) ? pickedSection : createSectionChoices[0] ?? "";
  const [students, setStudents] = useState<UserProfile[]>([]);
  const [studentsLoading, setStudentsLoading] = useState(false);
  const [studentsError, setStudentsError] = useState("");
  const [studentLoadAttempt, setStudentLoadAttempt] = useState(0);
  const [semester, setSemester] = useState(() => currentTerm().semester ?? "1st Semester");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [leaderUid, setLeaderUid] = useState("");
  const [studentSearch, setStudentSearch] = useState("");
  const [pickerOpen, setPickerOpen] = useState(false);
  const [createMessage, setCreateMessage] = useState("");
  const [createMessageType, setCreateMessageType] = useState<
    "success" | "error" | ""
  >("");
  const [showCreateWizard, setShowCreateWizard] = useState(false);
  const [creating, setCreating] = useState(false);
  const [adviserName] = useState(() => getStoredUserName() || getStoredUserEmail() || "Adviser");
  const [removing, setRemoving] = useState<{ group: ApiGroup; member: ApiGroupMember } | null>(null);
  const [removeError, setRemoveError] = useState("");
  const [adding, setAdding] = useState<ApiGroup | null>(null);
  const [addError, setAddError] = useState("");
  const [actionBusy, setActionBusy] = useState(false);
  const [actionNotice, setActionNotice] = useState("");
  // Finished groups that were put away: shown only when this is ticked.
  const [showArchived, setShowArchived] = useState(false);
  const [invitesOpen, setInvitesOpen] = useState(false);
  const [archivedGroups, setArchivedGroups] = useState<ApiGroup[]>([]);
  const [timelineOpen, setTimelineOpen] = useState<number | null>(null);
  const progressItems = useProgress().items;
  const progressByGroup = useMemo(() => new Map(progressItems.map((item) => [item.group_id, item])), [progressItems]);

  // The backend already leaves out students who are in a group for this academic year + semester.
  const availableStudents = students;
  const activeSchoolYear = isSchoolYear(schoolYear) ? schoolYear : "";
  const selectedMembers = buildSelectedGroupMembers(availableStudents, leaderUid, selectedIds);
  const memberCount = availableStudents.filter((student) => student.uid === leaderUid || selectedIds.includes(student.uid)).length;
  const validMembers = Boolean(selectedMembers) && !studentsLoading && !studentsError;
  const detailsReady = Boolean(groupName.trim() && createCourse && createSection && isSchoolYear(schoolYear) && semester);
  const readySteps = Number(detailsReady) + Number(validMembers);

  function resetMembers() { setSelectedIds([]); setLeaderUid(""); setStudentSearch(""); }

  // Everyone chosen: the leader first, then the members in the order they were added.
  const chosenIds = leaderUid ? [leaderUid, ...selectedIds.filter((uid) => uid !== leaderUid)] : [];
  const chosenStudents = chosenIds.map((uid) => availableStudents.find((student) => student.uid === uid)).filter((student): student is UserProfile => Boolean(student));
  // When the leader changes the rows swap places: each row slides from where it was to where it is now instead of jumping.
  const rowRefs = useRef(new Map<string, HTMLTableRowElement>());
  const rowTops = useRef(new Map<string, number>());
  const orderKey = chosenIds.join(",");

  useLayoutEffect(() => {
    const next = new Map<string, number>();

    rowRefs.current.forEach((row, uid) => {
      const top = row.getBoundingClientRect().top;
      const before = rowTops.current.get(uid);

      next.set(uid, top);
      if (before === undefined || Math.abs(before - top) < 1) return;
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

      row.style.transition = "none";
      row.style.transform = `translateY(${before - top}px)`;
      void row.offsetHeight;
      row.style.transition = "transform 320ms cubic-bezier(0.22, 1, 0.36, 1)";
      row.style.transform = "";
    });
    rowTops.current = next;
  }, [orderKey]);
  const searchWords = studentSearch.trim().toLowerCase();
  const pickable = availableStudents.filter(
    (student) =>
      !chosenIds.includes(student.uid) &&
      (!searchWords || `${student.fullName} ${student.email} ${student.studentNumber ?? ""}`.toLowerCase().includes(searchWords)),
  );

  // The old leader stays in the group as a member.
  function makeLeader(uid: string) {
    setSelectedIds(chosenIds.filter((id) => id !== uid));
    setLeaderUid(uid);
  }

  // Adding the first student makes them the leader; removing the leader hands the role to the next one.
  function toggleStudent(uid: string) {
    if (chosenIds.includes(uid)) {
      const rest = chosenIds.filter((id) => id !== uid);
      setLeaderUid(rest[0] ?? "");
      setSelectedIds(rest.slice(1));
    } else if (chosenIds.length < MAX_GROUP_SIZE) {
      if (!leaderUid) setLeaderUid(uid);
      else setSelectedIds([...selectedIds.filter((id) => id !== leaderUid), uid]);
    }
  }

  // Leader change / closure, then refresh the list. Errors from the server are shown as they are.
  async function groupAction(action: () => Promise<ApiGroup>, message: string) {
    setActionBusy(true);
    setGroupsError("");
    setActionNotice("");

    try {
      await action();
      await loadGroups();
      if (showArchived) setArchivedGroups(await apiFetch<ApiGroup[]>("/groups?archived=1"));
      setActionNotice(message);
    } catch (err) {
      setGroupsError(errorMessage(err, "That did not work. Please try again."));
    }

    setActionBusy(false);
  }

  async function removeMember(category: RemovalReason, details: string, letter: File) {
    if (!removing) return;

    setActionBusy(true);
    setRemoveError("");

    try {
      await removeGroupMember(removing.group.group_id, removing.member.user_id, category, details, false, letter);
      await loadGroups();
      setActionNotice(`${removing.member.name} was removed. The reason and the signed letter were saved for the Dean's Secretary's records.`);
      setRemoving(null);
    } catch (err) {
      setRemoveError(errorMessage(err, "Unable to remove this member."));
    }

    setActionBusy(false);
  }

  async function addMember(userId: number) {
    if (!adding) return;

    setActionBusy(true);
    setAddError("");

    try {
      await addGroupMember(adding.group_id, userId);
      await loadGroups();
      setActionNotice("The student was added. They get an invitation to accept.");
      setAdding(null);
    } catch (err) {
      setAddError(errorMessage(err, "Unable to add this student."));
    }

    setActionBusy(false);
  }

  // A notice may name one group (?group=2): scroll to its card once the list is drawn.
  const focusDone = useRef(false);

  useEffect(() => {
    if (!groupsLoaded || focusDone.current) return;
    focusDone.current = true;

    const wanted = readFocus().group;
    if (wanted && groups.some((item) => item.group_id === wanted)) {
      window.setTimeout(() => {
        setInvitesOpen(true);
        window.setTimeout(() => scrollToFocus(focusId.group(wanted)), 150);
      }, 0);
    }
  }, [groupsLoaded, groups]);

  useEffect(() => {
    if (!showArchived) return;

    let cancelled = false;

    apiFetch<ApiGroup[]>("/groups?archived=1")
      .then((rows) => !cancelled && setArchivedGroups(rows))
      .catch((err) => !cancelled && setGroupsError(errorMessage(err, "Unable to load the archived groups.")));

    return () => {
      cancelled = true;
    };
  }, [showArchived]);

  const loadGroups = useCallback(async () => {
    try {
      setGroups(await apiFetch<ApiGroup[]>("/groups"));
      setGroupsError("");
    } catch (err) {
      setGroupsError(errorMessage(err, "Unable to load your groups."));
    }
    setGroupsLoaded(true);
  }, []);

  useEffect(() => {
    queueMicrotask(() => void loadGroups());
  }, [loadGroups]);

  useEffect(() => {
    if (!showCreateWizard) return;
    let cancelled = false;
    async function loadStudents() {
      if (cancelled) return;
      setStudents([]); setStudentsError(""); setStudentsLoading(true);
      try {
        // Adviser-only endpoint: returns Active students only.
        const params = new URLSearchParams();
        if (activeSchoolYear) {
          params.set("school_year", activeSchoolYear);
          params.set("semester", semester);
        }
        const query = params.toString();
        const available = await apiFetch<
          Array<{ user_id: number; fname: string; lname: string; email: string; student_number?: string | null; course?: string | null; section?: string | null }>
        >(`/students/available${query ? `?${query}` : ""}`);
        const registeredStudents = available.map((student): UserProfile => ({
          uid: String(student.user_id),
          email: student.email,
          fullName: `${student.fname} ${student.lname}`.trim(),
          role: "Student",
          status: "Active",
          createdAt: "",
          course: student.course ?? null,
          section: student.section ?? null,
          studentNumber: student.student_number ?? null,
        }));
        if (!cancelled) setStudents(registeredStudents);
      } catch (err) {
        if (!cancelled) {
          setStudentsError(errorMessage(err, "Unable to load registered students. Check your connection, then retry."));
        }
      } finally {
        if (!cancelled) setStudentsLoading(false);
      }
    }
    queueMicrotask(loadStudents);
    return () => { cancelled = true; };
  }, [showCreateWizard, studentLoadAttempt, activeSchoolYear, semester]);

  const [waitingStudents, setWaitingStudents] = useState<number | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [importedKey, setImportedKey] = useState(0);

  useEffect(() => {
    let cancelled = false;

    apiFetch<unknown[]>("/students/available")
      .then((list) => {
        if (!cancelled) setWaitingStudents(list.length);
      })
      .catch(() => {
        if (!cancelled) setWaitingStudents(null);
      });

    return () => {
      cancelled = true;
    };
  }, [groups.length, importedKey]);

  const confirmedGroups = useMemo(() => groups.filter(isGroupConfirmed), [groups]);

  const filteredGroups = useMemo(() => {
    // A to Z by team name (numbers in order: Team 2 before Team 10).
    return [...confirmedGroups].sort((x, y) => x.group_name.localeCompare(y.group_name, undefined, { numeric: true, sensitivity: "base" })).filter((group) => {
      const matchesCourse = course === "All" || group.course === course;
      const matchesSection = section === "All" || group.section === section;
      const matchesStage = stage === "All" || (group.project ? phaseOf(group.project.proposal_stage, progressByGroup.get(group.group_id)) === stage : false);

      return matchesCourse && matchesSection && matchesStage;
    });
  }, [confirmedGroups, course, progressByGroup, section, stage]);

  async function handleCreateGroup() {
    if (!detailsReady || !validMembers || !selectedMembers) {
      setCreateMessage("Complete the group details and select a group leader. You can add up to 2 more members.");
      setCreateMessageType("error");
      return;
    }

    setCreating(true);
    setCreateMessage("");
    setCreateMessageType("");

    try {
      await apiFetch<ApiGroup>("/groups", {
        method: "POST",
        body: JSON.stringify({
          group_name: groupName.trim(),
          group_code: generateInternalGroupCode(),
          course: createCourse,
          section: createSection,
          school_year: schoolYear,
          semester,
          leader_id: Number(leaderUid),
          member_ids: selectedIds.filter((uid) => uid !== leaderUid).map(Number),
        }),
      });
    } catch (err) {
      setCreateMessage(errorMessage(err, "Unable to create the group."));
      setCreateMessageType("error");
      setCreating(false);
      return;
    }

    await loadGroups();
    setCreateMessage(
      "Invitation created. Track each member's response in Group Invitations below. Student Confirmation completes when all members accept.",
    );
    setCreateMessageType("success");
    setGroupName("");
    setSchoolYear(currentTerm().school_year ?? "");
    resetMembers();
    setCreating(false);
    setShowCreateWizard(false);
  }

  // Only an AppDev adviser forms groups and imports the student list (the user's rule, 2026-11-25). Someone who is ONLY a Capstone or Technical adviser has groups on this page but
  // no AppDev role on any of them, so the banner is hidden; an adviser with no group yet is an AppDev adviser starting out and sees it.
  const canFormGroups = groupsLoaded && (groups.length === 0 || groups.some((group) => group.my_access?.roles.includes("AppDev")));

  return (
    <AdviserShell title="Assigned Groups">
      <div className="space-y-5">
        {/* The first thing on the page: a dark green banner with one big button (the user's choice, 2026-11-24, so an adviser never has to hunt for Create Group). */}
        {canFormGroups && <HeroCard tone="green">
          <div className="flex flex-col gap-6 p-6 sm:p-7 md:flex-row md:items-center md:justify-between">
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#a8e87a]">Title proposal phase</p>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight text-white">Form your next group</h2>

              <ol className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-xs font-semibold text-white/90">
                {["Choose the leader", "Add up to 2 members", "Send the invitation"].map((step, index) => (
                  <li key={step} className="flex items-center gap-2">
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white/15 text-[11px] font-bold text-white">{index + 1}</span>
                    {step}
                  </li>
                ))}
              </ol>

              <p className="mt-3 text-xs text-white/70">A group has 1 to 3 students: the leader plus up to 2 members, chosen from registered student accounts.</p>
            </div>

            <div className="flex shrink-0 flex-col items-start gap-3 md:items-end">
              {waitingStudents !== null && (
                <p className="text-sm font-semibold text-white">
                  {waitingStudents === 0 ? "Every student already has a group" : `${waitingStudents} ${waitingStudents === 1 ? "student is" : "students are"} waiting for a group`}
                </p>
              )}
              <button
                type="button"
                onClick={() => {
                  setCreateMessage("");
                  setCreateMessageType("");
                  setShowCreateWizard(true);
                }}
                className="inline-flex items-center gap-2 rounded-xl bg-white px-7 py-3.5 text-base font-bold text-[#123f2b] shadow-[0_16px_40px_rgba(0,0,0,0.25)] transition hover:bg-[#d7f7d8]"
              >
                <span aria-hidden className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#123f2b] text-white">
                  {/* Drawn, not typed: a "+" letter sits a little low and to one side in its circle. */}
                  <svg viewBox="0 0 12 12" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                    <path d="M6 1.5v9M1.5 6h9" />
                  </svg>
                </span>
                Create Group
              </button>
              <button type="button" onClick={() => setImportOpen(true)} className="text-sm font-semibold text-white/90 underline underline-offset-4 hover:text-white">
                Import the student list
              </button>
            </div>
          </div>

          {createMessage && createMessageType === "success" && (
            <p className="mx-6 mb-6 -mt-1 rounded-lg bg-white/12 px-4 py-3 text-xs font-semibold text-white sm:mx-7">
              {createMessage}
            </p>
          )}
        </HeroCard>}

        {canFormGroups && importOpen && <StudentImportDialog onClose={() => setImportOpen(false)} onChanged={() => setImportedKey((key) => key + 1)} />}
        {/* Filters */}
        <Card className="p-5">
          <div className="grid gap-4 md:grid-cols-3">
            <div>
              <label className="text-xs font-semibold text-[#7b877f]">
                Course
              </label>
              <select
                value={course}
                onChange={(e) => { setCourse(e.target.value); setSection("All"); }}
                className="mt-2 w-full rounded-lg border border-[#dfe8df] bg-white px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-[#d7f7d8]"
              >
                <option>All</option>
                {academics.codes.map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-[#7b877f]">
                Section
              </label>
              <select
                value={section}
                onChange={(e) => setSection(e.target.value)}
                className="mt-2 w-full rounded-lg border border-[#dfe8df] bg-white px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-[#d7f7d8]"
              >
                <option>All</option>
                {(course === "All" ? academics.allSections : academics.sectionsOf(course)).map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-[#7b877f]">
                Stage
              </label>
              <select
                value={stage}
                onChange={(e) => setStage(e.target.value)}
                className="mt-2 w-full rounded-lg border border-[#dfe8df] bg-white px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-[#d7f7d8]"
              >
                <option>All</option>
                {PHASE_CHOICES.map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </select>
            </div>
          </div>
        </Card>

        {/* Groups table */}
        <Card className="overflow-hidden">
          <div className="border-b border-[#edf2ec] p-5">
            <h2 className="text-lg font-semibold text-[#203028]">
              Group List
            </h2>
            <p className="mt-1 text-sm text-[#7b877f]">
              Confirmed groups you advise, filtered by course, section, and stage.
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[960px] text-left text-sm">
              <thead className="border-b border-[#edf2ec] bg-[#fbfdfb] text-xs text-[#7b877f]">
                <tr>
                  <th className="px-5 py-3 font-medium">Course</th>
                  <th className="px-5 py-3 font-medium">Section</th>
                  <th className="px-5 py-3 font-medium">Group</th>
                  <th className="px-5 py-3 font-medium">Project Title</th>
                  <th className="px-5 py-3 font-medium">Stage</th>
                  <th className="px-5 py-3 font-medium">Members</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                  <th className="px-5 py-3 font-medium">Actions</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-[#edf2ec]">
                {filteredGroups.map((group) => (
                  <tr key={group.group_id} className="hover:bg-[#fbfdfb]">
                    <td className="px-5 py-4 font-medium text-[#203028]">
                      {group.course}
                    </td>
                    <td className="px-5 py-4 text-[#59645d]">
                      {group.section}
                    </td>
                    <td className="px-5 py-4 font-semibold text-[#203028]">
                      {group.group_name}
                    </td>
                    <td className="px-5 py-4 text-[#59645d]">
                      {group.project?.project_title || NO_TITLE_YET}
                    </td>
                    <td className="px-5 py-4">
                      {group.project ? <StageBadge stage={phaseOf(group.project.proposal_stage, progressByGroup.get(group.group_id))} /> : "-"}
                    </td>
                    <td className="px-5 py-4 text-[#59645d]">
                      {group.members.length}
                    </td>
                    <td className="px-5 py-4">
                      <StatusBadge status="Active" />
                    </td>
                    <td className="px-5 py-4">
                      {group.my_access && !(group.my_access.roles.includes("AppDev") && group.my_access.level === "full") ? (
                        <span className="text-xs font-semibold text-[#59645d]">{group.my_access.label}</span>
                      ) : (
                      <div className="flex flex-wrap gap-2">
                        <Link
                          href="/adviser/requirements"
                          className="rounded-lg bg-[#123f2b] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0f3324]"
                        >
                          Title Proposals
                        </Link>
                        <Link
                          href="/adviser/messages"
                          className="rounded-lg border border-[#dfe8df] px-3 py-1.5 text-xs font-semibold hover:bg-[#f3f7f1]"
                        >
                          Chat
                        </Link>
                      </div>
                      )}
                    </td>
                  </tr>
                ))}

                {filteredGroups.length === 0 && (
                  <tr>
                    <td
                      colSpan={8}
                      className="px-5 py-8 text-center text-sm text-[#7b877f]"
                    >
                      No confirmed groups found. A group appears here once all its members accept.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>


        {showCreateWizard && createPortal(
          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[#1f2a24]/55 p-2 sm:p-4 backdrop-blur-sm">
            <div className="grid max-h-[calc(100dvh-1rem)] min-h-0 w-full max-w-4xl overflow-hidden rounded-lg bg-white shadow-[0_28px_80px_rgba(31,42,36,0.28)] sm:max-h-[calc(100dvh-2rem)] lg:grid-cols-[210px_minmax(0,1fr)]">
              <aside className="hidden border-r border-[#edf2ec] bg-[#f7fbf6] p-4 lg:flex lg:flex-col lg:justify-between">
                <div>
                  <h2 className="text-base font-semibold text-[#203028]">
                    Group Setup Wizard
                  </h2>
                  <div className="mt-3 h-1.5 rounded-full bg-[#dfe8df]" role="progressbar" aria-label="Invitation setup" aria-valuenow={readySteps} aria-valuemin={0} aria-valuemax={2}>
                    <div className="h-1.5 rounded-full bg-[#123f2b] transition-all" style={{ width: `${readySteps / 2 * 100}%` }} />
                  </div>
                  <p className="mt-2 text-[11px] font-medium text-[#7b877f]">{readySteps}/2 ready to invite</p>
                  <div className="mt-5 space-y-3 text-xs" aria-live="polite">
                    {[["Group Details", detailsReady], ["Student Members", validMembers], ["Student Confirmation", false]].map(([label, complete], index) => (
                      <div key={String(label)} className="flex items-center gap-2">
                        <span className={`flex h-5 w-5 items-center justify-center rounded-full border text-xs ${complete ? "border-[#123f2b] bg-[#123f2b] text-white" : "border-[#b8c4bb] text-[#7b877f]"}`} aria-label={complete ? "Complete" : "Pending"}>{complete ? "✓" : index + 1}</span>
                        <span className="font-semibold text-[#203028]">{label}</span>
                      </div>
                    ))}
                    <p className="text-[11px] leading-5 text-[#7b877f]">All members must accept before Student Confirmation is complete.</p>
                  </div>
                </div>

                <p className="text-[11px] leading-5 text-[#7b877f]">
                  Students accept the invitation in their portal.
                </p>
              </aside>

              <section className="flex min-h-0 min-w-0 flex-col overflow-hidden" role="dialog" aria-modal="true" aria-labelledby="create-group-title">
                <div className="flex shrink-0 items-start justify-between gap-2 border-b border-[#edf2ec] px-4 py-3">
                  <div>
                    <h2 id="create-group-title" className="text-lg font-semibold tracking-tight text-[#203028]">
                      Create Capstone Group
                    </h2>
                    <p className="mt-1 text-xs text-[#7b877f]">
                      Add the students and choose the leader to send group invitations.
                    </p>
                  </div>
                  <CloseX onClick={() => setShowCreateWizard(false)} label="Close create group wizard" />
                </div>

                <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-semibold text-[#59645d]">
                        Team Name
                      </label>
                      <input
                        placeholder="e.g., Project Pulse"
                        value={groupName}
                        onChange={(e) => setGroupName(e.target.value)}
                        className="mt-1 w-full rounded-md border border-[#dfe8df] bg-white h-9 px-2.5 py-1.5 text-xs outline-none focus:border-[#94d29a] focus:ring-2 focus:ring-[#d7f7d8]"
                      />
                    </div>
                    <div>
                      <label htmlFor="academic-year" className="text-xs font-semibold text-[#59645d]">Academic Year</label>
                      <select id="academic-year" value={schoolYear} onChange={(e) => { setSchoolYear(e.target.value); resetMembers(); }} className="mt-1 w-full rounded-md border border-[#dfe8df] bg-white h-9 px-2.5 py-1.5 text-xs outline-none focus:border-[#94d29a] focus:ring-2 focus:ring-[#d7f7d8]">{academicYearOptions().map((item) => <option key={item}>{item}</option>)}</select>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <label className="text-xs font-semibold text-[#59645d]">
                        Course
                      </label>
                      <select
                        value={createCourse}
                        onChange={(e) =>
                          { setCreateCourse(e.target.value); setCreateSection(""); resetMembers(); }
                        }
                        className="mt-1 w-full rounded-md border border-[#dfe8df] bg-white h-9 px-2.5 py-1.5 text-xs outline-none focus:border-[#94d29a] focus:ring-2 focus:ring-[#d7f7d8]"
                      >
                        {academics.codes.map((item) => (
                          <option key={item}>{item}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-[#59645d]">
                        Section
                      </label>
                      <select
                        value={createSection}
                        onChange={(e) => { setCreateSection(e.target.value); resetMembers(); }}
                        className="mt-1 w-full rounded-md border border-[#dfe8df] bg-white h-9 px-2.5 py-1.5 text-xs outline-none focus:border-[#94d29a] focus:ring-2 focus:ring-[#d7f7d8]"
                      >
                        {createSectionChoices.map((item) => (
                          <option key={item}>{item}</option>
                        ))}
                      </select>
                    </div>
                    <div><label htmlFor="semester" className="text-xs font-semibold text-[#59645d]">Semester</label>
                      <select id="semester" value={semester} onChange={(event) => { setSemester(event.target.value); resetMembers(); }} className="mt-1 w-full rounded-md border border-[#dfe8df] bg-white h-9 px-2.5 py-1.5 text-xs outline-none focus:border-[#94d29a] focus:ring-2 focus:ring-[#d7f7d8]">{GROUP_SEMESTERS.map((item) => <option key={item}>{item}</option>)}</select>
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    <p role="status" className="h-4 text-xs text-[#7b877f]">{studentsLoading ? "Loading registered students..." : ""}</p>
                    {studentsError && <div role="alert" className="rounded-lg bg-red-50 p-2 text-xs text-red-800"><p>{studentsError}</p><button type="button" onClick={() => setStudentLoadAttempt((attempt) => attempt + 1)} className="mt-2 underline">Retry loading students</button></div>}
                    {!studentsLoading && !studentsError && availableStudents.length === 0 && <p className="rounded-lg bg-[#f8faf7] p-2 text-xs text-[#7b877f]">No available students. A student appears here after registering; students already in a group for this academic year and semester are excluded.</p>}
                    <div className="relative text-xs font-semibold text-[#59645d]" onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setPickerOpen(false); }}>
                      Add students to the group (1 to {MAX_GROUP_SIZE})
                      <input
                        type="search"
                        value={studentSearch}
                        onChange={(event) => { setStudentSearch(event.target.value); setPickerOpen(true); }}
                        onFocus={() => setPickerOpen(true)}
                        onKeyDown={(event) => { if (event.key === "Escape") setPickerOpen(false); }}
                        disabled={studentsLoading || Boolean(studentsError) || chosenIds.length >= MAX_GROUP_SIZE}
                        placeholder={chosenIds.length >= MAX_GROUP_SIZE ? "The group is full (3 students)" : "Type a name, student number or email"}
                        className="mt-1 w-full rounded-md border border-[#dfe8df] bg-white h-9 px-2.5 py-1.5 text-xs font-normal disabled:bg-gray-50"
                      />
                      {pickerOpen && chosenIds.length < MAX_GROUP_SIZE && (
                        <ul className="picker-list absolute left-0 right-0 top-full z-20 mt-1 max-h-48 overflow-y-auto rounded-md border border-[#dfe8df] bg-white shadow-[0_10px_24px_rgba(31,42,36,0.12)]">
                          {pickable.length === 0 && <li className="px-3 py-2 font-normal text-[#7b877f]">No student matches.</li>}
                          {pickable.slice(0, PICKER_LIMIT).map((student) => (
                            <li key={student.uid}>
                              <button type="button" onClick={() => { toggleStudent(student.uid); setStudentSearch(""); setPickerOpen(false); }} className="block w-full px-3 py-2 text-left font-normal text-[#203028] hover:bg-[#f2f8f3]">
                                {student.fullName} <span className="text-[#7b877f]">/ {student.email}{student.course ? ` · ${classLabel(student.course, student.section)}` : ""}</span>
                              </button>
                            </li>
                          ))}
                          {pickable.length > PICKER_LIMIT && <li className="px-3 py-2 font-normal text-[#7b877f]">{pickable.length - PICKER_LIMIT} more. Type more letters to narrow the list.</li>}
                        </ul>
                      )}
                    </div>
                    {chosenStudents.length > 0 && (
                      <table className="w-full text-left text-xs">
                        <thead className="text-[#7b877f]">
                          <tr><th className="py-1 font-semibold">Name</th><th className="py-1 font-semibold">Role</th><th className="py-1" /></tr>
                        </thead>
                        <tbody>
                          {chosenStudents.map((student) => (
                            <tr
                              key={student.uid}
                              ref={(node) => { if (node) rowRefs.current.set(student.uid, node); else rowRefs.current.delete(student.uid); }}
                              className="relative border-t border-[#edf2ec] bg-white"
                            >
                              <td className="py-1.5 pr-2 text-[#203028]">{student.fullName}</td>
                              <td className={`py-1.5 pr-2 ${student.uid === leaderUid ? "font-semibold text-[#123f2b]" : "text-[#59645d]"}`}>{student.uid === leaderUid ? "Leader" : "Member"}</td>
                              <td className="py-1.5 text-right">
                                {student.uid !== leaderUid && (
                                  <button type="button" onClick={() => makeLeader(student.uid)} title="Make leader" aria-label={`Make ${student.fullName} the leader`} className="mr-1 inline-flex h-8 w-8 items-center justify-center rounded-md text-[#2f6b3c] transition-colors hover:bg-[#eaf6ea]">
                                    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9L12 3z" /></svg>
                                  </button>
                                )}
                                <button type="button" onClick={() => toggleStudent(student.uid)} title="Remove" aria-label={`Remove ${student.fullName}`} className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[#9b3b3b] transition-colors hover:bg-[#fbeaea]">
                                  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14M10 11v6M14 11v6" /></svg>
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                    <p className="text-xs text-[#7b877f]">Search and add the students of the group. The first one added is the leader; use the star to change it. A group of 1, 2 or 3 is fine. Students who already have a group this academic year and semester are hidden.</p>
                  </div>

                  <div className="grid grid-cols-2 gap-2 rounded-lg border border-[#edf2ec] bg-[#fbfdfb] p-2.5">
                    <div>
                      <p className="text-[10px] font-semibold text-[#7b877f]">
                        Adviser
                      </p>
                      <p className="mt-0.5 truncate text-xs font-semibold text-[#203028]">
                        {adviserName}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] font-semibold text-[#7b877f]">
                        Students Added
                      </p>
                      <p className="mt-0.5 truncate text-xs font-semibold text-[#203028]">
                        {memberCount}
                      </p>
                    </div>
                  </div>

                  {createMessage && createMessageType === "error" && (
                    <p className="rounded-lg border border-[#f4d1d1] bg-[#fff7f7] px-4 py-3 text-xs font-semibold text-[#b42318]">
                      {createMessage}
                    </p>
                  )}
                </div>

                <div className="flex shrink-0 items-center justify-end gap-2 border-t border-[#edf2ec] px-4 py-3">
                  <button
                    type="button"
                    onClick={() => setShowCreateWizard(false)}
                    className="rounded-lg border border-[#dfe8df] px-3 py-2 text-xs font-semibold text-[#59645d] transition hover:bg-[#f3f7f1]"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleCreateGroup}
                    disabled={creating || !detailsReady || !validMembers}
                    className="rounded-lg bg-[#07845f] px-3 py-2 text-xs font-semibold text-white shadow-[0_14px_34px_rgba(7,132,95,0.2)] transition hover:bg-[#066f50] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {creating ? "Creating..." : "Create Invitation"}
                  </button>
                </div>
              </section>
            </div>
          </div>,
          document.body,
        )}

        <Card className="p-5">
          <button type="button" onClick={() => setInvitesOpen((open) => !open)} aria-expanded={invitesOpen} className="group flex w-full items-center justify-between gap-3 text-left">
            <span>
              <span className="block text-lg font-semibold text-[#203028]">Group Invitations</span>
              <span className="mt-1 block text-sm text-[#7b877f]">{groups.filter((group) => !isGroupConfirmed(group)).length} waiting for students to accept · {groups.length} in all</span>
            </span>
            <RowToggle open={invitesOpen} />
          </button>
          {invitesOpen && <>
          <div className="mt-3 flex justify-end">
            <label className="flex items-center gap-2 text-xs font-semibold text-[#59645d]">
              <input type="checkbox" checked={showArchived} onChange={(event) => setShowArchived(event.target.checked)} className="h-4 w-4 accent-[#123f2b]" />
              Show archived groups
            </label>
          </div>
          {groupsError && <p role="alert" className="mt-3 text-sm text-[#b42318]">{groupsError}</p>}
          {actionNotice && <p role="status" className="mt-3 text-sm text-[#4f8f58]">{actionNotice}</p>}
          <div className="mt-4 space-y-4">
            {groups.length === 0 && !groupsError && <p className="text-sm text-[#7b877f]">No invitations yet. Create a group to invite its members.</p>}
            {[...groups].sort((x, y) => x.group_name.localeCompare(y.group_name, undefined, { numeric: true, sensitivity: "base" })).map((group) => {
              const confirmed = isGroupConfirmed(group);
              const accepted = group.members.filter((member) => member.accepted_at).length;
              const access = group.my_access;
              // She manages (adds, removes, closes, names advisers) only the groups where she is the working AppDev adviser; every other group is read only for her.
              const canManage = !access || (access.roles.includes("AppDev") && access.level === "full");
              return <div id={focusId.group(group.group_id)} key={group.group_id} className="rounded-xl border border-[#dfe8df] p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div><h3 className="inline-block rounded-lg border border-[#cfe0d3] bg-[#eef6ef] px-3 py-1.5 font-semibold text-[#123f2b]">{group.group_name}<GroupStatusNote status={group.group_status} /></h3><p className="mt-2 text-xs text-[#7b877f]">{classLabel(group.course, group.section)} · {group.school_year || "Academic year not recorded"} / {group.semester || "Semester not recorded"}</p>{group.project && <div className="mt-2"><StageBadge stage={phaseOf(group.project.proposal_stage, progressByGroup.get(group.group_id))} /></div>}{progressByGroup.get(group.group_id) && <div className="mt-2"><ProgressMini progress={progressByGroup.get(group.group_id)!} /></div>}</div>
                  <span className={`text-xs font-semibold ${confirmed ?"text-[#123f2b]" : " text-amber-800"}`}>{confirmed ? "✓ Student Confirmation complete" : "Student Confirmation pending"} · {accepted}/{group.members.length} accepted</span>
                </div>
                {access && (
                  <p className={`mt-3 text-xs font-semibold ${access.level === "proposal" ? "text-[#7b877f]" : "text-[#2f6b3c]"}`}>
                    Your role: {access.label}
                    {access.level === "proposal" && <span className="block font-normal">This group moved on to its Capstone and Technical advisers. It stays here as your record: you can read its Proposal stage, not act on it.</span>}
                    {access.level === "full" && !canManage && (
                      <span className="block font-normal">You read everything about this group and write your comments on its manuscript (<Link href="/adviser/manuscripts" className="underline">Manuscripts</Link>). The decisions stay with the Dean.</span>
                    )}
                  </p>
                )}
                <p className="mt-3 text-xs font-medium text-[#4f8f58]">✓ Group Details · ✓ Student Members · {confirmed ? "✓ Student Confirmation" : "Student Confirmation pending"}</p>
                {canManage && group.can_archive && (
                  <button
                    type="button"
                    disabled={actionBusy}
                    onClick={() => {
                      if (window.confirm(`Archive ${group.group_name}? It is finished. It leaves your working lists (nothing is deleted, the students still see their project) and you can bring it back from "Show archived groups".`)) {
                        void groupAction(() => archiveGroup(group.group_id), `${group.group_name} was archived.`);
                      }
                    }}
                    className="mt-3 mr-3 inline-flex items-center rounded-lg border border-[#cfe0d3] bg-white px-3.5 py-2 text-xs font-semibold text-[#123f2b] shadow-sm transition hover:border-[#123f2b] hover:bg-[#e8f1ea] disabled:opacity-60"
                  >
                    Archive this group
                  </button>
                )}
                {access?.level !== "proposal" && <button
                  type="button"
                  onClick={() => setTimelineOpen(timelineOpen === group.group_id ? null : group.group_id)}
                  aria-expanded={timelineOpen === group.group_id}
                  className="mt-3 inline-flex items-center gap-2 rounded-lg border border-[#cfe0d3] bg-white px-3.5 py-2 text-xs font-semibold text-[#123f2b] shadow-sm transition hover:border-[#123f2b] hover:bg-[#e8f1ea]"
                >
                  {timelineOpen === group.group_id ? "Hide capstone timeline" : "Show capstone timeline"}
                  <svg aria-hidden="true" viewBox="0 0 12 12" className={`h-3 w-3 transition-transform ${timelineOpen === group.group_id ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M2.5 4.5 6 8l3.5-3.5" /></svg>
                </button>}
                {timelineOpen === group.group_id && (
                  <div className="mt-3 rounded-xl bg-[#fbfdfb] p-4">
                    <TimelineStrip groupId={group.group_id} title="Capstone timeline" />
                    <div className="mt-5"><GroupTimeline groupId={group.group_id} /></div>
                  </div>
                )}

                <ul className="mt-3 divide-y divide-[#edf2ec]">
                  {group.members.map((member) => <li key={member.member_id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm"><span>{member.name} <span className="text-xs text-[#7b877f]">({member.role_in_group})</span></span><span className="flex flex-wrap items-center gap-2"><span className={member.accepted_at ? "text-[#4f8f58]" : "text-amber-700"}>{member.accepted_at ? "Accepted" : "Pending acceptance"}</span>{canManage && group.group_status === "Active" && member.role_in_group !== "Leader" && <button type="button" disabled={actionBusy} onClick={() => void groupAction(() => setGroupLeader(group.group_id, member.user_id), `${member.name} is now the leader of ${group.group_name}.`)} className="rounded-full border border-[#dfe8df] px-3 py-1 text-[11px] font-semibold hover:bg-[#edf9e9] disabled:opacity-60">Make leader</button>}{canManage && group.group_status === "Active" && !group.project?.endorsement && <button type="button" disabled={actionBusy} onClick={() => { setRemoveError(""); setRemoving({ group, member }); }} className="rounded-full border border-red-200 px-3 py-1 text-[11px] font-semibold text-red-600 hover:bg-red-50 disabled:opacity-60">Remove</button>}</span></li>)}
                  {group.members.length === 0 && <li className="py-2 text-sm text-[#7b877f]">No members left.</li>}
                </ul>
                {canManage && group.group_status !== "Closed" && !group.project?.membership_locked && group.members.length < 3 && (
                  <button type="button" disabled={actionBusy} onClick={() => { setAddError(""); setAdding(group); }} className="mt-2 rounded-full border border-[#dfe8df] px-3 py-1 text-[11px] font-semibold hover:bg-[#edf9e9] disabled:opacity-60">Add a student</button>
                )}
                <GroupAdvisers group={group} canAssign={canManage && group.group_status === "Active"} onChanged={() => { void loadGroups(); }} />
                {group.project && group.project.proposal_stage !== "Title Proposal" && group.group_status === "Active" && <p className="mt-2 text-[11px] text-[#7b877f]">Membership is locked once the titles are settled. Only the Dean&apos;s office can make an exception.</p>}
                {canManage && group.group_status === "Pending Closure" && <div className="mt-3 flex flex-wrap items-center gap-3"><p className="text-xs text-amber-700">Every member left. Confirm to close this group; its history is kept.</p><button type="button" disabled={actionBusy} onClick={() => void groupAction(() => closeGroup(group.group_id), `${group.group_name} was closed. Its history is kept.`)} className="rounded-full bg-[#123f2b] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#0f3324] disabled:opacity-60">Confirm closure</button></div>}
              </div>;
            })}
          </div>
          {showArchived && (
            <div className="mt-6 border-t border-[#edf2ec] pt-5">
              <h3 className="text-base font-semibold text-[#203028]">Archived groups</h3>
              <p className="mt-1 text-xs text-[#7b877f]">Finished groups that were put away. Nothing was deleted, and the students still see their project.</p>
              {archivedGroups.length === 0 ? (
                <p className="mt-3 text-sm text-[#7b877f]">No archived groups.</p>
              ) : (
                <ul className="mt-3 divide-y divide-[#edf2ec] rounded-xl border border-[#dfe8df]">
                  {archivedGroups.map((group) => {
                    const access = group.my_access;
                    const canRestore = !access || (access.roles.includes("AppDev") && access.level === "full");

                    return (
                      <li key={group.group_id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[#203028]">{group.group_name}</p>
                          <p className="mt-0.5 text-xs text-[#7b877f]">
                            {classLabel(group.course, group.section)} · {group.school_year || "Academic year not recorded"} / {group.semester || "Semester not recorded"} · Archived {group.archived_at ? formatDate(group.archived_at) : ""}
                          </p>
                        </div>
                        {canRestore && (
                          <button
                            type="button"
                            disabled={actionBusy}
                            onClick={() => void groupAction(() => restoreGroup(group.group_id), `${group.group_name} is back in your working list.`)}
                            className="rounded-lg border border-[#cfe0d3] bg-white px-3.5 py-2 text-xs font-semibold text-[#123f2b] transition hover:border-[#123f2b] hover:bg-[#e8f1ea] disabled:opacity-60"
                          >
                            Restore
                          </button>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}
          </>}
        </Card>

        <HandedOverGroups />
      </div>

      {removing && (
        <RemoveMemberDialog
          memberName={removing.member.name}
          groupName={removing.group.group_name}
          busy={actionBusy}
          error={removeError}
          onCancel={() => setRemoving(null)}
          onSubmit={(category, details, letter) => void removeMember(category, details, letter)}
        />
      )}
      {adding && (
        <AddMemberDialog
          groupName={adding.group_name}
          busy={actionBusy}
          error={addError}
          onCancel={() => setAdding(null)}
          onSubmit={(userId) => void addMember(userId)}
        />
      )}
    </AdviserShell>
  );
}
