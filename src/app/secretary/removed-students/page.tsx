"use client";

import RemovedStudents from "../../_components/records/RemovedStudents";
import SecretaryShell from "../_components/SecretaryShell";

export default function SecretaryRemovedStudentsPage() {
  return (
    <SecretaryShell title="Removed Students" card>
      <RemovedStudents />
    </SecretaryShell>
  );
}
