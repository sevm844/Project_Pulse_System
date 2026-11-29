"use client";

import { useEffect, useState } from "react";
import SecretaryShell from "../_components/SecretaryShell";
import FormsShelf from "../../_components/requirements/FormsShelf";
import GiveConsultationForms from "../../_components/consultation/GiveConsultationForms";
import StaffConsultation from "../../_components/consultation/StaffConsultation";
import { readFocus } from "../../_lib/focus";

// The Forms page of the Dean's Secretary: the Dean's forms on one shelf (read only) and the Consultation tab, where she gives the groups form F-ACAD-08 and follows
// where each one is.
export default function SecretaryFormsPage() {
  const [view, setView] = useState<"forms" | "consultation">("forms");
  const [reload, setReload] = useState(0);

  // A notice about a consultation form (?form=5) opens the Consultation tab.
  useEffect(() => {
    if (readFocus().form) queueMicrotask(() => setView("consultation"));
  }, []);

  const tab = (active: boolean) =>
    `-mb-px border-b-2 pb-3 text-sm transition ${active ? "border-[#123f2b] font-semibold text-[#203028]" : "border-transparent text-[#7b877f] hover:text-[#203028]"}`;

  return (
    <SecretaryShell title="Forms" card>
      <div className="mb-6 flex gap-6 border-b border-[#edf2ec]" role="tablist">
        <button type="button" role="tab" aria-selected={view === "forms"} onClick={() => setView("forms")} className={tab(view === "forms")}>
          Forms
        </button>
        <button type="button" role="tab" aria-selected={view === "consultation"} onClick={() => setView("consultation")} className={tab(view === "consultation")}>
          Consultation
        </button>
      </div>

      {view === "forms" ? (
        <FormsShelf role="Secretary" />
      ) : (
        <div>
          <GiveConsultationForms onGiven={() => setReload((value) => value + 1)} />
          <StaffConsultation key={reload} role="Secretary" />
        </div>
      )}
    </SecretaryShell>
  );
}
