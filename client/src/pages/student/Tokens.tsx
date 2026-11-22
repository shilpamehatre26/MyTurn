import { useState } from "react";
import { Link } from "react-router-dom";
import { Alert, FullPageSpinner } from "../../components/ui";
import { TokenCard } from "../../components/TokenCard";
import { TokenStatusPill } from "../../components/TokenStatus";
import { useFetch } from "../../hooks/useFetch";
import type { MyTokens } from "../../types/tokens";
import { formatDateTime } from "../../utils/format";
import { LiveBadge } from "../../components/LiveBadge";
import { useLiveRefresh } from "../../hooks/useLiveRefresh";

export default function Tokens() {
  const { data, error, loading, reload } = useFetch<MyTokens>("/tokens/mine");
  const live = useLiveRefresh(reload);
  const [search, setSearch] = useState("");

  if (loading) return <FullPageSpinner />;
  if (error || !data) return <Alert>{error || "Could not load your tokens."}</Alert>;

  const query = search.trim().toLowerCase();

  const active = data.active.filter((t) =>
    [t.label, t.department.name, t.status]
      .some((value) => String(value ?? "").toLowerCase().includes(query))
  );

  const history = data.history.filter((t) =>
    [t.label, t.department.name, t.status]
      .some((value) => String(value ?? "").toLowerCase().includes(query))
  );

  return (
    <>
      <div className="toolbar">
        <div>
          <h1 className="page-title">My Tokens</h1>
          <p className="page-sub" style={{ marginBottom: 0 }}>
            Track your active tokens and find previous bookings.
          </p>
        </div>
        <div className="actions">
          <LiveBadge live={live} />
          <button className="btn btn-ghost" onClick={() => window.location.reload()}>Refresh</button>
          <Link to="/student/departments" className="btn btn-primary">Book a token</Link>
        </div>
      </div>

      <div style={{ marginBottom: 22, maxWidth: 480 }}>
        <input
          className="input"
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by token number, department or status..."
          aria-label="Search tokens"
        />
      </div>

      <div className="stack">
        <section>
          <h2 className="panel-title">Active tokens ({active.length})</h2>
          {active.length === 0 ? (
            <div className="empty">
              {query
                ? "No active tokens match your search."
                : "You have no active tokens. Book one from the departments page."}
            </div>
          ) : (
            <div className="stack" style={{ gap: 12 }}>
              {active.map((t) => <TokenCard key={t.id} t={t} />)}
            </div>
          )}
        </section>

        <section>
          <h2 className="panel-title">Booking history ({history.length})</h2>
          {history.length === 0 ? (
            <div className="empty">
              {query
                ? "No booking history matches your search."
                : "Completed and cancelled tokens will appear here."}
            </div>
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Booked</th>
                    <th>Token</th>
                    <th>Department</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {history.map((t) => (
                    <tr key={t.id}>
                      <td>{formatDateTime(t.bookedAt)}</td>
                      <td>
                        <Link
                          to={`/student/tokens/${t.id}`}
                          style={{ color: "var(--brand)", fontWeight: 600 }}
                        >
                          {t.label}
                        </Link>
                      </td>
                      <td>{t.department.name}</td>
                      <td><TokenStatusPill status={t.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </>
  );
}

