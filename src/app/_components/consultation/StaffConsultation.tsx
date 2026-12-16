"use client";

import PulseLoader from "../PulseLoader";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import ConsultationFormRow from "./ConsultationFormRow";
import ListSection from "../requirements/ListSection";
import SignatureCard from "./SignatureCard";
import {
  consultationStatusLabel,
  fetchConsultationForms,
  noteConsultationForm,
  returnConsultationForm,
  signConsultationForm,
  type ConsultationForm,
  type ConsultationStatus,
} from "../../_lib/consultation";
import { errorMessage } from "../../_lib/groups";
import { focusId, readFocus, scrollToFocus } from "../../_lib/focus";

type StaffRole = "Adviser" | "Dean" | "Secretary";

// The "Consultation" tab of the adviser and the Dean, and the list on the Dean's Secretary's page. The adviser reads the forms her students sent, signs them (her
// uploaded signature and the date are placed by the system) and the form goes to the Dean, who notes it as Department Chairperson. Either can return a form
// to the students with a note. The Secretary reads every form and can download it. Newest first.
export default function StaffConsultation({ role }: { role: StaffRole }) {
  const [forms, setForms] = useState<ConsultationForm[] | null>(null);
  const [error, setError] = useState("");
  const [status, setStatus] = useState<"All" | ConsultationStatus>("All");
  const [search, setSearch] = useState("");
  const [hasSignature, setHasSignature] = useState(false);
  const [focusForm, setFocusForm] = useState<number | undefined>(undefined);
  const focusDone = useRef(false);
  const signs = role === "Adviser" || role === "Dean";
  // The status that waits for this person.
  const mine: ConsultationStatus | null = role === "Adviser" ? "With Adviser" : role === "Dean" ? "With Dean" : null;

  const load = useCallback(async () => {
    try {
      setForms(await fetchConsultationForms());
      setError("");
    } catch (err) {
      setError(errorMessage(err, "Unable to load the consultation forms."));
    }
  }, []);

  useEffect(() => {
    queueMicrotask(() => {
      setFocusForm(readFocus().form);
      void load();
    });
  }, [load]);

  useEffect(() => {
    if (!forms || focusDone.current || !focusForm) return;
    focusDone.current = true;
    scrollToFocus(focusId.form(focusForm));
  }, [forms, focusForm]);

  const waiting = mine ? (forms ?? []).filter((form) => form.status === mine).length : 0;

  const shown = useMemo(() => {
    const needle = search.trim().toLowerCase();

    return (forms ?? []).filter((form) => (status === "All" || form.status === status) && (!needle || form.group_name.toLowerCase().includes(needle)));
  }, [forms, status, search]);

  const statuses: ("All" | ConsultationStatus)[] = role === "Dean" ? ["All", "With Dean", "Noted"] : role === "Adviser" ? ["All", "With Adviser", "With Dean", "Noted", "Returned"] : ["All", "Given", "With Adviser", "With Dean", "Noted", "Returned"];

  return (
    <div className="mt-6 space-y-5">
      <p className="max-w-3xl text-sm leading-6 text-[#59645d]">
        {role === "Adviser" && "Consultation forms your students sent you to sign. When you sign, the form goes to the Dean."}
        {role === "Dean" && "Consultation forms signed by the advisers, waiting for you to note them as Department Chairperson."}
        {role === "Secretary" && "Every group's consultation form and where it is now. Download a form once it is noted."}
        {mine && waiting > 0 && (
          <>
            {" "}
            <span className="font-semibold text-[#b7791f]">{waiting} waiting for you.</span>
          </>
        )}
      </p>

      {signs && <SignatureCard onChange={setHasSignature} />}

      <div className="flex flex-wrap items-center gap-3">
        <input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search a group"
          aria-label="Search a group"
          className="h-9 w-56 rounded-lg border border-[#dfe8df] bg-white px-3 text-sm outline-none focus:border-[#4ac214]"
        />
        <select
          value={status}
          onChange={(event) => setStatus(event.target.value as "All" | ConsultationStatus)}
          aria-label="Status"
          className="h-9 rounded-lg border border-[#dfe8df] bg-white px-2.5 text-sm outline-none focus:border-[#4ac214]"
        >
          {statuses.map((item) => (
            <option key={item} value={item}>
              {item === "All" ? "All statuses" : consultationStatusLabel({ status: item })}
            </option>
          ))}
        </select>
      </div>

      {error && (
        <p role="alert" className="text-sm text-[#b42318]">
          {error}
        </p>
      )}
      {!forms && !error && <PulseLoader page />}
      {forms && shown.length === 0 && <p className="rounded-xl bg-[#f8faf7] p-4 text-sm text-[#7b877f]">{forms.length === 0 ? "No consultation forms yet." : "No form matches."}</p>}

      <div className="space-y-5">
        {[
          { title: "Open forms", items: shown.filter((form) => form.status !== "Noted") },
          { title: "Noted", items: shown.filter((form) => form.status === "Noted") },
        ]
          .filter((section) => section.items.length > 0)
          .map((section) => (
            <ListSection key={section.title} title={section.title} count={section.items.length}>
              {section.items.map((form) => (
                <ConsultationFormRow
                  key={form.form_id}
                  form={form}
                  title={form.group_name}
                  meta={`Form ${form.form_no} · ${form.school_year}, ${form.semester} · ${form.rows.length} line${form.rows.length === 1 ? "" : "s"}${form.faculty ? ` · ${form.faculty}` : ""}`}
                  startOpen={focusForm === form.form_id}
                >
                  {(full) => <StaffActions role={role} form={full} hasSignature={hasSignature} reload={load} />}
                </ConsultationFormRow>
              ))}
            </ListSection>
          ))}
      </div>
    </div>
  );
}

function StaffActions({ role, form, hasSignature, reload }: { role: StaffRole; form: ConsultationForm; hasSignature: boolean; reload: () => Promise<void> }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [returning, setReturning] = useState(false);
  const [note, setNote] = useState("");
  const myTurn = (role === "Adviser" && form.status === "With Adviser") || (role === "Dean" && form.status === "With Dean");

  async function run(action: () => Promise<unknown>, failure: string) {
    setBusy(true);
    setError("");

    try {
      await action();
      setReturning(false);
      setNote("");
      await reload();
    } catch (err) {
      setError(errorMessage(err, failure));
    }

    setBusy(false);
  }

  if (!myTurn) {
    return (
      <p className="text-sm text-[#59645d]">
        {form.status === "Given" && "The students have not sent this form yet."}
        {form.status === "Returned" && "Returned to the students for correction."}
        {form.status === "With Adviser" && `Waiting for ${form.faculty ?? "the adviser"} to sign.`}
        {form.status === "With Dean" && "Signed by the adviser. Waiting for the Dean to note it."}
        {form.status === "Noted" && "Noted by the Dean. This form is complete."}
      </p>
    );
  }

  const verb = role === "Adviser" ? "Sign this form" : "Note this form";

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={() => void run(() => (role === "Adviser" ? signConsultationForm(form.form_id) : noteConsultationForm(form.form_id)), "Unable to save your signature on the form.")}
          className="h-9 rounded-lg bg-[#123f2b] px-5 text-xs font-semibold text-white hover:bg-[#0f3324] disabled:opacity-40"
        >
          {busy && !returning ? "Saving..." : verb}
        </button>
        <button type="button" disabled={busy} onClick={() => setReturning(!returning)} className="h-9 rounded-lg border border-[#dfe8df] bg-white px-4 text-xs font-semibold hover:bg-[#f3f7f1] disabled:opacity-50">
          Return to the students
        </button>
        {!hasSignature && <span className="text-xs text-[#7b877f]">No signature uploaded: the printed form will have a blank line for your hand signature.</span>}
      </div>

      {returning && (
        <div className="space-y-2 rounded-lg border border-[#dfe8df] bg-white p-4">
          <label className="block text-xs font-semibold text-[#59645d]">
            What should the students correct?
            <textarea value={note} rows={3} maxLength={2000} onChange={(event) => setNote(event.target.value)} className="mt-1 w-full rounded-lg border border-[#cfd9d1] px-3 py-2 text-sm outline-none focus:border-[#4ac214]" />
          </label>
          <button
            type="button"
            disabled={busy || note.trim().length < 5}
            onClick={() => void run(() => returnConsultationForm(form.form_id, note), "Unable to return the form.")}
            className="h-9 rounded-lg bg-[#123f2b] px-5 text-xs font-semibold text-white hover:bg-[#0f3324] disabled:opacity-40"
          >
            {busy ? "Sending..." : "Send it back"}
          </button>
        </div>
      )}

      {error && (
        <p role="alert" className="text-xs font-semibold text-[#b42318]">
          {error}
        </p>
      )}
    </div>
  );
}
