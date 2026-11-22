import { pool } from "../db/pool";
import { publishToUser } from "./queueEvents";
import { EMAIL_TYPES, mailer } from "./mailer";
import { buildEmail } from "./emailTemplates";

// A waiting student is told their turn is near when fewer than this many people are ahead.
const NEAR_POSITION = 3;

/**
 * Sends an in-app notification and, when enabled, an email.
 * The unique index ensures each token receives this notification at most once.
 */
export async function notifyTurnNear(
  collegeId: string,
  departmentId: string | null
): Promise<void> {
  const { rows } = await pool.query(
    `INSERT INTO notifications(user_id, token_id, type, title, message)
     SELECT t.student_id, t.id, 'token.near', 'Your turn is near',
            'Token ' || t.token_label || ' is ' ||
            CASE WHEN ahead.n = 0 THEN 'next in line' ELSE 'almost up (' || ahead.n || ' ahead)' END ||
            '. Please head to ' || d.name || '.'
       FROM queue_tokens t
       JOIN departments d ON d.id = t.department_id
       CROSS JOIN LATERAL (
         SELECT COUNT(*) AS n FROM queue_tokens o
          WHERE o.department_id = t.department_id AND o.queue_date = t.queue_date
            AND o.status IN ('waiting','called') AND o.id <> t.id
            AND ( (o.priority = 'priority' AND t.priority = 'normal')
               OR (o.priority = t.priority AND o.token_number < t.token_number) )
       ) ahead
      WHERE t.college_id = $1
        AND ($2::uuid IS NULL OR t.department_id = $2)
        AND t.queue_date = CURRENT_DATE
        AND t.status = 'waiting'
        AND t.booked_at <= now() - interval '20 seconds'
        AND ahead.n < $3
     ON CONFLICT (token_id) WHERE type = 'token.near' DO NOTHING
     RETURNING user_id`,
    [collegeId, departmentId, NEAR_POSITION]
  );

  const emailMode = (process.env.EMAIL_MODE || "console").toLowerCase();
  const sendEmail = ["console", "ses"].includes(emailMode) && EMAIL_TYPES.has("token.near");

  for (const row of rows) {
    const userId = row.user_id as string;

    publishToUser(userId);

    if (!sendEmail) continue;

    try {
      const result = await pool.query(
        "SELECT email FROM users WHERE id = $1",
        [userId]
      );

      const email = result.rows[0]?.email as string | undefined;

      if (email) {
        const content = buildEmail(
          "token.near",
          "Your turn is near",
          "Your turn is approaching. Please check MyTurn and head to your selected department."
        );

        await mailer.send({
          to: email,
          subject: content.subject,
          text: content.text,
          html: content.html,
        });
      }
    } catch (error) {
      console.error(
        "Turn-near email notification failed:",
        (error as Error).message
      );
    }
  }
}
