import type { Response } from "express";
import { pool } from "../db/pool";
import {
  dailyTrend, departmentStats, optionalUuid, parseRange, peakHours, rangeTotals,
} from "../services/analyticsService";
import { asyncHandler } from "../utils/asyncHandler";
import { HttpError } from "../utils/httpError";
import { Cell, toCsv } from "../utils/csv";
import { collegeOf } from "../utils/scope";

type Stats = Awaited<ReturnType<typeof departmentStats>>;
type Totals = Awaited<ReturnType<typeof rangeTotals>>;

export const analytics = asyncHandler(async (req, res) => {
  const collegeId = collegeOf(req);
  const { from, to } = parseRange(req.query);
  const dept = optionalUuid(req.query.departmentId);
  const [totals, departments, peak, trends] = await Promise.all([
    rangeTotals(collegeId, from, to),
    departmentStats(collegeId, from, to),
    peakHours(collegeId, from, to, dept),
    dailyTrend(collegeId, from, to, dept),
  ]);
  res.json({ range: { from, to }, totals, departments, ...peak, trends });
});

// ---------- reports ----------
const DEPT_HEADER = ["Department", "Code", "Tokens", "Completed", "Cancelled", "Skipped", "No-show", "Avg wait (min)", "Avg service (min)", "Avg rating", "Ratings"];

const deptRows = (rows: Stats): Cell[][] =>
  rows.map((d) => [d.name, d.code, d.total, d.completed, d.cancelled, d.skipped, d.noShow, d.avgWaitMinutes, d.avgServiceMinutes, d.avgRating, d.ratingCount]);

const totalRow = (t: Totals): Cell[] =>
  ["All departments", "", t.total, t.completed, t.cancelled, t.skipped, t.noShow, t.avgWaitMinutes, t.avgServiceMinutes, t.avgRating, t.ratingCount];

function sendCsv(res: Response, filename: string, rows: Cell[][]) {
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
  res.send("\uFEFF" + toCsv(rows)); // BOM so Excel reads UTF-8 correctly
}

export const dailyReport = asyncHandler(async (req, res) => {
  const collegeId = collegeOf(req);
  const date = typeof req.query.date === "string" ? req.query.date : "";
  const { from } = parseRange({ from: date, to: date });
  const [totals, departments, peak] = await Promise.all([
    rangeTotals(collegeId, from, from),
    departmentStats(collegeId, from, from),
    peakHours(collegeId, from, from, null),
  ]);

  if (req.query.format === "csv") {
    return sendCsv(res, `myturn-daily-${from}.csv`, [
      ["MyTurn daily report", from], [], DEPT_HEADER, ...deptRows(departments), totalRow(totals),
      [], ["Hour", "Bookings"], ...peak.hours.map((h) => [`${String(h.hour).padStart(2, "0")}:00`, h.bookings]),
    ]);
  }
  res.json({ date: from, totals, departments, hours: peak.hours, peakHour: peak.peakHour });
});

export const monthlyReport = asyncHandler(async (req, res) => {
  const collegeId = collegeOf(req);
  const month = typeof req.query.month === "string" ? req.query.month : "";
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) throw new HttpError(400, "Month must be in YYYY-MM format");
  const [y, m] = month.split("-").map(Number);
  const from = `${month}-01`;
  const to = `${month}-${String(new Date(y, m, 0).getDate()).padStart(2, "0")}`;

  const [totals, departments, days] = await Promise.all([
    rangeTotals(collegeId, from, to),
    departmentStats(collegeId, from, to),
    dailyTrend(collegeId, from, to, null),
  ]);

  if (req.query.format === "csv") {
    return sendCsv(res, `myturn-monthly-${month}.csv`, [
      ["MyTurn monthly report", month], [], DEPT_HEADER, ...deptRows(departments), totalRow(totals),
      [], ["Date", "Booked", "Completed", "Cancelled, skipped or no-show"], ...days.map((d) => [d.date, d.booked, d.completed, d.dropped]),
    ]);
  }
  res.json({ month, totals, departments, days });
});

// ---------- feedback monitoring ----------
export const feedbackList = asyncHandler(async (req, res) => {
  const collegeId = collegeOf(req);
  const dept = optionalUuid(req.query.departmentId);
  const rating = req.query.rating ? Number(req.query.rating) : null;
  if (rating !== null && !(Number.isInteger(rating) && rating >= 1 && rating <= 5)) throw new HttpError(400, "Invalid rating");
  const page = Math.max(1, parseInt(String(req.query.page ?? "1"), 10) || 1);
  const size = 20;

  const [summary, list] = await Promise.all([
    pool.query(
      `SELECT ROUND(AVG(f.rating)::numeric, 2) AS avg, COUNT(*) AS n,
              COUNT(*) FILTER (WHERE f.rating = 1) AS c1, COUNT(*) FILTER (WHERE f.rating = 2) AS c2,
              COUNT(*) FILTER (WHERE f.rating = 3) AS c3, COUNT(*) FILTER (WHERE f.rating = 4) AS c4,
              COUNT(*) FILTER (WHERE f.rating = 5) AS c5
         FROM feedback f JOIN queue_tokens t ON t.id = f.token_id
        WHERE t.college_id = $1 AND ($2::uuid IS NULL OR t.department_id = $2)`,
      [collegeId, dept]
    ),
    pool.query(
      `SELECT f.id, f.rating, f.comment, f.created_at, t.token_label, d.name AS department_name,
              u.full_name AS student_name, COUNT(*) OVER() AS total
         FROM feedback f
         JOIN queue_tokens t ON t.id = f.token_id
         JOIN departments d ON d.id = t.department_id
         JOIN users u ON u.id = f.student_id
        WHERE t.college_id = $1 AND ($2::uuid IS NULL OR t.department_id = $2) AND ($3::int IS NULL OR f.rating = $3)
        ORDER BY f.created_at DESC
        LIMIT $4 OFFSET $5`,
      [collegeId, dept, rating, size, (page - 1) * size]
    ),
  ]);

  const s = summary.rows[0];
  res.json({
    summary: {
      average: s.avg === null ? null : Number(s.avg),
      count: Number(s.n),
      distribution: { 1: Number(s.c1), 2: Number(s.c2), 3: Number(s.c3), 4: Number(s.c4), 5: Number(s.c5) },
    },
    items: list.rows.map((r) => ({
      id: r.id as string, rating: r.rating as number, comment: (r.comment as string | null) ?? null,
      createdAt: r.created_at as Date, tokenLabel: r.token_label as string,
      departmentName: r.department_name as string, studentName: r.student_name as string,
    })),
    total: list.rows.length ? Number(list.rows[0].total) : 0, page, pageSize: size,
  });
});