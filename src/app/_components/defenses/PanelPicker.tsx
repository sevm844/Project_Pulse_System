"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";

type Person = { user_id: number; name: string };

// The panel as ONE dropdown: a button that shows who is chosen and opens a scrollable list with a search box and a tick for each panelist.
// It stays the same size however many panelists the system has. The list is drawn on the page itself so no dialog or table can cut it off.
export default function PanelPicker({ panelists, value, onToggle, label = "Panel", disabled = false }: { panelists: Person[]; value: number[]; onToggle: (id: number) => void; label?: string; disabled?: boolean }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const button = useRef<HTMLButtonElement>(null);
  const popup = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState({ top: 0, left: 0, width: 288 });

  useLayoutEffect(() => {
    if (!open || !button.current) return;
    const rect = button.current.getBoundingClientRect();
    const width = Math.max(rect.width, 288);
    setPlace({ top: Math.min(rect.bottom + 4, window.innerHeight - 340), left: Math.max(8, Math.min(rect.left, window.innerWidth - width - 8)), width });
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const clickAway = (event: globalThis.MouseEvent) => {
      if (!popup.current?.contains(event.target as Node) && !button.current?.contains(event.target as Node)) setOpen(false);
    };
    const escape = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", clickAway);
    document.addEventListener("keydown", escape);

    return () => {
      document.removeEventListener("mousedown", clickAway);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  const shown = useMemo(() => panelists.filter((p) => p.name.toLowerCase().includes(query.trim().toLowerCase())), [panelists, query]);
  const names = value.map((id) => panelists.find((p) => p.user_id === id)?.name ?? "Panelist");
  const summary = names.length === 0 ? "Select the panel" : names.length <= 2 ? names.join(", ") : `${names.slice(0, 2).join(", ")} +${names.length - 2} more`;

  return (
    <>
      <button
        ref={button}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={label}
        onClick={() => {
          setQuery("");
          setOpen((current) => !current);
        }}
        className="flex h-10 w-full max-w-md items-center justify-between gap-3 rounded-lg border border-[#dfe8df] bg-white px-3 text-left text-sm hover:bg-[#f8faf7] disabled:opacity-50"
      >
        <span className={`truncate ${names.length === 0 ? "text-[#9aa59e]" : "font-semibold text-[#203028]"}`}>{summary}</span>
        <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0 text-[#59645d]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>

      {open &&
        createPortal(
          <div
            ref={popup}
            role="listbox"
            aria-multiselectable="true"
            aria-label={label}
            style={{ top: place.top, left: place.left, width: place.width }}
            className="fixed z-[120] rounded-xl border border-[#dfe8df] bg-white p-2 shadow-[0_16px_42px_rgba(31,42,36,0.18)]"
          >
            {panelists.length > 6 && (
              <input
                autoFocus
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search panelists"
                className="mb-2 h-9 w-full rounded-lg border border-[#dfe8df] px-3 text-xs outline-none focus:ring-2 focus:ring-[#d7f7d8]"
              />
            )}
            <div className="max-h-60 overflow-y-auto">
              {panelists.length === 0 && <p className="px-2 py-2 text-xs text-[#7b877f]">No panelists have an account yet.</p>}
              {panelists.length > 0 && shown.length === 0 && <p className="px-2 py-2 text-xs text-[#7b877f]">No panelist matches.</p>}
              {shown.map((p) => (
                <label key={p.user_id} className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-2 text-sm text-[#203028] hover:bg-[#f3f7f1]">
                  <input type="checkbox" checked={value.includes(p.user_id)} onChange={() => onToggle(p.user_id)} />
                  <span className="truncate">{p.name}</span>
                </label>
              ))}
            </div>
            <p className="mt-1 border-t border-[#edf2ec] px-2 pt-2 text-[11px] text-[#7b877f]">{value.length} selected</p>
          </div>,
          document.body,
        )}
    </>
  );
}
