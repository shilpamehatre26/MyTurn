import bcrypt from "bcryptjs";
import { pool, withTransaction } from "../db/pool";
import { logAudit } from "../services/audit";
import { asyncHandler } from "../utils/asyncHandler";
import { HttpError } from "../utils/httpError";
import { collegeOf } from "../utils/scope";
import type { StaffAssignmentInput, StaffCreateInput } from "../validators/catalog";

async function fetchStaff(collegeId: string, userId: string | null = null) {
  const { rows } = await pool.query(
    `SELECT u.id, u.full_name, u.email, u.is_active, s.employee_code,
            s.department_id, d.name AS department_name, s.counter_id, c.name AS counter_name
       FROM staff s
       JOIN users u ON u.id = s.user_id
       LEFT JOIN departments d ON d.id = s.department_id
       LEFT JOIN counters c ON c.id = s.counter_id
      WHERE u.college_id = $1 AND ($2::uuid IS NULL OR u.id = $2)
      ORDER BY u.full_name`,
    [collegeId, userId]
  );
  return rows.map((r) => ({
    userId: r.id as string,
    fullName: r.full_name as string,
    email: r.email as string,
    isActive: r.is_active as boolean,
    employeeCode: r.employee_code as string,
    departmentId: (r.department_id as string | null) ?? null,
    departmentName: (r.department_name as string | null) ?? null,
    counterId: (r.counter_id as string | null) ?? null,
    counterName: (r.counter_name as string | null) ?? null,
  }));
}

export const createStaff = asyncHandler(async (req, res) => {
  const collegeId = collegeOf(req);
  const b = req.body as StaffCreateInput;
  const passwordHash = await bcrypt.hash(b.password, 12);
  const counterId = b.counterId || null;

  let userId: string;

  try {
    userId = await withTransaction(async (c) => {
      const department = await c.query(
        "SELECT id FROM departments WHERE id = $1 AND college_id = $2",
        [b.departmentId, collegeId]
      );
      if (!department.rowCount) {
        throw new HttpError(400, "Select a valid department");
      }

      if (counterId) {
        const counter = await c.query(
          "SELECT id FROM counters WHERE id = $1 AND department_id = $2",
          [counterId, b.departmentId]
        );
        if (!counter.rowCount) {
          throw new HttpError(400, "The selected counter does not belong to this department");
        }
      }

      const existing = await c.query(
        `SELECT 1 FROM users WHERE lower(email) = lower($1)
         UNION ALL
         SELECT 1 FROM staff WHERE upper(employee_code) = upper($2)
         LIMIT 1`,
        [b.email, b.employeeCode]
      );
      if (existing.rowCount) {
        throw new HttpError(409, "Email address or employee code is already in use");
      }

      const user = await c.query(
        `INSERT INTO users(college_id, email, password_hash, full_name, role)
         VALUES ($1, $2, $3, $4, 'staff')
         RETURNING id`,
        [collegeId, b.email, passwordHash, b.fullName]
      );

      const id = user.rows[0].id as string;

      await c.query(
        `INSERT INTO staff(user_id, employee_code, department_id, counter_id)
         VALUES ($1, $2, $3, $4)`,
        [id, b.employeeCode, b.departmentId, counterId]
      );

      await logAudit({
        collegeId,
        actorId: req.user!.id,
        action: "staff.create",
        entityType: "staff",
        entityId: id,
        metadata: { employeeCode: b.employeeCode, departmentId: b.departmentId, counterId },
        ip: req.ip,
      }, c);

      return id;
    });
  } catch (error: any) {
    if (error?.code === "23505") {
      throw new HttpError(409, "Email address or employee code is already in use");
    }
    throw error;
  }

  res.status(201).json({ staff: (await fetchStaff(collegeId, userId))[0] });
});
export const listStaff = asyncHandler(async (req, res) => {
  res.json({ staff: await fetchStaff(collegeOf(req)) });
});

export const assign = asyncHandler(async (req, res) => {
  const collegeId = collegeOf(req);
  const userId = req.params.userId as string;
  const { departmentId, counterId } = req.body as StaffAssignmentInput;

  const target = await pool.query(
    `SELECT s.user_id FROM staff s JOIN users u ON u.id = s.user_id WHERE s.user_id = $1 AND u.college_id = $2`,
    [userId, collegeId]
  );
  if (!target.rowCount) throw new HttpError(404, "Staff member not found");

  if (departmentId) {
    const d = await pool.query("SELECT id FROM departments WHERE id = $1 AND college_id = $2", [departmentId, collegeId]);
    if (!d.rowCount) throw new HttpError(400, "Select a valid department", { departmentId: "Select a valid department" });
  }
  if (counterId) {
    if (!departmentId) throw new HttpError(400, "Select a department first", { counterId: "Select a department first" });
    const c = await pool.query("SELECT id FROM counters WHERE id = $1 AND department_id = $2", [counterId, departmentId]);
    if (!c.rowCount) {
      throw new HttpError(400, "That counter does not belong to the selected department", {
        counterId: "That counter does not belong to the selected department",
      });
    }
  }

  await pool.query("UPDATE staff SET department_id = $2, counter_id = $3 WHERE user_id = $1", [userId, departmentId, counterId]);
  await logAudit({
    collegeId, actorId: req.user!.id, action: "staff.assign",
    entityType: "staff", entityId: userId, metadata: { departmentId, counterId }, ip: req.ip,
  });
  res.json({ staff: (await fetchStaff(collegeId, userId))[0] });
});


export const updateStaffStatus = asyncHandler(async (req, res) => {
  const collegeId = collegeOf(req);
  const userId = req.params.userId as string;
  const { isActive } = req.body as { isActive?: boolean };

  if (typeof isActive !== "boolean") {
    throw new HttpError(400, "isActive must be true or false");
  }

  const result = await pool.query(
    `UPDATE users u
        SET is_active = $3, updated_at = NOW()
      WHERE u.id = $1
        AND u.college_id = $2
        AND u.role = 'staff'
        AND EXISTS (SELECT 1 FROM staff s WHERE s.user_id = u.id)
      RETURNING u.id`,
    [userId, collegeId, isActive]
  );

  if (!result.rowCount) {
    throw new HttpError(404, "Staff member not found");
  }

  await logAudit({
    collegeId,
    actorId: req.user!.id,
    action: isActive ? "staff.activate" : "staff.deactivate",
    entityType: "staff",
    entityId: userId,
    metadata: { isActive },
    ip: req.ip,
  });

  res.json({ staff: (await fetchStaff(collegeId, userId))[0] });
});
