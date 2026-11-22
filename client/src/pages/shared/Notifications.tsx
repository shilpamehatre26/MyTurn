import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../../api/client";
import { Alert, FullPageSpinner } from "../../components/ui";
import { useAuth } from "../../context/AuthContext";
import { useFetch } from "../../hooks/useFetch";
import { useNotificationRefresh } from "../../hooks/useNotificationFeed";
import type { AppNotification, NotificationsResponse } from "../../types/notifications";
import { firstError } from "../../utils/errors";
import { formatDateTime } from "../../utils/format";
import "../../styles/notifications.css";

export default function Notifications() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [page, setPage] = useState(1);
  const { data, error, loading, reload } = useFetch<NotificationsResponse>(`/notifications?limit=20&unread=${unreadOnly}&page=${page}`);
  useNotificationRefresh(reload);
  const supported = typeof Notification !== "undefined";
  const [perm, setPerm] = useState<string>(supported ? Notification.permission : "unsupported");
  const [err, setErr] = useState("");

  if (loading) return <FullPageSpinner />;
  if (error || !data) return <Alert>{error || "Could not load notifications."}</Alert>;

  async function open(n: AppNotification) {
    try {
      if (!n.isRead) await api(`/notifications/${n.id}/read`, { method: "PATCH", body: {} });
      reload();
      if (n.tokenId && user?.role === "student") navigate(`/student/tokens/${n.tokenId}`);
    } catch (e) {
      setErr(firstError(e));
    }
  }

  async function markAll() {
    try {
      await api("/notifications/read-all", { method: "POST", body: {} });
      reload();
    } catch (e) {
      setErr(firstError(e));
    }
  }

  return (
    <div className="notif-page">
      <div className="toolbar">
        <div>
          <h1 className="page-title">Notifications</h1>
          <p className="page-sub" style={{ marginBottom: 0 }}>{data.unreadCount} unread</p>
        </div>
        <div className="actions">
          <label className="check">
            <input type="checkbox" checked={unreadOnly} onChange={(e) => { setUnreadOnly(e.target.checked); setPage(1); }} /> Unread only
          </label>
          <button className="btn btn-ghost btn-sm" onClick={markAll} disabled={data.unreadCount === 0}>Mark all read</button>
        </div>
      </div>

      {err && <div style={{ marginBottom: 16 }}><Alert>{err}</Alert></div>}

      {supported && perm !== "granted" && (
        <div className="panel" style={{ marginBottom: 16 }}>
          <strong>Desktop alerts</strong>
          <p className="muted small" style={{ margin: "4px 0 10px" }}>
            Get a pop-up when you are called, even if this tab is in the background.
          </p>
          {perm === "denied" ? (
            <p className="small">Alerts are blocked in your browser settings for this site.</p>
          ) : (
            <button className="btn btn-primary btn-sm" onClick={async () => setPerm(await Notification.requestPermission())}>Enable desktop alerts</button>
          )}
        </div>
      )}

      {data.notifications.length === 0 ? (
        <div className="empty">{unreadOnly ? "No unread notifications." : "You have no notifications yet."}</div>
      ) : (
        <ul className="notif-list">
          {data.notifications.map((n) => (
            <li key={n.id}>
              <button className={`notif-item ${n.isRead ? "" : "unread"}`} onClick={() => open(n)}>
                <div className="t">{n.title}</div>
                <div className="m">{n.message}</div>
                <div className="time">{formatDateTime(n.createdAt)}</div>
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="actions" style={{ justifyContent: "center", marginTop: 16 }}>
        <button
          className="btn btn-ghost btn-sm"
          disabled={data.page <= 1}
          onClick={() => setPage((p) => Math.max(1, p - 1))}
        >
          Previous
        </button>
        <span className="muted small">
          Page {data.page} of {Math.max(1, Math.ceil(data.total / data.pageSize))}
        </span>
        <button
          className="btn btn-ghost btn-sm"
          disabled={data.page >= Math.ceil(data.total / data.pageSize)}
          onClick={() => setPage((p) => p + 1)}
        >
          Next
        </button>
      </div>
    </div>
  );
}