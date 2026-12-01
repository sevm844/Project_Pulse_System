"use client";

import DeanShell from "../_components/DeanShell";
import DefenseBoard from "../../_components/defenses/DefenseBoard";
import DefenseTabs from "../../_components/classSchedule/DefenseTabs";

export default function DeanDefensePage() {
  return (
    <DeanShell title="Defenses" card>
      <DefenseTabs role="Dean">
        <DefenseBoard role="Dean" />
      </DefenseTabs>
    </DeanShell>
  );
}
