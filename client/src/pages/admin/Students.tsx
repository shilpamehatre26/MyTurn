
import { useState } from "react";
import type { FormEvent } from "react";
import { api } from "../../api/client";
import { Alert, FullPageSpinner } from "../../components/ui";
import { useFetch } from "../../hooks/useFetch";
import { firstError } from "../../utils/errors";

interface Student {
  userId: string;
  fullName: string;
  email: string;
  phone: string | null;
  isActive: boolean;
  rollNumber: string | null;
  course: string | null;
  yearOfStudy: number | null;
  createdAt: string;
}

interface StudentResponse {
  students: Student[];
  pagination: {
    page: number;
    limit: number;
    total: number;
  };
}

type PendingAction = {
  student: Student;
  activate: boolean;
} | null;

export default function AdminStudents() {
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pending, setPending] = useState<PendingAction>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  const path = `/admin/students?page=${page}&limit=20&search=${encodeURIComponent(search)}`;
  const { data, error, loading, reload } = useFetch<StudentResponse>(path);

  async function changeStatus() {
    if (!pending) return;

    setBusy(true);
    setMessage(null);

    try {
      await api(`/admin/students/${pending.student.userId}/status`, {
        method: "PATCH",
        body: { isActive: pending.activate },
      });

      setMessage({
        kind: "ok",
        text: pending.activate
          ? `${pending.student.fullName}'s account has been activated.`
          : `${pending.student.fullName}'s account has been deactivated.`,
      });

      setPending(null);
      reload();
    } catch (e) {
      setMessage({ kind: "error", text: firstError(e) });
      setPending(null);
    } finally {
      setBusy(false);
    }
  }

  function submitSearch(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPage(1);
    setSearch(searchInput.trim());
    setMessage(null);
  }

  function clearSearch() {
    setSearchInput("");
    setSearch("");
    setPage(1);
    setMessage(null);
  }

  if (loading && !data) return <FullPageSpinner />;

  if (error && !data) {
    return (
      <div className="cs-page">
        <div className="cs-page-heading">
          <div>
            <div className="cs-eyebrow">ADMINISTRATION / MANAGEMENT</div>
            <h1>Students</h1>
            <p>View and manage student accounts registered with your college.</p>
          </div>
        </div>
        <Alert>{error}</Alert>
        <button className="cs-button cs-button-primary" onClick={reload}>Try again</button>
      </div>
    );
  }

  const students = data?.students ?? [];
  const pagination = data?.pagination;
  const total = pagination?.total ?? 0;
  const limit = pagination?.limit ?? 20;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const activeOnPage = students.filter((student) => student.isActive).length;
  const inactiveOnPage = students.length - activeOnPage;

  return (
    <div className="cs-page">
      <div className="cs-page-heading">
        <div>
          <div className="cs-eyebrow">ADMINISTRATION / MANAGEMENT</div>
          <h1>Students</h1>
          <p>View registered students and manage their MyTurn account access.</p>
        </div>
      </div>

      {message && (
        <div className="cs-alert">
          <Alert kind={message.kind}>{message.text}</Alert>
        </div>
      )}

      {error && data && <Alert>{error}</Alert>}

      <div className="cs-summary-grid">
        <div className="cs-summary-card">
          <div className="cs-summary-label">Registered students</div>
          <div className="cs-summary-value">{total}</div>
          <div className="cs-summary-note">Total matching accounts</div>
        </div>

        <div className="cs-summary-card">
          <div className="cs-summary-label">Students on this page</div>
          <div className="cs-summary-value">{students.length}</div>
          <div className="cs-summary-note">Current page records</div>
        </div>

        <div className="cs-summary-card">
          <div className="cs-summary-label">Active on this page</div>
          <div className="cs-summary-value cs-value-green">{activeOnPage}</div>
          <div className="cs-summary-note">Accounts currently active</div>
        </div>

        <div className="cs-summary-card">
          <div className="cs-summary-label">Inactive on this page</div>
          <div className="cs-summary-value cs-value-orange">{inactiveOnPage}</div>
          <div className="cs-summary-note">Accounts currently inactive</div>
        </div>
      </div>

      <section className="cs-panel cs-students-panel">
        <div className="cs-section-heading">
          <div>
            <div className="cs-eyebrow">STUDENT DIRECTORY</div>
            <h2>Registered students</h2>
            <p>Search student records and manage account access.</p>
          </div>
          <div className="cs-student-total">
            <strong>{total}</strong>
            <span>Matching records</span>
          </div>
        </div>

        <form className="cs-student-search" onSubmit={submitSearch}>
          <div className="cs-search-field">
            <label htmlFor="student-search">Search students</label>
            <input
              id="student-search"
              className="cs-input"
              aria-label="Search students"
              placeholder="Name, email, roll number or course"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
            />
          </div>

          <button className="cs-button cs-button-primary" type="submit" disabled={loading}>
            Search
          </button>

          {search && (
            <button
              className="cs-button cs-button-neutral"
              type="button"
              onClick={clearSearch}
            >
              Clear search
            </button>
          )}
        </form>

        <div className="cs-table-heading">
          <span>{search ? "SEARCH RESULTS" : "ALL STUDENT ACCOUNTS"}</span>
          <span>{total} records</span>
        </div>

        {students.length === 0 ? (
          <div className="cs-inline-empty">
            <h3>{search ? "No matching students" : "No student accounts yet"}</h3>
            <p>
              {search
                ? "Try a different name, email, roll number or course."
                : "Registered student accounts will appear here."}
            </p>
            {search && (
              <button type="button" className="cs-button cs-button-neutral" onClick={clearSearch}>
                Clear search
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="cs-table-wrap">
              <table className="cs-table cs-students-table">
                <thead>
                  <tr>
                    <th>Student</th>
                    <th>Roll number</th>
                    <th>Course</th>
                    <th>Year</th>
                    <th>Account status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {students.map((student) => (
                    <tr key={student.userId}>
                      <td>
                        <div className="cs-staff-name">{student.fullName}</div>
                        <div className="cs-muted">{student.email}</div>
                        {student.phone && (
                          <div className="cs-muted">{student.phone}</div>
                        )}
                      </td>
                      <td>
                        <span className="cs-employee-code">
                          {student.rollNumber || "â€”"}
                        </span>
                      </td>
                      <td>{student.course || "â€”"}</td>
                      <td>
  {student.yearOfStudy === 1
    ? "First Year"
    : student.yearOfStudy === 2
      ? "Second Year"
      : student.yearOfStudy === 3
        ? "Third Year"
        : "—"}
</td>
                      <td>
                        <span className={`cs-account-status ${student.isActive ? "is-active" : "is-inactive"}`}>
                          <span />
                          {student.isActive ? "Active" : "Inactive"}
                        </span>
                      </td>
                      <td>
                        <button
                          type="button"
                          className={`cs-button cs-button-small ${student.isActive ? "cs-button-danger" : "cs-button-primary"}`}
                          onClick={() => setPending({
                            student,
                            activate: !student.isActive,
                          })}
                        >
                          {student.isActive ? "Deactivate" : "Activate"}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="cs-pagination">
              <span>
                Page <strong>{page}</strong> of <strong>{totalPages}</strong>
                <span className="cs-pagination-muted"> Â· {total} students</span>
              </span>

              <div className="cs-pagination-actions">
                <button
                  type="button"
                  className="cs-button cs-button-neutral cs-button-small"
                  disabled={page <= 1 || loading}
                  onClick={() => setPage((current) => current - 1)}
                >
                  Previous
                </button>
                <button
                  type="button"
                  className="cs-button cs-button-neutral cs-button-small"
                  disabled={page >= totalPages || loading}
                  onClick={() => setPage((current) => current + 1)}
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
          className="cs-modal-backdrop"
          role="presentation"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !busy) setPending(null);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="student-action-title"
            className="cs-confirm-modal"
          >
            <div className={`cs-modal-icon ${pending.activate ? "modal-activate" : "modal-deactivate"}`}>
              {pending.activate ? "âœ“" : "!"}
            </div>

            <div className="cs-eyebrow">ACCOUNT ACCESS</div>
            <h2 id="student-action-title">
              {pending.activate ? "Activate student account?" : "Deactivate student account?"}
            </h2>

            <p>
              {pending.activate
                ? `This will allow ${pending.student.fullName} to sign in and use MyTurn again.`
                : `This will prevent ${pending.student.fullName} from signing in to MyTurn. Existing queue records will be preserved.`}
            </p>

            <div className="cs-modal-actions">
              <button
                type="button"
                className="cs-button cs-button-neutral"
                disabled={busy}
                onClick={() => setPending(null)}
              >
                Keep account
              </button>
              <button
                type="button"
                className={`cs-button ${pending.activate ? "cs-button-primary" : "cs-button-danger"}`}
                disabled={busy}
                onClick={changeStatus}
              >
                {busy
                  ? "Please wait..."
                  : pending.activate
                    ? "Activate account"
                    : "Deactivate account"}
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}



