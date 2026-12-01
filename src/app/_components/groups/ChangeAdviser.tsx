"use client";

import { useState } from "react";
import { apiFetch } from "../../_lib/api";
import { fetchAvailableAdvisers, type NamedAdviser } from "../../_lib/advisers";
import { errorMessage, type ApiGroup } from "../../_lib/groups";

// The Dean changes a group's AppDev adviser (the one who guides it up to the Proposal Defense) from the group's own page: an adviser left, was
// disabled, has too many groups, or the group was given to the wrong person. Work the group already handed in stays with it.
export default function ChangeAdviser({ group, onChanged }: { group: ApiGroup; onChanged: (updated: ApiGroup, name: string) => void }) {
  const [open, setOpen] = useState(false);
  const [advisers, setAdvisers] = useState<NamedAdviser[] | null>(null);
  const [chosen, setChosen] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function show() {
    setOpen(true);
    setError("");

    if (advisers === null) {
      try {
        setAdvisers(await fetchAvailableAdvisers());
      } catch (err) {
        setError(errorMessage(err, "The advisers could not be loaded."));
      }
    }
  }

  async function save() {
    const adviser = (advisers ?? []).find((item) => String(item.user_id) === chosen);
    if (!adviser) return;

    setBusy(true);
    setError("");

    try {
      const updated = await apiFetch<ApiGroup>(`/groups/${group.group_id}/adviser`, { method: "PUT", body: JSON.stringify({ adviser_id: adviser.user_id }) });
      setOpen(false);
      setChosen("");
      onChanged(updated, adviser.name);
    } catch (err) {
      setError(errorMessage(err, "The adviser could not be changed."));
    }

    setBusy(false);
  }

  if (group.group_status === "Closed") return null;

  if (!open) {
    return (
      <button type="button" onClick={() => void show()} className="rounded-lg border border-[#dfe8df] px-4 py-2 text-xs font-semibold hover:bg-[#f3f7f1]">
        Change adviser
      </button>
    );
  }

  const options = (advisers ?? []).filter((item) => item.user_id !== group.adviser?.user_id);

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#dfe8df] bg-[#fbfdfb] p-2">
      <select
        value={chosen}
        onChange={(event) => setChosen(event.target.value)}
        aria-label="New adviser"
        className="w-48 rounded-lg border border-[#dfe8df] bg-white px-3 py-2 text-xs outline-none focus:ring-2 focus:ring-[#d7f7d8]"
      >
        <option value="">{advisers === null && !error ? "Loading..." : "Choose the new adviser"}</option>
        {options.map((item) => (
          <option key={item.user_id} value={item.user_id}>
            {item.name}
          </option>
        ))}
      </select>
      <button type="button" disabled={!chosen || busy} onClick={() => void save()} className="rounded-lg bg-[#123f2b] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0f3324] disabled:opacity-50">
        {busy ? "Saving..." : "Save"}
      </button>
      <button type="button" onClick={() => setOpen(false)} className="rounded-lg border border-[#dfe8df] px-4 py-2 text-xs font-semibold hover:bg-[#f3f7f1]">
        Cancel
      </button>
      {error && <p role="alert" className="w-full text-xs text-red-600">{error}</p>}
    </div>
  );
}
