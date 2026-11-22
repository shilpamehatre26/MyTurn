import { ListOrdered } from "lucide-react";
import "../../styles/student-live-queue.css";
import { useEffect, useState } from "react";
import { Alert, FullPageSpinner } from "../../components/ui";
import { LiveBadge } from "../../components/LiveBadge";
import { useFetch } from "../../hooks/useFetch";
import { useLiveRefresh } from "../../hooks/useLiveRefresh";
import type { Department } from "../../types/catalog";

interface LiveQueueEntry {
  tokenNumber: number;
  tokenLabel: string;
  studentName: string;
  position: number;
}

interface LiveQueueResponse {
  departmentId: string;
  departmentName: string;
  totalWaiting: number;
  entries: LiveQueueEntry[];
}

export default function StudentLiveQueue() {
  const departments = useFetch<{ departments: Department[] }>("/departments");
  const [selectedId, setSelectedId] = useState("");

  useEffect(() => {
    const available = departments.data?.departments ?? [];

    if (available.length > 0 && !available.some((d) => d.id === selectedId)) {
      setSelectedId(available[0].id);
    }
  }, [departments.data, selectedId]);

  const queue = useFetch<LiveQueueResponse>(
    selectedId
      ? `/queue/student-live?departmentId=${encodeURIComponent(selectedId)}`
      : null
  );

  const live = useLiveRefresh(queue.reload, selectedId || undefined);
  const currentQueue =
    queue.data?.departmentId === selectedId ? queue.data : null;

  if (departments.loading) return <FullPageSpinner />;

  if (departments.error) {
    return <Alert>{departments.error}</Alert>;
  }

  const departmentList = departments.data?.departments ?? [];

  return (
    <div className="stack student-live-queue">
      <section className="admin-welcome-banner">
        <div className="admin-welcome-content">
          <span className="admin-welcome-label">STUDENT QUEUE OVERVIEW</span>
          <h2>Live Queue</h2>
          <p>
            Track waiting students, token numbers and queue positions in your
            selected department with automatically refreshed queue information.
          </p>
        </div>

        <div className="admin-welcome-mark" aria-hidden="true">
          <ListOrdered size={76} strokeWidth={1.1} />
        </div>
      </section>

      <div className="actions">
        <LiveBadge live={live} />
        <button
          type="button"
          className="btn btn-ghost"
          onClick={queue.reload}
          disabled={!selectedId}
        >
          Refresh
        </button>
      </div>

      {departmentList.length === 0 ? (
        <section className="empty">
          <strong>No departments available</strong>
          <p>Active departments will appear here when they are available.</p>
        </section>
      ) : (
        <>
          <section className="panel live-queue-controls">
            <div className="field">
              <label htmlFor="live-queue-department">
                Select department
              </label>
              <select
                id="live-queue-department"
                className="input"
                value={selectedId}
                onChange={(event) => setSelectedId(event.target.value)}
              >
                {departmentList.map((department) => (
                  <option key={department.id} value={department.id}>
                    {department.name}
                  </option>
                ))}
              </select>
            </div>
            {currentQueue && (
              <div className="live-queue-people">
                <span className="live-queue-people-icon" aria-hidden="true">👥</span>
                <div>
                  <span>People in queue</span>
                  <strong>{currentQueue.totalWaiting}</strong>
                </div>
              </div>
            )}
          </section>

          {queue.error && <Alert>{queue.error}</Alert>}

          {!currentQueue ? (
            <section className="empty">
              Loading the selected department's queue...
            </section>
          ) : (
            <>

              <section className="panel">
                <h2 className="panel-title">
                  Students in the waiting queue
                </h2>

                <p className="page-sub">
                  Queue positions update automatically when the queue changes.
                </p>

                {currentQueue.entries.length === 0 ? (
                  <div className="empty">
                    <strong>No students waiting</strong>
                    <p>
                      There are currently no waiting tokens in this department.
                    </p>
                  </div>
                ) : (
                  <div className="table-wrap">
                    <table className="table">
                      <thead>
                        <tr>
                          <th>Position</th>
                          <th>Token number</th>
                          <th>Student name</th>
                        </tr>
                      </thead>
                      <tbody>
                        {currentQueue.entries.map((entry) => (
                          <tr
                            key={`${entry.tokenLabel}-${entry.position}`}
                          >
                            <td>
                              <strong>#{entry.position}</strong>
                            </td>
                            <td>
                              <strong>{entry.tokenLabel}</strong>
                            </td>
                            <td>{entry.studentName}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </>
          )}
        </>
      )}
    </div>
  );
}












