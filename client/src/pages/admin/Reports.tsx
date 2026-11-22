import { useState } from "react";
import { Download, FileText, RefreshCw, CalendarDays, BarChart3, Clock3 } from "lucide-react";
import { Alert, Spinner } from "../../components/ui";
import { useFetch } from "../../hooks/useFetch";
import { downloadFile } from "../../api/download";

interface Totals {
  total: number;
  completed: number;
  cancelled: number;
  skipped: number;
  noShow: number;
  avgWaitMinutes: number | null;
  avgServiceMinutes: number | null;
  avgRating: number | null;
  ratingCount: number;
  completionRate: number | null;
  noShowRate: number | null;
}

interface Department {
  id: string;
  name: string;
  code: string;
  total: number;
  completed: number;
  cancelled: number;
  skipped: number;
  noShow: number;
  avgWaitMinutes: number | null;
  avgServiceMinutes: number | null;
  avgRating: number | null;
  ratingCount: number;
  completionRate: number | null;
  noShowRate: number | null;
}

interface DailyHour {
  hour: number;
  bookings: number;
  avgWaitMinutes: number | null;
}

interface MonthlyDay {
  date: string;
  booked: number;
  completed: number;
  dropped: number;
}

interface DailyReport {
  date: string;
  totals: Totals;
  departments: Department[];
  hours: DailyHour[];
  peakHour: { hour: number; bookings: number } | null;
}

interface MonthlyReport {
  month: string;
  totals: Totals;
  departments: Department[];
  days: MonthlyDay[];
}

type ReportData = DailyReport | MonthlyReport;

function localDate(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function localMonth(): string {
  return localDate().slice(0, 7);
}

function formatMinutes(value: number | null): string {
  return value === null ? "—" : `${value.toFixed(1)} min`;
}

function formatPercent(value: number | null): string {
  return value === null ? "—" : `${value.toFixed(1)}%`;
}

function SummaryCard({ label, value, detail, icon }: {
  label: string;
  value: string;
  detail: string;
  icon: React.ReactNode;
}) {
  return (
    <article className="cs-report-stat">
      <div className="cs-report-stat-top">
        <span>{label}</span>
        <span className="cs-report-stat-icon">{icon}</span>
      </div>
      <strong>{value}</strong>
      <small>{detail}</small>
    </article>
  );
}

function DepartmentTable({ departments }: { departments: Department[] }) {
  return (
    <section className="cs-report-panel">
      <div className="cs-report-panel-heading">
        <div>
          <h2>Department-wise performance</h2>
          <p>Compare queue activity and service performance across departments.</p>
        </div>
        <span className="cs-report-count">{departments.length} departments</span>
      </div>

      <div className="cs-report-table-wrap">
        <table className="cs-report-table">
          <thead>
            <tr>
              {["Department", "Bookings", "Completed", "Cancelled", "Skipped", "No-show", "Avg wait", "Avg service", "Rating"].map((heading) => (
                <th key={heading}>{heading}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {departments.map((d) => (
              <tr key={d.id}>
                <td>
                  <strong>{d.name}</strong>
                  <span className="cs-report-sub">{d.code}</span>
                </td>
                <td>{d.total}</td>
                <td>{d.completed}</td>
                <td>{d.cancelled}</td>
                <td>{d.skipped}</td>
                <td>{d.noShow}</td>
                <td>{formatMinutes(d.avgWaitMinutes)}</td>
                <td>{formatMinutes(d.avgServiceMinutes)}</td>
                <td>{d.avgRating === null ? "—" : `${d.avgRating.toFixed(1)} / 5`}</td>
              </tr>
            ))}
            {departments.length === 0 && (
              <tr>
                <td colSpan={9} className="cs-report-empty-cell">
                  No department activity found for this period.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export default function AdminReports() {
  const [mode, setMode] = useState<"daily" | "monthly">("daily");
  const [date, setDate] = useState(localDate());
  const [month, setMonth] = useState(localMonth());
  const [downloadError, setDownloadError] = useState("");
  const [downloading, setDownloading] = useState(false);

  const path = mode === "daily"
    ? `/admin/reports/daily?date=${encodeURIComponent(date)}`
    : `/admin/reports/monthly?month=${encodeURIComponent(month)}`;

  const { data, error, loading, reload } = useFetch<ReportData>(path);

  const report = data && (
    mode === "daily" ? "date" in data : "month" in data
  ) ? data : null;

  const totals = report?.totals;

  async function exportCsv() {
    setDownloadError("");
    setDownloading(true);

    try {
      const query = mode === "daily"
        ? `date=${encodeURIComponent(date)}`
        : `month=${encodeURIComponent(month)}`;

      const filename = mode === "daily"
        ? `myturn-daily-${date}.csv`
        : `myturn-monthly-${month}.csv`;

      await downloadFile(
        `/admin/reports/${mode}?${query}&format=csv`,
        filename
      );
    } catch (e) {
      setDownloadError(e instanceof Error ? e.message : "Could not download report.");
    } finally {
      setDownloading(false);
    }
  }

  return (
    <div className="cs-report-page">
      <section className="cs-report-heading">
        <div>
          <span className="cs-report-eyebrow">ADMINISTRATION / INSIGHTS</span>
          <h1>Reports & Performance</h1>
          <p>Review college queue activity, monitor service performance and export detailed reports.</p>
        </div>
        <button className="cs-report-refresh" onClick={reload} disabled={loading}>
          <RefreshCw size={16} />
          Refresh report
        </button>
      </section>

      <section className="cs-report-selector">
        <div className="cs-report-panel-heading">
          <div>
            <h2><FileText size={19} /> Report selection</h2>
            <p>Choose a reporting period to view your college activity.</p>
          </div>
        </div>

        <div className="cs-report-mode">
          <button
            className={mode === "daily" ? "active" : ""}
            onClick={() => setMode("daily")}
          >
            <CalendarDays size={17} />
            Daily report
          </button>
          <button
            className={mode === "monthly" ? "active" : ""}
            onClick={() => setMode("monthly")}
          >
            <BarChart3 size={17} />
            Monthly report
          </button>
        </div>

        <div className="cs-report-controls">
          {mode === "daily" ? (
            <label>
              <span>Select date</span>
              <input
                type="date"
                value={date}
                max={localDate()}
                onChange={(e) => setDate(e.target.value)}
              />
            </label>
          ) : (
            <label>
              <span>Select month</span>
              <input
                type="month"
                value={month}
                max={localMonth()}
                onChange={(e) => setMonth(e.target.value)}
              />
            </label>
          )}

          <button
            className="cs-report-download"
            onClick={exportCsv}
            disabled={downloading}
          >
            <Download size={17} />
            {downloading ? "Preparing CSV..." : "Download CSV"}
          </button>
        </div>

        {downloadError && <div className="cs-report-download-error"><Alert>{downloadError}</Alert></div>}
      </section>

      {loading && !report && (
        <div className="cs-report-loading">
          <Spinner label="Loading report" />
        </div>
      )}

      {error && <Alert>{error}</Alert>}

      {report && totals && (
        <>
          <section className="cs-report-summary">
            <div className="cs-report-section-heading">
              <div>
                <span className="cs-report-eyebrow-dark">REPORT OVERVIEW</span>
                <h2>{mode === "daily" ? `Daily report — ${date}` : `Monthly report — ${month}`}</h2>
                <p>Summary of recorded queue activity for the selected period.</p>
              </div>
            </div>

            <div className="cs-report-stats-grid">
              <SummaryCard label="Total bookings" value={totals.total.toLocaleString()} detail="All recorded bookings" icon={<FileText size={18} />} />
              <SummaryCard label="Completed" value={totals.completed.toLocaleString()} detail="Successfully completed" icon={<span>✓</span>} />
              <SummaryCard label="Completion rate" value={formatPercent(totals.completionRate)} detail="Bookings completed" icon={<BarChart3 size={18} />} />
              <SummaryCard label="Cancelled" value={totals.cancelled.toLocaleString()} detail="Cancelled bookings" icon={<span>×</span>} />
              <SummaryCard label="Skipped" value={totals.skipped.toLocaleString()} detail="Skipped bookings" icon={<span>↷</span>} />
              <SummaryCard label="No-show" value={totals.noShow.toLocaleString()} detail="Students who did not arrive" icon={<span>!</span>} />
              <SummaryCard label="Average waiting time" value={formatMinutes(totals.avgWaitMinutes)} detail="Average queue waiting time" icon={<Clock3 size={18} />} />
              <SummaryCard label="Average service time" value={formatMinutes(totals.avgServiceMinutes)} detail="Average service duration" icon={<Clock3 size={18} />} />
              <SummaryCard label="Average rating" value={totals.avgRating === null ? "—" : `${totals.avgRating.toFixed(2)} / 5`} detail={`${totals.ratingCount} submitted ratings`} icon={<span>★</span>} />
            </div>
          </section>
          <DepartmentTable departments={report.departments} />

          {mode === "monthly" && "days" in report && (
            <section className="cs-report-panel">
              <div className="cs-report-panel-heading">
                <div>
                  <h2><CalendarDays size={19} /> Daily activity in this month</h2>
                  <p>Review bookings and outcomes for each day of the selected month.</p>
                </div>
              </div>

              <div className="cs-report-table-wrap">
                <table className="cs-report-table">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Booked</th>
                      <th>Completed</th>
                      <th>Cancelled, skipped or no-show</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.days.map((day) => (
                      <tr key={day.date}>
                        <td>{day.date}</td>
                        <td>{day.booked}</td>
                        <td>{day.completed}</td>
                        <td>{day.dropped}</td>
                      </tr>
                    ))}
                    {report.days.length === 0 && (
                      <tr><td colSpan={4} className="cs-report-empty-cell">No daily activity found for this month.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}



