"use client";

import Link from "next/link";
import { classLabel } from "../../_lib/academics";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import StudentShell from "../_components/StudentShell";
import Card from "../_components/Card";
import RemoveMemberDialog from "../../_components/groups/RemoveMemberDialog";
import { getStoredUserUid } from "../../_utils/authStorage";
import CertificateList from "../../_components/certificates/CertificateList";
import DescriptionText from "../../_components/groups/DescriptionText";
import GroupAdvisers from "../../_components/groups/GroupAdvisers";
import MonitoringForm from "../../_components/groups/MonitoringForm";
import GroupTimeline from "../../_components/health/GroupTimeline";
import { ProgressTracker } from "../../_components/progress/ProgressViews";
import { useProgress } from "../../_components/progress/useProgress";
import {
  errorMessage,
  fetchMyGroup,
  leaveGroup,
  NO_TITLE_YET,
  removeGroupMember,
  type ApiGroup,
  type ApiGroupMember,
  type RemovalReason,
} from "../../_lib/groups";

type ProjectTab = "overview" | "timeline" | "team" | "monitoring";

const tabs: Array<[ProjectTab, string]> = [
  ["overview", "Overview"],
  ["timeline", "Timeline"],
  ["team", "Team"],
  ["monitoring", "Capstone Monitoring Form"],
];

const inputClass =
  "w-full rounded-xl border border-[#dfe8df] px-3 py-2.5 text-sm font-normal outline-none focus:ring-2 focus:ring-[#d7f7d8]";

export default function ProjectPage() {
  const router = useRouter();
  const [leaving, setLeaving] = useState(false);
  const [leaveReason, setLeaveReason] = useState("");
  const [tab, setTab] = useState<ProjectTab>("overview");
  const [group, setGroup] = useState<ApiGroup | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const progress = useProgress().items[0];
  // The leader of the group may remove a member, with the signed letter of the group.
  const [removing, setRemoving] = useState<ApiGroupMember | null>(null);
  const [removeError, setRemoveError] = useState("");
  const [notice, setNotice] = useState("");

  // A link such as /student/project?tab=timeline opens that tab (the dashboard's "See the full timeline").
  useEffect(() => {
    const wanted = new URLSearchParams(window.location.search).get("tab");
    if (wanted === "overview" || wanted === "timeline" || wanted === "team") queueMicrotask(() => setTab(wanted));
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const myGroup = await fetchMyGroup();
        if (cancelled) return;

        setGroup(myGroup);
      } catch (err) {
        if (!cancelled) setError(errorMessage(err, "Unable to load your project."));
      }

      if (!cancelled) setLoading(false);
    }

    void load();

    return () => {
      cancelled = true;
    };
  }, []);

  async function removeMember(category: RemovalReason, details: string, letter: File) {
    if (!group || !removing) return;

    setSaving(true);
    setRemoveError("");

    try {
      setGroup(await removeGroupMember(group.group_id, removing.user_id, category, details, false, letter));
      setNotice(`${removing.name} was removed from the group. The signed letter was sent to the Dean's Secretary's records.`);
      setRemoving(null);
    } catch (err) {
      setRemoveError(errorMessage(err, "Unable to remove this member."));
    }

    setSaving(false);
  }

  async function leave() {
    if (!group) return;

    setSaving(true);
    setError("");

    try {
      await leaveGroup(group.group_id, leaveReason.trim());
      router.replace("/student");
    } catch (err) {
      setError(errorMessage(err, "Unable to leave the group."));
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <StudentShell title="My Project">
        <p className="text-sm text-[#7b877f]">Loading your project...</p>
      </StudentShell>
    );
  }

  if (!group) {
    return (
      <StudentShell title="My Project">
        <Card className="p-6">
          <p className="text-sm text-[#59645d]">
            {error || "You have not been added to a capstone group yet."}
          </p>
          <Link
            href="/student/setup"
            className="mt-4 inline-block text-xs font-semibold text-[#4f8f58] hover:underline"
          >
            Go to group setup
          </Link>
        </Card>
      </StudentShell>
    );
  }

  const approvedTitle = group.project?.project_title || null;
  const stage = group.project?.proposal_stage ?? "Title Proposal";
  const settled = stage !== "Title Proposal";
  // The three proposal stages end at "Ready for Proposal Defense". After that the group is followed through the defenses (the same tracker as the dashboard), so a group that already
  // passed its defenses must not still read "Ready for Proposal Defense".
  const pastProposal = stage === "Ready for Proposal Defense" && Boolean(progress);
  const stageText = pastProposal && progress ? progress.current_phase === "Completed" ? "Every phase is complete" : progress.current_phase : stage;
  // Every group sees the same full tracker from the start (the proposal stage is written inside its first phase).

  const myId = Number(getStoredUserUid());
  const amLeader = group.members.some((member) => member.user_id === myId && member.role_in_group === "Leader");

  return (
    <StudentShell title="My Project">
      <div className="space-y-5">
        <Card className="p-5">
          <h2
            className={`text-xl font-semibold ${
              approvedTitle ? "text-[#203028]" : "text-[#7b877f]"
            }`}
          >
            {approvedTitle || NO_TITLE_YET}
          </h2>

          <p className="mt-1 text-sm text-[#7b877f]">
            {group.group_name} • {classLabel(group.course, group.section)}
          </p>

          <div className="mt-5 flex flex-wrap gap-2">
            {tabs.filter(([id]) => id !== "monitoring" || group.proposal_passed).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`rounded-lg px-4 py-2 text-xs font-semibold transition ${
                  tab === id
                    ? "bg-[#123f2b] text-white"
                    : "border border-[#dfe8df] bg-white text-[#59645d] hover:bg-[#f3f7f1]"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </Card>

        {tab === "overview" && (
          <Card className="p-5">
            <h3 className="text-lg font-semibold text-[#203028]">Overview</h3>

            <div className="mt-4">
              {progress ? <ProgressTracker progress={progress} /> : <p className="text-sm text-[#7b877f]">Loading your progress...</p>}
            </div>

            {group.project?.project_description ? (
              <DescriptionText text={group.project.project_description} className="mt-4 text-sm leading-7 text-[#59645d]" />
            ) : (
              <p className="mt-4 text-sm leading-7 text-[#59645d]">
                {approvedTitle
                  ? "No description was added to the chosen title."
                  : "Your project description will appear here once you choose the title you will defend."}
              </p>
            )}

            <div className="mt-6 grid gap-4 md:grid-cols-2">
              {[
                ["Team Name", group.group_name],
                ["Adviser", group.adviser?.name || "Not assigned"],
                ["Stage", stageText],
                [
                  "Academic Year / Semester",
                  [group.school_year, group.semester].filter(Boolean).join(" / ") || "-",
                ],
              ].map(([label, value]) => (
                <div key={label} className="rounded-xl bg-[#f8faf7] p-4">
                  <p className="text-xs text-[#7b877f]">{label}</p>
                  <p className="mt-2 text-sm font-semibold text-[#203028]">
                    {value}
                  </p>
                </div>
              ))}
            </div>

            <GroupAdvisers group={group} />

            {group.project && (
              <div className="mt-6">
                <CertificateList projectId={group.project.project_id} heading="Certificate of Editing/Originality" hideWhenEmpty />
              </div>
            )}
          </Card>
        )}

        {tab === "monitoring" && group.project && (
          <Card className="p-5">
            <h3 className="text-lg font-semibold text-[#203028]">Capstone Monitoring Form</h3>
            <div className="mt-2">
              <MonitoringForm projectId={group.project.project_id} role="Student" />
            </div>
          </Card>
        )}

        {tab === "timeline" && (
          <Card className="p-5">
            <h3 className="text-lg font-semibold text-[#203028]">Timeline</h3>
            <p className="mt-1 text-sm text-[#7b877f]">Every deadline, defense and milestone of your group, in order.</p>
            <div className="mt-5">
              <GroupTimeline groupId={group.group_id} />
            </div>
          </Card>
        )}

        {tab === "team" && (
          <Card className="p-5">
            <h3 className="text-lg font-semibold text-[#203028]">Team</h3>

            {notice && (
              <p role="status" className="mt-3 rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-xs text-green-700">
                {notice}
              </p>
            )}

            <div className="mt-4 grid gap-3 md:grid-cols-2">
              {group.members.map((member) => (
                <div key={member.member_id} className="rounded-xl bg-[#f8faf7] p-4">
                  <p className="text-sm font-semibold text-[#203028]">
                    {member.name}
                  </p>

                  <p className="mt-2 text-xs font-semibold text-[#4f8f58]">
                    {member.role_in_group}
                  </p>

                  <p className="mt-1 text-xs text-[#7b877f]">
                    {member.accepted_at ? "Accepted" : "Invitation pending"}
                  </p>

                  {amLeader && member.user_id !== myId && (
                    <button
                      type="button"
                      onClick={() => {
                        setRemoveError("");
                        setNotice("");
                        setRemoving(member);
                      }}
                      className="mt-3 rounded-lg border border-[#e6c4c0] bg-white px-3 py-1.5 text-xs font-semibold text-[#b3261e] hover:bg-[#fdf3f2]"
                    >
                      Remove from group
                    </button>
                  )}
                </div>
              ))}
            </div>

            <div className="mt-6 border-t border-[#edf2ec] pt-5">
              <h4 className="text-sm font-semibold text-[#203028]">Leave this group</h4>

              {leaving ? (
                <div className="mt-3 space-y-3">
                  <p className="text-xs text-[#59645d]">
                    You will be removed from {group.group_name}. If you were the leader, the next member becomes leader.
                    {settled ? " Your titles are already settled; that stays as it is. Your adviser and your groupmates are told that you left." : ""}
                  </p>
                  <input
                    value={leaveReason}
                    onChange={(event) => setLeaveReason(event.target.value)}
                    maxLength={300}
                    placeholder="Reason (optional)"
                    className={inputClass}
                  />
                  {error && <p role="alert" className="text-xs text-red-600">{error}</p>}
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void leave()}
                      className="rounded-lg bg-[#b3261e] px-4 py-2 text-xs font-semibold text-white hover:bg-[#8f1e18] disabled:opacity-50"
                    >
                      {saving ? "Leaving..." : "Yes, leave the group"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setLeaving(false)}
                      className="rounded-lg border border-[#dfe8df] px-4 py-2 text-xs font-semibold hover:bg-[#f3f7f1]"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setLeaving(true)}
                  className="mt-3 rounded-lg border border-red-200 px-4 py-2 text-xs font-semibold text-red-600 hover:bg-red-50"
                >
                  Leave group
                </button>
              )}
            </div>
          </Card>
        )}
      </div>

      {removing && (
        <RemoveMemberDialog
          memberName={removing.name}
          groupName={group.group_name}
          busy={saving}
          error={removeError}
          onCancel={() => setRemoving(null)}
          onSubmit={(category, details, letter) => void removeMember(category, details, letter)}
        />
      )}
    </StudentShell>
  );
}
