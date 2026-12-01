"use client";

import { useEffect, useMemo, useState } from "react";
import { apiFetch } from "../../_lib/api";
import { compareNames } from "../../_lib/alphabet";
import { fetchAvailableAdvisers, type NamedAdviser } from "../../_lib/advisers";
import { errorMessage, type ApiGroup } from "../../_lib/groups";

const selectClass = "mt-1.5 block w-full rounded-lg border border-[#dfe8df] bg-white px-3 py-2 text-xs outline-none focus:ring-2 focus:ring-[#d7f7d8] disabled:opacity-60";

// When an adviser leaves or goes on leave, the Dean moves all of their open groups to another adviser in one step (instead of group by group).
// Closed groups never move, and work a group already handed in stays with it. The students and both advisers are told.
export default function MoveAdviserGroups({ onMoved }: { onMoved: () => void }) {
  const [groups, setGroups] = useState<ApiGroup[] | null>(null);
  const [advisers, setAdvisers] = useState<NamedAdviser[]>([]);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function load() {
    try {
      const [list, people] = await Promise.all([apiFetch<ApiGroup[]>("/groups"), fetchAvailableAdvisers()]);
      setGroups(list);
      setAdvisers(people);
    } catch (err) {
      setError(errorMessage(err, "The advisers could not be loaded."));
    }
  }

  useEffect(() => {
    queueMicrotask(() => void load());
  }, []);

  // Advisers who hold open groups (a disabled adviser still appears, so their groups can be moved).
  const holders = useMemo(() => {
    const map = new Map<number, { name: string; count: number }>();

    for (const group of groups ?? []) {
      if (group.group_status === "Closed" || !group.adviser) continue;
      const entry = map.get(group.adviser.user_id) ?? { name: group.adviser.name, count: 0 };
      entry.count += 1;
      map.set(group.adviser.user_id, entry);
    }

    return [...map.entries()].sort((a, b) => compareNames(a[1].name, b[1].name));
  }, [groups]);

  const count = holders.find(([id]) => String(id) === from)?.[1].count ?? 0;

  async function move() {
    setBusy(true);
    setError("");
    setNotice("");

    try {
      const result = await apiFetch<{ moved: number }>(`/advisers/${from}/reassign-groups`, { method: "POST", body: JSON.stringify({ to_adviser_id: Number(to) }) });
      setNotice(`${result.moved} group${result.moved === 1 ? "" : "s"} moved to the new adviser.`);
      setConfirming(false);
      setFrom("");
      setTo("");
      await load();
      onMoved();
    } catch (err) {
      setError(errorMessage(err, "These groups could not be moved."));
    }

    setBusy(false);
  }

  return (
    <div>
      <p className="text-xs leading-5 text-[#7b877f]">When an adviser leaves, move all of their open groups to another adviser in one step. Closed groups stay, and work already handed in stays with the group.</p>

      <label className="mt-3 block text-xs font-semibold text-[#59645d]">
        From
        <select value={from} onChange={(event) => { setFrom(event.target.value); setConfirming(false); }} className={selectClass} disabled={groups === null}>
          <option value="">{groups === null ? "Loading..." : holders.length === 0 ? "No adviser has an open group" : "Choose an adviser"}</option>
          {holders.map(([id, entry]) => (
            <option key={id} value={id}>
              {entry.name} ({entry.count} open)
            </option>
          ))}
        </select>
      </label>

      <label className="mt-3 block text-xs font-semibold text-[#59645d]">
        To
        <select value={to} onChange={(event) => { setTo(event.target.value); setConfirming(false); }} className={selectClass}>
          <option value="">Choose an adviser</option>
          {advisers
            .filter((adviser) => String(adviser.user_id) !== from)
            .map((adviser) => (
              <option key={adviser.user_id} value={adviser.user_id}>
                {adviser.name}
              </option>
            ))}
        </select>
      </label>

      {!confirming ? (
        <button type="button" disabled={!from || !to} onClick={() => setConfirming(true)} className="mt-3 w-full rounded-full border border-[#dfe8df] px-4 py-2 text-xs font-semibold text-[#203028] hover:bg-[#edf9e9] disabled:opacity-50">
          Move {count || ""} group{count === 1 ? "" : "s"}
        </button>
      ) : (
        <div className="mt-3 rounded-xl bg-[#f8faf7] p-3 text-xs text-[#59645d]">
          Move {count} open group{count === 1 ? "" : "s"}? The students and both advisers are told.
          <div className="mt-2 flex gap-2">
            <button type="button" disabled={busy} onClick={() => void move()} className="rounded-full bg-[#123f2b] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0f3324] disabled:opacity-60">
              {busy ? "Moving..." : "Yes, move"}
            </button>
            <button type="button" onClick={() => setConfirming(false)} className="rounded-full border border-[#dfe8df] px-4 py-2 text-xs font-semibold hover:bg-[#f3f7f1]">
              Cancel
            </button>
          </div>
        </div>
      )}

      {error && <p role="alert" className="mt-3 text-xs text-red-600">{error}</p>}
      {notice && <p role="status" className="mt-3 text-xs text-[#2f6f3a]">{notice}</p>}
    </div>
  );
}
