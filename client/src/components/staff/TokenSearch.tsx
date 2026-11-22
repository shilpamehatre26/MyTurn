import { useState } from "react";
import type { FormEvent } from "react";
import { api } from "../../api/client";
import { useAuth } from "../../context/AuthContext";
import { Alert, Spinner } from "../ui";
import { TokenStatusPill } from "../TokenStatus";
import type { QueueToken } from "../../types/queue";
import { firstError } from "../../utils/errors";
import { formatTime } from "../../utils/time";
import { TokenActions } from "./TokenActions";

interface Props {
  onChanged: () => void;
  onMessage: (kind: "ok" | "error", text: string) => void;
  departmentId?: string;
}

export function TokenSearch({ onChanged, onMessage, departmentId }: Props) {
  const { user } = useAuth();
  const activeDepartmentId = departmentId ?? user?.staff?.departmentId ?? "";const [q, setQ] = useState("");
  const [results, setResults] = useState<QueueToken[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [lastQuery, setLastQuery] = useState("");

  async function run(query: string) {
    setBusy(true); setError("");
    try {
      const r = await api<{ tokens: QueueToken[] }>(`/queue/search?q=${encodeURIComponent(query)}&departmentId=${encodeURIComponent(activeDepartmentId)}`);
      setResults(r.tokens);
      setLastQuery(query);
    } catch (e) {
      setResults(null);
      setError(firstError(e));
    } finally {
      setBusy(false);
    }
  }

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    run(q.trim());
  }

  const today = new Date().toLocaleDateString("en-CA"); // YYYY-MM-DD in local time

  return (
    <div className="token-search-content">
      
      <form className="inline-form token-search-form" onSubmit={submit} role="search">
        <input className="input token-search-input" aria-label="Search tokens" placeholder="Token, roll number, name or QR text"
          value={q} onChange={(e) => setQ(e.target.value)} />
        <button className="btn btn-primary btn-sm token-search-button" disabled={busy || q.trim().length < 2}>
          {busy && <Spinner label="Searching" />} Search
        </button>
      </form>
      {error && <div style={{ marginTop: 12 }}><Alert>{error}</Alert></div>}
      {results && results.length === 0 && <p className="muted small" style={{ marginTop: 12 }}>No tokens found.</p>}
      {results && results.length > 0 && (
        <div style={{ marginTop: 12 }}>
          {results.map((t) => (
            <div className="result-row" key={t.id}>
              <div className="result-top">
                <strong>{t.label}</strong>
                <TokenStatusPill status={t.status} />
              </div>
              <div className="muted small">
                {t.studentName} - {t.rollNumber} - booked {formatTime(t.bookedAt)}
                {t.queueDate !== today && <> - <strong>not today ({t.queueDate})</strong></>}
              </div>
              {t.queueDate === today && (
                <TokenActions
                  token={t}
                  departmentId={activeDepartmentId}
                  onDone={(m) => { onMessage("ok", m); onChanged(); run(lastQuery); }}
                  onError={(m) => onMessage("error", m)}
                />
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

