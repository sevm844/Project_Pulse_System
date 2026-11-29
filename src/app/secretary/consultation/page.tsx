"use client";

import { useState } from "react";
import SecretaryShell from "../_components/SecretaryShell";
import GiveConsultationForms from "../../_components/consultation/GiveConsultationForms";
import StaffConsultation from "../../_components/consultation/StaffConsultation";

// Form F-ACAD-08: the Dean's Secretary gives the groups their consultation form and follows where each one is (with the students, the adviser or the Dean).
export default function SecretaryConsultationPage() {
  const [reload, setReload] = useState(0);

  return (
    <SecretaryShell title="Consultation Forms">
      <div className="mx-auto max-w-4xl">
        <GiveConsultationForms onGiven={() => setReload((value) => value + 1)} />
        <StaffConsultation key={reload} role="Secretary" />
      </div>
    </SecretaryShell>
  );
}
