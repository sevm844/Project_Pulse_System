"use client";

import AdviserShell from "../_components/AdviserShell";
import DefenseBoard from "../../_components/defenses/DefenseBoard";
import AdviserMonitoring from "../../_components/groups/AdviserMonitoring";
import DefenseTabs from "../../_components/classSchedule/DefenseTabs";

export default function AdviserDefensePage() {
  return (
    <AdviserShell title="Defenses" card>
      <DefenseTabs role="Adviser">
        <DefenseBoard role="Adviser" />
        <div className="mx-auto max-w-6xl">
          <AdviserMonitoring />
        </div>
      </DefenseTabs>
    </AdviserShell>
  );
}
