import { pool } from "../db/pool";
import { HttpError } from "../utils/httpError";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const dayString = (d: Date): string => d.toLocaleDateString("en-CA"); // YYYY-MM-DD

export function parseRange(q: Record<string, unknown>): { from: string; to: string } {
  const to = typeof q.to === "string" && q.to ? q.to : dayString(new Date());
  const from = typeof q.from === "string" && q.from ? q.from : dayString(new Date(Date.now() - 29 * 86400000));
  if (!DATE_RE.test(from) || !DATE_RE.test(to) || Number.isNaN(Date.parse(from)) || Number.isNaN(Date.parse(to))) {
    throw new HttpError(400, "Dates must be valid and in YYYY-MM-DD format");
  }
  if (from > to) throw new HttpError(400, "The start date must not be after the end date");
  if ((Date.parse(to) - Date.parse(from)) / 86400000 > 366) throw new HttpError(400, "Choose a range of at most one year");
  return { from, to };
}

export function optionalUuid(v: unknown): string | null {
  if (typeof v !== "string" || !v) return null;
  if (!UUID_RE.test(v)) throw new HttpError(400, "Invalid department");
  return v;
}

const num = (v: unknown): number | null => (v === null || v === undefined ? null : Number(v));
const pct = (a: number, b: number): number | null => (b > 0 ? Math.round((a / b) * 1000) / 10 : null);

const WAIT_AVG = `ROUND((AVG(EXTRACT(EPOCH FROM (t.called_at - t.booked_at)) / 60) FILTER (WHERE t.called_at IS NOT NULL))::numeric, 1)`;
const SERVICE_AVG = `ROUND((AVG(EXTRACT(EPOCH FROM (t.completed_at - t.started_at)) / 60) FILTER (WHERE t.status = 'completed' AND t.started_at IS NOT NULL))::numeric, 1)`;

export async function rangeTotals(collegeId: string, from: string, to: string) {
  const [r, f] = await Promise.all([
    pool.query(
      `SELECT COUNT(*) AS total,
              COUNT(*) FILTER (WHERE t.status = 'completed') AS completed,
              COUNT(*) FILTER (WHERE t.status = 'cancelled') AS cancelled,
              COUNT(*) FILTER (WHERE t.status = 'skipped')   AS skipped,
              COUNT(*) FILTER (WHERE t.status = 'no_show')   AS no_show,
              ${WAIT_AVG} AS avg_wait, ${SERVICE_AVG} AS avg_service
         FROM queue_tokens t
        WHERE t.college_id = $1 AND t.queue_date BETWEEN $2::date AND $3::date`,
      [collegeId, from, to]
    ),
    pool.query(
      `SELECT ROUND(AVG(f.rating)::numeric, 2) AS avg, COUNT(*) AS n
         FROM feedback f JOIN queue_tokens t ON t.id = f.token_id
        WHERE t.college_id = $1 AND t.queue_date BETWEEN $2::date AND $3::date`,
      [collegeId, from, to]
    ),
  ]);
  const a = r.rows[0];
  const total = Number(a.total);
  return {
    total, completed: Number(a.completed), cancelled: Number(a.cancelled), skipped: Number(a.skipped), noShow: Number(a.no_show),
    avgWaitMinutes: num(a.avg_wait), avgServiceMinutes: num(a.avg_service),
    avgRating: num(f.rows[0].avg), ratingCount: Number(f.rows[0].n),
    completionRate: pct(Number(a.completed), total), noShowRate: pct(Number(a.no_show), total),
  };
}

export async function departmentStats(collegeId: string, from: string, to: string) {
  const { rows } = await pool.query(
    `SELECT d.id, d.name, d.code, d.is_active, d.avg_service_minutes,
            effective_service_minutes(d.id, d.avg_service_minutes) AS effective_minutes,
            COUNT(t.id) AS total,
            COUNT(t.id) FILTER (WHERE t.status = 'completed') AS completed,
            COUNT(t.id) FILTER (WHERE t.status = 'cancelled') AS cancelled,
            COUNT(t.id) FILTER (WHERE t.status = 'skipped')   AS skipped,
            COUNT(t.id) FILTER (WHERE t.status = 'no_show')   AS no_show,
            ${WAIT_AVG} AS avg_wait, ${SERVICE_AVG} AS avg_service,
            (SELECT ROUND(AVG(f.rating)::numeric, 2) FROM feedback f JOIN queue_tokens ft ON ft.id = f.token_id
              WHERE ft.department_id = d.id AND ft.queue_date BETWEEN $2::date AND $3::date) AS avg_rating,
            (SELECT COUNT(*) FROM feedback f JOIN queue_tokens ft ON ft.id = f.token_id
              WHERE ft.department_id = d.id AND ft.queue_date BETWEEN $2::date AND $3::date) AS rating_count
       FROM departments d
       LEFT JOIN queue_tokens t ON t.department_id = d.id AND t.queue_date BETWEEN $2::date AND $3::date
      WHERE d.college_id = $1
      GROUP BY d.id
      ORDER BY d.name`,
    [collegeId, from, to]
  );
  return rows.map((r) => {
    const total = Number(r.total);
    return {
      id: r.id as string, name: r.name as string, code: r.code as string, isActive: r.is_active as boolean,
      configuredMinutes: r.avg_service_minutes as number, predictedMinutes: Number(r.effective_minutes),
      total, completed: Number(r.completed), cancelled: Number(r.cancelled), skipped: Number(r.skipped), noShow: Number(r.no_show),
      avgWaitMinutes: num(r.avg_wait), avgServiceMinutes: num(r.avg_service),
      avgRating: num(r.avg_rating), ratingCount: Number(r.rating_count),
      completionRate: pct(Number(r.completed), total), noShowRate: pct(Number(r.no_show), total),
    };
  });
}

export async function peakHours(collegeId: string, from: string, to: string, departmentId: string | null) {
  const [h, w] = await Promise.all([
    pool.query(
      `SELECT EXTRACT(HOUR FROM t.booked_at)::int AS hour, COUNT(*) AS bookings, ${WAIT_AVG} AS avg_wait
         FROM queue_tokens t
        WHERE t.college_id = $1 AND t.queue_date BETWEEN $2::date AND $3::date AND ($4::uuid IS NULL OR t.department_id = $4)
        GROUP BY 1`,
      [collegeId, from, to, departmentId]
    ),
    pool.query(
      `SELECT EXTRACT(ISODOW FROM t.queue_date)::int AS dow, COUNT(*) AS bookings
         FROM queue_tokens t
        WHERE t.college_id = $1 AND t.queue_date BETWEEN $2::date AND $3::date AND ($4::uuid IS NULL OR t.department_id = $4)
        GROUP BY 1`,
      [collegeId, from, to, departmentId]
    ),
  ]);
  const byHour = new Map(h.rows.map((r) => [r.hour as number, r]));
  const hours = Array.from({ length: 24 }, (_, hour) => ({
    hour, bookings: Number(byHour.get(hour)?.bookings ?? 0), avgWaitMinutes: num(byHour.get(hour)?.avg_wait),
  }));
  const byDow = new Map(w.rows.map((r) => [r.dow as number, Number(r.bookings)]));
  const weekdays = Array.from({ length: 7 }, (_, i) => ({ day: i + 1, bookings: byDow.get(i + 1) ?? 0 }));
  const top = hours.reduce((a, b) => (b.bookings > a.bookings ? b : a), hours[0]);
  return { hours, weekdays, peakHour: top.bookings > 0 ? { hour: top.hour, bookings: top.bookings } : null };
}

export async function dailyTrend(collegeId: string, from: string, to: string, departmentId: string | null) {
  const { rows } = await pool.query(
    `SELECT to_char(g.d, 'YYYY-MM-DD') AS date,
            COUNT(t.id) AS booked,
            COUNT(t.id) FILTER (WHERE t.status = 'completed') AS completed,
            COUNT(t.id) FILTER (WHERE t.status IN ('cancelled','skipped','no_show')) AS dropped
       FROM generate_series($2::date, $3::date, interval '1 day') AS g(d)
       LEFT JOIN queue_tokens t
              ON t.queue_date = g.d::date AND t.college_id = $1 AND ($4::uuid IS NULL OR t.department_id = $4)
      GROUP BY g.d
      ORDER BY g.d`,
    [collegeId, from, to, departmentId]
  );
  return rows.map((r) => ({ date: r.date as string, booked: Number(r.booked), completed: Number(r.completed), dropped: Number(r.dropped) }));
}