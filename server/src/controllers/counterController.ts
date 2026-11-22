import { pool } from "../db/pool";
import { logAudit } from "../services/audit";
import { asyncHandler } from "../utils/asyncHandler";
import { HttpError } from "../utils/httpError";
import { collegeOf, staffDepartmentOf } from "../utils/scope";
import type { CounterCreateInput, CounterStatusInput, CounterUpdateInput } from "../validators/catalog";

const LIST_SQL = `
  SELECT c.id, c.department_id, c.counter_number, c.counter_code, c.name, c.status,
         COALESCE((SELECT json_agg(u.full_name ORDER BY u.full_name)
                     FROM staff s JOIN users u ON u.id = s.user_id
                    WHERE s.counter_id = c.id), '[]'::json) AS staff_names
    FROM counters c
    JOIN departments d ON d.id = c.department_id
   WHERE d.college_id = $1
     AND ($2::uuid IS NULL OR d.id = $2)
     AND ($3::boolean OR d.is_active)
     AND ($4::uuid IS NULL OR c.id = $4)
   ORDER BY d.name, c.counter_number`;

async function fetchCounters(
  collegeId: string, role: string, departmentId: string | null, counterId: string | null = null
) {
  const { rows } = await pool.query(LIST_SQL, [collegeId, departmentId, role === "admin", counterId]);
  return rows.map((r) => ({
    id: r.id as string,
    departmentId: r.department_id as string,
    counterNumber: Number(r.counter_number),
    counterCode: (r.counter_code as string | null) ?? null,
    name: r.name as string,
    status: r.status as "open" | "closed" | "on_break",
    // Student accounts never see staff names.
    staffNames: role === "student" ? [] : (r.staff_names as string[]),
  }));
}

async function findCounter(id: string, collegeId: string) {
  const { rows } = await pool.query(
    `SELECT c.id, c.department_id, c.name, c.status
       FROM counters c JOIN departments d ON d.id = c.department_id
      WHERE c.id = $1 AND d.college_id = $2`,
    [id, collegeId]
  );
  if (!rows[0]) throw new HttpError(404, "Counter not found");
  return rows[0] as { id: string; department_id: string; name: string; status: string };
}

export const list = asyncHandler(async (req, res) => {
  const collegeId = collegeOf(req);
  const role = req.user!.role;
  let dep = typeof req.query.departmentId === "string" ? req.query.departmentId : null;

  if (role === "staff") {
    const assignedDepartmentId = await staffDepartmentOf(req);

    if (dep && dep !== assignedDepartmentId) {
      throw new HttpError(403, "You can only access counters in your assigned department");
    }

    dep = assignedDepartmentId;
  }

  res.json({ counters: await fetchCounters(collegeId, role, dep) });
});

export const create = asyncHandler(async (req, res) => {
  const collegeId = collegeOf(req);
  const b = req.body as CounterCreateInput;
  const dept = await pool.query("SELECT id FROM departments WHERE id = $1 AND college_id = $2", [b.departmentId, collegeId]);
  if (!dept.rowCount) throw new HttpError(404, "Department not found");
  const { rows } = await pool.query(
    `INSERT INTO counters(department_id, name, counter_number, status)
     SELECT $1,$2,COALESCE(MAX(counter_number),0)+1,$3 FROM counters WHERE department_id=$1
     RETURNING id`,
    [b.departmentId, b.name, b.status ?? "closed"]
  );
  await logAudit({
    collegeId, actorId: req.user!.id, action: "counter.create",
    entityType: "counter", entityId: rows[0].id, metadata: { name: b.name, departmentId: b.departmentId }, ip: req.ip,
  });
  res.status(201).json({ counter: (await fetchCounters(collegeId, "admin", null, rows[0].id))[0] });
});

export const rename = asyncHandler(async (req, res) => {
  const collegeId = collegeOf(req);
  const id = req.params.id as string;
  const b = req.body as CounterUpdateInput;
  await findCounter(id, collegeId);
  await pool.query("UPDATE counters SET name = $2, updated_at = now() WHERE id = $1", [id, b.name]);
  await logAudit({
    collegeId, actorId: req.user!.id, action: "counter.rename",
    entityType: "counter", entityId: id, metadata: { name: b.name }, ip: req.ip,
  });
  res.json({ counter: (await fetchCounters(collegeId, "admin", null, id))[0] });
});

/** Admins can change any counter; staff only counters in their selected college department. */
export const setStatus = asyncHandler(async (req, res) => {
  const collegeId = collegeOf(req);
  const id = req.params.id as string;
  const { status } = req.body as CounterStatusInput;
  const counter = await findCounter(id, collegeId);

  let departmentId: string | null = null;

  if (req.user!.role === "staff") {
    departmentId = await staffDepartmentOf(req);

    if (departmentId !== counter.department_id) {
      throw new HttpError(403, "You can only change counters in your assigned department");
    }
  }

  await pool.query("UPDATE counters SET status = $2, updated_at = now() WHERE id = $1", [id, status]);
  await logAudit({
    collegeId, actorId: req.user!.id, action: "counter.status",
    entityType: "counter", entityId: id, metadata: { from: counter.status, to: status }, ip: req.ip,
  });
  res.json({ counter: (await fetchCounters(collegeId, req.user!.role, departmentId, id))[0] });
});

export const remove = asyncHandler(async (req, res) => {
  const collegeId = collegeOf(req);
  const id = req.params.id as string;
  const counter = await findCounter(id, collegeId);
  await pool.query("DELETE FROM counters WHERE id = $1", [id]);
  await logAudit({
    collegeId, actorId: req.user!.id, action: "counter.delete",
    entityType: "counter", entityId: id, metadata: { name: counter.name }, ip: req.ip,
  });
  res.json({ message: "Counter deleted" });
});
