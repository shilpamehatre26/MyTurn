import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../../api/client";
import { Alert, FullPageSpinner, Spinner } from "../../components/ui";
import { useFetch } from "../../hooks/useFetch";
import type { Counter, Department } from "../../types/catalog";
import type { MyTokens } from "../../types/tokens";
import { firstError } from "../../utils/errors";
import { LiveBadge } from "../../components/LiveBadge";
import { useLiveRefresh } from "../../hooks/useLiveRefresh";

const STATUS_LABEL: Record<Counter["status"], string> = {
  open: "Open",
  closed: "Closed",
  on_break: "On Break",
};

const STATUS_NOTE: Record<Counter["status"], string> = {
  open: "Available for booking",
  closed: "Not available right now",
  on_break: "Temporarily on break",
};

function CounterStatusBadge({ status }: { status: Counter["status"] }) {
  return (
    <span className={`status status-${status}`}>
      {STATUS_LABEL[status]}
    </span>
  );
}

export default function StudentDepartments() {
  const navigate = useNavigate();
  const depts = useFetch<{ departments: Department[] }>("/departments");
  const counters = useFetch<{ counters: Counter[] }>("/counters");
  const mine = useFetch<MyTokens>("/tokens/mine");

  const [search, setSearch] = useState("");
  const [picked, setPicked] = useState<Record<string, string>>({});
  const [activeDepartmentId, setActiveDepartmentId] = useState<string | null>(null);
  const [bookingId, setBookingId] = useState<string | null>(null);
  const [error, setError] = useState("");

  const reloadAll = () => {
    depts.reload();
    counters.reload();
    mine.reload();
  };

  const live = useLiveRefresh(reloadAll);

  async function book(departmentId: string, counterId: string) {
    setBookingId(departmentId);
    setError("");

    try {
      const result = await api<{ token: { id: string } }>("/tokens", {
        method: "POST",
        body: { departmentId, counterId },
      });

      navigate(`/student/tokens/${result.token.id}`);
    } catch (e) {
      setError(firstError(e));
      reloadAll();
      setBookingId(null);
    }
  }

  if (depts.loading || counters.loading || mine.loading) {
    return <FullPageSpinner />;
  }

  if (depts.error || counters.error || mine.error) {
    return <Alert>{depts.error || counters.error || mine.error}</Alert>;
  }

  const departments = depts.data?.departments ?? [];
  const allCounters = counters.data?.counters ?? [];
  const query = search.trim().toLowerCase();
  const filteredDepartments = departments.filter((department) =>
    department.name.toLowerCase().includes(query) ||
    (department.description ?? "").toLowerCase().includes(query)
  );

  const byDepartment = new Map<string, Counter[]>();

  for (const counter of allCounters) {
    byDepartment.set(
      counter.departmentId,
      [
        ...(byDepartment.get(counter.departmentId) ?? []),
        counter,
      ],
    );
  }

  for (const [id, items] of byDepartment) {
    byDepartment.set(
      id,
      [...items].sort((a, b) => a.counterNumber - b.counterNumber),
    );
  }

  const activeByDepartment = new Map(
    (mine.data?.active ?? []).map((token) => [
      token.department.id,
      token,
    ]),
  );

  const openDepartmentCount = departments.filter(
    (department) => (byDepartment.get(department.id) ?? [])
      .some((counter) => counter.status === "open"),
  ).length;

  const totalOpenCounters = allCounters.filter(
    (counter) => counter.status === "open",
  ).length;
  const activeDepartment = departments.find(
    (department) => department.id === activeDepartmentId,
  );
  const activeDepartmentCounters = activeDepartment
    ? byDepartment.get(activeDepartment.id) ?? []
    : [];
  const activeSelectedId = activeDepartment
    ? picked[activeDepartment.id] ?? ""
    : "";
  const activeSelected = activeDepartmentCounters.find(
    (counter) => counter.id === activeSelectedId && counter.status === "open",
  );

  return (
    <main className="student-departments-page">
      <section className="student-dept-banner">
        <div className="student-dept-banner-content">
          <span className="student-eyebrow student-dept-banner-eyebrow">
            BOOK YOUR VISIT
          </span>

          <h1>Departments &amp; Counters</h1>

          <p>
            Select the department you need, choose an available counter
            and book your place in the queue.
          </p>

          <div className="student-dept-banner-stats">
            <div>
              <strong>{departments.length}</strong>
              <span>Departments</span>
            </div>
            <div>
              <strong>{openDepartmentCount}</strong>
              <span>Available departments</span>
            </div>
            <div>
              <strong>{totalOpenCounters}</strong>
              <span>Open counters</span>
            </div>
          </div>
        </div>

        <div className="student-dept-banner-art" aria-hidden="true">
          <div className="student-dept-art-ring student-dept-ring-one" />
          <div className="student-dept-art-ring student-dept-ring-two" />
          <div className="student-dept-art-card">
            <span>MYTURN</span>
            <strong>Skip the wait.</strong>
            <small>Book your queue online.</small>
          </div>
        </div>
      </section>

      <div className="student-dept-toolbar">
        <div>
          <span className="student-eyebrow">COLLEGE SERVICES</span>
          <h2>Choose your department</h2>
          <p>Select a department to see its counters and current availability.</p>
        </div>

        <div className="student-dept-live">
          <LiveBadge live={live} />
          <button
            type="button"
            className="student-dept-refresh"
            onClick={() => window.location.reload()}
          >
            Refresh
          </button>
        </div>
      </div>

      {error && (
        <div className="student-dept-error">
          <Alert>{error}</Alert>
        </div>
      )}

      <div style={{ maxWidth: 520, marginBottom: 22 }}>
        <input
          className="input"
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search departments by name..."
          aria-label="Search departments"
        />
      </div>
      {departments.length === 0 ? (
        <div className="student-dept-empty">
          <div className="student-dept-empty-icon">â–¤</div>
          <h3>No departments available</h3>
          <p>Please check again later. Departments will appear here when available.</p>
        </div>
      ) : (
        <div className="student-dept-grid">
          {filteredDepartments.map((department, index) => {
            const existing = activeByDepartment.get(department.id);
            const departmentCounters = byDepartment.get(department.id) ?? [];

            const openCounters = departmentCounters.filter(
              (counter) => counter.status === "open",
            );



            const isOpen = openCounters.length > 0;

            return (
              <article className="student-dept-card" key={department.id}>
                <div className="student-dept-card-heading">
                  <div className="student-dept-card-title">
                    <span className="student-dept-number">
                      {String(index + 1).padStart(2, "0")}
                    </span>

                    <div>
                      <h3>{department.name}</h3>
                      <p>{department.description || "College department"}</p>
                    </div>
                  </div>

                  <span className={`student-dept-availability ${isOpen ? "is-open" : "is-closed"}`}>
                    <span />
                    {isOpen ? "Available" : "Unavailable"}
                  </span>
                </div>

                <div className="student-dept-metrics">
                  <div>
                    <strong>{department.counters.open}/{department.counters.total}</strong>
                    <span>Open counters</span>
                  </div>
                  <div>
                    <strong>{department.waiting}</strong>
                    <span>Waiting</span>
                  </div>
                  <div>
                    <strong>
                      {department.estimatedWaitMinutes === null
                        ? "—"
                        : department.estimatedWaitMinutes === 0
                          ? "None"
                          : `~${department.estimatedWaitMinutes}m`}
                    </strong>
                    <span>Est. wait</span>
                  </div>
                </div>

                <div className="student-dept-serving">
  <strong>
    {department.waiting > 0
      ? "Queue is active"
      : "No one is in the queue"}
  </strong>
</div>

                

                <div className="student-dept-card-footer">
                  {existing ? (
                    <Link
                      to={`/student/tokens/${existing.id}`}
                      className="student-dept-existing-token"
                    >
                      View your active token {existing.label} →
                    </Link>
                  ) : (
                    <button
                      type="button"
                      className="student-dept-book-button"
                      disabled={bookingId !== null}
                      onClick={() => setActiveDepartmentId(department.id)}
                    >
                      View Counters
                    </button>
                  )}
                </div></article>
            );
          })}
        </div>
      )}
    
      {activeDepartment && (
        <div
          className="student-dept-modal-overlay"
          onClick={() => setActiveDepartmentId(null)}
        >
          <section
            className="student-dept-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="student-dept-modal-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="student-dept-modal-heading">
              <div>
                <span className="student-eyebrow">COLLEGE SERVICES</span>
                <h2 id="student-dept-modal-title">Select a Counter</h2>
                <p>{activeDepartment.name}</p>
              </div>
              <button
                type="button"
                className="student-dept-modal-close"
                aria-label="Close"
                onClick={() => setActiveDepartmentId(null)}
              >
                ×
              </button>
            </div>

            <fieldset
              className="student-dept-counter-picker"
              disabled={bookingId !== null}
            >
              <legend>
                Choose your counter
                <span>{activeDepartmentCounters.length} total</span>
              </legend>

              {activeDepartmentCounters.length === 0 ? (
                <p className="student-dept-no-counters">
                  No counters have been configured for this department.
                </p>
              ) : (
                <div className="student-dept-counter-list">
                  {activeDepartmentCounters.map((counter) => {
                    const canPick = counter.status === "open";

                    return (
                      <label
                        key={counter.id}
                        className={`student-dept-counter-option ${
                          activeSelectedId === counter.id ? "is-selected" : ""
                        } ${!canPick ? "is-disabled" : ""}`}
                      >
                        <input
                          type="radio"
                          name={`counter-${activeDepartment.id}`}
                          value={counter.id}
                          checked={activeSelectedId === counter.id}
                          disabled={!canPick}
                          onChange={() =>
                            setPicked((current) => ({
                              ...current,
                              [activeDepartment.id]: counter.id,
                            }))
                          }
                        />

                        <span className="student-dept-counter-code">
                          {counter.counterCode ??
                            `C${String(counter.counterNumber).padStart(2, "0")}`}
                        </span>

                        <span className="student-dept-counter-details">
                          <strong>{counter.name}</strong>
                          <small>{STATUS_NOTE[counter.status]}</small>
                        </span>

                        <CounterStatusBadge status={counter.status} />
                      </label>
                    );
                  })}
                </div>
              )}
            </fieldset>

            <div className="student-dept-modal-footer">
              <button
                type="button"
                className="student-dept-modal-cancel"
                onClick={() => setActiveDepartmentId(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="student-dept-book-button"
                disabled={!activeSelected || bookingId !== null}
                onClick={() =>
                  activeSelected && book(activeDepartment.id, activeSelected.id)
                }
              >
                {bookingId === activeDepartment.id ? (
                  <Spinner label="Booking" />
                ) : activeSelected ? (
                  `Book at ${activeSelected.counterCode ?? `Counter ${activeSelected.counterNumber}`}`
                ) : (
                  "Select an open counter"
                )}
              </button>
            </div>
          </section>
        </div>
      )}</main>
  );
}














