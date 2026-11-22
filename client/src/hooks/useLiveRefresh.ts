import { useEffect, useRef, useState } from "react";
import { subscribeQueue } from "../api/stream";

/**
 * Calls `reload` when the queue changes. If `departmentId` is given, only changes for that
 * department (or unspecific changes) trigger it. Returns whether the live connection is up.
 * While disconnected it falls back to refreshing every 10 seconds.
 */
export function useLiveRefresh(reload: () => void, departmentId?: string): boolean {
  const [live, setLive] = useState(false);
  const reloadRef = useRef(reload);
  reloadRef.current = reload;

  useEffect(() => {
    let timer: number | undefined;
    const trigger = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => reloadRef.current(), 300); // merge bursts into one reload
    };
    const off = subscribeQueue((e) => {
      if (e.type === "status") {
        setLive(e.connected);
        if (e.connected && e.reconnected) trigger(); // catch up on anything missed
      } else if (e.type === "queue" && (!departmentId || !e.departmentId || e.departmentId === departmentId)) {
        trigger();
      }
    });
    const onVisible = () => {
      if (document.visibilityState === "visible") trigger();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      off();
      document.removeEventListener("visibilitychange", onVisible);
      window.clearTimeout(timer);
    };
  }, [departmentId]);

  useEffect(() => {
    if (live) return;
    const i = window.setInterval(() => reloadRef.current(), 10000);
    return () => window.clearInterval(i);
  }, [live]);

  return live;
}