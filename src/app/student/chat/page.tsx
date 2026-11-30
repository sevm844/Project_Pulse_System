"use client";

import StudentShell from "../_components/StudentShell";
import RoleMessagesPage from "../../_components/RoleMessagesPage";

export default function StudentChatPage() {
  return (
    <RoleMessagesPage
      fitViewport
      subtitle="Group and academic communication"
      shell={(children) => (
        <StudentShell title="Messages" fitViewport>
          {children}
        </StudentShell>
      )}
    />
  );
}
