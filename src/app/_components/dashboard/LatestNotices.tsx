"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { apiFetch } from "../../_lib/api";
import { announceNotificationsChanged, fetchNotifications, NOTIFICATIONS_CHANGED_EVENT, timeAgo, type ApiNotification } from "../../_lib/notifications";
import CardHeading from "../CardHeading";
import PulseLoader from "../PulseLoader";
import DashboardCard from "../DashboardCard";

// A dashboard card with the person's newest notices (the same ones as the bell), so a home page never has an empty corner. Each row opens the exact item.
export default function LatestNotices({ href, limit = 5 }: { href: string; limit?: number }) {
  const [items, setItems] = useState<ApiNotification[] | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    try {
      setItems((await fetchNotifications()).items.slice(0, limit));
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, [limit]);

  useEffect(() => {
    queueMicrotask(() => void load());
    window.addEventListener(NOTIFICATIONS_CHANGED_EVENT, load);

    return () => window.removeEventListener(NOTIFICATIONS_CHANGED_EVENT, load);
  }, [load]);

  function read(item: ApiNotification) {
    if (item.is_read) return;

    void apiFetch(`/notifications/${item.notification_id}/read`, { method: "PUT" })
      .then(() => announceNotificationsChanged())
      .catch(() => undefined);
  }

  return (
    <DashboardCard className="p-5">
      <CardHeading
        title="Latest Notices"
        tone="lime"
        right={
          <Link href={href} className="text-xs font-semibold text-[#a8e87a] hover:underline">
            See all
          </Link>
        }
      />

      {items === null && !failed && <PulseLoader size={40} />}
      {failed && items === null && <p className="py-4 text-sm text-[#b42318]">Your notices could not be loaded.</p>}
      {items !== null && items.length === 0 && <p className="py-4 text-sm text-[#7b877f]">Nothing yet. New notices from your adviser, the Dean and the system appear here.</p>}

      {items !== null && items.length > 0 && (
        <ul className="divide-y divide-[#edf2ec]">
          {items.map((item) => (
            <li key={item.notification_id}>
              <Link
                href={item.link ?? href}
                onClick={() => read(item)}
                className={`flex items-start gap-3 border-l-4 px-3 py-3 transition hover:bg-[#f7fbf6] ${item.is_read ? "border-l-transparent" : "border-l-[#3a7f35] bg-[#fbfef9]"}`}
              >
                <span className="min-w-0 flex-1">
                  <span className={`block truncate text-[13px] text-[#203028] ${item.is_read ? "font-medium" : "font-semibold"}`}>{item.title}</span>
                  <span className="mt-0.5 line-clamp-1 block text-xs text-[#7b877f]">{item.message}</span>
                </span>
                <span className="shrink-0 pt-0.5 text-[11px] text-[#9aa59e]">{timeAgo(item.created_at)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </DashboardCard>
  );
}
