"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import CloseX from "../CloseX";
import TicketFace from "./TicketFace";
import { errorMessage } from "../../_lib/groups";
import { fetchTicketDesignInfo, resetTicketDesign, saveTicketDesign, type TicketDesign } from "../../_lib/goldenTicket";
import { tidyTicketImage } from "../../_lib/ticketImage";

// The Dean's screen for the look of the Golden Ticket: he uploads a picture of the ticket, sees it as the students will, and saves it. "Use the built-in design" puts the
// web app's own drawing back. The browser trims the plain border and shrinks the picture first; it cannot remove a watermark or straighten a crooked photo.
export default function GoldenTicketDesignDialog({ onClose }: { onClose: () => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [design, setDesign] = useState<TicketDesign | null>(null);
  const [pending, setPending] = useState<{ blob: Blob; url: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let cancelled = false;

    fetchTicketDesignInfo()
      .then((info) => {
        if (!cancelled) setDesign(info);
      })
      .catch((err) => {
        if (!cancelled) setError(errorMessage(err, "Unable to read the current design."));
      });

    return () => {
      cancelled = true;
    };
  }, []);

  // The address of the prepared picture is released when it is replaced or the dialog closes.
  useEffect(() => {
    const url = pending?.url;
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [pending]);

  async function choose(file: File | undefined) {
    if (!file) return;
    setError("");
    setNotice("");
    setBusy(true);

    try {
      if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) throw new Error("Use a PNG, JPEG or WebP picture of the ticket.");
      const { blob, width } = await tidyTicketImage(file);
      if (width < 300) throw new Error("The picture is too small. Use one at least 300 pixels wide.");
      setPending({ blob, url: URL.createObjectURL(blob) });
    } catch (err) {
      setPending(null);
      setError(err instanceof Error ? err.message : "The picture could not be prepared.");
    }

    if (input.current) input.current.value = "";
    setBusy(false);
  }

  async function save() {
    if (!pending) return;
    setBusy(true);
    setError("");

    try {
      setDesign(await saveTicketDesign(pending.blob));
      setPending(null);
      setNotice("Saved. Students now see this ticket.");
    } catch (err) {
      setError(errorMessage(err, "Unable to save the design."));
    }

    setBusy(false);
  }

  async function reset() {
    if (!window.confirm("Go back to the design built into the system? Your uploaded picture will be removed.")) return;
    setBusy(true);
    setError("");

    try {
      setDesign(await resetTicketDesign());
      setNotice("The built-in design is back.");
    } catch (err) {
      setError(errorMessage(err, "Unable to change the design."));
    }

    setBusy(false);
  }

  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[#1f2a24]/60 p-3 sm:p-6">
      <div role="dialog" aria-modal="true" aria-label="Golden Ticket design" className="flex max-h-[92dvh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-[0_24px_70px_rgba(31,42,36,0.3)]">
        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-[#edf2ec] px-5 py-4">
          <div>
            <h2 className="text-lg font-semibold tracking-tight text-[#203028]">Golden Ticket design</h2>
            <p className="mt-0.5 text-xs text-[#7b877f]">The picture every team sees when you give it the Golden Ticket.</p>
          </div>
          <CloseX onClick={onClose} />
        </div>

        <div className="space-y-4 overflow-y-auto px-5 py-5">
          <div className="rounded-xl border border-[#e8d9a6] bg-[#fffaf0] p-4">
            <p className="mb-3 text-xs font-semibold text-[#59645d]">{pending ? "New design (not saved yet)" : design?.custom ? "Current design (your picture)" : "Current design (built into the system)"}</p>
            <div className="mx-auto max-w-xl">
              <TicketFace custom={design?.custom ?? false} version={design?.version ?? null} preview={pending?.url ?? null} />
            </div>
          </div>

          <p className="text-xs leading-5 text-[#59645d]">
            Upload a clean, straight picture of the ticket (PNG, JPEG or WebP). The system cuts away the plain border around it and makes it a good size. It cannot remove a watermark or straighten a crooked photo,
            so use the original design exported as a picture if you can.
          </p>

          {error && (
            <p role="alert" className="text-xs font-semibold text-[#b42318]">
              {error}
            </p>
          )}
          {notice && (
            <p role="status" className="text-xs font-semibold text-[#123f2b]">
              {notice}
            </p>
          )}

          <input ref={input} type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" tabIndex={-1} onChange={(event) => void choose(event.target.files?.[0])} />

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => input.current?.click()}
              className="rounded-lg border border-[#cfe0d3] bg-white px-4 py-2 text-xs font-semibold text-[#123f2b] hover:bg-[#f3f8f4] disabled:opacity-50"
            >
              {pending ? "Choose another picture" : "Choose a picture"}
            </button>
            {pending && (
              <button type="button" disabled={busy} onClick={() => void save()} className="rounded-lg bg-[#123f2b] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0f3324] disabled:opacity-40">
                {busy ? "Saving..." : "Save this design"}
              </button>
            )}
            {!pending && design?.custom && (
              <button type="button" disabled={busy} onClick={() => void reset()} className="rounded-lg border border-[#dfe3eb] px-4 py-2 text-xs font-semibold text-[#b42318] hover:bg-[#fdf3f2] disabled:opacity-50">
                Use the built-in design
              </button>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
