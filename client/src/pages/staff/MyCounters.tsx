import { useState } from "react";
import { api } from "../../api/client";
import { Alert, FullPageSpinner } from "../../components/ui";
import { StatusPill } from "../../components/StatusPill";
import { useAuth } from "../../context/AuthContext";
import { useStaffDepartment } from "../../context/StaffDepartmentContext";
import { useFetch } from "../../hooks/useFetch";
import type { Counter, CounterStatus } from "../../types/catalog";
import { firstError } from "../../utils/errors";
import { useLiveRefresh } from "../../hooks/useLiveRefresh";

const ACTIONS: { value: CounterStatus; label: string }[] = [
  { value: "open", label: "Open" },
  { value: "on_break", label: "On break" },
  { value: "closed", label: "Close" },
];

export default function MyCounters() {
  const { user } = useAuth();
  const {
    departments,
    selectedDepartmentId,
    selectedDepartment,
    setSelectedDepartmentId,
    loading: departmentsLoading,
    error: departmentsError,
  } = useStaffDepartment();

  const departmentPath = selectedDepartmentId
    ? `/counters?departmentId=${encodeURIComponent(selectedDepartmentId)}`
    : null;

  const { data, error, loading, reload } = useFetch<{ counters: Counter[] }>(departmentPath);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  useLiveRefresh(reload);

  async function setStatus(c: Counter, status: CounterStatus) {
    setBusyId(c.id);
    setMsg(null);

    try {
      await api(`/counters/${c.id}/status`, {
        method: "PATCH",
        body: { status, departmentId: selectedDepartmentId },
      });
      reload();
      setMsg({ kind: "ok", text: `${c.name} is now ${status.replace("_", " ")}.` });
    } catch (e) {
      setMsg({ kind: "error", text: firstError(e) });
    } finally {
      setBusyId(null);
    }
  }

  if (departmentsLoading) return <FullPageSpinner />;
  if (departmentsError) return <Alert>{departmentsError}</Alert>;

  if (departments.length === 0 || !selectedDepartment) {
    return (
      <>
        <h1 className="page-title">My counters</h1>
        <div className="empty" style={{ marginTop: 20 }}>
          <strong>No active departments are available.</strong>
          <p style={{ marginTop: 6 }}>Contact your college administrator for assistance.</p>
        </div>
      </>
    );
  }

  if (loading) return <FullPageSpinner />;
  if (error) return <Alert>{error}</Alert>;

  const counters = data?.counters ?? [];

  return (
    <>
      <h1 className="page-title">My counters</h1>
      <p className="page-sub">
        Manage the counters available to students in the selected department.
      </p>

      <div style={{ marginTop: 18, marginBottom: 20, maxWidth: 420 }}>
        <label
          htmlFor="counter-department"
          style={{ display: "block", marginBottom: 8, fontWeight: 600 }}
        >
          Select department
        </label>
        <select
          id="counter-department"
          value={selectedDepartmentId}
          onChange={(event) => {
            setSelectedDepartmentId(event.target.value);
            setMsg(null);
          }}
          className="form-input"
          style={{ width: "100%", padding: "10px 12px" }}
        >
          {departments.map((department) => (
            <option key={department.id} value={department.id}>
              {department.name}
            </option>
          ))}
        </select>
      </div>

      <p className="page-sub">
        Current department: <strong>{selectedDepartment.name}</strong>
      </p>

      <div className="counter-block">
        {msg && <Alert kind={msg.kind}>{msg.text}</Alert>}

        {counters.length === 0 && (
          <div className="empty">This department has no counters yet.</div>
        )}

        {counters.map((c) => (
          <div className="counter-card" key={c.id}>
            <div>
              <div className="name">
                {c.name}
                {c.id === user?.staff?.counterId && (
                  <span className="muted small"> (your counter)</span>
                )}
              </div>
              <div style={{ marginTop: 6 }}>
                <StatusPill status={c.status} />
              </div>
            </div>

            <div className="actions">
              {ACTIONS.map((a) => (
                <button
                  key={a.value}
                  className="btn btn-ghost btn-sm"
                  disabled={busyId === c.id || c.status === a.value}
                  onClick={() => setStatus(c, a.value)}
                >
                  {a.label}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </>
  );
}