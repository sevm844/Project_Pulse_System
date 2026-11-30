"use client";

import { useEffect, useState } from "react";
import { NOTE_EVENT } from "./paste";

// Tells the student what happened to what they pasted or dropped (pictures being added, pictures that could not be copied).
export default function PasteNote() {
  const [note, setNote] = useState<{ message: string; tone: "info" | "warn" } | null>(null);

  useEffect(() => {
    const show = (event: Event) => setNote((event as CustomEvent<{ message: string; tone: "info" | "warn" }>).detail);
    window.addEventListener(NOTE_EVENT, show);

    return () => window.removeEventListener(NOTE_EVENT, show);
  }, []);

  if (!note) return null;

  return (
    <div
      role="status"
      className={`flex flex-wrap items-start justify-between gap-3 rounded-xl border px-4 py-3 text-xs ${
        note.tone === "warn" ? "border-amber-200 bg-amber-50 text-amber-900" : "border-[#cfe0d3] bg-[#f3f8f4] text-[#123f2b]"
      }`}
    >
      <p>{note.message}</p>
      <button type="button" onClick={() => setNote(null)} className="rounded-full border border-current px-3 py-1 font-semibold opacity-80 hover:opacity-100">
        Dismiss
      </button>
    </div>
  );
}
