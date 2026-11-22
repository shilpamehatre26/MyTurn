import { useState } from "react";
import { Activity, RefreshCw, TrendingUp, Clock, Star, CheckCircle2 } from "lucide-react";
import { Alert, Spinner } from "../../components/ui";
import { useFetch } from "../../hooks/useFetch";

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
  isActive: boolean;
  configuredMinutes: number;
  predictedMinutes: number;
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

interface Trend {
  date: string;
  booked: number;
  completed: number;
  dropped: number;
}

interface Hour {
  hour: number;
  bookings: number;
  avgWaitMinutes: number | null;
}

interface Weekday {
  day: number;
  bookings: number;
}

interface AnalyticsResponse {
  range: { from: string; to: string };
  totals: Totals;
  departments: Department[];
  hours: Hour[];
  weekdays: Weekday[];
  peakHour: { hour: number; bookings: number } | null;
  trends: Trend[];
}

function localDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function dateDaysAgo(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return localDate(date);
}

function minutes(value: number | null): string {
  return value === null ? "—" : `${value.toFixed(1)} min`;
}

function percentage(value: number | null): string {
  return value === null ? "—" : `${value.toFixed(1)}%`;
}

function dateLabel(value: string): string {
  return new Date(`${value}T00:00:00`).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
  });
}

function Metric({
  label,
  value,
  detail,
  icon,
}: {
  label: string;
  value: string;
  detail: string;
  icon: React.ReactNode;
}) {
  return (
    <article className="panel" style={{ padding: 20, minWidth: 0 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
        <span style={{ color: "var(--muted)", fontSize: 13 }}>{label}</span>
        <span style={{ color: "var(--muted)" }}>{icon}</span>
      </div>
      <div style={{ fontSize: 29, fontWeight: 750, margin: "12px 0 5px", fontVariantNumeric: "tabular-nums" }}>
        {value}
      </div>
      <p style={{ color: "var(--muted)", fontSize: 12, margin: 0 }}>{detail}</p>
    </article>
  );
}

function BarChart({
  title,
  subtitle,
  items,
  valueKey,
  labelKey,
}: {
  title: string;
  subtitle: string;
  items: Record<string, string | number>[];
  valueKey: string;
  labelKey: string;
}) {
  const max = Math.max(1, ...items.map((item) => Number(item[valueKey])));

  return (
    <section className="panel" style={{ padding: 20, minWidth: 0 }}>
      <h2 className="panel-title">{title}</h2>
      <p style={{ color: "var(--muted)", fontSize: 13, margin: "6px 0 20px" }}>{subtitle}</p>

      {items.length === 0 ? (
        <p style={{ color: "var(--muted)" }}>No activity recorded for this period.</p>
      ) : (
        <div style={{ display: "flex", alignItems: "flex-end", gap: 5, height: 170, overflowX: "auto", paddingBottom: 4 }}>
          {items.map((item, index) => {
            const value = Number(item[valueKey]);
            const height = value > 0 ? Math.max(5, (value / max) * 135) : 2;

            return (
              <div
                key={`${String(item[labelKey])}-${index}`}
                title={`${String(item[labelKey])}: ${value}`}
                style={{ flex: "1 0 12px", minWidth: 8, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "flex-end", height: "100%", gap: 5 }}
              >
                <div style={{ fontSize: 10, color: "var(--muted)" }}>
                  {value > 0 ? value : ""}
                </div>
                <div style={{ width: "100%", maxWidth: 30, height, borderRadius: "5px 5px 2px 2px", background: "var(--primary, #5367d5)", opacity: value > 0 ? 0.9 : 0.2 }} />
                <span style={{ fontSize: 9, color: "var(--muted)", whiteSpace: "nowrap" }}>
                  {String(item[labelKey])}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

export default function AdminAnalytics() {
  const [from, setFrom] = useState(dateDaysAgo(29));
  const [to, setTo] = useState(localDate(new Date()));
  const [departmentId, setDepartmentId] = useState("");

  const params = new URLSearchParams({ from, to });
  if (departmentId) params.set("departmentId", departmentId);

  const path = from && to && from <= to
    ? `/admin/analytics?${params.toString()}`
    : null;

  const { data, error, loading, reload } =
    useFetch<AnalyticsResponse>(path);

  if (loading && !data) {
    return <div className="page-center"><Spinner label="Loading analytics" /></div>;
  }

  return (
    <div className="stack" style={{ gap: 24 }}>
      <section className="toolbar">
        <div>
          <h1 className="page-title">Analytics</h1>
          <p className="page-sub">
            Understand queue performance, student activity and department efficiency.
          </p>
        </div>
        <button className="btn btn-ghost" onClick={reload} disabled={loading}>
          <RefreshCw size={16} style={{ marginRight: 7, verticalAlign: "middle" }} />
          Refresh
        </button>
      </section>

      <section className="panel" style={{ padding: 20 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 16 }}>
          <Activity size={19} />
          <h2 className="panel-title">Analytics filters</h2>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 16, alignItems: "end" }}>
          <label style={{ display: "grid", gap: 6, fontSize: 13 }}>
            <span style={{ color: "var(--muted)" }}>From date</span>
            <input type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} />
          </label>

          <label style={{ display: "grid", gap: 6, fontSize: 13 }}>
            <span style={{ color: "var(--muted)" }}>To date</span>
            <input type="date" value={to} min={from} max={localDate(new Date())} onChange={(e) => setTo(e.target.value)} />
          </label>

          <label style={{ display: "grid", gap: 6, fontSize: 13 }}>
            <span style={{ color: "var(--muted)" }}>Department</span>
            <select value={departmentId} onChange={(e) => setDepartmentId(e.target.value)}>
              <option value="">All departments</option>
              {(data?.departments ?? []).map((department) => (
                <option key={department.id} value={department.id}>{department.name}</option>
              ))}
            </select>
          </label>
        </div>

        {from > to && (
          <p style={{ color: "var(--danger, #c44)", marginTop: 12, fontSize: 13 }}>
            The start date cannot be after the end date.
          </p>
        )}
      </section>

      {error && <Alert>{error}</Alert>}

      {!data && !error && (
        <Alert>Analytics data is not available yet.</Alert>
      )}

      {data && (
        <>
          <section>
            <div className="toolbar">
              <h2 className="panel-title">Performance overview</h2>
              <span style={{ color: "var(--muted)", fontSize: 12 }}>
                {dateLabel(data.range.from)} – {dateLabel(data.range.to)}
              </span>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: 14, marginTop: 14 }}>
              <Metric label="Total bookings" value={data.totals.total.toLocaleString()} detail="Tokens booked in this period" icon={<Activity size={19} />} />
              <Metric label="Completed" value={data.totals.completed.toLocaleString()} detail="Successfully completed tokens" icon={<CheckCircle2 size={19} />} />
              <Metric label="Completion rate" value={percentage(data.totals.completionRate)} detail="Completed out of all bookings" icon={<TrendingUp size={19} />} />
              <Metric label="Average waiting time" value={minutes(data.totals.avgWaitMinutes)} detail="Time before a student is called" icon={<Clock size={19} />} />
              <Metric label="Average service time" value={minutes(data.totals.avgServiceMinutes)} detail="Time spent being served" icon={<Clock size={19} />} />
              <Metric label="Average rating" value={data.totals.avgRating === null ? "—" : `${data.totals.avgRating.toFixed(2)} / 5`} detail={`${data.totals.ratingCount} student ratings`} icon={<Star size={19} />} />
            </div>
          </section>

          <section>
            <h2 className="panel-title">Queue status breakdown</h2>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 12, marginTop: 14 }}>
              {[
                ["Cancelled", data.totals.cancelled],
                ["Skipped", data.totals.skipped],
                ["No-show", data.totals.noShow],
              ].map(([label, value]) => (
                <div className="panel" key={String(label)} style={{ padding: 18 }}>
                  <p style={{ color: "var(--muted)", fontSize: 13, margin: 0 }}>{label}</p>
                  <p style={{ fontSize: 25, fontWeight: 700, margin: "8px 0 0" }}>{Number(value).toLocaleString()}</p>
                </div>
              ))}
            </div>
          </section>

          <section style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 350px), 1fr))", gap: 16 }}>
            <BarChart
              title="Daily booking activity"
              subtitle="Bookings recorded on each date"
              items={data.trends.map((item) => ({ label: dateLabel(item.date), value: item.booked }))}
              labelKey="label"
              valueKey="value"
            />
            <BarChart
              title="Peak hours"
              subtitle="Distribution of bookings by hour"
              items={data.hours.map((item) => ({ label: `${String(item.hour).padStart(2, "0")}:00`, value: item.bookings }))}
              labelKey="label"
              valueKey="value"
            />
            <BarChart
              title="Weekly activity"
              subtitle="Bookings by day of the week"
              items={data.weekdays.map((item) => ({
                label: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"][item.day - 1],
                value: item.bookings,
              }))}
              labelKey="label"
              valueKey="value"
            />
          </section>

          {data.peakHour && (
            <section className="panel" style={{ padding: 20 }}>
              <p style={{ color: "var(--muted)", fontSize: 13, margin: 0 }}>Busiest booking hour</p>
              <p style={{ fontSize: 26, fontWeight: 750, margin: "8px 0 4px" }}>
                {String(data.peakHour.hour).padStart(2, "0")}:00 – {String((data.peakHour.hour + 1) % 24).padStart(2, "0")}:00
              </p>
              <p style={{ color: "var(--muted)", fontSize: 13, margin: 0 }}>
                {data.peakHour.bookings.toLocaleString()} bookings during this hour
              </p>
            </section>
          )}

          <section className="panel" style={{ padding: 20, minWidth: 0 }}>
            <div className="toolbar">
              <div>
                <h2 className="panel-title">Department performance</h2>
                <p style={{ color: "var(--muted)", fontSize: 12, margin: "5px 0 0" }}>
                  Compare bookings, completion and service efficiency.
                </p>
              </div>
            </div>

            <div style={{ overflowX: "auto", marginTop: 16 }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13, textAlign: "left" }}>
                <thead>
                  <tr style={{ color: "var(--muted)", borderBottom: "1px solid var(--border, #ddd)" }}>
                    {["Department", "Bookings", "Completed", "Completion", "Avg wait", "Predicted service", "Rating"].map((heading) => (
                      <th key={heading} style={{ padding: "12px 10px", whiteSpace: "nowrap" }}>{heading}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {data.departments.map((department) => (
                    <tr key={department.id} style={{ borderBottom: "1px solid var(--border, #ddd)" }}>
                      <td style={{ padding: "13px 10px", fontWeight: 600 }}>
                        {department.name}
                        <div style={{ color: "var(--muted)", fontSize: 11, marginTop: 3 }}>{department.code}</div>
                      </td>
                      <td style={{ padding: "13px 10px" }}>{department.total}</td>
                      <td style={{ padding: "13px 10px" }}>{department.completed}</td>
                      <td style={{ padding: "13px 10px" }}>{percentage(department.completionRate)}</td>
                      <td style={{ padding: "13px 10px" }}>{minutes(department.avgWaitMinutes)}</td>
                      <td style={{ padding: "13px 10px" }}>{department.predictedMinutes.toFixed(1)} min</td>
                      <td style={{ padding: "13px 10px" }}>
                        {department.avgRating === null ? "—" : `${department.avgRating.toFixed(1)} / 5`}
                      </td>
                    </tr>
                  ))}
                  {data.departments.length === 0 && (
                    <tr><td colSpan={7} style={{ padding: 20, color: "var(--muted)" }}>No departments found.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
