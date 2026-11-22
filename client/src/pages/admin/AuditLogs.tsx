import { useState } from "react";
import { Alert, FullPageSpinner } from "../../components/ui";
import { useFetch } from "../../hooks/useFetch";

interface AuditLog {
  id: string;
  action: string;
  entityType: string;
  entityId: string | null;
  metadata: Record<string, unknown> | null;
  ipAddress: string | null;
  createdAt: string;
  actorId: string | null;
  actorName: string;
  actorEmail: string | null;
}

interface AuditResponse {
  logs: AuditLog[];
  pagination: { page: number; limit: number; total: number };
}

const readable = (value: string) =>
  value.replaceAll("_", " ").replace(/\b\w/g, (c) => c.toUpperCase());

export default function AdminAuditLogs() {
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const path = `/admin/audit-logs?page=${page}&limit=20&search=${encodeURIComponent(search)}`;
  const { data, error, loading, reload } = useFetch<AuditResponse>(path);

  if (loading && !data) return <FullPageSpinner />;

  if (error && !data) {
    return (
      <div className="stack">
        <h1 className="page-title">Audit logs</h1>
        <Alert>{error}</Alert>
        <button className="btn btn-primary" onClick={reload}>Try again</button>
      </div>
    );
  }

  const logs = data?.logs ?? [];
  const pagination = data?.pagination;
  const totalPages = Math.max(1, Math.ceil((pagination?.total ?? 0) / 20));

  return (
    <div className="stack" style={{ gap: 20 }}>
      <section className="toolbar">
        <div>
          <h1 className="page-title">Audit logs</h1>
          <p className="page-sub">
            Review administrative and system activity recorded for your college.
          </p>
        </div>
        <button className="btn btn-ghost" onClick={reload} disabled={loading}>
          Refresh
        </button>
      </section>

      {error && data && <Alert>{error}</Alert>}

      <section className="panel" style={{ padding: 20 }}>
        <div style={{ marginBottom: 16 }}>
          <h2 className="panel-title">Activity history</h2>
          <p className="muted small" style={{ marginTop: 5 }}>
            {pagination?.total ?? 0} records found
          </p>
        </div>

        <form
          className="inline-form"
          style={{ marginBottom: 18 }}
          onSubmit={(e) => {
            e.preventDefault();
            setPage(1);
            setSearch(searchInput.trim());
          }}
        >
          <input
            className="input"
            aria-label="Search audit logs"
            placeholder="Search action, user, record ID or details"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            style={{ flex: "1 1 260px" }}
          />
          <button className="btn btn-primary" type="submit">Search</button>
          {search && (
            <button
              className="btn btn-ghost"
              type="button"
              onClick={() => {
                setSearchInput("");
                setSearch("");
                setPage(1);
              }}
            >
              Clear
            </button>
          )}
        </form>

        {logs.length === 0 ? (
          <div className="empty">No audit records found.</div>
        ) : (
          <>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Date and time</th>
                    <th>Performed by</th>
                    <th>Action</th>
                    <th>Record type</th>
                    <th>Record ID</th>
                    <th>Details</th>
                  </tr>
                </thead>
                <tbody>
                  {logs.map((log) => (
                    <tr key={log.id}>
                      <td>
                        <strong>{new Date(log.createdAt).toLocaleDateString()}</strong>
                        <div className="muted small">
                          {new Date(log.createdAt).toLocaleTimeString()}
                        </div>
                      </td>
                      <td>
                        <strong>{log.actorName}</strong>
                        <div className="muted small">{log.actorEmail || "System activity"}</div>
                      </td>
                      <td>{readable(log.action)}</td>
                      <td>{readable(log.entityType)}</td>
                      <td>
                        <span className="muted small">
                          {log.entityId || "—"}
                        </span>
                      </td>
                      <td>
                        {log.metadata && Object.keys(log.metadata).length > 0 ? (
                          <details>
                            <summary style={{ cursor: "pointer" }}>View details</summary>
                            <pre style={{
                              whiteSpace: "pre-wrap",
                              overflowWrap: "anywhere",
                              maxWidth: 280,
                              fontSize: 12,
                              marginTop: 8,
                            }}>
                              {JSON.stringify(log.metadata, null, 2)}
                            </pre>
                          </details>
                        ) : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="toolbar" style={{ marginTop: 18, justifyContent: "space-between" }}>
              <span className="muted small">Page {page} of {totalPages}</span>
              <div className="actions">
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
    </div>
  );
}
