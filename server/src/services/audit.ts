import type { Pool, PoolClient } from "pg";
import { pool } from "../db/pool";

export interface AuditEntry {
  collegeId?: string | null;
  actorId?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  metadata?: Record<string, unknown>;
  ip?: string | null;
}

/** Pass a transaction client to make the log part of the same transaction. */
export async function logAudit(e: AuditEntry, client?: PoolClient): Promise<void> {
  const q = (client ?? pool) as unknown as Pool;
  await q.query(
    `INSERT INTO audit_logs(college_id, actor_id, action, entity_type, entity_id, metadata, ip_address)
     VALUES ($1,$2,$3,$4,$5,$6,$7)`,
    [e.collegeId ?? null, e.actorId ?? null, e.action, e.entityType, e.entityId ?? null,
     JSON.stringify(e.metadata ?? {}), e.ip ?? null]
  );
}