import { pool } from "../db/pool";
import { asyncHandler } from "../utils/asyncHandler";
import { HttpError } from "../utils/httpError";

export const list = asyncHandler(async (req, res) => {
  const uid = req.user!.id;
  const limit = Math.min(50, Math.max(1, parseInt(String(req.query.limit ?? "20"), 10) || 20));
  const page = Math.max(1, parseInt(String(req.query.page ?? "1"), 10) || 1);
  const unreadOnly = req.query.unread === "true";

  const [rows, unread] = await Promise.all([
    pool.query(
      `SELECT id, token_id, type, title, message, is_read, created_at, COUNT(*) OVER() AS total
         FROM notifications
        WHERE user_id = $1 AND ($2::boolean = FALSE OR is_read = FALSE)
        ORDER BY created_at DESC
        LIMIT $3 OFFSET $4`,
      [uid, unreadOnly, limit, (page - 1) * limit]
    ),
    pool.query("SELECT COUNT(*) AS n FROM notifications WHERE user_id = $1 AND NOT is_read", [uid]),
  ]);

  res.json({
    notifications: rows.rows.map((r) => ({
      id: r.id as string,
      tokenId: (r.token_id as string | null) ?? null,
      type: r.type as string,
      title: r.title as string,
      message: r.message as string,
      isRead: r.is_read as boolean,
      createdAt: r.created_at as Date,
    })),
    unreadCount: Number(unread.rows[0].n),
    total: rows.rows.length ? Number(rows.rows[0].total) : 0,
    page,
    pageSize: limit,
  });
});

export const markRead = asyncHandler(async (req, res) => {
  const r = await pool.query("UPDATE notifications SET is_read = TRUE WHERE id = $1 AND user_id = $2", [req.params.id, req.user!.id]);
  if (!r.rowCount) throw new HttpError(404, "Notification not found");
  res.json({ ok: true });
});

export const readAll = asyncHandler(async (req, res) => {
  await pool.query("UPDATE notifications SET is_read = TRUE WHERE user_id = $1 AND NOT is_read", [req.user!.id]);
  res.json({ ok: true });
});