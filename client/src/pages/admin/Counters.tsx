import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Link } from "react-router-dom";
import { api } from "../../api/client";
import { Alert, FullPageSpinner, Spinner } from "../../components/ui";
import { StatusPill } from "../../components/StatusPill";
import { useFetch } from "../../hooks/useFetch";
import type { Counter, CounterStatus, Department, StaffMember } from "../../types/catalog";
import { firstError } from "../../utils/errors";

type Msg = { kind: "ok" | "error"; text: string } | null;

const STATUSES: { value: CounterStatus; label: string }[] = [
  { value: "open", label: "Open" },
  { value: "on_break", label: "On break" },
  { value: "closed", label: "Closed" },
];

function StaffRow({
  s,
  departments,
  counters,
  onSaved,
}: {
  s: StaffMember;
  departments: Department[];
  counters: Counter[];
  onSaved: () => void;
}) {
  const [dept, setDept] = useState(s.departmentId ?? "");
  const [counter, setCounter] = useState(s.counterId ?? "");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  const options = counters.filter((c) => c.departmentId === dept);
  const dirty =
    dept !== (s.departmentId ?? "") ||
    counter !== (s.counterId ?? "");

  async function save() {
    setBusy(true);
    setMsg("");

    try {
      await api<unknown>(`/admin/staff/${s.userId}/assignment`, {
        method: "PATCH",
        body: {
          departmentId: dept || null,
          counterId: counter || null,
        },
      });

      onSaved();
      setMsg("Assignment saved successfully.");
    } catch (e) {
      setMsg(firstError(e));
    } finally {
      setBusy(false);
    }
  }

  async function toggleStatus() {
    setBusy(true);
    setMsg("");

    try {
      await api<unknown>(`/admin/staff/${s.userId}/status`, {
        method: "PATCH",
        body: { isActive: !s.isActive },
      });

      onSaved();
      setMsg(
        s.isActive
          ? "Staff account deactivated."
          : "Staff account activated."
      );
    } catch (e) {
      setMsg(firstError(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <tr>
      <td>
        <div className="cs-staff-name">{s.fullName}</div>
        <div className="cs-muted">{s.email}</div>
        <span className={`cs-account-status ${s.isActive ? "is-active" : "is-inactive"}`}>
          <span />
          {s.isActive ? "Active account" : "Inactive account"}
        </span>
        {msg && <div className="cs-row-message" role="status">{msg}</div>}
      </td>

      <td>
        <span className="cs-employee-code">{s.employeeCode}</span>
      </td>

      <td>
        <select
          className="cs-select"
          aria-label={`Department for ${s.fullName}`}
          value={dept}
          disabled={busy}
          onChange={(e) => {
            setDept(e.target.value);
            setCounter("");
          }}
        >
          <option value="">Not assigned</option>
          {departments.map((d) => (
            <option key={d.id} value={d.id}>{d.name}</option>
          ))}
        </select>
      </td>

      <td>
        <select
          className="cs-select"
          aria-label={`Counter for ${s.fullName}`}
          value={counter}
          disabled={!dept || busy}
          onChange={(e) => setCounter(e.target.value)}
        >
          <option value="">Not assigned</option>
          {options.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
      </td>

      <td>
        <div className="cs-row-actions">
          <button
            type="button"
            className="cs-button cs-button-primary cs-button-small"
            disabled={!dirty || busy}
            onClick={save}
          >
            {busy ? "Saving..." : "Save"}
          </button>

          <button
            type="button"
            className={`cs-button cs-button-small ${s.isActive ? "cs-button-danger" : "cs-button-neutral"}`}
            disabled={busy}
            onClick={toggleStatus}
          >
            {s.isActive ? "Deactivate" : "Activate"}
          </button>
        </div>
      </td>
    </tr>
  );
}

export default function Counters() {
  const depts = useFetch<{ departments: Department[] }>(
    "/departments?includeInactive=true"
  );
  const counters = useFetch<{ counters: Counter[] }>("/counters");
  const staff = useFetch<{ staff: StaffMember[] }>("/admin/staff");

  const [deptId, setDeptId] = useState("");
  const [newName, setNewName] = useState("");
  const [showAddCounter, setShowAddCounter] = useState(false);
  const [staffBusy, setStaffBusy] = useState(false);
  const [staffForm, setStaffForm] = useState({
    fullName: "",
    email: "",
    employeeCode: "",
    password: "",
    departmentId: "",
    counterId: "",
  });
  const [renaming, setRenaming] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<Msg>(null);

  useEffect(() => {
    if (!deptId && depts.data?.departments.length) {
      setDeptId(depts.data.departments[0].id);
    }
  }, [depts.data, deptId]);

  function refresh() {
    counters.reload();
    depts.reload();
    staff.reload();
  }

  async function act(fn: () => Promise<unknown>, okText: string) {
    setBusy(true);
    setMsg(null);

    try {
      await fn();
      refresh();
      setMsg({ kind: "ok", text: okText });
    } catch (e) {
      setMsg({ kind: "error", text: firstError(e) });
    } finally {
      setBusy(false);
    }
  }

  async function createStaff(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setStaffBusy(true);
    setMsg(null);

    try {
      await api("/admin/staff", {
        method: "POST",
        body: {
          fullName: staffForm.fullName.trim(),
          email: staffForm.email.trim(),
          employeeCode: staffForm.employeeCode.trim(),
          password: staffForm.password,
          departmentId: staffForm.departmentId,
          counterId: staffForm.counterId || null,
        },
      });

      setStaffForm({
        fullName: "",
        email: "",
        employeeCode: "",
        password: "",
        departmentId: "",
        counterId: "",
      });

      setMsg({ kind: "ok", text: "Staff account created successfully." });
      refresh();
      window.location.hash = "";
    } catch (e) {
      setMsg({ kind: "error", text: firstError(e) });
    } finally {
      setStaffBusy(false);
    }
  }
  if (depts.loading || counters.loading || staff.loading) {
    return <FullPageSpinner />;
  }

  const err = depts.error || counters.error || staff.error;
  if (err) return <Alert>{err}</Alert>;

  const departments = depts.data?.departments ?? [];
  const all = counters.data?.counters ?? [];
  const allStaff = staff.data?.staff ?? [];
  const mine = all.filter((c) => c.departmentId === deptId);

  const openCount = mine.filter((c) => c.status === "open").length;
  const breakCount = mine.filter((c) => c.status === "on_break").length;
  const closedCount = mine.filter((c) => c.status === "closed").length;
  const activeStaff = allStaff.filter((s) => s.isActive).length;

  if (departments.length === 0) {
    return (
      <div className="cs-page">
        <div className="cs-empty-state">
          <div className="cs-empty-icon">01</div>
          <h2>Create your first department</h2>
          <p>Departments must be created before you can configure counters and assign staff.</p>
          <Link to="/admin/departments" className="cs-button cs-button-primary">
            Go to Departments
          </Link>
        </div>
      </div>
    );
  }

  function addCounter(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (!newName.trim()) {
      setMsg({ kind: "error", text: "Enter a counter name." });
      return;
    }

    act(async () => {
      await api("/counters", {
        method: "POST",
        body: { departmentId: deptId, name: newName.trim() },
      });
      setNewName("");
      setShowAddCounter(false);
    }, "Counter added successfully.");
  }

  return (
    <div className="cs-page">
      <div className="cs-page-heading">
        <div>
          <div className="cs-eyebrow">ADMINISTRATION / MANAGEMENT</div>
          <h1>Counters &amp; Staff</h1>
          <p>Configure department counters, manage availability and assign staff members.</p>
        </div>
      </div>

      {msg && (
        <div className="cs-alert">
          <Alert kind={msg.kind}>{msg.text}</Alert>
        </div>
      )}

      <div className="cs-summary-grid">
        <div className="cs-summary-card">
          <div className="cs-summary-label">Total counters</div>
          <div className="cs-summary-value">{all.length}</div>
          <div className="cs-summary-note">Across all departments</div>
        </div>

        <div className="cs-summary-card">
          <div className="cs-summary-label">Open counters</div>
          <div className="cs-summary-value cs-value-green">{openCount}</div>
          <div className="cs-summary-note">Selected department</div>
        </div>

        <div className="cs-summary-card">
          <div className="cs-summary-label">On break</div>
          <div className="cs-summary-value cs-value-orange">{breakCount}</div>
          <div className="cs-summary-note">Selected department</div>
        </div>

        <div className="cs-summary-card">
          <div className="cs-summary-label">Active staff</div>
          <div className="cs-summary-value">{activeStaff}</div>
          <div className="cs-summary-note">{allStaff.length} staff accounts</div>
        </div>
      </div>

      <section className="cs-panel">
        <div className="cs-section-heading">
          <div>
            <div className="cs-eyebrow">COUNTER CONFIGURATION</div>
            <h2>Department counters</h2>
            <p>Select a department to view and manage its counters.</p>
          </div>

          <div className="cs-department-selector">
            <label htmlFor="counter-department">Department</label>
            <select
              id="counter-department"
              className="cs-select cs-dept-select"
              value={deptId}
              onChange={(e) => setDeptId(e.target.value)}
            >
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}{d.isActive ? "" : " (inactive)"}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="cs-add-counter-trigger">
          <button type="button" className="cs-button cs-button-primary" onClick={() => setShowAddCounter(true)}>
            + Add Counter
          </button>
        </div>

        <div className="cs-counter-status-strip">
          <div><span className="cs-status-dot dot-open" /> Open <strong>{openCount}</strong></div>
          <div><span className="cs-status-dot dot-break" /> On break <strong>{breakCount}</strong></div>
          <div><span className="cs-status-dot dot-closed" /> Closed <strong>{closedCount}</strong></div>
        </div>

        <div className="cs-counter-list">
          {mine.length === 0 ? (
            <div className="cs-inline-empty">
              <h3>No counters configured</h3>
              <p>This department does not have any counters yet. Add the first counter below.</p>
            </div>
          ) : (
            mine.map((c, index) => (
              <div className="cs-counter-card" key={c.id}>
                <div className="cs-counter-main">
                  <div className="cs-counter-number">{String(index + 1).padStart(2, "0")}</div>

                  <div className="cs-counter-info">
                    {renaming === c.id ? (
                      <form
                        className="cs-rename-form"
                        onSubmit={(e) => {
                          e.preventDefault();

                          if (!renameValue.trim()) {
                            setMsg({ kind: "error", text: "Enter a counter name." });
                            return;
                          }

                          act(async () => {
                            await api(`/counters/${c.id}`, {
                              method: "PATCH",
                              body: { name: renameValue.trim() },
                            });
                            setRenaming(null);
                          }, "Counter renamed successfully.");
                        }}
                      >
                        <input
                          className="cs-input"
                          aria-label="Counter name"
                          value={renameValue}
                          onChange={(e) => setRenameValue(e.target.value)}
                          autoFocus
                        />
                        <button className="cs-button cs-button-primary cs-button-small" disabled={busy}>
                          Save
                        </button>
                        <button
                          type="button"
                          className="cs-button cs-button-neutral cs-button-small"
                          onClick={() => setRenaming(null)}
                        >
                          Cancel
                        </button>
                      </form>
                    ) : (
                      <>
                        <h3>{c.name}</h3>
                        <p>
                          {c.staffNames.length
                            ? `Assigned staff: ${c.staffNames.join(", ")}`
                            : "No staff currently assigned"}
                        </p>
                      </>
                    )}
                  </div>
                </div>

                <div className="cs-counter-actions">
                  <StatusPill status={c.status} />

                  <select
                    className="cs-select cs-status-select"
                    aria-label={`Status of ${c.name}`}
                    value={c.status}
                    disabled={busy}
                    onChange={(e) =>
                      act(
                        () =>
                          api(`/counters/${c.id}/status`, {
                            method: "PATCH",
                            body: { status: e.target.value },
                          }),
                        `${c.name} status updated.`
                      )
                    }
                  >
                    {STATUSES.map((s) => (
                      <option key={s.value} value={s.value}>{s.label}</option>
                    ))}
                  </select>

                  <button
                    type="button"
                    className="cs-button cs-button-neutral cs-button-small"
                    disabled={busy}
                    onClick={() => {
                      setRenaming(c.id);
                      setRenameValue(c.name);
                    }}
                  >
                    Rename
                  </button>

                  <button
                    type="button"
                    className="cs-button cs-button-danger cs-button-small"
                    disabled={busy}
                    onClick={() => {
                      if (
                        window.confirm(
                          `Delete ${c.name}? Staff assigned to it will become unassigned.`
                        )
                      ) {
                        act(
                          () => api(`/counters/${c.id}`, { method: "DELETE" }),
                          "Counter deleted successfully."
                        );
                      }
                    }}
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {showAddCounter && (
          <div className="cs-modal-overlay" onMouseDown={(e) => {
            if (e.target === e.currentTarget) setShowAddCounter(false);
          }}>
            <form className="cs-add-counter cs-modal-card" onSubmit={addCounter} noValidate>
              <div className="cs-modal-heading">
                <div>
                  <div className="cs-eyebrow">COUNTER CONFIGURATION</div>
                  <h3>Add a counter</h3>
                  <p>Create a service counter for the selected department.</p>
                </div>
                <button type="button" className="cs-modal-close" onClick={() => setShowAddCounter(false)}>Ãƒâ€”</button>
              </div>
              <input
                className="cs-input"
                aria-label="New counter name"
                placeholder="Enter counter name"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                autoFocus
              />
              <div className="cs-modal-actions">
                <button type="button" className="cs-button cs-button-neutral" onClick={() => { setShowAddCounter(false); setNewName(""); }}>Cancel</button>
                <button className="cs-button cs-button-primary" disabled={busy}>
                  {busy ? <Spinner label="Adding" /> : "Add Counter"}
                </button>
              </div>
            </form>
          </div>
        )}
      </section>

      <section className="cs-panel cs-staff-panel">
        

        <div id="cs-add-staff-modal" className="cs-staff-modal-overlay">
          <a href="#" className="cs-staff-modal-backdrop" aria-label="Close popup"></a>
          <div className="cs-staff-modal-card">
            <div className="cs-modal-heading">
              <div>
                <div className="cs-eyebrow">TEAM MANAGEMENT</div>
                <h3>Add Staff Member</h3>
                <p>Enter the staff member's account and assignment details.</p>
              </div>
              <a href="#" className="cs-modal-close" aria-label="Close">&times;</a>
            </div>

            <form className="cs-staff-create-form" onSubmit={createStaff}>
              <label>
                Full name
                <input
                  className="cs-input"
                  type="text"
                  placeholder="Enter full name"
                  value={staffForm.fullName}
                  onChange={(e) => setStaffForm({ ...staffForm, fullName: e.target.value })}
                  maxLength={100}
                  required
                />
              </label>

              <label>
                Email address
                <input
                  className="cs-input"
                  type="email"
                  placeholder="staff@example.com"
                  value={staffForm.email}
                  onChange={(e) => setStaffForm({ ...staffForm, email: e.target.value })}
                  required
                />
              </label>

              <label>
                Employee code
                <input
                  className="cs-input"
                  type="text"
                  placeholder="Enter employee code"
                  value={staffForm.employeeCode}
                  onChange={(e) => setStaffForm({ ...staffForm, employeeCode: e.target.value.toUpperCase() })}
                  maxLength={10}
                  required
                />
              </label>

              <label>
                Temporary password
                <input
                  className="cs-input"
                  type="password"
                  placeholder="Minimum 8 characters"
                  value={staffForm.password}
                  onChange={(e) => setStaffForm({ ...staffForm, password: e.target.value })}
                  minLength={8}
                  maxLength={72}
                  autoComplete="new-password"
                  required
                />
              </label>

              <label>
                Department
                <select
                  className="cs-select"
                  value={staffForm.departmentId}
                  onChange={(e) => setStaffForm({
                    ...staffForm,
                    departmentId: e.target.value,
                    counterId: "",
                  })}
                  required
                >
                  <option value="" disabled>Select department</option>
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>{d.name}</option>
                  ))}
                </select>
              </label>

              <label>
                Counter
                <select
                  className="cs-select"
                  value={staffForm.counterId}
                  onChange={(e) => setStaffForm({ ...staffForm, counterId: e.target.value })}
                  disabled={!staffForm.departmentId}
                >
                  <option value="">No counter assigned</option>
                  {all
                    .filter((c) => c.departmentId === staffForm.departmentId)
                    .map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                </select>
              </label>

              <p className="cs-staff-form-note">
                The staff member can use these credentials to sign in.
              </p>

              <div className="cs-modal-actions">
                <a href="#" className="cs-button cs-button-neutral">Cancel</a>
                <button
                  type="submit"
                  className="cs-button cs-button-primary"
                  disabled={staffBusy}
                >
                  {staffBusy ? "Creating..." : "Create Staff"}
                </button>
              </div>
            </form>
          </div>
        </div>
        <div className="cs-section-heading">
          <div>
            <div className="cs-eyebrow">TEAM MANAGEMENT</div>
            <h2>Staff assignment</h2>
            <p>Assign staff members to departments and counters, and manage their account status.</p>
          </div>

          <div className="cs-staff-heading-actions">
            <div className="cs-staff-total">
              <strong>{allStaff.length}</strong>
              <span>Total staff</span>
            </div>
            <a href="#cs-add-staff-modal" className="cs-button cs-button-primary cs-add-staff-trigger">+ Add Staff</a>
          </div>
        </div>

        {allStaff.length === 0 ? (
          <div className="cs-inline-empty">
            <h3>No staff accounts found</h3>
            <p>Staff accounts will appear here when they are created.</p>
          </div>
        ) : (
          <>
            <div className="cs-table-heading">
              <span>STAFF DIRECTORY</span>
              <span>{allStaff.length} members</span>
            </div>

            <div className="cs-table-wrap">
              <table className="cs-table">
                <thead>
                  <tr>
                    <th>Staff member</th>
                    <th>Employee code</th>
                    <th>Department</th>
                    <th>Counter</th>
                    <th>Actions</th>
                  </tr>
                </thead>

                <tbody>
                  {allStaff.map((s) => (
                    <StaffRow
                      key={`${s.userId}-${s.departmentId}-${s.counterId}`}
                      s={s}
                      departments={departments}
                      counters={all}
                      onSaved={refresh}
                    />
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
    </div>
  );
}




