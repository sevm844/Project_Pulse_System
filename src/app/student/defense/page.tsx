"use client";

import StudentShell from "../_components/StudentShell";
import StudentDefenses from "../../_components/defenses/StudentDefenses";
import StudentSchedule from "../../_components/defenses/StudentSchedule";
import DefenseTabs from "../../_components/classSchedule/DefenseTabs";

export default function StudentDefensePage() {
  return (
    <StudentShell title="Defense" card>
      <DefenseTabs role="Student">
        <StudentDefenses />
        <div className="mx-auto max-w-4xl">
          <StudentSchedule />
        </div>
      </DefenseTabs>
    </StudentShell>
  );
}
