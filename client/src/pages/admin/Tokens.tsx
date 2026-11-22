import { useState } from "react";
import { api } from "../../api/client";
import { Alert, FullPageSpinner } from "../../components/ui";
import { useFetch } from "../../hooks/useFetch";
import { firstError } from "../../utils/errors";

interface AdminToken {
  id: string;
  label: string;
  number: number;
  status: string;
  priority: string;
  queueDate: string;
  bookedAt: string;
  cancelReason: string | null;
  studentName: string;
  studentEmail: string;
  rollNumber: string | null;
  departmentName: string;
  counterName: string | null;
}

interface TokenResponse {
  tokens: AdminToken[];
  pagination: { page: number; limit: number; total: number };
}

const statuses = [
  "waiting", "called", "serving", "completed",
  "skipped", "cancelled", "no_show",
];

const statusLabel = (value: string) => {
  const labels: Record<string, string> = {
    waiting: "Waiting",
    called: "Awaiting verification",
    serving: "In Progress",
    completed: "Completed",
    skipped: "Skipped",
    cancelled: "Cancelled",
    no_show: "No-show",
  };
  return labels[value] || value.replaceAll("_", " ");
};

const statusClass = (value: string) => {
  const classes: Record<string, string> = {
    waiting: "waiting",
    called: "verification",
    serving: "progress",
    completed: "completed",
    skipped: "skipped",
    cancelled: "cancelled",
    no_show: "skipped",
  };
  return classes[value] || "default";
};

const readable = (value: string) =>
  value.replaceAll("_", " ").replace(/\b\w/g, (c) => c.toUpperCase());

export default function AdminTokens() {
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [pending, setPending] = useState<AdminToken | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  const path = `/admin/tokens?page=${page}&limit=20&search=${encodeURIComponent(search)}&status=${encodeURIComponent(status)}`;
  const { data, error, loading, reload } = useFetch<TokenResponse>(path);

  async function cancelToken() {
    if (!pending) return;

    if (reason.trim().length < 3 || reason.trim().length > 200) {
      setMessage({ kind: "error", text: "Enter a reason between 3 and 200 characters." });
      return;
    }

    setBusy(true);
    setMessage(null);

    try {
      await api(`/admin/tokens/${pending.id}/cancel`, {
        method: "PATCH",
        body: { reason: reason.trim() },
      });

      setMessage({ kind: "ok", text: `Token ${pending.label} has been cancelled.` });
      setPending(null);
      setReason("");
      reload();
    } catch (e) {
      setMessage({ kind: "error", text: firstError(e) });
    } finally {
      setBusy(false);
    }
  }

  if (loading && !data) return <FullPageSpinner />;

  if (error && !data) {
    return (
      <div className="stack">
        <h1 className="page-title">Tokens</h1>
        <Alert>{error}</Alert>
        <button className="btn btn-primary" onClick={reload}>Try again</button>
      </div>
    );
  }

  const tokens = data?.tokens ?? [];
  const pagination = data?.pagination;
  const totalPages = Math.max(1, Math.ceil((pagination?.total ?? 0) / 20));

  const count = (value: string) => tokens.filter((token) => token.status === value).length;
  const activeCount = count("waiting") + count("called") + count("serving");

  return (
    <div className="cs-token-page">
      <section className="cs-token-heading">
        <div>
          <span className="cs-token-eyebrow">ADMINISTRATION / QUEUE CONTROL</span>
          <h1 className="page-title">Token Management</h1>
          <p className="page-sub">
            Monitor student tokens, review queue activity and manage cancellations across your college.
          </p>
        </div>
        <div className="cs-token-total">
          <span>Total records</span>
          <strong>{pagination?.total ?? 0}</strong>
        </div>
      </section>

      {message && <Alert kind={message.kind}>{message.text}</Alert>}
      {error && data && <Alert>{error}</Alert>}

      <section className="cs-token-stats">
        <article className="cs-token-stat">
          <span className="cs-token-stat-icon">▤</span>
          <div>
            <span>Total records</span>
            <strong>{pagination?.total ?? 0}</strong>
            <small>All matching tokens</small>
          </div>
        </article>
        <article className="cs-token-stat">
          <span className="cs-token-stat-icon amber">◷</span>
          <div>
            <span>Active on this page</span>
            <strong>{activeCount}</strong>
            <small>Waiting, verification and in progress</small>
          </div>
        </article>
        <article className="cs-token-stat">
          <span className="cs-token-stat-icon green">✓</span>
          <div>
            <span>Completed on this page</span>
            <strong>{count("completed")}</strong>
            <small>Successfully completed</small>
          </div>
        </article>
        <article className="cs-token-stat">
          <span className="cs-token-stat-icon red">×</span>
          <div>
            <span>Cancelled on this page</span>
            <strong>{count("cancelled")}</strong>
            <small>Cancelled tokens</small>
          </div>
        </article>
      </section>

      <section className="cs-token-panel">
        <div className="cs-token-panel-heading">
          <div>
            <h2>College token directory</h2>
            <p>Search, filter and review token records.</p>
          </div>
          <span className="cs-token-record-count">
            {tokens.length} shown
          </span>
        </div>

        <form
          className="cs-token-filters"
          onSubmit={(e) => {
            e.preventDefault();
            setPage(1);
            setSearch(searchInput.trim());
          }}
        >
          <div className="cs-token-search">
            <span>⌕</span>
            <input
              aria-label="Search tokens"
              placeholder="Search token, student, roll number or department..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
            />
          </div>

          <select
            aria-label="Filter by status"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All statuses</option>
            {statuses.map((item) => (
              <option key={item} value={item}>{statusLabel(item)}</option>
            ))}
          </select>

          <button className="btn btn-primary" type="submit">Search</button>

          {(search || status) && (
            <button
              className="btn btn-ghost"
              type="button"
              onClick={() => {
                setSearchInput("");
                setSearch("");
                setStatus("");
                setPage(1);
              }}
            >
              Clear filters
            </button>
          )}
        </form>

        {tokens.length === 0 ? (
          <div className="cs-token-empty">
            <span>▤</span>
            <h3>No tokens found</h3>
            <p>No token records match your current search or filters.</p>
          </div>
        ) : (
          <>
            <div className="cs-token-table-wrap">
              <table className="cs-token-table">
                <thead>
                  <tr>
                    <th>Token details</th>
                    <th>Student</th>
                    <th>Department</th>
                    <th>Queue date</th>
                    <th>Status</th>
                    <th>Counter</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {tokens.map((token) => (
                    <tr key={token.id}>
                      <td>
                        <strong className="cs-token-number">{token.label}</strong>
                        <span className="cs-token-sub">#{token.number} · {readable(token.priority)} priority</span>
                      </td>
                      <td>
                        <strong>{token.studentName}</strong>
                        <span className="cs-token-sub">{token.rollNumber || token.studentEmail}</span>
                      </td>
                      <td>{token.departmentName}</td>
                      <td>{token.queueDate}</td>
                      <td>
                        <span className={`cs-token-status ${statusClass(token.status)}`}>
                          {statusLabel(token.status)}
                        </span>
                      </td>
                      <td>{token.counterName || "—"}</td>
                      <td>
                        {["waiting", "called"].includes(token.status) ? (
                          <button
                            className="cs-token-cancel"
                            onClick={() => {
                              setPending(token);
                              setReason("");
                              setMessage(null);
                            }}
                          >
                            Cancel
                          </button>
                        ) : (
                          <span className="cs-token-no-action">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="cs-token-pagination">
              <span>
                Showing page <strong>{page}</strong> of <strong>{totalPages}</strong>
              </span>
              <div>
                <button
                  className="btn btn-ghost btn-sm"
                  disabled={page <= 1 || loading}
                  onClick={() => setPage((p) => p - 1)}
                >
                  Previous
                </button>
                <button
                  className="btn btn-ghost btn-sm"
                  disabled={page >= totalPages || loading}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </button>
              </div>
            </div>
          </>
        )}
      </section>

      {pending && (
        <div
          className="cs-token-modal-backdrop"
          role="presentation"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !busy) setPending(null);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="cancel-token-title"
            className="cs-token-modal"
          >
            <div className="cs-token-modal-icon">!</div>
            <h2 id="cancel-token-title">Cancel token {pending.label}?</h2>
            <p>
              You are about to cancel the token booked by <strong>{pending.studentName}</strong>.
              The student will receive an in-app notification and this action will be recorded.
            </p>

            <label htmlFor="admin-cancel-reason">Cancellation reason</label>
            <textarea
              id="admin-cancel-reason"
              rows={4}
              maxLength={200}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Enter the reason for cancelling this token..."
            />
            <div className="cs-token-reason-count">
              {reason.trim().length}/200 characters · Minimum 3
            </div>

            <div className="cs-token-modal-actions">
              <button
                className="btn btn-ghost"
                disabled={busy}
                onClick={() => setPending(null)}
              >
                Go back
              </button>
              <button
                className="btn btn-danger"
                disabled={busy || reason.trim().length < 3}
                onClick={cancelToken}
              >
                {busy ? "Cancelling..." : "Confirm cancellation"}
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
