import { pool } from "../db/pool";
import { logAudit } from "../services/audit";
import { asyncHandler } from "../utils/asyncHandler";
import { HttpError } from "../utils/httpError";
import { collegeOf, staffDepartmentOf } from "../utils/scope";
import { buildUpdate } from "../utils/sql";
import type { DepartmentCreateInput, DepartmentUpdateInput } from "../validators/catalog";

const SQL = `
  SELECT d.id, d.name, d.code, d.description, effective_service_minutes(d.id, d.avg_service_minutes) AS avg_service_minutes, d.is_active,
         COUNT(c.id) AS total_counters,
         COUNT(c.id) FILTER (WHERE c.status = 'open')     AS open_counters,
         COUNT(c.id) FILTER (WHERE c.status = 'on_break') AS break_counters,
         (SELECT COUNT(*) FROM queue_tokens t
           WHERE t.department_id = d.id AND t.queue_date = CURRENT_DATE
             AND t.status IN ('waiting','called')) AS waiting,
         (SELECT o.token_label FROM queue_tokens o
           WHERE o.department_id = d.id AND o.queue_date = CURRENT_DATE
             AND o.status IN ('serving','called')
           ORDER BY (o.status = 'serving') DESC, o.called_at DESC NULLS LAST LIMIT 1) AS now_serving
    FROM departments d
    LEFT JOIN counters c ON c.department_id = d.id
   WHERE d.college_id = $1
     AND ($2::boolean OR d.is_active)
     AND ($3::uuid IS NULL OR d.id = $3)
   GROUP BY d.id
   ORDER BY d.name`;

const shape = (r: Record<string, any>) => {
  const open = Number(r.open_counters);
  const waiting = Number(r.waiting);
  return {
    id: r.id as string,
    name: r.name as string,
    code: r.code as string,
    description: (r.description as string | null) ?? null,
    avgServiceMinutes: r.avg_service_minutes as number,
    isActive: r.is_active as boolean,
    counters: { total: Number(r.total_counters), open, onBreak: Number(r.break_counters) },
    waiting,
    nowServing: (r.now_serving as string | null) ?? null,
    estimatedWaitMinutes: open > 0 ? Math.ceil((waiting * (r.avg_service_minutes as number)) / open) : null,
  };
};

async function fetchDepartments(collegeId: string, includeInactive: boolean, onlyId?: string) {
  const { rows } = await pool.query(SQL, [collegeId, includeInactive, onlyId ?? null]);
  return rows.map(shape);
}

export const list = asyncHandler(async (req, res) => {
  const collegeId = collegeOf(req);
  const asked = req.query.collegeId;
  if (typeof asked === "string" && asked !== collegeId) throw new HttpError(403, "You can only view your own college");
  const includeInactive = req.user!.role === "admin" && req.query.includeInactive === "true";
  const onlyId = req.user!.role === "staff" ? await staffDepartmentOf(req) : undefined;
  res.json({ departments: await fetchDepartments(collegeId, includeInactive, onlyId) });
});

export const create = asyncHandler(async (req, res) => {
  const collegeId = collegeOf(req);
  const b = req.body as DepartmentCreateInput;
  const { rows } = await pool.query(
    `INSERT INTO departments(college_id, name, code, description, avg_service_minutes)
     VALUES ($1,$2,$3,$4,$5) RETURNING id`,
    [collegeId, b.name, b.code, b.description || null, b.avgServiceMinutes ?? 5]
  );
  await logAudit({
    collegeId, actorId: req.user!.id, action: "department.create",
    entityType: "department", entityId: rows[0].id, metadata: { name: b.name, code: b.code }, ip: req.ip,
  });
  res.status(201).json({ department: (await fetchDepartments(collegeId, true, rows[0].id))[0] });
});

export const update = asyncHandler(async (req, res) => {
  const collegeId = collegeOf(req);
  const id = req.params.id as string;
  const b = req.body as DepartmentUpdateInput;
  const { sets, values } = buildUpdate(b, {
    name: "name", code: "code", description: "description",
    avgServiceMinutes: "avg_service_minutes", isActive: "is_active",
  });
  if (!sets.length) throw new HttpError(400, "Nothing to update");
  const r = await pool.query(
    `UPDATE departments SET ${sets.join(", ")}, updated_at = now()
      WHERE id = $${values.length + 1} AND college_id = $${values.length + 2} RETURNING id`,
    [...values, id, collegeId]
  );
  if (!r.rowCount) throw new HttpError(404, "Department not found");
  await logAudit({
    collegeId, actorId: req.user!.id, action: "department.update",
    entityType: "department", entityId: id, metadata: b, ip: req.ip,
  });
  res.json({ department: (await fetchDepartments(collegeId, true, id))[0] });
});

