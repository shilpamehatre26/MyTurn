import { pool, withTransaction } from "../db/pool";
import { logAudit } from "../services/audit";
import { notify } from "../services/notify";
import { asyncHandler } from "../utils/asyncHandler";
import { HttpError } from "../utils/httpError";
import { collegeOf } from "../utils/scope";

const allowedStatuses = [
  "waiting", "called", "serving", "completed",
  "skipped", "cancelled", "no_show",
] as const;

export const listAdminTokens = asyncHandler(async (req, res) => {
  const collegeId = collegeOf(req);

  const rawPage = Number(req.query.page ?? 1);
  const rawLimit = Number(req.query.limit ?? 20);
  const page = Number.isFinite(rawPage) ? Math.max(1, Math.floor(rawPage)) : 1;
  const limit = Number.isFinite(rawLimit)
    ? Math.min(100, Math.max(1, Math.floor(rawLimit)))
    : 20;

  const search = String(req.query.search ?? "").trim().slice(0, 100);
  const status = String(req.query.status ?? "").trim();

  if (status && !(allowedStatuses as readonly string[]).includes(status)) {
    throw new HttpError(400, "Invalid token status");
  }

  const values: unknown[] = [collegeId];
  const conditions = ["t.college_id = $1"];

  if (status) {
    values.push(status);
    conditions.push(`t.status = $${values.length}`);
  }

  if (search) {
    values.push(`%${search.replace(/[\\%_]/g, "\\$&")}%`);
    const p = `$${values.length}`;
    conditions.push(`(
      t.token_label ILIKE ${p}
      OR CAST(t.token_number AS TEXT) ILIKE ${p}
      OR u.full_name ILIKE ${p}
      OR u.email ILIKE ${p}
      OR s.roll_number ILIKE ${p}
      OR d.name ILIKE ${p}
    )`);
  }

  const where = conditions.join(" AND ");

  const countResult = await pool.query(
    `SELECT COUNT(*)::int AS total
       FROM queue_tokens t
       JOIN students s ON s.user_id = t.student_id
       JOIN users u ON u.id = t.student_id
       JOIN departments d ON d.id = t.department_id
      WHERE ${where}`,
    values
  );

  const listValues = [...values, limit, (page - 1) * limit];
  const result = await pool.query(
    `SELECT
        t.id,
        t.token_label AS label,
        t.token_number AS number,
        t.status,
        t.priority,
        to_char(t.queue_date, 'YYYY-MM-DD') AS queue_date,
        t.booked_at,
        t.cancel_reason,
        u.full_name AS student_name,
        u.email AS student_email,
        s.roll_number,
        d.name AS department_name,
        c.name AS counter_name
       FROM queue_tokens t
       JOIN students s ON s.user_id = t.student_id
       JOIN users u ON u.id = t.student_id
       JOIN departments d ON d.id = t.department_id
       LEFT JOIN counters c ON c.id = t.counter_id
      WHERE ${where}
      ORDER BY t.queue_date DESC, t.booked_at DESC
      LIMIT $${values.length + 1}
      OFFSET $${values.length + 2}`,
    listValues
  );

  res.json({
    tokens: result.rows.map((r) => ({
      id: r.id,
      label: r.label,
      number: Number(r.number),
      status: r.status,
      priority: r.priority,
      queueDate: r.queue_date,
      bookedAt: r.booked_at,
      cancelReason: r.cancel_reason,
      studentName: r.student_name,
      studentEmail: r.student_email,
      rollNumber: r.roll_number,
      departmentName: r.department_name,
      counterName: r.counter_name,
    })),
    pagination: {
      page,
      limit,
      total: Number(countResult.rows[0].total),
    },
  });
});

export const adminCancelToken = asyncHandler(async (req, res) => {
  const collegeId = collegeOf(req);
  const actorId = req.user!.id;
  const tokenId = String(req.params.tokenId ?? "");
  const reason = typeof req.body?.reason === "string"
    ? req.body.reason.trim()
    : "";

  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(tokenId)) {
    throw new HttpError(400, "Invalid token ID");
  }

  if (reason.length < 3 || reason.length > 200) {
    throw new HttpError(400, "Enter a cancellation reason between 3 and 200 characters");
  }

  await withTransaction(async (c) => {
    const current = await c.query(
      `SELECT id, student_id, token_label, status, college_id
         FROM queue_tokens
        WHERE id = $1 AND college_id = $2
        FOR UPDATE`,
      [tokenId, collegeId]
    );

    const token = current.rows[0];
    if (!token) throw new HttpError(404, "Token not found in your college");

    if (!["waiting", "called"].includes(token.status)) {
      throw new HttpError(
        409,
        `This token cannot be cancelled because its status is ${String(token.status).replace("_", " ")}`
      );
    }

    await c.query(
      `UPDATE queue_tokens
          SET status = 'cancelled',
              cancelled_at = NOW(),
              cancel_reason = $2
        WHERE id = $1`,
      [tokenId, reason]
    );

    await c.query(
      `INSERT INTO booking_history
         (token_id, from_status, to_status, changed_by, note)
       VALUES ($1, $2, 'cancelled', $3, $4)`,
      [tokenId, token.status, actorId, `Cancelled by college administrator: ${reason}`]
    );

    await notify({
      userId: token.student_id,
      tokenId,
      type: "token.cancelled",
      title: "Token cancelled by your college",
      message: `Your token ${token.token_label} was cancelled by your college administrator. Reason: ${reason}`,
    }, c);

    await logAudit({
      collegeId,
      actorId,
      action: "admin.token.cancel",
      entityType: "token",
      entityId: tokenId,
      metadata: {
        label: token.token_label,
        from: token.status,
        to: "cancelled",
        reason,
      },
      ip: req.ip,
    }, c);
  });

  res.json({ message: "Token cancelled successfully" });
});
