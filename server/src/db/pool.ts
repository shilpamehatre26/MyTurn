import { Pool, PoolClient } from "pg";
import fs from "fs";
import path from "path";
import { env } from "../config/env";

const ssl = env.DATABASE_SSL
  ? {
      ca: fs.readFileSync(
        path.resolve(__dirname, "../../certs/rds-global-bundle.pem"),
        "utf8"
      ),
      rejectUnauthorized: true,
    }
  : undefined;

export const pool = new Pool({
  connectionString: env.DATABASE_URL,
  ssl,
  max: 5,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000,
});

const hooks = new WeakMap<PoolClient, Array<() => void>>();

/** Runs `fn` after the surrounding transaction commits (never on rollback). */
export function afterCommit(client: PoolClient, fn: () => void): void {
  const list = hooks.get(client) ?? [];
  list.push(fn);
  hooks.set(client, list);
}

export async function withTransaction<T>(
  fn: (c: PoolClient) => Promise<T>
): Promise<T> {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");
    const result = await fn(client);
    await client.query("COMMIT");

    const list = hooks.get(client);
    hooks.delete(client);

    for (const h of list ?? []) {
      try {
        h();
      } catch (e) {
        console.error("afterCommit hook failed:", (e as Error).message);
      }
    }

    return result;
  } catch (e) {
    hooks.delete(client);
    await client.query("ROLLBACK");
    throw e;
  } finally {
    client.release();
  }
}
