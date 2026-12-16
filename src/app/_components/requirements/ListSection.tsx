"use client";

import { useState, type ReactNode } from "react";

// A titled block of rows with a grey header bar that opens and closes, like the school's LMS ("Upcoming Assignments", "Past Assignments").
// The rows go inside as <li> items; they are separated by thin lines. Use it for any list of assignments so every tab looks the same.
export default function ListSection({
  title,
  count,
  children,
}: {
  title: string;
  count: number;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(true);

  return (
    <section className="overflow-hidden rounded-xl border border-[#dfe8df] bg-white">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        className="flex w-full items-center gap-3 bg-[#f1f5f0] px-4 py-3 text-left transition hover:bg-[#e9f0e8]"
      >
        <svg viewBox="0 0 12 12" aria-hidden="true" className={`h-3 w-3 shrink-0 text-[#59645d] transition-transform ${open ? "" : "-rotate-90"}`} fill="currentColor">
          <path d="M2 4h8L6 9z" />
        </svg>
        <span className="text-sm font-semibold text-[#203028]">{title}</span>
        <span className="text-xs text-[#7b877f]">{count}</span>
      </button>
      {open && <ul className="divide-y divide-[#edf2ec] border-t border-[#dfe8df]">{children}</ul>}
    </section>
  );
}
