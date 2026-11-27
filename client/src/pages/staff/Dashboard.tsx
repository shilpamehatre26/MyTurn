import { useEffect, useState } from "react";
import { api } from "../../api/client";
import { LiveBadge } from "../../components/LiveBadge";
import { StatusPill } from "../../components/StatusPill";
import { TokenActions } from "../../components/staff/TokenActions";
import { QrVerify } from "../../components/staff/QrVerify";
import { TokenStatusPill } from "../../components/TokenStatus";
import { Alert, FullPageSpinner, Spinner } from "../../components/ui";
import { useStaffDepartment } from "../../context/StaffDepartmentContext";
import { useFetch } from "../../hooks/useFetch";
import { useLiveRefresh } from "../../hooks/useLiveRefresh";
import type { Overview } from "../../types/queue";
import { firstError } from "../../utils/errors";
import { formatTime } from "../../utils/time";
import "../../styles/staff.css";

type Msg = { kind: "ok" | "error"; text: string } | null;

export default function StaffDashboard() {
  const {
    departments,
    selectedDepartmentId,
    selectedDepartment,
    setSelectedDepartmentId,
    loading: departmentsLoading,
    error: departmentsError,
  } = useStaffDepartment();

  const queuePath = selectedDepartmentId
    ? `/queue/overview?departmentId=${encodeURIComponent(selectedDepartmentId)}`
    : null;

  const { data, error, loading, reload } = useFetch<Overview>(queuePath);
  const live = useLiveRefresh(reload);

  const [counterId, setCounterId] = useState("");
  const [msg, setMsg] = useState<Msg>(null);
  const [busy, setBusy] = useState<"call" | "open" | "complete" | "skip" | "recall" | null>(null);
  const [verifyOpen, setVerifyOpen] = useState(false);

  useEffect(() => {
    setCounterId("");
    setMsg(null);
  }, [selectedDepartmentId]);

  useEffect(() => {
    if (
      data &&
      data.department.id === selectedDepartmentId &&
      !data.counters.every((counter) => counter.id !== counterId)
    ) return;

    if (data && data.department.id === selectedDepartmentId && !counterId) {
      const preferredCounter = data.counters.find(
        (counter) => counter.id === data.myCounterId
      );
      setCounterId(preferredCounter?.id ?? data.counters[0]?.id ?? "");
    }
  }, [data, counterId, selectedDepartmentId]);

  if (departmentsLoading) return <FullPageSpinner />;
  if (departmentsError) return <Alert>{departmentsError}</Alert>;

  if (departments.length === 0) {
    return (
      <div className="staff-dashboard">
        <div className="staff-empty-state">
          <span className="staff-section-eyebrow">STAFF WORKSPACE</span>
          <h1>No departments available</h1>
          <p>Please contact your college administrator to get access to a department.</p>
        </div>
      </div>
    );
  }

  if (!selectedDepartmentId || !selectedDepartment) {
    return <Alert>Please select an active department.</Alert>;
  }

  if (loading || (data && data.department.id !== selectedDepartmentId)) {
    return <FullPageSpinner />;
  }

  if (error) return <Alert>{error || "Could not load the queue."}</Alert>;
  if (!data) return <FullPageSpinner />;

  const counter = data.counters.find((c) => c.id === counterId) ?? null;
  const current = counter?.current ?? null;

  const flash = (kind: "ok" | "error", text: string) => setMsg({ kind, text });
  const changed = () => reload();

  async function callNext() {
    setBusy("call");
    setMsg(null);

    try {
      const r = await api<{ token: { label: string; studentName: string } }>(
        `/queue/counter/${counterId}/call-next?departmentId=${encodeURIComponent(selectedDepartmentId)}`,
        { method: "POST", body: {} }
      );
      flash("ok", `Called ${r.token.label} (${r.token.studentName}).`);
      reload();
    } catch (e) {
      flash("error", firstError(e));
    } finally {
      setBusy(null);
    }
  }


  async function recallCurrentToken() {
    if (!current || !counter || counter.status !== "open" || !["called", "verified"].includes(current.status)) return;

    setBusy("recall");
    setMsg(null);

    try {
      await api(
        `/queue/tokens/${current.id}/recall?departmentId=${encodeURIComponent(selectedDepartmentId)}`,
        { method: "POST", body: {} }
      );

      flash("ok", `${current.label} recalled successfully.`);
      reload();
    } catch (e) {
      flash("error", firstError(e));
    } finally {
      setBusy(null);
    }
  }

  async function updateCurrentToken(action: "complete" | "skip") {
    if (!current || !counter || counter.status !== "open") return;

    setBusy(action);
    setMsg(null);

    try {
      await api(
        `/queue/tokens/${current.id}/${action}?departmentId=${encodeURIComponent(selectedDepartmentId)}`,
        { method: "POST", body: {} }
      );

      flash(
        "ok",
        action === "complete"
          ? `${current.label} completed.`
          : `${current.label} skipped.`
      );

      reload();
    } catch (e) {
      flash("error", firstError(e));
    } finally {
      setBusy(null);
    }
  }
  async function openCounter() {
    setBusy("open");
    setMsg(null);

    try {
      await api(`/counters/${counterId}/status`, {
        method: "PATCH",
        body: { status: "open", departmentId: selectedDepartmentId },
      });
      flash("ok", `${counter?.name} is now open.`);
      reload();
    } catch (e) {
      flash("error", firstError(e));
    } finally {
      setBusy(null);
    }
  }

  const s = data.stats;
  const totalTokens =
    s.waiting + s.called + s.verified + s.serving +
    s.completed + s.skipped + s.noShow + s.cancelled;

  return (
    <div className="staff-dashboard">
      <header className="staff-dashboard-header">
        <div className="staff-dashboard-heading">
          <span className="staff-section-eyebrow">STAFF WORKSPACE</span>
          <h1>{data.department.name}</h1>
          <p>Manage today's queue and assist students efficiently.</p>
        </div>

        <div className="staff-dashboard-controls">
          <LiveBadge live={live} />

          <label className="sr-only" htmlFor="staff-department">
            Department
          </label>
          <select
            id="staff-department"
            className="select-sm"
            value={selectedDepartmentId}
            onChange={(e) => setSelectedDepartmentId(e.target.value)}
          >
            {departments.map((department) => (
              <option key={department.id} value={department.id}>
                {department.name}
              </option>
            ))}
          </select>

          <label className="sr-only" htmlFor="working-at">
            Working at
          </label>
          <select
            id="working-at"
            className="select-sm"
            value={counterId}
            onChange={(e) => setCounterId(e.target.value)}
          >
            {data.counters.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}{c.id === data.myCounterId ? " (yours)" : ""}
              </option>
            ))}
          </select>
        </div>
      </header>

      {msg && (
        <div className="staff-dashboard-message">
          <Alert kind={msg.kind}>{msg.text}</Alert>
        </div>
      )}

      <section className="staff-dashboard-stats" aria-label="Queue statistics">
        <div className="staff-stat-card">
          <span className="staff-stat-label">Waiting</span>
          <strong>{s.waiting}</strong>
          <span className="staff-stat-note">Students in queue</span>
        </div>
        <div className="staff-stat-card">
          <span className="staff-stat-label">In Progress</span>
          <strong>{s.serving}</strong>
          <span className="staff-stat-note">Currently being assisted</span>
        </div>
        <div className="staff-stat-card">
          <span className="staff-stat-label">Completed</span>
          <strong>{s.completed}</strong>
          <span className="staff-stat-note">Services completed today</span>
        </div>
        <div className="staff-stat-card staff-stat-highlight">
          <span className="staff-stat-label">Total Tokens</span>
          <strong>{totalTokens}</strong>
          <span className="staff-stat-note">Today's queue activity</span>
        </div>
      </section>

      <div className="staff-dashboard-grid">
        <div className="staff-dashboard-main">
          <section className="panel staff-current-panel">
            <div className="staff-panel-heading">
              <div>
                <span className="staff-section-eyebrow">COUNTER WORKSPACE</span>
                <h2>{counter?.name ?? "Current Counter"}</h2>
              </div>
              {counter && (
                <div className="staff-counter-header-actions">
                  <StatusPill status={counter.status} />

                </div>
              )}
            </div>

            {!counter ? (
              <div className="empty">
                This department has no counters yet. Ask an administrator to add one.
              </div>
            ) : current ? (
              <div className="staff-current-content">
                <div className="staff-current-student">
                  <span className="staff-current-label">CURRENT TOKEN</span>
                  <div className="tlabel">
                    {current.label}
                    {current.priority === "priority" && (
                      <span className="priority-tag">Priority</span>
                    )}
                  </div>
                  <p className="now-meta">
                    {current.studentName} Â· {current.rollNumber}
                  </p>
                </div>
                <div className="staff-current-status">
                  <span className="staff-current-label">TOKEN STATUS</span>
                  <TokenStatusPill status={current.status} />
                </div>

              </div>
            ) : counter.status !== "open" ? (
              <div className="staff-counter-prompt">
                <h3>Counter is not open</h3>
                <p>
                  This counter is {counter.status === "on_break" ? "on break" : "closed"}.
                </p>
                <button
                  className="btn btn-primary"
                  onClick={openCounter}
                  disabled={busy !== null}
                >
                  {busy === "open" && <Spinner label="Opening" />}
                  Open counter
                </button>
              </div>
            ) : (
              <div className="staff-counter-prompt">
                <h3>Ready for the next student?</h3>
                <p>
                  {data.waiting.length === 0
                    ? "There are currently no students waiting."
                    : `${data.waiting.length} student(s) are waiting in the queue.`}
                </p>

              </div>
            )}
          
            {counter && (
              <div className="staff-workspace-actions">
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={callNext}
                  disabled={busy !== null || counter.status !== "open" || current !== null || data.waiting.length === 0}
                >
                  {busy === "call" ? "Calling..." : "Call Next"}
                </button>

                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => setVerifyOpen(true)}
                  disabled={busy !== null || counter.status !== "open" || !current || !["called", "verified"].includes(current.status)}
                >
                  Verify
                </button>

                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={recallCurrentToken}
                  disabled={busy !== null || counter.status !== "open" || !current || !["called", "verified"].includes(current.status)}
                >
                  {busy === "recall" ? "Recalling..." : "Recall"}
                </button>

                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => updateCurrentToken("complete")}
                  disabled={busy !== null || counter.status !== "open" || !current || !["serving", "verified"].includes(current.status)}
                >
                  {busy === "complete" ? "Completing..." : "Complete"}
                </button>

                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => updateCurrentToken("skip")}
                  disabled={busy !== null || counter.status !== "open" || !current || !["waiting", "called", "verified"].includes(current.status)}
                >
                  {busy === "skip" ? "Skipping..." : "Skip"}
                </button>
              </div>
            )}
</section>
<section className="panel staff-waiting-panel">
            <div className="staff-panel-heading">
              <div>
                <span className="staff-section-eyebrow">QUEUE MANAGEMENT</span>
                <h2>Waiting Students</h2>
              </div>
              <span className="staff-count-badge">{data.waiting.length} waiting</span>
            </div>

            {data.waiting.length === 0 ? (
              <div className="empty">The queue is empty. New bookings will appear here.</div>
            ) : (
              <div className="table-wrap">
                <table className="table staff-queue-table">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Token</th>
                      <th>Student</th>
                      <th>Booked</th>
                      <th><span className="sr-only">Actions</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.waiting.map((t, i) => (
                      <tr key={t.id}>
                        <td>{i + 1}</td>
                        <td>
                          <strong>{t.label}</strong>
                          {t.priority === "priority" && (
                            <span className="priority-tag">Priority</span>
                          )}
                        </td>
                        <td>
                          {t.studentName}
                          <div className="muted small">{t.rollNumber}</div>
                        </td>
                        <td>{formatTime(t.bookedAt)}</td>
                        <td>
                          <TokenActions
                            token={t}
                            departmentId={selectedDepartmentId}
                            onDone={(m) => { flash("ok", m); changed(); }}
                            onError={(m) => flash("error", m)}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>

        <aside className="staff-dashboard-sidebar">
<section className="panel staff-activity-panel">
            <div className="staff-panel-heading">
              <div>
                <span className="staff-section-eyebrow">TODAY</span>
                <h2>Recent Activity</h2>
              </div>
            </div>

            {data.recent.length === 0 ? (
              <p className="muted small">Nothing has happened today yet.</p>
            ) : (
              <ul className="activity">
                {data.recent.map((a) => (
                  <li key={a.id}>
                    <span>
                      <strong>{a.label}</strong>{" "}
                      {a.note ?? a.toStatus.replace("_", " ")}
                      {a.actor ? ` (${a.actor})` : ""}
                    </span>
                    <span className="muted small">{formatTime(a.createdAt)}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        
        {verifyOpen && (
          <div
            className="staff-verify-modal-overlay"
            onClick={() => setVerifyOpen(false)}
          >
            <section
              className="staff-verify-modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="staff-verify-modal-title"
              onClick={(event) => event.stopPropagation()}
            >
              <div className="staff-verify-modal-header">
                <div>
                  <span className="staff-section-eyebrow">STUDENT IDENTITY CHECK</span>
                  <h2 id="staff-verify-modal-title">Verify Student</h2>
                  <p>Scan the student's QR code or enter the token number.</p>
                </div>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => setVerifyOpen(false)}
                  aria-label="Close verification"
                >
                  ×
                </button>
              </div>

              <QrVerify
                departmentId={selectedDepartmentId}
                onChanged={changed}
                onMessage={flash}
              />
            </section>
          </div>
        )}
        </aside>
      </div>
    </div>
  );
}












