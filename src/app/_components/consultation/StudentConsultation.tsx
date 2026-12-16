"use client";

import PulseLoader from "../PulseLoader";
import { useCallback, useEffect, useRef, useState } from "react";
import ConsultationFormRow from "./ConsultationFormRow";
import ListSection from "../requirements/ListSection";
import RemoveIconButton from "../RemoveIconButton";
import {
  addConsultationRow,
  deleteConsultationRow,
  fetchMyConsultation,
  formTerm,
  MATTER_MAX,
  REMARKS_MAX,
  sendConsultationForm,
  startAnotherConsultationForm,
  takeBackConsultationForm,
  updateConsultationRow,
  type ConsultationForm,
  type ConsultationRow,
  type MyConsultation,
} from "../../_lib/consultation";
import { todayInManila } from "../../_lib/defenses";
import { errorMessage } from "../../_lib/groups";
import { formatDate } from "../../_lib/requirements";
import { focusId, readFocus, scrollToFocus } from "../../_lib/focus";

// The student's "Consultation" tab: the consultation forms the Dean's Secretary gave the group. Write each consultation on the form (date, who came, the matter
// consulted or action taken, remarks), send it to the adviser who signs it, and start another form when the lines are full ("Request for extra form if necessary").
export default function StudentConsultation() {
  const [data, setData] = useState<MyConsultation | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [focusForm, setFocusForm] = useState<number | undefined>(undefined);
  const focusDone = useRef(false);

  const load = useCallback(async () => {
    try {
      setData(await fetchMyConsultation());
      setError("");
    } catch (err) {
      setError(errorMessage(err, "Unable to load your consultation forms."));
    }
  }, []);

  useEffect(() => {
    queueMicrotask(() => {
      setFocusForm(readFocus().form);
      void load();
    });
  }, [load]);

  // A notice may name one form (?form=5): open it and scroll to it, once.
  useEffect(() => {
    if (!data || focusDone.current || !focusForm) return;
    focusDone.current = true;
    scrollToFocus(focusId.form(focusForm));
  }, [data, focusForm]);

  async function another() {
    setBusy(true);
    setError("");

    try {
      await startAnotherConsultationForm();
      await load();
    } catch (err) {
      setError(errorMessage(err, "Unable to start another form."));
    }

    setBusy(false);
  }

  if (!data) {
    return error ? (
      <p role="alert" className="mt-6 text-sm text-[#b42318]">
        {error}
      </p>
    ) : (
      <PulseLoader page />
    );
  }

  return (
    <div className="mt-6 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <p className="max-w-2xl text-sm leading-6 text-[#59645d]">
          Write each consultation with your adviser on the form, then send it to be signed.
          {data.signer && (
            <>
              {" "}
              It goes to <span className="font-semibold text-[#203028]">{data.signer.name}</span> ({data.signer.role}), then to the Dean.
            </>
          )}
        </p>
        {data.can_start_another && (
          <button type="button" disabled={busy} onClick={() => void another()} className="h-9 rounded-lg bg-[#123f2b] px-4 text-xs font-semibold text-white hover:bg-[#0f3324] disabled:opacity-50">
            {busy ? "Starting..." : "Start another form"}
          </button>
        )}
      </div>

      {error && (
        <p role="alert" className="text-sm text-[#b42318]">
          {error}
        </p>
      )}

      {data.forms.length === 0 ? (
        <p className="rounded-xl bg-[#f8faf7] p-4 text-sm text-[#7b877f]">Your group has not been given a consultation form yet. The Dean&apos;s Secretary gives it to you; you will get a notice.</p>
      ) : (
        <div className="space-y-5">
          {[
            { title: "Needs your action", items: data.forms.filter((form) => form.status === "Given" || form.status === "Returned") },
            { title: "Waiting for signature", items: data.forms.filter((form) => form.status === "With Adviser" || form.status === "With Dean") },
            { title: "Noted", items: data.forms.filter((form) => form.status === "Noted") },
          ]
            .filter((section) => section.items.length > 0)
            .map((section) => (
              <ListSection key={section.title} title={section.title} count={section.items.length}>
                {section.items.map((form) => (
                  <ConsultationFormRow
                    key={form.form_id}
                    form={form}
                    title={`Consultation form no. ${form.form_no}`}
                    meta={`${formTerm(form).replace(/ · Form \d+$/, "")} · ${form.rows.length} of ${data.max_rows} lines`}
                    startOpen={focusForm === form.form_id}
                  >
                    {(full) => <FormActions data={data} form={full} reload={load} />}
                  </ConsultationFormRow>
                ))}
              </ListSection>
            ))}
        </div>
      )}
    </div>
  );
}

function FormActions({ data, form, reload }: { data: MyConsultation; form: ConsultationForm; reload: () => Promise<void> }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<ConsultationRow | null>(null);
  const [adding, setAdding] = useState(false);
  const open = form.status === "Given" || form.status === "Returned";
  const full = form.rows.length >= data.max_rows;

  async function run(action: () => Promise<unknown>, failure: string) {
    setBusy(true);
    setError("");

    try {
      await action();
      await reload();
    } catch (err) {
      setError(errorMessage(err, failure));
    }

    setBusy(false);
  }

  if (form.status === "With Adviser") {
    return (
      <div className="space-y-2">
        <p className="text-sm text-[#59645d]">Waiting for {form.faculty ?? "your adviser"} to sign. You cannot change it now.</p>
        <button type="button" disabled={busy} onClick={() => void run(() => takeBackConsultationForm(form.form_id), "Unable to take the form back.")} className="h-9 rounded-lg border border-[#dfe8df] bg-white px-4 text-xs font-semibold hover:bg-[#f3f7f1] disabled:opacity-50">
          Take it back to change it
        </button>
        {error && <p role="alert" className="text-xs font-semibold text-[#b42318]">{error}</p>}
      </div>
    );
  }
  if (form.status === "With Dean") return <p className="text-sm text-[#59645d]">Signed by your adviser. Waiting for the Dean to note it.</p>;
  if (form.status === "Noted") return <p className="text-sm text-[#2f6f3a]">Noted by the Dean. This form is complete.</p>;

  return (
    <div className="space-y-4">
      {open && form.rows.length > 0 && (
        <ul className="divide-y divide-[#edf2ec] rounded-lg border border-[#edf2ec] bg-white">
          {form.rows.map((row) => (
            <li key={row.row_id} className="flex items-start gap-3 px-4 py-3">
              <div className="min-w-0 flex-1 text-sm">
                <p className="font-semibold text-[#203028]">
                  {formatDate(row.consult_date)} · {row.names.replace(/\n/g, ", ")}
                </p>
                <p className="mt-0.5 whitespace-pre-line text-[#59645d]">{row.matter}</p>
                {row.remarks && <p className="mt-0.5 text-xs text-[#7b877f]">Remarks: {row.remarks}</p>}
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setEditing(row);
                  setAdding(false);
                }}
                className="h-9 rounded-lg border border-[#dfe8df] bg-white px-3 text-xs font-semibold hover:bg-[#f3f7f1] disabled:opacity-50"
              >
                Edit
              </button>
              <RemoveIconButton label="Remove this line" disabled={busy} onClick={() => void run(() => deleteConsultationRow(row.row_id), "Unable to remove the line.")} />
            </li>
          ))}
        </ul>
      )}

      {editing || adding ? (
        <LineEditor
          members={data.members}
          row={editing}
          onCancel={() => {
            setEditing(null);
            setAdding(false);
          }}
          onSave={async (input) => {
            await (editing ? updateConsultationRow(editing.row_id, input) : addConsultationRow(form.form_id, input));
            setEditing(null);
            setAdding(false);
            await reload();
          }}
        />
      ) : full ? (
        <p className="text-sm text-[#59645d]">
          This form is full ({data.max_rows} lines). Send it to your adviser, then start another form.
        </p>
      ) : (
        <button type="button" disabled={busy} onClick={() => setAdding(true)} className="h-9 rounded-lg border border-[#123f2b] bg-white px-4 text-xs font-semibold text-[#123f2b] hover:bg-[#edf9e9] disabled:opacity-50">
          Add a consultation
        </button>
      )}

      <div className="flex flex-wrap items-center gap-3 border-t border-[#edf2ec] pt-4">
        <button
          type="button"
          disabled={busy || form.rows.length === 0 || !data.signer}
          onClick={() => void run(() => sendConsultationForm(form.form_id), "Unable to send the form.")}
          className="h-9 rounded-lg bg-[#123f2b] px-5 text-xs font-semibold text-white hover:bg-[#0f3324] disabled:opacity-40"
        >
          {busy ? "Sending..." : form.status === "Returned" ? "Send it again" : "Send to my adviser"}
        </button>
        {form.rows.length === 0 && <span className="text-xs text-[#9aa59e]">Add at least one consultation first.</span>}
        {!data.signer && <span className="text-xs text-[#b7791f]">Your group has no adviser yet.</span>}
      </div>
      {error && (
        <p role="alert" className="text-xs font-semibold text-[#b42318]">
          {error}
        </p>
      )}
    </div>
  );
}

// One consultation: the date, who came, the matter consulted or action taken, and remarks.
function LineEditor({
  members,
  row,
  onCancel,
  onSave,
}: {
  members: MyConsultation["members"];
  row: ConsultationRow | null;
  onCancel: () => void;
  onSave: (input: { consult_date: string; member_ids: number[]; matter: string; remarks: string }) => Promise<void>;
}) {
  const today = todayInManila();
  const [date, setDate] = useState(row?.consult_date ?? today);
  const [ids, setIds] = useState<number[]>(() => (row ? members.filter((m) => row.names.split("\n").includes(m.name)).map((m) => m.user_id) : members.map((m) => m.user_id)));
  const [matter, setMatter] = useState(row?.matter ?? "");
  const [remarks, setRemarks] = useState(row?.remarks ?? "");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function save() {
    setBusy(true);
    setError("");

    try {
      await onSave({ consult_date: date, member_ids: ids, matter, remarks });
    } catch (err) {
      setError(errorMessage(err, "Unable to save the consultation."));
      setBusy(false);
    }
  }

  const field = "mt-1 w-full rounded-lg border border-[#cfd9d1] bg-white px-3 py-2 text-sm outline-none focus:border-[#4ac214]";

  return (
    <div className="space-y-3 rounded-lg border border-[#dfe8df] bg-white p-4">
      <p className="text-sm font-semibold text-[#203028]">{row ? "Change this consultation" : "A consultation with your adviser"}</p>
      <div className="grid gap-3 sm:grid-cols-[180px_1fr]">
        <label className="block text-xs font-semibold text-[#59645d]">
          Date
          <input type="date" value={date} max={today} onChange={(event) => setDate(event.target.value)} className={field} />
        </label>
        <fieldset>
          <legend className="text-xs font-semibold text-[#59645d]">Who came</legend>
          <div className="mt-2 flex flex-wrap gap-x-5 gap-y-2">
            {members.map((member) => (
              <label key={member.user_id} className="flex items-center gap-2 text-sm text-[#203028]">
                <input
                  type="checkbox"
                  checked={ids.includes(member.user_id)}
                  onChange={(event) => setIds((current) => (event.target.checked ? [...current, member.user_id] : current.filter((id) => id !== member.user_id)))}
                  className="h-4 w-4 accent-[#123f2b]"
                />
                {member.name}
              </label>
            ))}
          </div>
        </fieldset>
      </div>
      <label className="block text-xs font-semibold text-[#59645d]">
        Matter(s) consulted / Action taken
        <textarea value={matter} maxLength={MATTER_MAX} rows={3} onChange={(event) => setMatter(event.target.value)} className={field} />
        <span className="mt-0.5 block text-right text-[11px] font-normal text-[#9aa59e]">
          {matter.length} / {MATTER_MAX}
        </span>
      </label>
      <label className="block text-xs font-semibold text-[#59645d]">
        Remarks (optional)
        <input value={remarks} maxLength={REMARKS_MAX} onChange={(event) => setRemarks(event.target.value)} className={field} />
        <span className="mt-0.5 block text-right text-[11px] font-normal text-[#9aa59e]">
          {remarks.length} / {REMARKS_MAX}
        </span>
      </label>
      {error && (
        <p role="alert" className="text-xs font-semibold text-[#b42318]">
          {error}
        </p>
      )}
      <div className="flex gap-2">
        <button type="button" disabled={busy || !matter.trim() || ids.length === 0} onClick={() => void save()} className="h-9 rounded-lg bg-[#123f2b] px-5 text-xs font-semibold text-white hover:bg-[#0f3324] disabled:opacity-40">
          {busy ? "Saving..." : row ? "Save changes" : "Add to the form"}
        </button>
        <button type="button" disabled={busy} onClick={onCancel} className="h-9 rounded-lg border border-[#dfe8df] bg-white px-4 text-xs font-semibold hover:bg-[#f3f7f1]">
          Cancel
        </button>
      </div>
    </div>
  );
}
