import { pool } from "../db/pool";

// Closes tokens left open from a previous day so queues start clean every morning.
const SQL = `
  WITH expired AS (
    SELECT id, status AS old_status
    FROM queue_tokens
    WHERE queue_date < CURRENT_DATE
      AND status IN ('waiting', 'called', 'serving')
    FOR UPDATE
  ),
  updated AS (
    UPDATE queue_tokens AS q
    SET
      status = CASE expired.old_status
                 WHEN 'waiting' THEN 'cancelled'::token_status
                 WHEN 'called'  THEN 'no_show'::token_status
                 ELSE 'completed'::token_status
               END,
      cancelled_at = CASE
        WHEN expired.old_status = 'waiting' THEN now()
        ELSE q.cancelled_at
      END,
      cancel_reason = CASE
        WHEN expired.old_status = 'waiting'
          THEN 'Expired: not served on the day'
        ELSE q.cancel_reason
      END,
      completed_at = CASE
        WHEN expired.old_status = 'serving'
          THEN COALESCE(q.completed_at, now())
        ELSE q.completed_at
      END
    FROM expired
    WHERE q.id = expired.id
    RETURNING q.id, expired.old_status, q.status
  )
  INSERT INTO booking_history(token_id, from_status, to_status, note)
  SELECT
    id,
    old_status,
    status,
    'Closed automatically at end of day'
  FROM updated
`;

export async function expireStaleTokens(): Promise<number> {
  const r = await pool.query(SQL);
  return r.rowCount ?? 0;
}
