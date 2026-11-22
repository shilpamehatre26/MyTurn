import * as QRCode from "qrcode";
import PDFDocument from "pdfkit";
import { pool, withTransaction } from "../db/pool";
import { logAudit } from "../services/audit";
import { notify } from "../services/notify";
import { newTokenCode, qrPayload } from "../services/tokenCode";
import { getProfile } from "../services/userService";
import { asyncHandler } from "../utils/asyncHandler";
import { HttpError } from "../utils/httpError";
import { collegeOf } from "../utils/scope";
import type { BookInput, CancelInput } from "../validators/tokens";
import { cloudwatchLog } from "../services/cloudwatch";

type Row = Record<string, any>;
type TokenStatus = "waiting" | "called" | "serving" | "completed" | "skipped" | "cancelled" | "no_show";

const ACTIVE: TokenStatus[] = ["waiting", "called", "serving"];
const MAX_ACTIVE_TOKENS = 3; // per student per day, across all departments

const TOKEN_SQL = `
  SELECT t.id, t.token_number, t.token_label, t.token_code, t.status, t.priority, t.cancel_reason,
         to_char(t.queue_date, 'YYYY-MM-DD') AS queue_date,
         t.booked_at, t.called_at, t.started_at, t.completed_at, t.cancelled_at,
         d.id AS department_id, d.name AS department_name, d.code AS department_code, effective_service_minutes(d.id, d.avg_service_minutes) AS avg_service_minutes,
         c.name AS counter_name,
         (SELECT COUNT(*) FROM queue_tokens o
           WHERE o.department_id = t.department_id AND o.queue_date = t.queue_date
             AND o.status IN ('waiting','called') AND o.id <> t.id
             AND ( (o.priority = 'priority' AND t.priority = 'normal')
                OR (o.priority = t.priority AND o.token_number < t.token_number) )) AS ahead,
         (SELECT COUNT(*) FROM counters oc WHERE oc.department_id = d.id AND oc.status = 'open') AS open_counters,
         (SELECT o.token_label FROM queue_tokens o
           WHERE o.department_id = t.department_id AND o.queue_date = t.queue_date
             AND o.status IN ('serving','called')
           ORDER BY (o.status = 'serving') DESC, o.called_at DESC NULLS LAST LIMIT 1) AS now_serving
    FROM queue_tokens t
    JOIN departments d ON d.id = t.department_id
    LEFT JOIN counters c ON c.id = t.counter_id`;

async function fetchRows(where: string, params: unknown[], limit?: number): Promise<Row[]> {
  const sql = `${TOKEN_SQL} WHERE ${where} ORDER BY t.booked_at DESC${limit ? ` LIMIT ${limit}` : ""}`;
  return (await pool.query(sql, params)).rows;
}

function shape(r: Row, owner: boolean) {
  const status = r.status as TokenStatus;
  const ahead = Number(r.ahead);
  const open = Number(r.open_counters);
  const queued = status === "waiting" || status === "called";
  let estimatedWaitMinutes: number | null = null;
  if (status === "called") estimatedWaitMinutes = 0;
  else if (status === "waiting" && open > 0) estimatedWaitMinutes = Math.ceil((ahead * (r.avg_service_minutes as number)) / open);

  return {
    id: r.id as string,
    label: r.token_label as string,
    number: r.token_number as number,
    status,
    priority: r.priority as "normal" | "priority",
    queueDate: r.queue_date as string,
    bookedAt: r.booked_at as Date,
    calledAt: (r.called_at as Date | null) ?? null,
    startedAt: (r.started_at as Date | null) ?? null,
    completedAt: (r.completed_at as Date | null) ?? null,
    cancelledAt: (r.cancelled_at as Date | null) ?? null,
    cancelReason: (r.cancel_reason as string | null) ?? null,
    department: { id: r.department_id as string, name: r.department_name as string, code: r.department_code as string },
    counterName: (r.counter_name as string | null) ?? null,
    position: queued ? ahead + 1 : null,
    estimatedWaitMinutes,
    nowServing: (r.now_serving as string | null) ?? null,
    tokenCode: owner ? (r.token_code as string) : undefined,
  };
}

async function loadDetail(where: string, params: unknown[], owner: boolean) {
  const [row] = await fetchRows(where, params);
  if (!row) throw new HttpError(404, "Token not found");
  const token = shape(row, owner);
  const hist = await pool.query(
    `SELECT from_status, to_status, note, created_at FROM booking_history WHERE token_id = $1 ORDER BY created_at`,
    [token.id]
  );
  const qrDataUrl =
    owner && ACTIVE.includes(token.status)
      ? await QRCode.toDataURL(qrPayload(row.token_code as string), { margin: 1, width: 240 })
      : null;
  return {
    ...token,
    qrDataUrl,
    history: hist.rows.map((h) => ({
      fromStatus: (h.from_status as TokenStatus | null) ?? null,
      toStatus: h.to_status as TokenStatus,
      note: (h.note as string | null) ?? null,
      createdAt: h.created_at as Date,
    })),
  };
}

export const book = asyncHandler(async (req, res) => {
  const collegeId = collegeOf(req);
  const studentId = req.user!.id;
  const { departmentId, counterId } = req.body as BookInput;

  let tokenId: string;
  try {
    tokenId = await withTransaction(async (c) => {
      // Lock order is always: student row, then department row.
      await c.query("SELECT id FROM users WHERE id = $1 FOR UPDATE", [studentId]);

      // Serialises bookings per department so token numbers never collide.
      const dept = await c.query(
        `SELECT id, code, name, is_active FROM departments WHERE id = $1 AND college_id = $2 FOR UPDATE`,
        [departmentId, collegeId]
      );
      const d = dept.rows[0];
      if (!d || !d.is_active) throw new HttpError(404, "Department not found");

      const selected = await c.query(
        "SELECT id, name, status FROM counters WHERE id = $1 AND department_id = $2 FOR SHARE",
        [counterId, departmentId]
      );
      if (!selected.rowCount) throw new HttpError(404, "Counter not found in this department");
      if (selected.rows[0].status !== "open") {
        throw new HttpError(409, `${selected.rows[0].name} is not open right now. Please select another counter.`);
      }
      const selectedCounterName = selected.rows[0].name as string;

      const active = await c.query(
        `SELECT department_id FROM queue_tokens
          WHERE student_id = $1 AND queue_date = CURRENT_DATE AND status IN ('waiting','called','serving')`,
        [studentId]
      );
      if (active.rows.some((r) => r.department_id === departmentId)) {
        throw new HttpError(409, `You already have an active token for ${d.name} today`);
      }
      if ((active.rowCount ?? 0) >= MAX_ACTIVE_TOKENS) {
        throw new HttpError(409, `You can hold at most ${MAX_ACTIVE_TOKENS} active tokens at a time`);
      }

      const next = await c.query(
        `SELECT COALESCE(MAX(token_number), 0) + 1 AS n FROM queue_tokens
          WHERE department_id = $1 AND queue_date = CURRENT_DATE`,
        [departmentId]
      );
      const number = Number(next.rows[0].n);
      const label = `${d.code}-${String(number).padStart(3, "0")}`;

      const ins = await c.query(
        `INSERT INTO queue_tokens(college_id, department_id, counter_id, student_id, token_number, token_code, token_label)
         VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id`,
        [collegeId, departmentId, counterId, studentId, number, newTokenCode(), label]
      );
      const id = ins.rows[0].id as string;

      await c.query(
        `INSERT INTO booking_history(token_id, from_status, to_status, changed_by, note)
         VALUES ($1, NULL, 'waiting', $2, 'Token booked')`,
        [id, studentId]
      );
      await notify({
        userId: studentId, tokenId: id, type: "token.booked", title: "Token booked",
        message: `Your token ${label} for ${d.name} at ${selectedCounterName} is confirmed.`,
      }, c);
      await logAudit({
        collegeId, actorId: studentId, action: "token.book", entityType: "token", entityId: id,
        metadata: { label, departmentId, counterId }, ip: req.ip,
      }, c);
      return id;
    });
  } catch (e) {
    if ((e as { constraint?: string })?.constraint === "uq_active_token_per_student_dept") {
      throw new HttpError(409, "You already have an active token for this department today");
    }
    throw e;
  }

  res.status(201).json({ token: await loadDetail("t.id = $1 AND t.student_id = $2", [tokenId, studentId], true) });
});

export const mine = asyncHandler(async (req, res) => {
  const uid = req.user!.id;
  const activeSql = "t.queue_date = CURRENT_DATE AND t.status IN ('waiting','called','serving')";
  const [active, history] = await Promise.all([
    fetchRows(`t.student_id = $1 AND ${activeSql}`, [uid]),
    fetchRows(`t.student_id = $1 AND NOT (${activeSql})`, [uid], 50),
  ]);
  res.json({ active: active.map((r) => shape(r, false)), history: history.map((r) => shape(r, false)) });
});

export const get = asyncHandler(async (req, res) => {
  const id = req.params.id as string;
  const u = req.user!;
  const token =
    u.role === "student"
      ? await loadDetail("t.id = $1 AND t.student_id = $2", [id, u.id], true)
      : await loadDetail("t.id = $1 AND t.college_id = $2", [id, collegeOf(req)], false);
  res.json({ token });
});

export const cancel = asyncHandler(async (req, res) => {
  const id = req.params.id as string;
  const uid = req.user!.id;
  const { reason } = req.body as CancelInput;

  await withTransaction(async (c) => {
    const r = await c.query(
      `UPDATE queue_tokens SET status = 'cancelled', cancelled_at = now(), cancel_reason = $3
        WHERE id = $1 AND student_id = $2 AND status = 'waiting'
        RETURNING token_label, college_id`,
      [id, uid, reason || null]
    );
    if (!r.rowCount) {
      const ex = await c.query("SELECT status FROM queue_tokens WHERE id = $1 AND student_id = $2", [id, uid]);
      if (!ex.rowCount) throw new HttpError(404, "Token not found");
      throw new HttpError(409, `Only waiting tokens can be cancelled. This token is ${String(ex.rows[0].status).replace("_", " ")}.`);
    }
    const label = r.rows[0].token_label as string;
    await c.query(
      `INSERT INTO booking_history(token_id, from_status, to_status, changed_by, note)
       VALUES ($1, 'waiting', 'cancelled', $2, $3)`,
      [id, uid, reason || "Cancelled by student"]
    );
    await notify({
      userId: uid, tokenId: id, type: "token.cancelled", title: "Token cancelled",
      message: `Your token ${label} was cancelled.`,
    }, c);
    await logAudit({
      collegeId: r.rows[0].college_id, actorId: uid, action: "token.cancel", entityType: "token",
      entityId: id, metadata: { label, reason: reason || null }, ip: req.ip,
    }, c);
  });

  res.json({ token: await loadDetail("t.id = $1 AND t.student_id = $2", [id, uid], true) });
});

const fmt = (d: Date) =>
  new Date(d).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

export const receipt = asyncHandler(async (req, res) => {
  const u = req.user!;
  const t = await loadDetail(
    "t.id = $1 AND t.student_id = $2",
    [req.params.id, u.id],
    true
  );
  const profile = await getProfile(u.id);

  res.setHeader("Content-Type", "application/pdf");
  res.setHeader(
    "Content-Disposition",
    `attachment; filename="MyTurn-${t.label}.pdf"`
  );

  const doc = new PDFDocument({ size: "A5", margin: 0 });
  doc.pipe(res);

  const pageWidth = doc.page.width;
  const pageHeight = doc.page.height;
  const centerX = pageWidth / 2;

  doc.rect(0, 0, pageWidth, pageHeight).fill("#F1F4F9");

  doc.roundedRect(20, 14, pageWidth - 40, pageHeight - 28, 18)
    .fillAndStroke("#FFFFFF", "#DCE3ED");

  doc.roundedRect(20, 14, pageWidth - 40, 80, 18).fill("#101F3C");
  doc.rect(20, 75, pageWidth - 40, 19).fill("#101F3C");

  doc.font("Helvetica-Bold").fontSize(25).fillColor("#FFFFFF")
    .text("MyTurn", 38, 29);

  doc.font("Helvetica").fontSize(8).fillColor("#E5C77A")
    .text("YOUR DIGITAL QUEUE TOKEN", 39, 60);

  doc.fontSize(8).fillColor("#FFFFFF")
    .text(profile?.collegeName || "Queue Management", 38, 76, {
      width: pageWidth - 80,
      ellipsis: true,
    });

  doc.font("Helvetica-Bold").fontSize(9).fillColor("#7B8494")
    .text("YOUR TOKEN NUMBER", 30, 108, {
      width: pageWidth - 60,
      align: "center",
    });

  doc.font("Helvetica-Bold").fontSize(36).fillColor("#101F3C")
    .text(String(t.label), 30, 124, {
      width: pageWidth - 60,
      align: "center",
    });

  doc.font("Helvetica").fontSize(11).fillColor("#536078")
    .text(t.department.name, 35, 169, {
      width: pageWidth - 70,
      align: "center",
      ellipsis: true,
    });

  const qrSize = 196;
  const qrImageSize = 180;
  const qrX = centerX - qrSize / 2;
  const qrY = 190;

  doc.roundedRect(qrX, qrY, qrSize, qrSize, 12)
    .fillAndStroke("#FFFFFF", "#DCE3ED");

  const qrBase64 = t.qrDataUrl?.split(",")[1];

  if (qrBase64) {
    const qrBuffer = Buffer.from(qrBase64, "base64");
    doc.image(qrBuffer, centerX - qrImageSize / 2, qrY + 8, {
      width: qrImageSize,
      height: qrImageSize,
    });
  } else {
    doc.font("Helvetica").fontSize(10).fillColor("#9CA3AF")
      .text("QR code unavailable", qrX + 10, qrY + 90, {
        width: qrSize - 20,
        align: "center",
      });
  }

  doc.font("Helvetica-Bold").fontSize(9).fillColor("#101F3C")
    .text("SCAN YOUR TOKEN AT THE COUNTER", 30, 393, {
      width: pageWidth - 60,
      align: "center",
    });

  doc.font("Helvetica").fontSize(9).fillColor("#687386")
    .text(`Manual verification code: ${t.tokenCode || "N/A"}`, 30, 411, {
      width: pageWidth - 60,
      align: "center",
    });

  doc.moveTo(38, 438).lineTo(pageWidth - 38, 438)
    .lineWidth(1).strokeColor("#E5EAF1").stroke();

  const drawInfo = (x: number, y: number, label: string, value: string) => {
    doc.roundedRect(x, y, 164, 40, 8).fill("#F5F7FB");

    doc.font("Helvetica").fontSize(7).fillColor("#7B8494")
      .text(label.toUpperCase(), x + 9, y + 7, { width: 146 });

    doc.font("Helvetica-Bold").fontSize(9).fillColor("#18243A")
      .text(value || "Not available", x + 9, y + 20, {
        width: 146,
        height: 13,
        ellipsis: true,
      });
  };

  drawInfo(38, 448, "Student", profile?.fullName || "");
  drawInfo(216, 448, "Roll Number", profile?.student?.rollNumber || "");
  drawInfo(38, 495, "Queue Date", String(t.queueDate || ""));
  drawInfo(216, 495, "Booked At", String(fmt(t.bookedAt) || ""));

  const status = String(t.status || "waiting")
    .replace(/_/g, " ")
    .toUpperCase();

  doc.roundedRect(105, 544, pageWidth - 210, 22, 11).fill("#FFF3D8");

  doc.font("Helvetica-Bold").fontSize(9).fillColor("#986B13")
    .text(status, 110, 551, {
      width: pageWidth - 220,
      align: "center",
    });

  doc.end();
});


