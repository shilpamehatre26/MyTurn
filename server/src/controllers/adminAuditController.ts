import { pool } from "../db/pool";
import { asyncHandler } from "../utils/asyncHandler";
import { collegeOf } from "../utils/scope";

export const listAuditLogs = asyncHandler(async (req, res) => {
  const collegeId = collegeOf(req);

  const rawSearch = req.query.search;
  const search = typeof rawSearch === "string" ? rawSearch.trim().slice(0, 150) : "";

  const rawPage = Number(req.query.page);
  const page = Number.isInteger(rawPage) && rawPage > 0 ? rawPage : 1;

  const rawLimit = Number(req.query.limit);
  const limit = Number.isInteger(rawLimit) && rawLimit > 0
    ? Math.min(rawLimit, 100)
    : 20;

  const offset = (page - 1) * limit;

  const countResult = await pool.query(
    `SELECT COUNT(*)::int AS total
     FROM audit_logs a
     LEFT JOIN users u ON u.id = a.actor_id
     WHERE a.college_id = $1
       AND (
         $2 = ''
         OR a.action ILIKE '%' || $2 || '%'
         OR a.entity_type ILIKE '%' || $2 || '%'
         OR COALESCE(a.entity_id::text, '') ILIKE '%' || $2 || '%'
         OR COALESCE(u.full_name, '') ILIKE '%' || $2 || '%'
         OR COALESCE(u.email, '') ILIKE '%' || $2 || '%'
         OR COALESCE(a.metadata::text, '') ILIKE '%' || $2 || '%'
       )`,
    [collegeId, search]
  );

  const result = await pool.query(
    `SELECT
       a.id,
       a.action,
       a.entity_type AS "entityType",
       a.entity_id AS "entityId",
       a.metadata,
       a.ip_address AS "ipAddress",
       a.created_at AS "createdAt",
       a.actor_id AS "actorId",
       COALESCE(u.full_name, 'System') AS "actorName",
       u.email AS "actorEmail"
     FROM audit_logs a
     LEFT JOIN users u ON u.id = a.actor_id
     WHERE a.college_id = $1
       AND (
         $2 = ''
         OR a.action ILIKE '%' || $2 || '%'
         OR a.entity_type ILIKE '%' || $2 || '%'
         OR COALESCE(a.entity_id::text, '') ILIKE '%' || $2 || '%'
         OR COALESCE(u.full_name, '') ILIKE '%' || $2 || '%'
         OR COALESCE(u.email, '') ILIKE '%' || $2 || '%'
         OR COALESCE(a.metadata::text, '') ILIKE '%' || $2 || '%'
       )
     ORDER BY a.created_at DESC
     LIMIT $3 OFFSET $4`,
    [collegeId, search, limit, offset]
  );

  res.json({
    logs: result.rows,
    pagination: {
      page,
      limit,
      total: Number(countResult.rows[0]?.total ?? 0),
    },
  });
});
