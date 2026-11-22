import { useState } from "react";
import { Alert, FullPageSpinner } from "../../components/ui";
import { useStaffDepartment } from "../../context/StaffDepartmentContext";
import { useFetch } from "../../hooks/useFetch";

type HistoryStatus = "all" | "active" | "completed" | "cancelled" | "missed";

type HistoryToken = {
  id: string;
  label: string;
  number: number;
  status: string;
  priority: string;
  queueDate: string;
  bookedAt: string;
  calledAt?: string | null;
  startedAt?: string | null;
  completedAt?: string | null;
  counterId?: string | null;
  counterName?: string | null;
  studentName: string;
  rollNumber: string;
  tokenCode?: string;
};

type HistoryResponse = {
  tokens: HistoryToken[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
};

const STATUS_OPTIONS: { value: HistoryStatus; label: string }[] = [
  { value: "all", label: "All tokens" },
  { value: "active", label: "Active" },
  { value: "completed", label: "Completed" },
  { value: "cancelled", label: "Cancelled" },
  { value: "missed", label: "Missed" },
];

function statusLabel(status: string) {
  const labels: Record<string, string> = {
    waiting: "Waiting",
    called: "Called",
    verified: "Verified",
    serving: "In Progress",
    completed: "Completed",
    cancelled: "Cancelled",
    skipped: "Missed",
    no_show: "Missed",
  };

  return labels[status] ?? status.replaceAll("_", " ");
}

function formatDate(value?: string | null) {
  if (!value) return "—";
  const parts = value.slice(0, 10).split("-");
  if (parts.length !== 3) return "—";
  const [year, month, day] = parts;
  return `${day}/${month}/${year}`;
}

function formatTime(value?: string | null) {
  if (!value) return "—";

  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleTimeString("en-IN", {
        hour: "2-digit",
        minute: "2-digit",
      });
}

export default function StaffQueueHistory() {
  const {
    departments,
    selectedDepartmentId,
    selectedDepartment,
    loading: departmentsLoading,
    error: departmentsError,
  } = useStaffDepartment();

  const [status, setStatus] = useState<HistoryStatus>("all");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [page, setPage] = useState(1);
  const [filterError, setFilterError] = useState("");

  const params = new URLSearchParams({
    page: String(page),
    limit: "20",
    status,
  });

  if (search) params.set("q", search);
  if (dateFrom) params.set("dateFrom", dateFrom);
  if (dateTo) params.set("dateTo", dateTo);

  const historyPath = selectedDepartmentId
    ? `/queue/history?departmentId=${encodeURIComponent(selectedDepartmentId)}&${params.toString()}`
    : null;

  const { data, error, loading } =
    useFetch<HistoryResponse>(historyPath);


  function applyFilters() {
    if (dateFrom && dateTo && dateFrom > dateTo) {
      setFilterError("Start date cannot be after end date.");
      return;
    }

    if (searchInput.trim() && searchInput.trim().length < 2) {
      setFilterError("Enter at least 2 characters to search.");
      return;
    }

    setFilterError("");
    setSearch(searchInput.trim());
    setPage(1);
  }

  function clearFilters() {
    setStatus("all");
    setSearchInput("");
    setSearch("");
    setDateFrom("");
    setDateTo("");
    setFilterError("");
    setPage(1);
  }

  if (departmentsLoading) return <FullPageSpinner />;
  if (departmentsError) return <Alert>{departmentsError}</Alert>;

  if (departments.length === 0 || !selectedDepartment) {
    return (
      <>
        <h1 className="page-title">Queue History</h1>
        <div className="empty" style={{ marginTop: 20 }}>
          <strong>No active departments are available.</strong>
          <p style={{ marginTop: 6 }}>
            Contact your college administrator for assistance.
          </p>
        </div>
      </>
    );
  }

  const tokens = data?.tokens ?? [];
  const pagination = data?.pagination;

  return (
    <>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
        <div>
          <h1 className="page-title">Queue History</h1>
          <p className="page-sub">
            View and track previous student queue tokens.
          </p>
        </div>

        <button
          className="btn btn-ghost btn-sm"
          onClick={() => window.location.reload()}
          disabled={loading}
        >
          Refresh
        </button>
      </div>
<p className="page-sub">
        Current department: <strong>{selectedDepartment.name}</strong>
      </p>

      <div
        style={{
          marginTop: 20,
          padding: 20,
          border: "1px solid var(--border, #e5e7eb)",
          borderRadius: 14,
          background: "var(--surface, #fff)",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
          <h2 style={{ fontSize: 17, margin: 0 }}>Find queue records</h2>
          <button
            className="btn btn-ghost btn-sm"
            onClick={clearFilters}
          >
            Clear filters
          </button>
        </div>

        <form
          onSubmit={(event) => {
            event.preventDefault();
            applyFilters();
          }}
          style={{ marginTop: 18 }}
        >
          <div className="history-filter-grid">
            <div>
              <label htmlFor="history-search" style={{ display: "block", marginBottom: 7, fontWeight: 600 }}>
                Search student or token
              </label>
              <input
                id="history-search"
                className="form-input history-field"
                style={{ width: "100%" }}
                placeholder="Token, student name or roll no."
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
              />
            </div>

            <div>
              <label htmlFor="history-status" style={{ display: "block", marginBottom: 7, fontWeight: 600 }}>
                Token status
              </label>
              <select
                id="history-status"
                className="form-input history-field"
                style={{ width: "100%" }}
                value={status}
                onChange={(event) => {
                  setStatus(event.target.value as HistoryStatus);
                  setPage(1);
                }}
              >
                {STATUS_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="history-from" style={{ display: "block", marginBottom: 7, fontWeight: 600 }}>
                From date
              </label>
              <input
                id="history-from"
                type="date"
                className="form-input history-field"
                style={{ width: "100%" }}
                value={dateFrom}
                onChange={(event) => setDateFrom(event.target.value)}
              />
            </div>

            <div>
              <label htmlFor="history-to" style={{ display: "block", marginBottom: 7, fontWeight: 600 }}>
                To date
              </label>
              <input
                id="history-to"
                type="date"
                className="form-input history-field"
                style={{ width: "100%" }}
                value={dateTo}
                onChange={(event) => setDateTo(event.target.value)}
              />
            </div>
          </div>

          {filterError && (
            <div style={{ marginTop: 12 }}>
              <Alert kind="error">{filterError}</Alert>
            </div>
          )}

          <div style={{ marginTop: 16, display: "flex", gap: 10, flexWrap: "wrap" }}>
            <button type="submit" className="btn btn-primary">
              Apply filters
            </button>
          </div>
        </form>
      </div>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginTop: 24, marginBottom: 12 }}>
        <h2 style={{ fontSize: 18, margin: 0 }}>Token records</h2>
        <span className="muted small">
          {pagination ? `${pagination.total} records found` : "Queue records"}
        </span>
      </div>

      {loading ? (
        <FullPageSpinner />
      ) : error ? (
        <Alert>{error}</Alert>
      ) : tokens.length === 0 ? (
        <div className="empty" style={{ marginTop: 12 }}>
          <strong>No queue records found.</strong>
          <p style={{ marginTop: 6 }}>
            Try changing your filters or selecting another date range.
          </p>
        </div>
      ) : (
        <>
          <div className="queue-history-table-wrap">
            <table className="queue-history-table">
              <thead>
                <tr style={{ background: "var(--surface, #f8fafc)" }}>
                  {["Token", "Student", "Roll number", "Counter", "Booking date", "Booking time", "Status"].map((heading) => (
                    <th
                      key={heading}
                      style={{ padding: "13px 14px", fontSize: 12, whiteSpace: "nowrap", borderBottom: "1px solid var(--border, #e5e7eb)" }}
                    >
                      {heading}
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody>
                {tokens.map((token) => (
                  <tr key={token.id}>
                    <td style={{ padding: "14px", fontWeight: 700, borderBottom: "1px solid var(--border, #e5e7eb)" }}>
                      {token.label}
                    </td>
                    <td style={{ padding: "14px", borderBottom: "1px solid var(--border, #e5e7eb)" }}>
                      {token.studentName}
                    </td>
                    <td style={{ padding: "14px", borderBottom: "1px solid var(--border, #e5e7eb)" }}>
                      {token.rollNumber}
                    </td>
                    <td style={{ padding: "14px", borderBottom: "1px solid var(--border, #e5e7eb)" }}>
                      {token.counterName || "—"}
                    </td>
                    <td style={{ padding: "14px", whiteSpace: "nowrap", borderBottom: "1px solid var(--border, #e5e7eb)" }}>
                      {formatDate(token.queueDate)}
                    </td>
                    <td style={{ padding: "14px", whiteSpace: "nowrap", borderBottom: "1px solid var(--border, #e5e7eb)" }}>
                      {formatTime(token.bookedAt)}
                    </td>
                    <td style={{ padding: "14px", borderBottom: "1px solid var(--border, #e5e7eb)" }}>
                      <span className={`status status-${token.status}`}>
                        {statusLabel(token.status)}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12, marginTop: 18 }}>
            <span className="muted small">
              Page {pagination?.page ?? page} of {Math.max(1, pagination?.totalPages ?? 1)}
              {" · "}
              {pagination?.total ?? tokens.length} total records
            </span>

            <div style={{ display: "flex", gap: 8 }}>
              <button
                className="btn btn-ghost btn-sm"
                disabled={page <= 1 || loading}
                onClick={() => setPage((current) => Math.max(1, current - 1))}
              >
                Previous
              </button>
              <button
                className="btn btn-ghost btn-sm"
                disabled={!pagination || page >= pagination.totalPages || loading}
                onClick={() => setPage((current) => current + 1)}
              >
                Next
              </button>
            </div>
          </div>
        </>
      )}
    </>
  );
}





