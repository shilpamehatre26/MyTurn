import type { Request } from "express";
import { pool, withTransaction } from "../db/pool";
import { logAudit } from "../services/audit";
import { notify } from "../services/notify";
import { parseQrPayload } from "../services/tokenCode";
import { asyncHandler } from "../utils/asyncHandler";
import { HttpError } from "../utils/httpError";
import { collegeOf, staffDepartmentOf } from "../utils/scope";

type Row = Record<string, any>;
type Status = "waiting" | "called" | "verified" | "serving" | "completed" | "skipped" | "cancelled" | "no_show";

const TOKEN_FIELDS = `
  t.id, t.token_label, t.token_number, t.status, t.priority,
  to_char(t.queue_date, 'YYYY-MM-DD') AS queue_date,
  t.booked_at, t.called_at, t.started_at, t.completed_at, t.counter_id,
  c.name AS counter_name, u.full_name AS student_name, s.roll_number, t.token_code`;

const TOKEN_FROM = `
  FROM queue_tokens t
  JOIN students s ON s.user_id = t.student_id
  JOIN users u ON u.id = t.student_id
  LEFT JOIN counters c ON c.id = t.counter_id`;

const shape = (r: Row) => ({
  id: r.id as string,
  label: r.token_label as string,
  number: r.token_number as number,
  status: r.status as Status,
  priority: r.priority as "normal" | "priority",
  queueDate: r.queue_date as string,
  bookedAt: r.booked_at as Date,
  calledAt: (r.called_at as Date | null) ?? null,
  startedAt: (r.started_at as Date | null) ?? null,
  completedAt: (r.completed_at as Date | null) ?? null,
  counterId: (r.counter_id as string | null) ?? null,
  counterName: (r.counter_name as string | null) ?? null,
  studentName: r.student_name as string,
  rollNumber: r.roll_number as string,
  tokenCode: r.token_code as string,
});

async function fetchToken(id: string) {
  const r = await pool.query(`SELECT ${TOKEN_FIELDS} ${TOKEN_FROM} WHERE t.id = $1`, [id]);
  return shape(r.rows[0]);
}

/**
 * Staff can select any active department within their own college.
 * Admins can select any department within their own college.
 */
async function departmentFor(req: Request): Promise<string> {
  const requestedDepartmentId =
    typeof req.query.departmentId === "string"
      ? req.query.departmentId.trim()
      : "";

  let departmentId = requestedDepartmentId;

  if (req.user?.role === "staff") {
    const assignedDepartmentId = await staffDepartmentOf(req);

    if (departmentId && departmentId !== assignedDepartmentId) {
      throw new HttpError(403, "You can only access your assigned department");
    }

    departmentId = assignedDepartmentId;
  }

  if (!departmentId) {
    throw new HttpError(400, "Please select a department");
  }

  const department = await pool.query(
    `SELECT id
       FROM departments
      WHERE id = $1
        AND college_id = $2
        AND is_active = TRUE`,
    [departmentId, collegeOf(req)]
  );

  if (!department.rowCount) {
    throw new HttpError(404, "Department not found or unavailable");
  }

  return departmentId;
}

const STATS_SQL = `
  SELECT COUNT(*) FILTER (WHERE status = 'waiting')   AS waiting,
         COUNT(*) FILTER (WHERE status = 'called')    AS called,
         COUNT(*) FILTER (WHERE status = 'verified')  AS verified,
         COUNT(*) FILTER (WHERE status = 'serving')   AS serving,
         COUNT(*) FILTER (WHERE status = 'completed') AS completed,
         COUNT(*) FILTER (WHERE status = 'skipped')   AS skipped,
         COUNT(*) FILTER (WHERE status = 'no_show')   AS no_show,
         COUNT(*) FILTER (WHERE status = 'cancelled') AS cancelled,
         ROUND((AVG(EXTRACT(EPOCH FROM (completed_at - started_at)) / 60)
                FILTER (WHERE status = 'completed' AND started_at IS NOT NULL))::numeric, 1) AS avg_service,
         ROUND((AVG(EXTRACT(EPOCH FROM (called_at - booked_at)) / 60)
                FILTER (WHERE called_at IS NOT NULL))::numeric, 1) AS avg_wait
    FROM queue_tokens
   WHERE department_id = $1 AND queue_date = CURRENT_DATE`;

const RECENT_SQL = `
  SELECT h.id, h.to_status, h.note, h.created_at, t.token_label, u.full_name AS actor
    FROM booking_history h
    JOIN queue_tokens t ON t.id = h.token_id
    LEFT JOIN users u ON u.id = h.changed_by
   WHERE t.department_id = $1 AND t.queue_date = CURRENT_DATE
   ORDER BY h.created_at DESC
   LIMIT 15`;

export const overview = asyncHandler(async (req, res) => {
  const deptId = await departmentFor(req);
  const [dept, counters, active, waiting, stats, recent] = await Promise.all([
    pool.query("SELECT id, name, code, avg_service_minutes FROM departments WHERE id = $1", [deptId]),
    pool.query("SELECT id, name, status FROM counters WHERE department_id = $1 ORDER BY name", [deptId]),
    pool.query(
      `SELECT ${TOKEN_FIELDS} ${TOKEN_FROM}
        WHERE t.department_id = $1 AND t.queue_date = CURRENT_DATE AND t.status IN ('called','verified','serving')
        ORDER BY t.called_at`, [deptId]),
    pool.query(
      `SELECT ${TOKEN_FIELDS} ${TOKEN_FROM}
        WHERE t.department_id = $1 AND t.queue_date = CURRENT_DATE AND t.status = 'waiting'
        ORDER BY (t.priority = 'priority') DESC, t.token_number`, [deptId]),
    pool.query(STATS_SQL, [deptId]),
    pool.query(RECENT_SQL, [deptId]),
  ]);

  const byCounter = new Map<string, ReturnType<typeof shape>>();
  for (const r of active.rows) if (r.counter_id) byCounter.set(r.counter_id as string, shape(r));

  let myCounterId: string | null = null;
  if (req.user!.role === "staff") {
    const m = await pool.query("SELECT counter_id FROM staff WHERE user_id = $1", [req.user!.id]);
    myCounterId = (m.rows[0]?.counter_id as string | null) ?? null;
  }

  const s = stats.rows[0];
  const num = (v: unknown) => (v === null || v === undefined ? null : Number(v));
  res.json({
    department: {
      id: dept.rows[0].id, name: dept.rows[0].name, code: dept.rows[0].code,
      avgServiceMinutes: dept.rows[0].avg_service_minutes,
    },
    counters: counters.rows.map((c) => ({ id: c.id, name: c.name, status: c.status, current: byCounter.get(c.id) ?? null })),
    myCounterId,
    waiting: waiting.rows.map(shape),
    stats: {
      waiting: Number(s.waiting), called: Number(s.called), verified: Number(s.verified), serving: Number(s.serving),
      completed: Number(s.completed), skipped: Number(s.skipped), noShow: Number(s.no_show),
      cancelled: Number(s.cancelled), avgServiceMinutes: num(s.avg_service), avgWaitMinutes: num(s.avg_wait),
    },
    recent: recent.rows.map((r) => ({
      id: r.id, label: r.token_label, toStatus: r.to_status, note: r.note ?? null,
      actor: r.actor ?? null, createdAt: r.created_at,
    })),
  });
});

export const callNext = asyncHandler(async (req, res) => {
  const deptId = await departmentFor(req);
  res.locals.departmentId = deptId;
  const counterId = req.params.id;
  const actor = req.user!;
  let calledId = "";

  await withTransaction(async (c) => {
    // Locking the counter row serialises "call next" for that counter.
    const ctr = await c.query(
      "SELECT id, name, status FROM counters WHERE id = $1 AND department_id = $2 FOR UPDATE",
      [counterId, deptId]
    );
    if (!ctr.rowCount) throw new HttpError(404, "Counter not found in your department");
    if (ctr.rows[0].status !== "open") throw new HttpError(409, "Open this counter before calling students");

    const busy = await c.query(
      "SELECT token_label FROM queue_tokens WHERE counter_id = $1 AND status IN ('called','verified','serving')", [counterId]);
    if (busy.rowCount) throw new HttpError(409, `Finish token ${busy.rows[0].token_label} before calling the next student`);

    // SKIP LOCKED keeps two counters from picking the same token.
    const next = await c.query(
      `SELECT id, student_id, token_label, college_id FROM queue_tokens
        WHERE department_id = $1 AND queue_date = CURRENT_DATE AND status = 'waiting'
          AND (counter_id = $2::uuid OR counter_id IS NULL)
        ORDER BY (priority = 'priority') DESC, token_number
        LIMIT 1 FOR UPDATE SKIP LOCKED`, [deptId, counterId]);
    if (!next.rowCount) throw new HttpError(409, "No students are waiting for this counter");
    const t = next.rows[0];

    await c.query("UPDATE queue_tokens SET status = 'called', counter_id = $2, called_at = now() WHERE id = $1", [t.id, counterId]);
    await c.query(
      `INSERT INTO booking_history(token_id, from_status, to_status, changed_by, note)
       VALUES ($1, 'waiting', 'called', $2, $3)`, [t.id, actor.id, `Called to ${ctr.rows[0].name}`]);
    await notify({
      userId: t.student_id, tokenId: t.id, type: "token.called", title: "It is your turn",
      message: `Please go to ${ctr.rows[0].name} for token ${t.token_label}.`,
    }, c);
    await logAudit({
      collegeId: t.college_id, actorId: actor.id, action: "queue.call_next", entityType: "token",
      entityId: t.id, metadata: { label: t.token_label, counterId }, ip: req.ip,
    }, c);
    calledId = t.id;
  });

  res.json({ token: await fetchToken(calledId) });
});

interface Transition {
  action: string;
  verb: string;
  from: Status[];
  to: Status;
  set?: string;
  storeReason?: boolean;
  note: string;
  notification?: (x: { label: string; counter: string | null; reason: string | null }) =>
    { type: string; title: string; message: string };
}

const makeTransition = (cfg: Transition) =>
  asyncHandler(async (req, res) => {
    const deptId = await departmentFor(req);
    res.locals.departmentId = deptId;
    const actor = req.user!;
    const id = req.params.id as string;
    const reason = ((req.body as { reason?: string }).reason ?? "").trim() || null;

    await withTransaction(async (c) => {
      const cur = await c.query(
        `SELECT id, student_id, token_label, status, college_id, counter_id FROM queue_tokens
          WHERE id = $1 AND department_id = $2 FOR UPDATE`, [id, deptId]);
      const t = cur.rows[0];
      if (!t) throw new HttpError(404, "Token not found in your department");
      if (!cfg.from.includes(t.status as Status)) {
        throw new HttpError(409, `You cannot ${cfg.verb} a token that is ${String(t.status).replace("_", " ")}.`);
      }

      const params: unknown[] = [id, cfg.to];
      if (cfg.storeReason) params.push(reason);
      await c.query(`UPDATE queue_tokens SET status = $2${cfg.set ? `, ${cfg.set}` : ""} WHERE id = $1`, params);

      let counter: string | null = null;
      if (t.counter_id) {
        const cn = await c.query("SELECT name FROM counters WHERE id = $1", [t.counter_id]);
        counter = (cn.rows[0]?.name as string | undefined) ?? null;
      }

      await c.query(
        `INSERT INTO booking_history(token_id, from_status, to_status, changed_by, note) VALUES ($1,$2,$3,$4,$5)`,
        [id, t.status, cfg.to, actor.id, reason ? `${cfg.note}: ${reason}` : cfg.note]);
      if (cfg.notification) {
        const n = cfg.notification({ label: t.token_label, counter, reason });
        await notify({ userId: t.student_id, tokenId: id, ...n }, c);
      }
      await logAudit({
        collegeId: t.college_id, actorId: actor.id, action: `queue.${cfg.action}`, entityType: "token",
        entityId: id, metadata: { label: t.token_label, from: t.status, to: cfg.to, reason }, ip: req.ip,
      }, c);
    });

    res.json({ token: await fetchToken(id) });
  });

export const recall = makeTransition({
  action: "recall", verb: "recall", from: ["called", "verified"], to: "called", set: "called_at = now()",
  note: "Student recalled",
  notification: ({ label, counter }) => ({
    type: "token.recalled", title: "Reminder: you were called",
    message: `Please go to ${counter ?? "the counter"} for token ${label}.`,
  }),
});

export const serve = makeTransition({
  action: "serve", verb: "start service", from: ["verified"], to: "serving", set: "started_at = now()",
  note: "Service started",
});

export const complete = makeTransition({
  action: "complete", verb: "complete", from: ["verified", "serving"], to: "completed",
  set: "started_at = COALESCE(started_at, now()), completed_at = now()",
  note: "Completed",
  notification: ({ label }) => ({
    type: "token.completed", title: "Visit completed",
    message: `Thank you. Your visit for token ${label} is complete. Tell us how it went.`,
  }),
});

export const skip = makeTransition({
  action: "skip", verb: "skip", from: ["waiting", "called", "verified"], to: "skipped",
  note: "Skipped by staff",
  notification: ({ label }) => ({
    type: "token.skipped", title: "Token skipped",
    message: `Your token ${label} was skipped. You can book a new token if you still need help.`,
  }),
});

export const noShow = makeTransition({
  action: "no_show", verb: "mark as no-show", from: ["called"], to: "no_show",
  note: "Marked as no-show",
  notification: ({ label }) => ({
    type: "token.no_show", title: "Marked as no-show",
    message: `You did not arrive when token ${label} was called. Book a new token if you still need help.`,
  }),
});

export const cancel = makeTransition({
  action: "cancel", verb: "cancel", from: ["waiting", "called"], to: "cancelled",
  set: "cancelled_at = now(), cancel_reason = $3", storeReason: true,
  note: "Cancelled by staff",
  notification: ({ label, reason }) => ({
    type: "token.cancelled", title: "Token cancelled",
    message: `Your token ${label} was cancelled by staff. Reason: ${reason ?? "not given"}.`,
  }),
});

export const setPriority = asyncHandler(async (req, res) => {
  const deptId = await departmentFor(req);
  res.locals.departmentId = deptId;
  const { priority } = req.body as { priority: "normal" | "priority" };
  const actor = req.user!;
  const id = req.params.id as string;

  await withTransaction(async (c) => {
    const r = await c.query(
      `UPDATE queue_tokens SET priority = $3
        WHERE id = $1 AND department_id = $2 AND status = 'waiting'
        RETURNING token_label, college_id`, [id, deptId, priority]);
    if (!r.rowCount) throw new HttpError(409, "Only waiting tokens can change priority");
    await c.query(
      `INSERT INTO booking_history(token_id, from_status, to_status, changed_by, note)
       VALUES ($1, 'waiting', 'waiting', $2, $3)`,
      [id, actor.id, priority === "priority" ? "Priority granted" : "Priority removed"]);
    await logAudit({
      collegeId: r.rows[0].college_id, actorId: actor.id, action: "queue.priority", entityType: "token",
      entityId: id, metadata: { label: r.rows[0].token_label, priority }, ip: req.ip,
    }, c);
  });

  res.json({ token: await fetchToken(id) });
});

/** Search by token label, roll number, student name, manual code, or a scanned QR payload. */
export const search = asyncHandler(async (req, res) => {
  const deptId = await departmentFor(req);
  const q = String(req.query.q ?? "").trim();
  if (q.length < 2) throw new HttpError(400, "Type at least 2 characters to search");

  let rows: Row[];
  if (q.toUpperCase().startsWith("MT1.")) {
    const code = parseQrPayload(q.toUpperCase().replace(/\.([A-F0-9]{12})$/, (m) => m.toLowerCase()));
    if (!code) throw new HttpError(400, "This QR code is not valid");
    rows = (await pool.query(
      `SELECT ${TOKEN_FIELDS} ${TOKEN_FROM} WHERE t.department_id = $1 AND t.token_code = $2`, [deptId, code])).rows;
  } else {
    const like = `%${q.replace(/[\\%_]/g, "\\$&")}%`;
    rows = (await pool.query(
      `SELECT ${TOKEN_FIELDS} ${TOKEN_FROM}
        WHERE t.department_id = $1
          AND (t.token_code = $2 OR t.token_label ILIKE $3 OR s.roll_number ILIKE $3 OR u.full_name ILIKE $3)
        ORDER BY t.booked_at DESC LIMIT 20`, [deptId, q.toUpperCase(), like])).rows;
  }
  res.json({ tokens: rows.map(shape) });
});



/** Paginated token history for the authenticated staff member's department. */
export const history = asyncHandler(async (req, res) => {
  const deptId = await departmentFor(req);

  const page = Math.max(1, Number.parseInt(String(req.query.page ?? "1"), 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(String(req.query.limit ?? "20"), 10) || 20));
  const offset = (page - 1) * limit;

  const conditions = ["t.department_id = $1"];
  const params: unknown[] = [deptId];

  const status = String(req.query.status ?? "all").toLowerCase();

  if (status === "completed") {
    conditions.push("t.status = 'completed'");
  } else if (status === "cancelled") {
    conditions.push("t.status = 'cancelled'");
  } else if (status === "missed") {
    conditions.push("t.status IN ('skipped', 'no_show')");
  } else if (status === "active") {
    conditions.push("t.status IN ('waiting', 'called', 'verified', 'serving')");
  } else if (status !== "all") {
    throw new HttpError(400, "Invalid history status filter");
  }

  const dateFrom = String(req.query.dateFrom ?? "").trim();
  const dateTo = String(req.query.dateTo ?? "").trim();

  if (dateFrom && !/^\d{4}-\d{2}-\d{2}$/.test(dateFrom)) {
    throw new HttpError(400, "Invalid start date");
  }

  if (dateTo && !/^\d{4}-\d{2}-\d{2}$/.test(dateTo)) {
    throw new HttpError(400, "Invalid end date");
  }

  if (dateFrom && dateTo && dateFrom > dateTo) {
    throw new HttpError(400, "Start date cannot be after end date");
  }

  if (dateFrom) {
    params.push(dateFrom);
    conditions.push(`t.queue_date >= $${params.length}::date`);
  }

  if (dateTo) {
    params.push(dateTo);
    conditions.push(`t.queue_date <= $${params.length}::date`);
  }

  const q = String(req.query.q ?? "").trim();

  if (q) {
    if (q.length < 2) {
      throw new HttpError(400, "Enter at least 2 characters to search");
    }

    const like = `%${q.replace(/[\\%_]/g, "\\$&")}%`;
    params.push(like);
    const searchParam = `$${params.length}`;

    conditions.push(
      `(t.token_label ILIKE ${searchParam}
        OR s.roll_number ILIKE ${searchParam}
        OR u.full_name ILIKE ${searchParam})`
    );
  }

  const where = conditions.join(" AND ");

  const countResult = await pool.query(
    `SELECT COUNT(*) AS total ${TOKEN_FROM} WHERE ${where}`,
    params
  );

  const total = Number(countResult.rows[0].total);

  const result = await pool.query(
    `SELECT ${TOKEN_FIELDS}
       ${TOKEN_FROM}
      WHERE ${where}
      ORDER BY t.queue_date DESC, t.booked_at DESC
      LIMIT $${params.length + 1}
      OFFSET $${params.length + 2}`,
    [...params, limit, offset]
  );

  res.json({
    tokens: result.rows.map(shape),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  });
});


/** Student-facing live list of waiting tokens for one active department. */
export const studentLiveQueue = asyncHandler(async (req, res) => {
  const departmentId = req.query.departmentId;

  if (typeof departmentId !== "string" || !departmentId.trim()) {
    throw new HttpError(400, "Please select a department");
  }

  const collegeId = collegeOf(req);

  const department = await pool.query(
    `SELECT id, name
       FROM departments
      WHERE id = $1
        AND college_id = $2
        AND is_active = TRUE`,
    [departmentId, collegeId]
  );

  if (!department.rowCount) {
    throw new HttpError(404, "Department not found or unavailable");
  }

  const [countResult, waitingResult] = await Promise.all([
    pool.query(
      `SELECT COUNT(*)::int AS total
         FROM queue_tokens
        WHERE department_id = $1
          AND queue_date = CURRENT_DATE
          AND status = 'waiting'`,
      [departmentId]
    ),
    pool.query(
      `SELECT
          t.token_number,
          t.token_label,
          u.full_name AS student_name,
          ROW_NUMBER() OVER (
            ORDER BY (t.priority = 'priority') DESC, t.token_number ASC
          )::int AS position
         FROM queue_tokens t
         JOIN users u ON u.id = t.student_id
        WHERE t.department_id = $1
          AND t.queue_date = CURRENT_DATE
          AND t.status = 'waiting'
        ORDER BY (t.priority = 'priority') DESC, t.token_number ASC`,
      [departmentId]
    ),
  ]);

  res.json({
    departmentId,
    departmentName: department.rows[0].name,
    totalWaiting: countResult.rows[0].total,
    entries: waitingResult.rows.map((row) => ({
      tokenNumber: row.token_number,
      tokenLabel: row.token_label,
      studentName: row.student_name,
      position: row.position,
    })),
  });
});

