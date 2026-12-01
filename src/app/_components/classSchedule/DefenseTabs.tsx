"use client";

import { useEffect, useState, type ReactNode } from "react";
import DeanClassSchedule from "./DeanClassSchedule";
import StudentClassSchedule from "./StudentClassSchedule";

type Tab = "defenses" | "class-schedule";

// The two views of a Defense page: the defenses themselves, and the Class Schedule (when each section has class, so a defense is never scheduled over it).
// A notice about a class schedule opens the page on its tab (?tab=class-schedule).
export default function DefenseTabs({ role, children }: { role: "Dean" | "Adviser" | "Student"; children: ReactNode }) {
  const [tab, setTab] = useState<Tab>("defenses");

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("tab") === "class-schedule") queueMicrotask(() => setTab("class-schedule"));
  }, []);

  function choose(next: Tab) {
    setTab(next);
    const url = new URL(window.location.href);

    if (next === "class-schedule") url.searchParams.set("tab", "class-schedule");
    else url.searchParams.delete("tab");
    window.history.replaceState(null, "", url);
  }

  return (
    <div>
      <div role="tablist" aria-label="Defense page views" className="mx-auto mb-6 flex max-w-6xl">
        <div className="inline-flex rounded-xl border border-[#dfe8df] bg-[#f3f7f1] p-1">
          {(
            [
              ["defenses", "Defenses"],
              ["class-schedule", "Class Schedule"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={tab === key}
              onClick={() => choose(key)}
              className={`rounded-lg px-5 py-2 text-sm font-semibold transition ${tab === key ? "bg-white text-[#123f2b] shadow-sm" : "text-[#59645d] hover:text-[#203028]"}`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {tab === "defenses" ? children : role === "Student" ? <StudentClassSchedule /> : <DeanClassSchedule role={role} />}
    </div>
  );
}
