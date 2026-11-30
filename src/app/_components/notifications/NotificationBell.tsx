"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { apiFetch } from "../../_lib/api";
import { getStoredToken } from "../../_utils/authStorage";
import {
  announceNotificationsChanged,
  fetchNotifications,
  NOTIFICATIONS_CHANGED_EVENT,
  timeAgo,
  type ApiNotification,
} from "../../_lib/notifications";

const DOCUMENT = "M7 3h7l4 4v13a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM14 3v4h4M9 12h6M9 16h6";

// What a notice is about, in plain words, from its type (small text and a drawn icon, never a pill).
const KIND: Record<string, { label: string; icon: string }> = {
  defense: { label: "Defense", icon: "M8 2v3M16 2v3M4 8h16M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z" },
  group: { label: "Group", icon: "M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3 19c0-3 2.7-5 6-5s6 2 6 5M16 6a2.5 2.5 0 0 1 0 5M18 19c0-2-1-3.5-2.5-4.3" },
  account: { label: "Account", icon: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM5 20c0-3.5 3-6 7-6s7 2.5 7 6" },
  manuscript: { label: "Manuscript", icon: DOCUMENT },
  consultation: { label: "Consultation", icon: DOCUMENT },
  requirements: { label: "Assignment", icon: DOCUMENT },
  requirement: { label: "Assignment", icon: DOCUMENT },
  grammar: { label: "Grammar check", icon: DOCUMENT },
  records: { label: "Records", icon: "M4 7a1 1 0 0 1 1-1h5l2 2h7a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7z" },
};
const OTHER = { label: "Notice", icon: "M12 4a5 5 0 0 0-5 5v3l-1.5 3h13L17 12V9a5 5 0 0 0-5-5zM10 18a2 2 0 0 0 4 0" };

// The header bell. It shows how many notices are unread and opens a small window under it (newest first, unread marked); the full list stays one link away.
export default function NotificationBell({ href }: { href: string }) {
  const router = useRouter();
  const [unread, setUnread] = useState(0);
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<ApiNotification[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [filter, setFilter] = useState<"all" | "unread">("all");
  const box = useRef<HTMLDivElement>(null);

  const refresh = useCallback(async () => {
    if (!getStoredToken()) return;

    try {
      const feed = await fetchNotifications();
      setUnread(feed.unread_count);
      setItems(feed.items);
      setFailed(false);
    } catch {
      // The bell is only a hint. A failed refresh must never disturb the page.
      setFailed(true);
    }
  }, []);

  useEffect(() => {
    queueMicrotask(() => void refresh());
    const timer = window.setInterval(() => void refresh(), 60000);
    window.addEventListener(NOTIFICATIONS_CHANGED_EVENT, refresh);

    return () => {
      window.clearInterval(timer);
      window.removeEventListener(NOTIFICATIONS_CHANGED_EVENT, refresh);
    };
  }, [refresh]);

  useEffect(() => {
    if (!open) return;

    const onDown = (event: MouseEvent) => {
      if (box.current && !box.current.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };

    document.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey);

    return () => {
      document.removeEventListener("mousedown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  function toggle() {
    if (!open) void refresh();
    setOpen((value) => !value);
  }

  async function openItem(item: ApiNotification) {
    setOpen(false);

    if (!item.is_read) {
      setItems((list) => list?.map((entry) => (entry.notification_id === item.notification_id ? { ...entry, is_read: true } : entry)) ?? list);
      setUnread((count) => Math.max(0, count - 1));

      try {
        await apiFetch(`/notifications/${item.notification_id}/read`, { method: "PUT" });
        announceNotificationsChanged();
      } catch {
        // The page still opens if marking it read failed.
      }
    }

    if (item.link) router.push(item.link);
  }

  async function markAllRead() {
    try {
      await apiFetch("/notifications/read-all", { method: "PUT" });
      setItems((list) => list?.map((entry) => ({ ...entry, is_read: true })) ?? list);
      setUnread(0);
      announceNotificationsChanged();
    } catch {
      setFailed(true);
    }
  }

  const all = items ?? [];
  const shown = (filter === "unread" ? all.filter((item) => !item.is_read) : all).slice(0, 12);

  return (
    <div ref={box} className="relative">
      <button
        type="button"
        onClick={toggle}
        aria-label={unread > 0 ? `Notifications, ${unread} unread` : "Notifications"}
        aria-expanded={open}
        title="Notifications"
        className={`relative flex h-10 w-10 items-center justify-center rounded-lg border bg-white transition hover:bg-[#f3f7f1] ${open ? "border-[#123f2b]" : "border-[#dfe8df]"}`}
      >
        <Image src="/nav/notifications.png" alt="" width={18} height={18} />

        {unread > 0 && (
          <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#123f2b] px-1 text-[9px] font-semibold text-white">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Notifications"
          className="fixed inset-x-3 top-[72px] z-[80] overflow-hidden rounded-2xl border border-[#dfe8df] bg-white shadow-[0_24px_60px_rgba(18,63,43,0.18)] sm:absolute sm:inset-x-auto sm:right-0 sm:top-12 sm:w-[400px]"
        >
          {/* A soft holographic sheen in the system greens only: a moving-looking gradient, a light glare and a thin bright edge. */}
          <div className="relative flex items-center justify-between gap-3 overflow-hidden bg-[linear-gradient(115deg,#0d3323_0%,#1f6b3a_32%,#4ac214_52%,#2c7a3b_68%,#0f3a27_100%)] px-5 py-4 text-white">
            <span aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_18%_0%,rgba(255,255,255,0.38),transparent_45%),radial-gradient(circle_at_85%_120%,rgba(168,232,122,0.45),transparent_50%)]" />
            <span aria-hidden="true" className="pointer-events-none absolute -inset-y-4 left-[38%] w-12 rotate-[20deg] bg-white/15 blur-md" />
            <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-[#d7f7d8] to-transparent" />
            <div className="relative">
              <h3 className="text-sm font-semibold">Notifications</h3>
              <p className="mt-0.5 text-[11px] text-[#e3f5dc]">{unread === 0 ? "You are all caught up" : `${unread} unread`}</p>
            </div>
            <button
              type="button"
              onClick={() => void markAllRead()}
              disabled={unread === 0}
              className="relative text-[11px] font-semibold text-white hover:underline disabled:opacity-50 disabled:no-underline"
            >
              Mark all as read
            </button>
          </div>

          <div className="flex gap-5 border-b border-[#edf2ec] px-5 pt-3 text-xs font-semibold">
            {(
              [
                ["all", "All"],
                ["unread", "Unread"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={`-mb-px border-b-2 pb-2.5 ${filter === key ? "border-[#123f2b] text-[#203028]" : "border-transparent text-[#9aa59e] hover:text-[#59645d]"}`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="max-h-[420px] overflow-y-auto">
            {items === null && !failed && <p className="px-5 py-8 text-center text-sm text-[#7b877f]">Loading...</p>}
            {failed && items === null && <p className="px-5 py-8 text-center text-sm text-[#b42318]">Your notifications could not be loaded.</p>}
            {items !== null && shown.length === 0 && (
              <p className="px-5 py-10 text-center text-sm text-[#9aa59e]">{filter === "unread" ? "No unread notifications." : "Nothing yet."}</p>
            )}

            <ul className="divide-y divide-[#edf2ec]">
              {shown.map((item) => {
                const kind = KIND[item.type] ?? OTHER;

                return (
                  <li key={item.notification_id}>
                    <button
                      type="button"
                      onClick={() => void openItem(item)}
                      className={`flex w-full items-start gap-3 border-l-4 px-4 py-3 text-left transition hover:bg-[#f7fbf6] ${item.is_read ? "border-l-transparent" : "border-l-[#3a7f35] bg-[#fbfef9]"}`}
                    >
                      <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#edf9e9] text-[#123f2b]">
                        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-[17px] w-[17px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                          <path d={kind.icon} />
                        </svg>
                      </span>

                      <span className="min-w-0 flex-1">
                        <span className="flex items-baseline justify-between gap-2">
                          <span className="text-[10px] font-semibold uppercase tracking-wide text-[#4f8f58]">{kind.label}</span>
                          <span className="shrink-0 text-[10px] text-[#9aa59e]">{timeAgo(item.created_at)}</span>
                        </span>
                        <span className={`mt-0.5 block text-[13px] leading-snug text-[#203028] ${item.is_read ? "font-medium" : "font-semibold"}`}>{item.title}</span>
                        <span className="mt-0.5 line-clamp-2 block text-xs leading-5 text-[#7b877f]">{item.message}</span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>

          <Link
            href={href}
            onClick={() => setOpen(false)}
            className="block border-t border-[#edf2ec] bg-[#fbfdfb] px-5 py-3 text-center text-xs font-semibold text-[#123f2b] transition hover:bg-[#f3f7f1]"
          >
            See all notifications
          </Link>
        </div>
      )}
    </div>
  );
}
