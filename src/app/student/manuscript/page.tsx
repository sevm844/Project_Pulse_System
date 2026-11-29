"use client";

import StudentShell from "../_components/StudentShell";
import ManuscriptHome from "../../_components/manuscript/ManuscriptHome";

export default function StudentManuscriptPage() {
  return (
    <StudentShell title="Manuscript" card>
      <ManuscriptHome />
    </StudentShell>
  );
}
