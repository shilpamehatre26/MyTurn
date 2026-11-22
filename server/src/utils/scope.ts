import { Request } from "express";
import { pool } from "../db/pool";
import { HttpError } from "./httpError";

/** Every query is scoped to the caller's college. */
export function collegeOf(req: Request): string {
  const id = req.user?.collegeId;
  if (!id) throw new HttpError(403, "Your account is not linked to a college");
  return id;
}
/** Returns the active department assigned to a staff account. */
export async function staffDepartmentOf(req: Request): Promise<string> {
  const collegeId = collegeOf(req);
  const { rows } = await pool.query(
    `SELECT d.id
       FROM staff s
       JOIN departments d ON d.id = s.department_id
      WHERE s.user_id = $1
        AND d.college_id = $2
        AND d.is_active = TRUE`,
    [req.user!.id, collegeId]
  );

  if (!rows[0]) {
    throw new HttpError(403, "Your staff account is not assigned to an active department");
  }

  return rows[0].id as string;
}
