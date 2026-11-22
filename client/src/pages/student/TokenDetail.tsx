import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api } from "../../api/client";
import { downloadFile } from "../../api/download";
import { LiveBadge } from "../../components/LiveBadge";
import { isActiveStatus, TokenStatusPill } from "../../components/TokenStatus";
import { Alert, FullPageSpinner, Spinner } from "../../components/ui";
import { useFetch } from "../../hooks/useFetch";
import { useLiveRefresh } from "../../hooks/useLiveRefresh";
import type { TokenDetail as TokenDetailT } from "../../types/tokens";
import { firstError } from "../../utils/errors";
import { formatDateTime, waitText } from "../../utils/format";

const BASE_TITLE = "MyTurn: Skip the line, keep your place";

function QueueLine({ ahead }: { ahead: number }) {
  const shown = Math.min(ahead, 8);
  return (
    <div className="queue-line" role="img" aria-label={`${ahead} ${ahead === 1 ? "person" : "people"} ahead of you`}>
      {Array.from({ length: shown }, (_, i) => <span className="qdot" key={i} />)}
      {ahead > shown && <span className="qmore">+{ahead - shown}</span>}
      <span className="qyou">You</span>
    </div>
  );
}

export default function TokenDetail() {
  const { id } = useParams();
  const { data, error, loading, reload } = useFetch<{ token: TokenDetailT }>(`/tokens/${id}`);
  const live = useLiveRefresh(reload, data?.token.department.id);
  const [busy, setBusy] = useState<"cancel" | "download" | null>(null);
  const [msg, setMsg] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  const token = data?.token;
  useEffect(() => {
    if (!token) return;
    document.title = token.position ? `#${token.position} ${token.label} - MyTurn` : `${token.label} - MyTurn`;
    return () => { document.title = BASE_TITLE; };
  }, [token?.position, token?.label]);

  if (loading) return <FullPageSpinner />;
  if (error || !token) {
    return (
      <>
        <Alert>{error || "Token not found."}</Alert>
        <p style={{ marginTop: 16 }}><Link to="/student/tokens" className="btn btn-ghost">Back to my tokens</Link></p>
      </>
    );
  }
  const t = token;
  const active = isActiveStatus(t.status);

  async function cancel() {
    if (!window.confirm("Cancel this token? You will lose your place in the queue.")) return;
    setBusy("cancel"); setMsg(null);
    try {
      await api(`/tokens/${t.id}/cancel`, { method: "POST", body: {} });
      reload();
      setMsg({ kind: "ok", text: "Your token was cancelled." });
    } catch (e) {
      setMsg({ kind: "error", text: firstError(e) });
    } finally {
      setBusy(null);
    }
  }

  async function download() {
    setBusy("download"); setMsg(null);
    try {
      await downloadFile(`/tokens/${t.id}/receipt`, `MyTurn-${t.label}.pdf`);
    } catch (e) {
      setMsg({ kind: "error", text: firstError(e) });
    } finally {
      setBusy(null);
    }
  }

  return (
    <>
      <div className="toolbar">
        <Link to="/student/tokens" className="muted">&larr; My tokens</Link>
        <LiveBadge live={live} />
      </div>
      {msg && <div style={{ marginBottom: 16 }}><Alert kind={msg.kind}>{msg.text}</Alert></div>}

      <section className="token-hero" aria-label="Your token">
        <div>
          <div className="label">{t.label}</div>
          <div className="dept">{t.department.name}</div>
          <TokenStatusPill status={t.status} />
          {active && t.tokenCode && <div className="code">Manual code: {t.tokenCode}</div>}
        </div>
        {t.qrDataUrl && (
          <div className="token-qr"><img src={t.qrDataUrl} alt={`QR code for token ${t.label}`} /></div>
        )}
      </section>

      {t.status === "called" && (
        <div className="banner banner-now" role="alert">
          <strong>It is your turn.</strong> Please go to {t.counterName ?? "the counter"} now.
        </div>
      )}
      {t.status === "serving" && (
        <div className="banner banner-ok" role="status">
          <strong>You are being served</strong>{t.counterName ? ` at ${t.counterName}` : ""}.
        </div>
      )}
      {t.status === "waiting" && t.position !== null && t.position <= 3 && (
        <div className="banner banner-soon" role="status">
          <strong>Your turn is near.</strong> Please head to the department.
        </div>
      )}

      {active && (
        <>
          <div className="stats4">
            <div className="fact"><span>Position</span><b>{t.position ? `#${t.position}` : "-"}</b></div>
            <div className="fact"><span>Estimated wait</span><b>{t.status === "called" ? "Now" : waitText(t.estimatedWaitMinutes)}</b></div>
            <div className="fact"><span>Now serving</span><b>{t.nowServing ?? "-"}</b></div>
            <div className="fact"><span>Counter</span><b>{t.counterName ?? "Not assigned yet"}</b></div>
          </div>
          {t.status === "waiting" && t.position !== null && <QueueLine ahead={t.position - 1} />}
        </>
      )}
      {t.status === "cancelled" && t.cancelReason && (
        <p className="muted" style={{ margin: "16px 0" }}>Reason: {t.cancelReason}</p>
      )}

      <div className="actions" style={{ margin: "16px 0 24px" }}>
        <button className="btn btn-ghost" onClick={reload}>Refresh</button>
        <button className="btn btn-ghost" onClick={download} disabled={busy !== null}>
          {busy === "download" && <Spinner label="Downloading" />} Download Token
        </button>
        {t.status === "waiting" && (
          <button className="btn btn-danger" onClick={cancel} disabled={busy !== null}>
            {busy === "cancel" && <Spinner label="Cancelling" />} Cancel token
          </button>
        )}
      </div>

      <section className="panel">
        <h2 className="panel-title">Activity</h2>
        <ul className="timeline">
          {t.history.map((h, i) => (
            <li key={i}>
              <span className="dot" aria-hidden />
              <div>
                <strong>{h.note ?? h.toStatus.replace("_", " ")}</strong>
                <div className="muted small">{formatDateTime(h.createdAt)}</div>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}