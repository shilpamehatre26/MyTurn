
import { Bell } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useNotificationFeed } from "../hooks/useNotificationFeed";
import type { AppNotification } from "../types/notifications";
import { formatDateTime } from "../utils/format";
import "../styles/notifications.css";

export function NotificationBell() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { data, reload } = useNotificationFeed(6);
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    const onDown = (e: MouseEvent) => {
      if (wrap.current && !wrap.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };

    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);

    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const unread = data?.unreadCount ?? 0;
  const items = data?.notifications ?? [];

  async function openItem(n: AppNotification) {
    if (!n.isRead) {
      await api(`/notifications/${n.id}/read`, {
        method: "PATCH",
        body: {},
      }).catch(() => undefined);
    }

    reload();
    setOpen(false);

    if (n.tokenId && user?.role === "student") {
      navigate(`/student/tokens/${n.tokenId}`);
    }
  }

  async function markAll() {
    await api("/notifications/read-all", {
      method: "POST",
      body: {},
    }).catch(() => undefined);

    reload();
  }

  function viewAllNotifications() {
    setOpen(false);
    navigate("/notifications");
  }

  return (
    <div className="bell-wrap" ref={wrap}>
      <button
        type="button"
        className="bell-btn"
        aria-label={`Notifications, ${unread} unread`}
        aria-expanded={open}
        aria-haspopup="true"
        onClick={() => setOpen((o) => !o)}
      >
        <Bell size={18} aria-hidden />
        {unread > 0 && (
          <span className="bell-badge" aria-hidden>
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="bell-menu" role="region" aria-label="Notifications">
          <div className="bell-head">
            <strong>Notifications</strong>
            <button
              type="button"
              className="notif-mark-read"
              onClick={markAll}
              disabled={unread === 0}
            >
              Mark all as read
            </button>
          </div>

          {items.length === 0 ? (
            <div className="bell-empty">
              You are all caught up.
            </div>
          ) : (
            <ul className="notif-list">
              {items.map((n) => (
                <li key={n.id}>
                  <button
                    type="button"
                    className={`notif-item ${n.isRead ? "" : "unread"}`}
                    onClick={() => openItem(n)}
                  >
                    <div className="t">{n.title}</div>
                    <div className="m">{n.message}</div>
                    <div className="time">
                      {formatDateTime(n.createdAt)}
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}

          <div className="bell-foot">
            <button
              type="button"
              className="notif-view-all"
              onClick={viewAllNotifications}
            >
              View all notifications
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
