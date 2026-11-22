import { pool, withTransaction } from "../db/pool";
import { logAudit } from "../services/audit";
import { parseQrPayload } from "../services/tokenCode";
import { asyncHandler } from "../utils/asyncHandler";
import { HttpError } from "../utils/httpError";
import { staffDepartmentOf } from "../utils/scope";

type Result = "valid" | "not_active" | "expired" | "wrong_department" | "invalid";

/** Verifies a scanned QR payload or typed 10-character code for the selected department. */
export const verify = asyncHandler(async (req, res) => {
  const actor = req.user!;
  let deptId = typeof req.body.departmentId === "string"
    ? req.body.departmentId.trim()
    : "";

  if (actor.role === "staff") {
    const assignedDepartmentId = await staffDepartmentOf(req);

    if (deptId && deptId !== assignedDepartmentId) {
      throw new HttpError(403, "You can only verify tokens for your assigned department");
    }

    deptId = assignedDepartmentId;
  }

  if (!deptId) {
    throw new HttpError(400, "Please select a department");
  }

  const department = await pool.query(
    "SELECT id FROM departments WHERE id = $1 AND college_id = $2 AND is_active = TRUE",
    [deptId, actor.collegeId]
  );

  if (!department.rowCount) {
    throw new HttpError(403, "Department not found or unavailable");
  }

  const raw = String((req.body as { payload?: string }).payload ?? "").trim();
  let code: string | null = null;

  if (raw.toUpperCase().startsWith("MT1.")) {
    code = parseQrPayload(
      raw.toUpperCase().replace(/\.([A-F0-9]{12})$/, (m) => m.toLowerCase())
    );
  } else if (/^[A-Za-z0-9]{10}$/.test(raw)) {
    code = raw.toUpperCase();
  }

  const respond = async (
    result: Result,
    message: string,
    row?: Record<string, any>,
    full = false,
    audited = false
  ) => {
    if (!audited) {
      await logAudit({
        collegeId: actor.collegeId,
        actorId: actor.id,
        action: "queue.verify",
        entityType: "token",
        entityId: row?.id ?? null,
        metadata: { result, label: row?.token_label ?? null },
        ip: req.ip,
      });
    }

    res.json({
      result,
      message,
      token: row && full ? {
        id: row.id,
        label: row.token_label,
        number: row.token_number,
        status: row.status,
        priority: row.priority,
        queueDate: row.queue_date,
        bookedAt: row.booked_at,
        calledAt: row.called_at ?? null,
        startedAt: row.started_at ?? null,
        completedAt: row.completed_at ?? null,
        counterId: row.counter_id ?? null,
        counterName: row.counter_name ?? null,
        studentName: row.student_name,
        rollNumber: row.roll_number,
      } : null,
      summary: row ? {
        label: row.token_label,
        departmentName: row.department_name,
        status: row.status,
      } : null,
    });
  };

  if (!code) {
    return respond("invalid", "This is not a valid MyTurn QR code.");
  }

  const outcome = await withTransaction(async (c) => {
    const result = await c.query(
      `SELECT t.id, t.token_label, t.token_number, t.status, t.priority,
              t.department_id, t.college_id, t.student_id,
              to_char(t.queue_date, 'YYYY-MM-DD') AS queue_date,
              (t.queue_date = CURRENT_DATE) AS is_today,
              t.booked_at, t.called_at, t.started_at, t.completed_at, t.counter_id,
              d.name AS department_name, cn.name AS counter_name,
              su.full_name AS student_name, st.roll_number
         FROM queue_tokens t
         JOIN departments d ON d.id = t.department_id
         JOIN students st ON st.user_id = t.student_id
         JOIN users su ON su.id = t.student_id
         LEFT JOIN counters cn ON cn.id = t.counter_id
        WHERE t.token_code = $1 AND t.college_id = $2
        FOR UPDATE OF t`,
      [code, actor.collegeId]
    );

    const row = result.rows[0];

    if (!row) {
      return {
        result: "invalid" as Result,
        message: "No token matches this code.",
        row: null,
        audited: false,
      };
    }

    if (row.department_id !== deptId) {
      return {
        result: "wrong_department" as Result,
        message: `This token is for ${row.department_name}, not your department.`,
        row,
        audited: false,
      };
    }

    if (!row.is_today) {
      return {
        result: "expired" as Result,
        message: `This token is from ${row.queue_date}, not today.`,
        row,
        audited: false,
      };
    }

    if (row.status === "verified") {
      await logAudit({
        collegeId: actor.collegeId,
        actorId: actor.id,
        action: "queue.verify",
        entityType: "token",
        entityId: row.id,
        metadata: { result: "valid", label: row.token_label, alreadyVerified: true },
        ip: req.ip,
      }, c);

      return {
        result: "valid" as Result,
        message: "Student identity is already verified.",
        row,
        audited: true,
      };
    }

    if (row.status !== "called") {
      const message = row.status === "waiting"
        ? "Call this token before verifying the student's identity."
        : `This token cannot be verified because it is ${String(row.status).replace("_", " ")}.`;

      return {
        result: "not_active" as Result,
        message,
        row,
        audited: false,
      };
    }

    await c.query(
      "UPDATE queue_tokens SET status = 'verified' WHERE id = $1 AND status = 'called'",
      [row.id]
    );

    await c.query(
      `INSERT INTO booking_history
         (token_id, from_status, to_status, changed_by, note)
       VALUES ($1, 'called', 'verified', $2, $3)`,
      [row.id, actor.id, "Student identity verified"]
    );

    await logAudit({
      collegeId: actor.collegeId,
      actorId: actor.id,
      action: "queue.verify",
      entityType: "token",
      entityId: row.id,
      metadata: {
        result: "valid",
        label: row.token_label,
        from: "called",
        to: "verified",
      },
      ip: req.ip,
    }, c);

    row.status = "verified";

    return {
      result: "valid" as Result,
      message: "Student identity verified successfully.",
      row,
      audited: true,
    };
  });

  return respond(
    outcome.result,
    outcome.message,
    outcome.row ?? undefined,
    Boolean(outcome.row),
    outcome.audited
  );
});

