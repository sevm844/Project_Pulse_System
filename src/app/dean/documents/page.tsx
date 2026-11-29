"use client";

import DeanShell from "../_components/DeanShell";
import DocumentLibrary from "../../_components/documents/DocumentLibrary";

export default function DeanDocumentsPage() {
  return (
    <DeanShell title="Documents" card>
      <DocumentLibrary role="Dean" />
    </DeanShell>
  );
}
