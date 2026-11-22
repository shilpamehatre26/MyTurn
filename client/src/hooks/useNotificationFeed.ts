import { useEffect, useRef } from "react";
import { subscribeQueue } from "../api/stream";
import type { NotificationsResponse } from "../types/notifications";
import { useFetch } from "./useFetch";

/** Reloads when the server announces a new notification or the live connection comes back. */
export function useNotificationRefresh(reload: () => void) {
  useEffect(() => {
    const off = subscribeQueue((e) => {
      if (e.type === "notification" || (e.type === "status" && e.connected && e.reconnected)) reload();
    });
    const timer = window.setInterval(reload, 60000); // safety net if the live connection is down
    return () => {
      off();
      window.clearInterval(timer);
    };
  }, [reload]);
}

/** Latest notifications plus the unread count. Shows a desktop alert for new ones when the tab is hidden. */
export function useNotificationFeed(limit = 6) {
  const feed = useFetch<NotificationsResponse>(`/notifications?limit=${limit}`);
  useNotificationRefresh(feed.reload);

  const seen = useRef<Set<string> | null>(null);
  const { data } = feed;
  useEffect(() => {
    if (!data) return;
    const unread = data.notifications.filter((n) => !n.isRead);
    if (seen.current === null) {
      seen.current = new Set(unread.map((n) => n.id)); // do not alert for what was already waiting
      return;
    }
    for (const n of unread) {
      if (seen.current.has(n.id)) continue;
      seen.current.add(n.id);
      if (document.hidden && typeof Notification !== "undefined" && Notification.permission === "granted") {
        new Notification(n.title, { body: n.message });
      }
    }
  }, [data]);

  return feed;
}