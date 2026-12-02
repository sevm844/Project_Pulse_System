"use client";

import { shortClassText } from "../../_lib/academics";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { apiFetch, downloadRequirementAttachment } from "../../_lib/api";
import { errorMessage, type ApiGroup } from "../../_lib/groups";
import { useAcademics } from "../../_lib/academics";
import { FILE_TYPES, type ApiRequirement } from "../../_lib/requirements";

// A dropdown with checkboxes: pick the sections an assignment is for. Nothing picked = all of them.
function SectionPicker({
  options,
  value,
  cleared,
  onChange,
  onClear,
}: {
  options: string[] | null;
  value: string[];
  // Every box unticked (the person pressed "All of my sections" to start again): the form asks for at least one before it saves.
  cleared: boolean;
  onChange: (next: string[]) => void;
  onClear: (cleared: boolean) => void;
}) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const summary = cleared ? "Choose at least one section" : value.length === 0 ? "All of my sections" : value.map(shortClassText).join(", ");

  // "Nothing picked" (not cleared) means every section, and then every section is shown ticked: unticking one leaves it out. Pressing "All of my sections" while it is
  // ticked unticks everything at once, to pick the sections one by one; pressing it again ticks everything back. Ticking them all one by one is "all" again.
  const all = value.length === 0 && !cleared;
  const choices = options ?? [];

  function toggle(option: string) {
    const current = all ? choices : cleared ? [] : value;
    const next = current.includes(option) ? current.filter((item) => item !== option) : [...current, option];

    onClear(next.length === 0);
    onChange(next.length >= choices.length ? [] : next);
  }

  function toggleAll() {
    if (all) {
      onClear(true);
      onChange([]);
    } else {
      onClear(false);
      onChange([]);
    }
  }

  // The list closes when the click is OUTSIDE it. (It used to close on blur: pressing the text of an option, which is not focusable, blurred the button first and
  // the list shut before the click arrived, so a section could hardly be picked.)
  useEffect(() => {
    if (!open) return;

    const away = (event: MouseEvent) => {
      if (box.current && !box.current.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", away);

    return () => document.removeEventListener("mousedown", away);
  }, [open]);

  return (
    <div
      ref={box}
      onKeyDown={(event) => {
        if (event.key === "Escape") setOpen(false);
      }}
    >
      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        aria-expanded={open}
        aria-haspopup="listbox"
        className={`${fieldClass} flex items-center justify-between gap-3 text-left`}
      >
        <span className="truncate">{summary}</span>
        <span aria-hidden className="text-xs text-[#9aa59e]">
          {open ? "▲" : "▼"}
        </span>
      </button>

      {open && (
        <div className="mt-1 max-h-48 overflow-y-auto rounded-lg border border-[#dfe8df] bg-white py-1">
          <label className="flex cursor-pointer items-center gap-2.5 px-3 py-2 text-sm text-[#203028] hover:bg-[#f3f7f1]">
            <input type="checkbox" checked={all} onChange={toggleAll} />
            All of my sections
          </label>
          {all && choices.length > 1 && <p className="px-3 pb-1 text-[11px] text-[#7b877f]">Press it again to untick every section, or untick one to leave it out.</p>}

          {(options ?? []).map((option) => (
            <label
              key={option}
              className="flex cursor-pointer items-center gap-2.5 px-3 py-2 text-sm text-[#203028] hover:bg-[#f3f7f1]"
            >
              <input type="checkbox" checked={all || (!cleared && value.includes(option))} onChange={() => toggle(option)} />
              {shortClassText(option)}
            </label>
          ))}

          {options === null && <p className="px-3 py-2 text-xs text-[#9aa59e]">Loading sections...</p>}
          {options?.length === 0 && <p className="px-3 py-2 text-xs text-[#9aa59e]">No sections yet. Create a group to list its section here.</p>}
        </div>
      )}
    </div>
  );
}

const SIZES = [5, 10, 25, 50, 100];
const ATTACHMENT_LIMIT = 3;
const ATTEMPTS = [1, 2, 3, 4, 5];

const fieldClass =
  "mt-1.5 w-full rounded-lg border border-[#dfe8df] bg-white px-3 py-2.5 text-sm font-normal text-[#203028] outline-none focus:border-[#123f2b] focus:ring-2 focus:ring-[#d7f7d8]";

const cardClass = "rounded-xl border border-[#dfe8df] bg-white p-4 sm:p-5";
const labelClass = "block text-sm font-semibold text-[#203028]";
const hintClass = "mt-0.5 block text-xs font-normal leading-5 text-[#7b877f]";

type Props = {
  role: "Adviser" | "Dean";
  requirement?: ApiRequirement;
  onClose: () => void;
  onSaved: () => void;
};

export default function RequirementDialog({ role, requirement, onClose, onSaved }: Props) {
  const academics = useAcademics();
  const [title, setTitle] = useState(requirement?.title ?? "");
  const [description, setDescription] = useState(requirement?.description ?? "");
  // New assignments are always a file. An older assignment that asks for a link keeps asking for one.
  const type: "File" | "Link" = requirement?.submission_type ?? "File";
  const [dueDate, setDueDate] = useState(requirement?.due_date ?? "");
  const [course, setCourse] = useState(requirement?.course ?? "");
  const [grammar, setGrammar] = useState(requirement?.needs_grammar_check ?? false);
  const [finalOutput, setFinalOutput] = useState(requirement?.is_final_output ?? false);
  const [sections, setSections] = useState<string[]>(requirement?.sections ?? []);
  const [sectionsCleared, setSectionsCleared] = useState(false);
  // Groups handed over to their Capstone and Technical advisers: she no longer reviews them, so they do not appear under her assignment (said under the sections).
  const [handedOver, setHandedOver] = useState<string[]>([]);
  const [allowedTypes, setAllowedTypes] = useState<string[]>(requirement?.allowed_types ?? FILE_TYPES);
  const [maxMb, setMaxMb] = useState(requirement?.max_file_mb ?? 25);
  const [attempts, setAttempts] = useState(requirement?.max_attempts ?? 5);
  const [resubmit, setResubmit] = useState(requirement?.allow_resubmission ?? true);
  // Up to 3 template or guide files: the ones already saved (some may be marked for removal) and the ones just chosen.
  const [newFiles, setNewFiles] = useState<File[]>([]);
  const [removedIds, setRemovedIds] = useState<number[]>([]);
  const keptFiles = (requirement?.attachments ?? []).filter((file) => !removedIds.includes(file.attachment_id));
  const filesLeft = ATTACHMENT_LIMIT - keptFiles.length - newFiles.length;
  const [sectionOptions, setSectionOptions] = useState<string[] | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  // The built-in Title Proposal keeps its name and rules: only the instructions, due date and sections change.
  const isTitle = requirement?.kind === "Title Proposal";

  // An adviser picks from the sections she actually advises.
  useEffect(() => {
    if (role !== "Adviser") return;
    let cancelled = false;

    apiFetch<ApiGroup[]>("/groups")
      .then((groups) => {
        if (cancelled) return;
        const labels = groups.filter((group) => group.group_status !== "Closed").map((group) => `${group.course} ${group.section}`);
        setSectionOptions([...new Set([...labels, ...(requirement?.sections ?? [])])].sort());
        setHandedOver(groups.filter((group) => group.group_status !== "Closed" && group.my_access?.level === "proposal").map((group) => `${group.group_name} (${group.course} ${group.section})`));
      })
      .catch(() => {
        if (!cancelled) setSectionOptions(requirement?.sections ?? []);
      });

    return () => {
      cancelled = true;
    };
  }, [role, requirement]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (role === "Adviser" && sectionsCleared) {
      setError("Choose at least one section for this assignment.");
      return;
    }

    setSaving(true);
    setError("");

    try {
      const saved = await apiFetch<ApiRequirement>(
        requirement ? `/requirements/${requirement.requirement_id}` : "/requirements",
        {
          method: requirement ? "PUT" : "POST",
          body: JSON.stringify({
            title: title.trim(),
            description: description.trim() || null,
            submission_type: type,
            due_date: dueDate || null,
            course: role === "Dean" ? course || null : null,
            // Sending a group's documents on to the Grammarian or the Dean's Secretary is the Dean's job: only the Dean's form has these two.
            ...(role === "Dean" ? { needs_grammar_check: grammar, is_final_output: finalOutput } : {}),
            sections: role === "Adviser" && sections.length > 0 ? sections : null,
            allowed_types: allowedTypes.length === FILE_TYPES.length ? null : allowedTypes,
            max_file_mb: maxMb,
            max_attempts: attempts,
            allow_resubmission: resubmit,
          }),
        },
      );

      // The template files are separate uploads, sent once the assignment exists (removed ones first, so their places are free).
      for (const id of removedIds) {
        await apiFetch(`/requirements/${saved.requirement_id}/attachment/${id}`, { method: "DELETE" });
      }

      for (const file of newFiles) {
        const body = new FormData();
        body.append("file", file);
        await apiFetch(`/requirements/${saved.requirement_id}/attachment`, { method: "POST", body });
      }

      onSaved();
    } catch (err) {
      setError(errorMessage(err, "Unable to save the requirement."));
      setSaving(false);
    }
  }

  const sizes = SIZES.includes(maxMb) ? SIZES : [...SIZES, maxMb].sort((a, b) => a - b);
  const fileRules = !isTitle && type === "File";

  return (
    <div className="fixed inset-0 z-[60] bg-white">
      <form
        onSubmit={save}
        role="dialog"
        aria-modal="true"
        aria-labelledby="requirement-dialog-title"
        className="flex h-full w-full flex-col bg-white"
      >
        <header className="flex shrink-0 items-center gap-5 border-b border-[#edf2ec] px-6 py-3 sm:px-8">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="shrink-0 rounded-lg border border-[#dfe8df] px-4 py-2 text-xs font-semibold text-[#59645d] hover:bg-[#f3f7f1]"
          >
            ← Back
          </button>
          <div className="min-w-0">
            <h2 id="requirement-dialog-title" className="text-xl font-semibold text-[#203028]">
              {isTitle ? "Title Proposal" : requirement ? "Edit assignment" : "New assignment"}
            </h2>
            <p className="mt-0.5 text-sm text-[#7b877f]">
              {isTitle
                ? "This is the first assignment of every group. Provide your directions for the title proposal."
                : role === "Adviser"
                  ? "Students in the selected sections will find this assignment in their Requirements."
                  : "Students will find this assignment in their Requirements."}
            </p>
          </div>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto bg-[#f8faf7]">
        <div className={`mx-auto grid min-h-full gap-5 p-5 sm:p-6 ${isTitle ? "max-w-3xl grid-rows-1" : role === "Dean" ? "max-w-[1700px] lg:grid-cols-2 xl:grid-cols-[1.5fr_1.1fr_0.75fr] xl:grid-rows-1" : "max-w-[1700px] lg:grid-cols-[1.4fr_1fr] lg:grid-rows-1"}`}>
          <section className={`${cardClass} flex flex-col gap-4`}>
            <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-[#9aa59e]">{isTitle ? "Directions" : "1 · Assignment details"}</h3>

            {!isTitle && (
              <label className={labelClass}>
                Title
                <input
                  required
                  maxLength={150}
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  placeholder="e.g., Chapter 1: Introduction"
                  className={fieldClass}
                />
              </label>
            )}

            <label className={`${labelClass} flex min-h-[200px] flex-1 flex-col`}>
              Instructions for students
              <textarea
                maxLength={2000}
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="State the task, the expected format, and the criteria on which the submission will be assessed."
                className={`${fieldClass} min-h-[160px] flex-1 resize-none leading-7`}
              />
              <span className={hintClass}>{description.length} of 2000 characters</span>
            </label>

            <div>
              <label className={labelClass}>
                Due date
                <input type="date" value={dueDate} onChange={(event) => setDueDate(event.target.value)} className={fieldClass} />
              </label>
            </div>

            {role === "Adviser" && (
              <div>
                <p className={labelClass}>Applicable sections</p>
                <div className="mt-1.5">
                  <SectionPicker options={sectionOptions} value={sections} cleared={sectionsCleared} onChange={setSections} onClear={setSectionsCleared} />
                </div>
                {handedOver.length > 0 && (
                  <p className="mt-2 text-xs leading-5 text-[#7b877f]">
                    <span className="font-semibold text-[#59645d]">Handed over:</span> {handedOver.join(", ")}. These groups now belong to their Capstone and Technical advisers, so you no longer review their work and they do not appear under your assignments.
                  </p>
                )}
              </div>
            )}

            {role === "Dean" && (
              <label className={labelClass}>
                Applicable course
                <select value={course} onChange={(event) => setCourse(event.target.value)} className={fieldClass}>
                  <option value="">All courses</option>
                  {academics.codes.map((item) => (
                    <option key={item} value={item}>
                      {item} only
                    </option>
                  ))}
                </select>
              </label>
            )}
            {!isTitle && (
              <div>
                <p className={labelClass}>
                  Maximum submission attempts
                  <span className={hintClass}>Each new version counts as one attempt. The maximum is 5.</span>
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {ATTEMPTS.map((count) => (
                    <button
                      key={count}
                      type="button"
                      aria-pressed={attempts === count}
                      onClick={() => setAttempts(count)}
                      className={`w-11 rounded-lg border py-1.5 text-xs font-semibold transition ${
                        attempts === count ? "border-[#123f2b] bg-[#123f2b] text-white" : "border-[#dfe8df] bg-white text-[#59645d] hover:bg-[#f3f7f1]"
                      }`}
                    >
                      {count}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </section>

          {!isTitle && (
            <section className={`${cardClass} space-y-4`}>
              <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-[#9aa59e]">2 · Submission requirements</h3>

              {type === "File" ? (
                <>
                  <div>
                    <p className={labelClass}>
                      Accepted file types
                      <span className={hintClass}>Select the file types that students may submit.</span>
                    </p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {FILE_TYPES.map((item) => {
                        const on = allowedTypes.includes(item);

                        return (
                          <button
                            key={item}
                            type="button"
                            aria-pressed={on}
                            onClick={() => setAllowedTypes((current) => (on ? current.filter((value) => value !== item) : [...current, item]))}
                            className={`rounded-lg border px-3 py-1.5 text-xs font-semibold uppercase transition ${
                              on ? "border-[#123f2b] bg-[#123f2b] text-white" : "border-[#dfe8df] bg-white text-[#7b877f] hover:bg-[#f3f7f1]"
                            }`}
                          >
                            {item}
                          </button>
                        );
                      })}
                    </div>
                    {allowedTypes.length === 0 && <p className="mt-1.5 text-xs text-[#b42318]">Select at least one file type.</p>}
                  </div>

                  <div>
                    <p className={labelClass}>
                      Maximum file size
                      <span className={hintClass}>The maximum size of a single uploaded file.</span>
                    </p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {sizes.map((size) => (
                        <button
                          key={size}
                          type="button"
                          aria-pressed={maxMb === size}
                          onClick={() => setMaxMb(size)}
                          className={`rounded-lg border px-3.5 py-1.5 text-xs font-semibold transition ${
                            maxMb === size ? "border-[#123f2b] bg-[#123f2b] text-white" : "border-[#dfe8df] bg-white text-[#59645d] hover:bg-[#f3f7f1]"
                          }`}
                        >
                          {size} MB
                        </button>
                      ))}
                    </div>
                  </div>

                  <label className="flex items-start gap-3 text-sm text-[#203028]">
                    <input type="checkbox" checked={resubmit} onChange={(event) => setResubmit(event.target.checked)} className="mt-1 h-4 w-4" />
                    <span className="font-semibold">
                      Allow students to replace a submission while it is awaiting review
                      <span className={hintClass}>If disabled, a new version is accepted only after revisions are requested.</span>
                    </span>
                  </label>
                </>
              ) : (
                <p className="text-sm text-[#59645d]">Students submit a link for this assignment.</p>
              )}

              <div className="border-t border-[#edf2ec] pt-4">
                <p className={labelClass}>
                  Templates and reference materials
                  <span className={hintClass}>Optional. Up to {ATTACHMENT_LIMIT} files that students may download, such as a template or an outline.</span>
                </p>

                {(keptFiles.length > 0 || newFiles.length > 0) && (
                  <ul className="mt-3 divide-y divide-[#edf2ec] rounded-lg border border-[#edf2ec]">
                    {keptFiles.map((file) => (
                      <li key={file.attachment_id} className="flex items-center justify-between gap-3 px-3 py-1.5 text-sm text-[#203028]">
                        <button
                          type="button"
                          onClick={() => void downloadRequirementAttachment(requirement!.requirement_id, file.attachment_id, file.name)}
                          className="min-w-0 truncate text-left font-semibold text-[#4f8f58] hover:underline"
                        >
                          {file.name}
                        </button>
                        <button type="button" onClick={() => setRemovedIds((current) => [...current, file.attachment_id])} className="shrink-0 text-xs font-semibold text-[#b42318] hover:underline">
                          Remove
                        </button>
                      </li>
                    ))}
                    {newFiles.map((file, index) => (
                      <li key={`new-${index}-${file.name}`} className="flex items-center justify-between gap-3 px-3 py-1.5 text-sm text-[#203028]">
                        <span className="min-w-0 truncate">
                          {file.name} <span className="text-xs text-[#9aa59e]">· new</span>
                        </span>
                        <button type="button" onClick={() => setNewFiles((current) => current.filter((_, i) => i !== index))} className="shrink-0 text-xs font-semibold text-[#b42318] hover:underline">
                          Remove
                        </button>
                      </li>
                    ))}
                  </ul>
                )}

                <div className="mt-2.5 flex flex-wrap items-center gap-3">
                  <label
                    className={`inline-flex items-center gap-2 rounded-lg border px-4 py-2.5 text-xs font-semibold focus-within:ring-2 focus-within:ring-[#123f2b]/30 ${
                      filesLeft > 0 ? "cursor-pointer border-[#123f2b] bg-white text-[#123f2b] hover:bg-[#f4f6f3]" : "cursor-not-allowed border-[#dfe8df] bg-[#f3f7f1] text-[#9aa59e]"
                    }`}
                  >
                    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M12 16V4M7 9l5-5 5 5M4 20h16" />
                    </svg>
                    Attach a file
                    <input
                      type="file"
                      accept={FILE_TYPES.map((item) => `.${item}`).join(",")}
                      disabled={filesLeft <= 0}
                      onChange={(event) => {
                        const chosen = event.target.files?.[0];
                        event.target.value = "";
                        if (chosen && filesLeft > 0) setNewFiles((current) => [...current, chosen]);
                      }}
                      className="sr-only"
                    />
                  </label>
                  <span className="text-sm text-[#59645d]">
                    {keptFiles.length + newFiles.length} of {ATTACHMENT_LIMIT} files{filesLeft <= 0 ? " (maximum reached)" : ""}
                  </span>
                </div>
              </div>
            </section>
          )}

          {!isTitle && role === "Dean" && (
            <section className={`${cardClass} lg:col-span-2 xl:col-span-1`}>
              <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-[#9aa59e]">3 · After submission</h3>
              <div className="mt-4 grid gap-5 sm:grid-cols-2 xl:grid-cols-1">
                <label className="flex items-start gap-3 text-sm text-[#203028]">
                  <input
                    type="checkbox"
                    checked={grammar}
                    onChange={(event) => {
                      setGrammar(event.target.checked);
                      // The final manuscript is a final output: the Dean's Secretary receives it after the Grammarian's check.
                      if (event.target.checked) setFinalOutput(true);
                    }}
                    className="mt-1 h-4 w-4"
                  />
                  <span className="font-semibold">
                    This is the final manuscript
                    <span className={hintClass}>Only the final manuscript goes to the Grammarian. After the review, the Grammarian checks it, then the Dean&apos;s Secretary receives it.</span>
                  </span>
                </label>

                <label className="flex items-start gap-3 text-sm text-[#203028]">
                  <input type="checkbox" checked={finalOutput} disabled={grammar} onChange={(event) => setFinalOutput(event.target.checked)} className="mt-1 h-4 w-4 disabled:opacity-60" />
                  <span className="font-semibold">
                    Final output
                    <span className={hintClass}>The Dean&apos;s Secretary receives it once it is approved.{grammar ? " The final manuscript is always a final output." : ""}</span>
                  </span>
                </label>
              </div>
            </section>
          )}
        </div>
        </div>

        <footer className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-[#edf2ec] px-6 py-3 sm:px-8">
          <p role="alert" className="min-w-0 text-sm text-[#b42318]">
            {error}
          </p>
          <div className="ml-auto flex gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="rounded-lg border border-[#dfe8df] px-5 py-2.5 text-sm font-semibold text-[#59645d] hover:bg-[#f3f7f1]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || !title.trim() || (fileRules && allowedTypes.length === 0)}
              className="rounded-lg bg-[#123f2b] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#0f3324] disabled:opacity-40"
            >
              {saving ? "Saving..." : requirement ? "Save changes" : "Create assignment"}
            </button>
          </div>
        </footer>
      </form>
    </div>
  );
}
