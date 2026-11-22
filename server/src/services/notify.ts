import type { Pool, PoolClient } from "pg";
import { afterCommit, pool } from "../db/pool";
import { EMAIL_TYPES, mailer } from "./mailer";
import { buildEmail } from "./emailTemplates";
import { publishToUser } from "./queueEvents";

export interface NotificationInput {
  userId: string;
  tokenId?: string | null;
  type: string;
  title: string;
  message: string;
}

async function emailIfEnabled(n: NotificationInput): Promise<void> {
  const mode = (process.env.EMAIL_MODE || "console").toLowerCase();
  if (!["console", "ses"].includes(mode) || !EMAIL_TYPES.has(n.type)) return;
  try {
    const r = await pool.query("SELECT email FROM users WHERE id = $1", [n.userId]);
    if (r.rows[0]) {
      const emailMessage =
        n.type === "token.skipped"
          ? `${n.message} You were not present when your turn was called.`
          : n.message;

      const email = buildEmail(n.type, n.title, emailMessage);
      await mailer.send({
        to: r.rows[0].email as string,
        subject: email.subject,
        text: email.text,
        html: email.html,
      });
    }
  } catch (e) {
    console.error("Email notification failed:", (e as Error).message);
  }
}

/** In-app notification. Pass a transaction client to keep it atomic with the change that caused it. */
export async function notify(n: NotificationInput, client?: PoolClient): Promise<void> {
  const q = (client ?? pool) as unknown as Pool;
  await q.query(
    `INSERT INTO notifications(user_id, token_id, type, title, message) VALUES ($1,$2,$3,$4,$5)`,
    [n.userId, n.tokenId ?? null, n.type, n.title, n.message]
  );
  const after = () => {
    publishToUser(n.userId);
    void emailIfEnabled(n);
  };
  if (client) afterCommit(client, after);
  else after();
}
