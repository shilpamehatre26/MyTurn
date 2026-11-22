import { useState } from "react";
import type { FormEvent } from "react";
import {
  Building2,
  Clock3,
  Pencil,
  Plus,
  Users,
  X,
} from "lucide-react";

import { api } from "../../api/client";
import { Alert, Field, FullPageSpinner, Spinner } from "../../components/ui";
import { useFetch } from "../../hooks/useFetch";
import type { Department } from "../../types/catalog";
import { errorInfo } from "../../utils/errors";

function DepartmentForm({
  initial,
  onDone,
  onCancel,
}: {
  initial: Department | null;
  onDone: () => void;
  onCancel: () => void;
}) {
  const [f, setF] = useState({
    name: initial?.name ?? "",
    code: initial?.code ?? "",
    description: initial?.description ?? "",
    avg: String(initial?.avgServiceMinutes ?? 5),
    active: initial?.isActive ?? true,
  });

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setErrors({});
    setFormError("");

    const body = {
      name: f.name.trim(),
      code: f.code.trim(),
      description: f.description.trim(),
      avgServiceMinutes: Number(f.avg),
      ...(initial ? { isActive: f.active } : {}),
    };

    try {
      if (initial) {
        await api(`/departments/${initial.id}`, {
          method: "PATCH",
          body,
        });
      } else {
        await api("/departments", {
          method: "POST",
          body,
        });
      }

      onDone();
    } catch (err) {
      const info = errorInfo(err);
      setFormError(info.message);
      setErrors(info.fields);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="dept-form-card">
      <div className="dept-form-heading">
        <div className="dept-form-heading-icon">
          <Building2 size={21} />
        </div>

        <div>
          <span className="admin-section-kicker">
            DEPARTMENT MANAGEMENT
          </span>
          <h2>{initial ? "Edit department" : "Create department"}</h2>
          <p>
            {initial
              ? "Update the department information and availability."
              : "Add a department to organise college services and queues."}
          </p>
        </div>

        <button
          type="button"
          className="dept-close-button"
          onClick={onCancel}
          aria-label="Close form"
        >
          <X size={19} />
        </button>
      </div>

      <form className="form dept-form" onSubmit={submit} noValidate>
        {formError && <Alert>{formError}</Alert>}

        <div className="dept-form-grid">
          <Field label="Department name" htmlFor="d-name" error={errors.name}>
            <input
              id="d-name"
              className="input"
              value={f.name}
              onChange={(e) => setF({ ...f, name: e.target.value })}
              aria-invalid={!!errors.name}
              placeholder="e.g. Admissions"
            />
          </Field>

          <Field
            label="Department code"
            htmlFor="d-code"
            error={errors.code}
            hint="2 to 10 letters or numbers, e.g. ADM"
          >
            <input
              id="d-code"
              className="input"
              value={f.code}
              onChange={(e) => setF({ ...f, code: e.target.value })}
              aria-invalid={!!errors.code}
              placeholder="e.g. ADM"
            />
          </Field>
        </div>

        <Field
          label="Description (optional)"
          htmlFor="d-desc"
          error={errors.description}
        >
          <input
            id="d-desc"
            className="input"
            value={f.description}
            onChange={(e) => setF({ ...f, description: e.target.value })}
            placeholder="Briefly describe this department"
          />
        </Field>

        <div className="dept-form-grid">
          <Field
            label="Average service time (minutes)"
            htmlFor="d-avg"
            error={errors.avgServiceMinutes}
            hint="Used to estimate student waiting time."
          >
            <input
              id="d-avg"
              className="input"
              type="number"
              min={1}
              max={120}
              value={f.avg}
              onChange={(e) => setF({ ...f, avg: e.target.value })}
              aria-invalid={!!errors.avgServiceMinutes}
            />
          </Field>

          {initial && (
            <div className="field dept-visibility-field">
              <label htmlFor="d-active">Department visibility</label>
              <label className="dept-toggle-label">
                <input
                  id="d-active"
                  type="checkbox"
                  checked={f.active}
                  onChange={(e) =>
                    setF({ ...f, active: e.target.checked })
                  }
                />
                <span>
                  <strong>Active</strong>
                  <small>Visible to students</small>
                </span>
              </label>
            </div>
          )}
        </div>

        <div className="dept-form-actions">
          <button className="btn btn-primary" disabled={busy}>
            {busy && <Spinner label="Saving" />}
            {initial ? "Save changes" : "Create department"}
          </button>

          <button
            type="button"
            className="btn btn-ghost"
            onClick={onCancel}
            disabled={busy}
          >
            Cancel
          </button>
        </div>
      </form>
    </section>
  );
}

export default function Departments() {
  const { data, error, loading, reload } =
    useFetch<{ departments: Department[] }>(
      "/departments?includeInactive=true"
    );

  const [editing, setEditing] = useState<Department | "new" | null>(null);

  if (loading) return <FullPageSpinner />;

  if (error) {
    return (
      <div className="admin-dashboard">
        <div className="admin-page-heading">
          <div>
            <span className="admin-eyebrow">
              MERIDIAN COLLEGE OF TECHNOLOGY
            </span>
            <h1>Departments</h1>
            <p>Manage your college departments.</p>
          </div>
        </div>
        <Alert>{error}</Alert>
        <button className="btn btn-primary" onClick={reload}>
          Try again
        </button>
      </div>
    );
  }

  const list = data?.departments ?? [];
  const activeCount = list.filter((d) => d.isActive).length;
  const totalCounters = list.reduce(
    (sum, d) => sum + d.counters.total,
    0
  );
  const openCounters = list.reduce(
    (sum, d) => sum + d.counters.open,
    0
  );
  const waitingCount = list.reduce(
    (sum, d) => sum + d.waiting,
    0
  );

  return (
    <div className="admin-dashboard dept-page">

<section className="dept-intro-banner">
        <div>
          <span>COLLEGE ORGANISATION</span>
          <h2>Manage your departments.</h2>
          <p>
            Keep department details, service times and queue activity
            organised in one place.
          </p>
        </div>
        <Building2 size={66} strokeWidth={1.2} />
      </section>

      <section className="dept-summary-grid">
        <article className="dept-summary-card">
          <span className="dept-summary-icon navy">
            <Building2 size={21} />
          </span>
          <div>
            <strong>{list.length}</strong>
            <span>Total departments</span>
          </div>
        </article>

        <article className="dept-summary-card">
          <span className="dept-summary-icon green">
            <Users size={21} />
          </span>
          <div>
            <strong>{activeCount}</strong>
            <span>Active departments</span>
          </div>
        </article>

        <article className="dept-summary-card">
          <span className="dept-summary-icon gold">
            <Clock3 size={21} />
          </span>
          <div>
            <strong>{waitingCount}</strong>
            <span>Students waiting</span>
          </div>
        </article>

        <article className="dept-summary-card">
          <span className="dept-summary-icon blue">
            <Building2 size={21} />
          </span>
          <div>
            <strong>{openCounters}/{totalCounters}</strong>
            <span>Open counters</span>
          </div>
        </article>
      </section>

      {editing && (
        <div className="dept-edit-modal-overlay">
          <div
            className="dept-edit-modal"
            role="dialog"
            aria-modal="true"
            aria-label={editing === "new" ? "Add department" : "Edit department"}
          >
            <DepartmentForm
              key={editing === "new" ? "new" : editing.id}
              initial={editing === "new" ? null : editing}
              onDone={() => {
                setEditing(null);
                reload();
              }}
              onCancel={() => setEditing(null)}
            />
          </div>
        </div>
      )}

      <section className="dept-list-section">
        <div className="dept-list-heading">
          <div>
            <span className="admin-section-kicker">
              DEPARTMENT DIRECTORY
            </span>
            <h2>All departments</h2>
            <p>
              {list.length} department{list.length === 1 ? "" : "s"} registered
              in your college.
            </p>
          </div>

          <div className="dept-list-actions">
            {!editing && (
              <button
                type="button"
                className="btn btn-primary dept-add-button"
                onClick={() => setEditing("new")}
              >
                <Plus size={17} />
                Add department
              </button>
            )}

            <button
              type="button"
              className="dept-refresh-button"
              onClick={() => window.location.reload()}
            >
              Refresh
            </button>
          </div>
        </div>

        {list.length === 0 ? (
          <div className="dept-empty-state">
            <span className="dept-empty-icon">
              <Building2 size={30} />
            </span>
            <h3>No departments yet</h3>
            <p>
              Create your first department to start organising college
              services and queues.
            </p>
            {!editing && (
              <button
                className="btn btn-primary"
                onClick={() => setEditing("new")}
              >
                <Plus size={16} />
                Add first department
              </button>
            )}
          </div>
        ) : (
          <div className="dept-table-wrap">
            <table className="table dept-table">
              <thead>
                <tr>
                  <th>Department</th>
                  <th>Code</th>
                  <th>Avg. service</th>
                  <th>Open counters</th>
                  <th>Waiting</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>

              <tbody>
                {list.map((d) => (
                  <tr key={d.id}>
                    <td>
                      <div className="dept-name-cell">
                        <span className="dept-table-icon">
                          <Building2 size={18} />
                        </span>
                        <span>
                          <strong>{d.name}</strong>
                          {d.description && (
                            <small>{d.description}</small>
                          )}
                        </span>
                      </div>
                    </td>

                    <td>
                      <span className="dept-code">{d.code}</span>
                    </td>

                    <td>
                      <span className="dept-table-value">
                        {d.avgServiceMinutes} min
                      </span>
                    </td>

                    <td>
                      <span className="dept-table-value">
                        {d.counters.open} / {d.counters.total}
                      </span>
                    </td>

                    <td>
                      <span className="dept-waiting-value">
                        {d.waiting}
                      </span>
                    </td>

                    <td>
                      <span
                        className={`dept-status ${
                          d.isActive ? "active" : "inactive"
                        }`}
                      >
                        <i />
                        {d.isActive ? "Active" : "Inactive"}
                      </span>
                    </td>

                    <td>
                      <button
                        type="button"
                        className="dept-edit-button"
                        onClick={() => setEditing(d)}
                      >
                        <Pencil size={14} />
                        Edit
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}






