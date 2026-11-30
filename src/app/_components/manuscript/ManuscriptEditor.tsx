"use client";

import { isChangeOrigin } from "@tiptap/extension-collaboration";
import { EditorContent, useEditor, type JSONContent } from "@tiptap/react";
import { ReplaceStep } from "@tiptap/pm/transform";
import { prosemirrorJSONToYDoc } from "@tiptap/y-tiptap";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as Y from "yjs";
import ManuscriptExportDialog from "./ManuscriptExportDialog";
import { ClockIcon } from "./ClockIcon";
import ManuscriptHistory from "./ManuscriptHistory";
import ManuscriptTimeline from "./ManuscriptTimeline";
import SimilarityReports from "./SimilarityReports";
import { createPortal } from "react-dom";
import PagedScroll from "./PagedScroll";
import ZoomBox from "./ZoomBox";
import Toolbar from "./Toolbar";
import { createManuscriptExtensions } from "./extensions";
import PasteNote from "./PasteNote";
import { useMovePicturesToFiles } from "./useMovePicturesToFiles";
import { ApiError } from "../../_lib/api";
import { CollabProvider, cursorColor, type CollabStatus, type ManuscriptLock } from "../../_lib/collab";
import { getStoredUserName, getStoredUserUid } from "../../_utils/authStorage";
import { shareManuscriptWithAdvisers } from "../../_lib/advisers";
import { errorMessage } from "../../_lib/groups";
import { importWordFile } from "../../_lib/manuscriptImport";
import { fetchMyManuscript, saveManuscriptSnapshot, submitManuscriptVersion, type DroppedContent, type ManuscriptReviewResult } from "../../_lib/manuscript";
import { formatDateTime } from "../../_lib/requirements";

type SaveState = "loading" | "saved" | "dirty" | "saving" | "error";

const AUTOSAVE_MS = 1500;
const ZOOMS = [0.5, 0.75, 0.9, 1, 1.25, 1.5, 2];
const wordCount = (text: string) => (text.match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu) ?? []).length;
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// The group's manuscript, written together. Everyone in the group edits the same live document: changes travel through the server about once a second
// and are merged in each browser, so two people typing at once never overwrite each other, and each sees the other's cursor. The server also keeps a
// readable copy of the draft (saved here a moment after typing stops) that "Submit version", the adviser and the Dean use.
export default function ManuscriptEditor() {
  const [provider, setProvider] = useState<CollabProvider | null>(null);
  const [collabStatus, setCollabStatus] = useState<CollabStatus>("connecting");
  const [fatal, setFatal] = useState("");
  const [lock, setLock] = useState<ManuscriptLock | null>(null);

  useEffect(() => {
    const created = new CollabProvider({ onStatus: setCollabStatus, onFatal: setFatal, onLock: setLock });
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setProvider(created);

    return () => created.destroy();
  }, []);

  if (fatal) return <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-600">{fatal}</p>;
  if (!provider) return <p className="text-sm text-[#7b877f]">Opening the manuscript...</p>;

  return <ManuscriptEditorBody provider={provider} collabStatus={collabStatus} lock={lock} />;
}

function ManuscriptEditorBody({ provider, collabStatus, lock }: { provider: CollabProvider; collabStatus: CollabStatus; lock: ManuscriptLock | null }) {
  const [state, setState] = useState<SaveState>("loading");
  const [message, setMessage] = useState("");
  const [projectId, setProjectId] = useState<number | null>(null);
  const [info, setInfo] = useState<{ savedAt: string | null; savedBy: string | null; unsubmitted: boolean }>({
    savedAt: null,
    savedBy: null,
    unsubmitted: false,
  });
  const [reloadKey, setReloadKey] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [note, setNote] = useState("");
  const [submitOpen, setSubmitOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [shareNote, setShareNote] = useState<{ text: string; ok: boolean } | null>(null);
  const [toolbarError, setToolbarError] = useState("");
  const [loadError, setLoadError] = useState("");
  const [pages, setPages] = useState(1);
  const [removed, setRemoved] = useState<DroppedContent | null>(null);
  const [importing, setImporting] = useState(false);
  const [importNote, setImportNote] = useState("");
  const [latestVersion, setLatestVersion] = useState(0);
  // The adviser's decision on the latest submitted version.
  const [latestReview, setLatestReview] = useState<ManuscriptReviewResult | null>(null);
  // The other members editing right now.
  const [others, setOthers] = useState<string[]>([]);
  const wordFileRef = useRef<HTMLInputElement>(null);

  // Who I am on the screen: the name and the colour of my cursor (the same colour on every screen).
  const user = useMemo(() => {
    const userId = Number(getStoredUserUid() ?? 0);

    return { name: getStoredUserName() || "A member", userId, color: cursorColor(userId) };
  }, []);
  const extensions = useMemo(() => createManuscriptExtensions(setPages, { provider, user }), [provider, user]);

  const revision = useRef(0);
  const dirty = useRef(false);
  const saving = useRef(false);
  // The last save was refused: wait for the next edit or the Try again button instead of retrying in a loop.
  const failed = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const saveRef = useRef<() => Promise<void>>(async () => {});
  // True while the whole draft is being replaced by an older version: that is not typing and is not counted.
  const skipActivity = useRef(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [versionsOpen, setVersionsOpen] = useState(false);
  const [full, setFull] = useState(false);
  const [zoom, setZoom] = useState(1);

  // The zoom is a per-browser convenience.
  useEffect(() => {
    try {
      const saved = Number(localStorage.getItem("pulse-manuscript-zoom"));
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (ZOOMS.includes(saved)) setZoom(saved);
    } catch {
      /* the zoom just starts at 100% */
    }
  }, []);

  const editor = useEditor({
    extensions,
    immediatelyRender: false,
    shouldRerenderOnTransaction: true,
    editable: false,
    editorProps: { attributes: { class: "manuscript-sheet", "aria-label": "Manuscript" } },
    onUpdate: ({ transaction }) => {
      // What another member typed is saved by their browser; only my own typing starts a save here.
      if (isChangeOrigin(transaction)) return;

      // Count what this member typed or deleted (the adviser's and the Dean's daily activity view).
      if (!skipActivity.current) {
        let added = 0;
        let removed = 0;

        for (const step of transaction.steps) {
          if (step instanceof ReplaceStep) {
            added += step.slice.size;
            removed += step.to - step.from;
          }
        }
        provider.recordActivity(added, removed);
      }

      dirty.current = true;
      failed.current = false;
      setState("dirty");
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => void saveRef.current(), AUTOSAVE_MS);
    },
  });
  useMovePicturesToFiles(editor);

  // The readable copy of the draft (what versions, the adviser and the Dean read). It says which change of the live document it includes.
  const save = useCallback(async () => {
    if (!editor) return;
    if (saving.current) return;
    if (!dirty.current) return;

    saving.current = true;
    dirty.current = false;
    setState("saving");

    try {
      const result = await saveManuscriptSnapshot(editor.getJSON(), provider.cursor);
      revision.current = result.draft_revision;
      setInfo({ savedAt: result.saved_at, savedBy: result.saved_by, unsubmitted: result.has_unsubmitted_changes });
      setMessage("");

      // A copy that is behind what the server already has is ignored: try again after this browser has caught up.
      if (result.stale) dirty.current = true;
      setState(dirty.current ? "dirty" : "saved");

      // Pasted pictures from other sites, odd links and styles cannot be kept. Show what is really saved.
      if (result.dropped.images + result.dropped.links + result.dropped.styles > 0) {
        // Only pictures and links are worth telling the student about; odd style values just fall back to the default.
        if (result.dropped.images + result.dropped.links > 0) setRemoved(result.dropped);
        if (result.content && !dirty.current) {
          const at = editor.state.selection.from;
          editor.commands.setContent(result.content, { emitUpdate: false });
          editor.commands.setTextSelection(Math.min(at, editor.state.doc.content.size));
        }
      }
    } catch (err) {
      dirty.current = true;
      failed.current = true;
      setMessage(errorMessage(err, "Your last changes could not be saved."));
      setState("error");
    }

    saving.current = false;

    // More typing arrived while saving: save again soon (unless something is wrong).
    if (dirty.current && !failed.current && !timer.current) {
      timer.current = setTimeout(() => void saveRef.current(), AUTOSAVE_MS);
    }
  }, [editor, provider]);

  useEffect(() => {
    saveRef.current = async () => {
      timer.current = null;
      await save();
    };
  }, [save]);

  // Open the manuscript: read the saved draft, join the live document (the first member to open it adds the starting text) and let people type.
  useEffect(() => {
    if (!editor) return;
    let cancelled = false;

    (async () => {
      try {
        const loaded = await fetchMyManuscript();
        if (cancelled) return;

        await provider.start(() => Y.encodeStateAsUpdate(prosemirrorJSONToYDoc(editor.schema, loaded.draft, "default")));
        if (cancelled) return;

        editor.setEditable(true, false);
        revision.current = loaded.draft_revision;
        setProjectId(loaded.project_id);
        setLatestVersion(loaded.versions.reduce((highest, item) => Math.max(highest, item.version_no), 0));
        setLatestReview([...loaded.versions].sort((a, b) => b.version_no - a.version_no)[0]?.review ?? null);
        setInfo({ savedAt: loaded.saved_at, savedBy: loaded.saved_by, unsubmitted: loaded.has_unsubmitted_changes });
        setState("saved");
      } catch (err) {
        if (!cancelled) setLoadError(errorMessage(err, "Unable to open the manuscript."));
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [editor, provider]);

  // Who else is editing: read from the shared cursors.
  useEffect(() => {
    const read = () => {
      const names = [...provider.awareness.getStates().entries()]
        .filter(([clientId, value]) => clientId !== provider.doc.clientID && (value as { user?: { name?: string } }).user?.name)
        .map(([, value]) => (value as { user: { name: string } }).user.name);
      setOthers([...new Set(names)]);
    };
    provider.awareness.on("change", read);

    return () => provider.awareness.off("change", read);
  }, [provider]);

  // Do not lose typing when the page is closed or left.
  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (dirty.current || saving.current || provider.pending) event.preventDefault();
    };
    window.addEventListener("beforeunload", warn);

    return () => {
      window.removeEventListener("beforeunload", warn);
      if (timer.current) clearTimeout(timer.current);
      if (dirty.current) void saveRef.current();
    };
  }, [provider]);

  // Be in step with the others and have the server hold the readable copy of exactly this text.
  async function flush() {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
    while (saving.current) await sleep(100);
    if (!(await provider.flush())) return false;

    dirty.current = true;
    failed.current = false;
    await save();
    while (saving.current) await sleep(100);

    return !dirty.current;
  }

  async function submit() {
    setSubmitting(true);
    setSubmitError("");

    try {
      let frozen = null;

      // Another member may save between my copy and my submit: when that happens, take a new copy and try again.
      for (let attempt = 0; attempt < 3 && !frozen; attempt += 1) {
        if (!(await flush())) {
          setSubmitError("Your latest changes are not saved yet. Fix the problem shown above, then try again.");
          setSubmitting(false);
          return;
        }

        try {
          frozen = await submitManuscriptVersion(revision.current, note);
        } catch (err) {
          if (!(err instanceof ApiError && err.status === 409 && attempt < 2)) throw err;
        }
      }

      if (!frozen) throw new Error("Unable to submit this version.");
      setLatestVersion((current) => Math.max(current, frozen.version_no ?? current + 1));
      setLatestReview(null);
      setInfo((current) => ({ ...current, unsubmitted: false }));
      setReloadKey((key) => key + 1);
      setSubmitOpen(false);
      setNote("");
    } catch (err) {
      setSubmitError(errorMessage(err, "Unable to submit this version."));
    }

    setSubmitting(false);
  }

  // A Word file is added at the end of the draft (nothing is replaced; Undo takes it back). It saves like any other typing.
  async function addWordFile(file: File | undefined) {
    if (wordFileRef.current) wordFileRef.current.value = "";
    if (!file || !editor) return;

    setImporting(true);
    setImportNote("");
    setToolbarError("");

    try {
      const imported = await importWordFile(file);

      if (imported.empty) {
        setToolbarError("That Word file has no text or pictures to add.");
      } else {
        editor.chain().focus("end").insertContent(imported.html).run();
        setImportNote(
          `Added "${file.name}" at the end of your draft. Check the headings, lists and tables, then adjust fonts and spacing if you need to.` +
            (imported.skippedPictures > 0
              ? ` ${imported.skippedPictures} ${imported.skippedPictures === 1 ? "picture" : "pictures"} could not be brought in; add ${imported.skippedPictures === 1 ? "it" : "them"} with the picture button.`
              : ""),
        );
      }
    } catch (err) {
      setToolbarError(err instanceof Error ? err.message : "That Word file could not be added.");
    }

    setImporting(false);
  }

  // While editing is closed for a defense the draft cannot be typed in, imported into or replaced; the server refuses it too.
  useEffect(() => {
    if (!editor || state === "loading") return;
    editor.setEditable(!lock, false);
  }, [editor, lock, state]);

  // The whole group's draft is replaced, for everyone editing.
  function useVersionAsDraft(content: JSONContent) {
    if (!editor || lock) return;
    // What is there now is kept in the history before it is replaced.
    void saveManuscriptSnapshot(editor.getJSON(), provider.cursor, true).catch(() => {});
    skipActivity.current = true;
    editor.commands.setContent(content, { emitUpdate: true });
    skipActivity.current = false;
  }

  // Escape leaves full screen.
  useEffect(() => {
    if (!full) return;
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && setFull(false);
    window.addEventListener("keydown", onKey);

    return () => window.removeEventListener("keydown", onKey);
  }, [full]);

  if (loadError) {
    return <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-600">{loadError}</p>;
  }

  const hasNewerChanges = info.unsubmitted || state === "dirty" || state === "saving";

  const status =
    state === "loading" ? "Opening..." :
    collabStatus === "offline" ? "No connection: your changes are kept here and are sent when it is back" :
    state === "saving" ? "Saving..." :
    state === "dirty" ? "Unsaved changes..." :
    state === "error" ? "Not saved" :
    info.savedAt ? `All changes saved · ${info.savedBy ?? "someone"}, ${formatDateTime(info.savedAt)}` : "Nothing typed yet";

  return (
    <div className="space-y-4">
      {lock && (
        <div role="status" className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm leading-6 text-amber-900">
          <p className="font-semibold">Editing is closed</p>
          <p className="mt-0.5">{lock.message}</p>
          {lock.defense_date && <p className="mt-0.5 text-xs">It opens again when the Dean records the result of your {lock.defense_type}.</p>}
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold text-[#203028]">Manuscript</h2>
          {state !== "loading" && (
            <p className={`mt-0.5 text-xs font-semibold ${latestVersion === 0 || hasNewerChanges || latestReview?.decision === "Needs Changes" ? "text-amber-700" : "text-[#1f7a4a]"}`}>
              {latestVersion === 0
                ? "Draft · nothing submitted to the Dean yet"
                : `Version ${latestVersion} ${
                    latestReview?.decision === "Approved"
                      ? "approved by the Dean"
                      : latestReview?.decision === "Needs Changes"
                        ? "needs changes: see the Dean's note in Versions"
                        : "submitted, waiting for the Dean"
                  }${hasNewerChanges ? " · your draft has newer changes the Dean cannot see yet" : ""}`}
            </p>
          )}
          <p role="status" className={`mt-0.5 text-xs ${state === "error" ? "text-red-600" : collabStatus === "offline" ? "text-amber-700" : "text-[#7b877f]"}`}>
            {status}
          </p>
          <p className="mt-0.5 text-[11px] text-[#9aa59e]">Everyone in your group and the Dean can see when each member works on the manuscript.</p>
          {others.length > 0 && (
            <p className="mt-0.5 text-xs font-semibold text-[#1f7a4a]">
              {others.join(", ")} {others.length === 1 ? "is" : "are"} also editing now
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={state === "loading" || projectId === null}
          onClick={() => setVersionsOpen(true)}
          title="The versions you submitted, compare them, read comments and similarity reports"
          className="rounded-full border border-[#cfe0d3] bg-white px-4 py-2.5 text-xs font-semibold text-[#123f2b] hover:bg-[#f3f8f4] disabled:opacity-50"
        >
          Versions{latestVersion > 0 ? ` (${latestVersion})` : ""}
        </button>
        <button
          type="button"
          disabled={state === "loading" || projectId === null}
          onClick={() => setHistoryOpen(true)}
          title="See every edit since the start, who made it, and go back to an earlier copy"
          className="flex items-center gap-2 rounded-full border border-[#cfe0d3] bg-white px-4 py-2.5 text-xs font-semibold text-[#123f2b] hover:bg-[#f3f8f4] disabled:opacity-50"
        >
          <ClockIcon /> History
        </button>
        <button
          type="button"
          disabled={state === "loading"}
          onClick={async () => {
            try {
              const result = await shareManuscriptWithAdvisers();
              setShareNote({ ok: true, text: "Your Capstone and Technical advisers were told to read Version " + result.version_no + "." });
            } catch (err) {
              setShareNote({ ok: false, text: errorMessage(err, "Could not share with your advisers.") });
            }
          }}
          title="Tell your Capstone adviser and your Technical adviser to read your latest submitted version and comment on it"
          className="rounded-full border border-[#cfe0d3] bg-white px-4 py-2.5 text-xs font-semibold text-[#123f2b] hover:bg-[#f3f8f4] disabled:opacity-50"
        >
          Share with my advisers
        </button>
        <button
          type="button"
          disabled={state === "loading" || !(info.unsubmitted || state === "dirty" || state === "saving")}
          onClick={() => {
            setSubmitError("");
            setSubmitOpen(true);
          }}
          className="rounded-full bg-[#123f2b] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#0f3324] disabled:opacity-50"
        >
          Submit version
        </button>
        </div>
      </div>
      {shareNote && (
        <p role="status" className={`mt-2 text-xs font-semibold ${shareNote.ok ? "text-[#2f6b3c]" : "text-[#b42318]"}`}>
          {shareNote.text}
        </p>
      )}

      {historyOpen && projectId !== null && (
        <ManuscriptTimeline projectId={projectId} onClose={() => setHistoryOpen(false)} onRestore={useVersionAsDraft} />
      )}

      {state === "error" && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
          <p>{message}</p>
          <button
            type="button"
            onClick={() => {
              failed.current = false;
              void save();
            }}
            className="rounded-full bg-red-600 px-4 py-1.5 font-semibold text-white hover:bg-red-700">
            Try again
          </button>
        </div>
      )}

      <PasteNote />

      {removed && (
        <div role="status" className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          <p>
            Some of what you pasted cannot be kept in the document and was left out:{" "}
            {[
              removed.images > 0 && `${removed.images} ${removed.images === 1 ? "picture" : "pictures"} (add pictures with the picture button in the toolbar)`,
              removed.links > 0 && `${removed.links} ${removed.links === 1 ? "link" : "links"} (the words stay)`,
            ]
              .filter(Boolean)
              .join(", ")}
            . The rest of your text was saved.
          </p>
          <button type="button" onClick={() => setRemoved(null)} className="rounded-full border border-amber-300 px-3 py-1 font-semibold hover:bg-amber-100">
            Dismiss
          </button>
        </div>
      )}

      {importNote && (
        <div role="status" className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-[#cfe0d3] bg-[#f3f8f4] px-4 py-3 text-xs text-[#123f2b]">
          <p>{importNote}</p>
          <button type="button" onClick={() => setImportNote("")} className="rounded-full border border-[#cfe0d3] px-3 py-1 font-semibold hover:bg-[#e8f1ea]">
            Dismiss
          </button>
        </div>
      )}

      {toolbarError && (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
          {toolbarError}
        </p>
      )}

      <div className="grid items-start gap-4">
        {(() => {
        const card = (
        <div className={full ? "fixed inset-0 z-[70] flex flex-col overflow-hidden bg-[#eef2ee]" : "overflow-hidden rounded-2xl border border-[#dfe8df] bg-[#eef2ee]"}>
          {editor && <Toolbar editor={editor} onError={setToolbarError} />}
          <PagedScroll pages={pages} zoom={zoom} outerClassName={full ? "flex min-h-0 flex-1 flex-col" : ""} className={full ? "min-h-0 flex-1 p-5" : "max-h-[82vh] p-5"}>
            <ZoomBox zoom={zoom}>
              <EditorContent editor={editor} />
            </ZoomBox>
          </PagedScroll>
          <div className="flex items-center justify-between border-t border-[#dfe8df] bg-white px-4 py-2 text-xs text-[#59645d]">
            <span>{pages} {pages === 1 ? "page" : "pages"}</span>
            <span className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={!editor || state === "loading" || importing || !!lock}
                onClick={() => wordFileRef.current?.click()}
                className="rounded-full border border-[#cfe0d3] bg-[#f3f8f4] px-3 py-1 text-xs font-semibold text-[#123f2b] hover:bg-[#e8f1ea] disabled:opacity-50"
              >
                {importing ? "Reading the file..." : "Import from Word"}
              </button>
              <input
                ref={wordFileRef}
                type="file"
                accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                className="sr-only"
                aria-label="Choose a Word file"
                onChange={(event) => void addWordFile(event.target.files?.[0])}
              />
              <button type="button" disabled={!editor || projectId === null} onClick={() => setExportOpen(true)} className="rounded-full border border-[#cfe0d3] bg-[#f3f8f4] px-3 py-1 text-xs font-semibold text-[#123f2b] hover:bg-[#e8f1ea] disabled:opacity-50">
                Export PDF / Word
              </button>
            </span>
            <span className="flex items-center gap-3">
              <select
                aria-label="Zoom"
                value={zoom}
                onChange={(event) => {
                  const next = Number(event.target.value);
                  setZoom(next);
                  try {
                    localStorage.setItem("pulse-manuscript-zoom", String(next));
                  } catch {
                    /* not saved, still applied */
                  }
                }}
                className="rounded-full border border-[#cfe0d3] bg-[#f3f8f4] px-2 py-1 text-xs font-semibold text-[#123f2b]"
              >
                {ZOOMS.map((value) => (
                  <option key={value} value={value}>
                    {Math.round(value * 100)}%
                  </option>
                ))}
              </select>
              <button type="button" onClick={() => setFull((value) => !value)} className="rounded-full border border-[#cfe0d3] bg-[#f3f8f4] px-3 py-1 text-xs font-semibold text-[#123f2b] hover:bg-[#e8f1ea]">
                {full ? "Exit full screen" : "Full screen"}
              </button>
              {editor ? wordCount(editor.getText()).toLocaleString("en-PH") : 0} words
            </span>
          </div>
        </div>
        );

        return full ? createPortal(card, document.body) : card;
      })()}

        {versionsOpen && (
          <div className="fixed inset-0 z-40 flex justify-end bg-black/30" onClick={() => setVersionsOpen(false)}>
            <aside role="dialog" aria-modal="true" aria-label="Versions" onClick={(event) => event.stopPropagation()} className="h-full w-full max-w-md space-y-4 overflow-y-auto bg-white p-5 shadow-2xl">
              <button type="button" onClick={() => setVersionsOpen(false)} className="float-right rounded-full border border-[#dfe8df] px-4 py-1.5 text-xs font-semibold hover:bg-[#f3f7f1]">
                Close
              </button>
              {projectId !== null && <SimilarityReports projectId={projectId} reloadKey={reloadKey} />}
              <h3 className="text-base font-semibold text-[#203028]">Versions</h3>
              <p className="mb-3 mt-1 text-xs text-[#7b877f]">
                Each version is frozen when you submit it. The Dean reads these, not your draft.
              </p>
              {projectId !== null && <ManuscriptHistory projectId={projectId} reloadKey={reloadKey} onUseAsDraft={useVersionAsDraft} />}
            </aside>
          </div>
        )}
      </div>

      {exportOpen && editor && projectId !== null && (
        <ManuscriptExportDialog projectId={projectId} loadMyGroup label="Draft" getContent={() => editor.getJSON()} onClose={() => setExportOpen(false)} />
      )}

      {submitOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
          <div role="dialog" aria-modal="true" aria-label="Submit version" className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h3 className="text-lg font-semibold text-[#203028]">Submit a version</h3>
            <p className="mt-2 text-sm text-[#59645d]">
              This freezes what you have now as the next version. It cannot be changed afterwards, and you can keep editing your draft.
            </p>
            <label className="mt-4 block text-xs font-semibold text-[#203028]">
              What changed? (optional)
              <textarea
                value={note}
                onChange={(event) => setNote(event.target.value)}
                rows={3}
                maxLength={300}
                placeholder="For example: Revised Chapter 2 based on the Dean's comments"
                className="mt-2 w-full rounded-lg border border-[#dfe8df] px-3 py-2.5 text-sm outline-none focus:border-[#123f2b] focus:ring-2 focus:ring-[#d7f7d8]"
              />
            </label>
            {submitError && (
              <p role="alert" className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-600">
                {submitError}
              </p>
            )}
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setSubmitOpen(false)} className="rounded-full border border-[#dfe8df] px-5 py-2 text-xs font-semibold hover:bg-[#f3f7f1]">
                Cancel
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void submit()}
                className="rounded-full bg-[#123f2b] px-5 py-2 text-xs font-semibold text-white hover:bg-[#0f3324] disabled:opacity-60"
              >
                {submitting ? "Submitting..." : "Submit version"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
