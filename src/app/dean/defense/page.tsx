"use client";

import DeanShell from "../_components/DeanShell";
import DefenseBoard from "../../_components/defenses/DefenseBoard";

export default function DeanDefensePage() {
  return (
    <DeanShell title="Defenses" card>
      <DefenseBoard role="Dean" />
    </DeanShell>
  );
}
