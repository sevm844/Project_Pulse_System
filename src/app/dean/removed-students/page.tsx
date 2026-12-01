"use client";

import RemovedStudents from "../../_components/records/RemovedStudents";
import DeanShell from "../_components/DeanShell";

export default function DeanRemovedStudentsPage() {
  return (
    <DeanShell title="Removed Students" card>
      <RemovedStudents />
    </DeanShell>
  );
}
