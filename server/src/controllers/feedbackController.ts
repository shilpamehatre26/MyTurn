import { pool, withTransaction } from "../db/pool";
import { logAudit } from "../services/audit";
import { asyncHandler } from "../utils/asyncHandler";
import { HttpError } from "../utils/httpError";
import type { FeedbackInput } from "../validators/feedback";

export const create = asyncHandler(async (req, res) => {
  const uid = req.user!.id;
  const { tokenId, rating, comment } = req.body as FeedbackInput;

  await withTransaction(async (c) => {
    const t = await c.query(
      "SELECT id, status, token_label, college_id FROM queue_tokens WHERE id = $1 AND student_id = $2 FOR UPDATE",
      [tokenId, uid]
    );
    if (!t.rowCount) throw new HttpError(404, "Token not found");
    if (t.rows[0].status !== "completed") throw new HttpError(409, "You can rate a visit once it has been completed");
    const existing = await c.query("SELECT 1 FROM feedback WHERE token_id = $1", [tokenId]);
    if (existing.rowCount) throw new HttpError(409, "You have already rated this visit");

    await c.query("INSERT INTO feedback(token_id, student_id, rating, comment) VALUES ($1,$2,$3,$4)", [tokenId, uid, rating, comment || null]);
    await logAudit({
      collegeId: t.rows[0].college_id, actorId: uid, action: "feedback.create", entityType: "token",
      entityId: tokenId, metadata: { label: t.rows[0].token_label, rating }, ip: req.ip,
    }, c);
  });
  res.status(201).json({ ok: true });
});

export const forToken = asyncHandler(async (req, res) => {
  const { rows } = await pool.query(
    `SELECT f.rating, f.comment, f.created_at
       FROM feedback f JOIN queue_tokens t ON t.id = f.token_id
      WHERE f.token_id = $1 AND t.student_id = $2`,
    [req.params.tokenId, req.user!.id]
  );
  const r = rows[0];
  res.json({ feedback: r ? { rating: r.rating as number, comment: (r.comment as string | null) ?? null, createdAt: r.created_at as Date } : null });
});