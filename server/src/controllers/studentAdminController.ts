import { pool } from "../db/pool";
import { logAudit } from "../services/audit";
import { asyncHandler } from "../utils/asyncHandler";
import { HttpError } from "../utils/httpError";
import { collegeOf } from "../utils/scope";

export const listStudents = asyncHandler(async (req, res) => {
  const collegeId = collegeOf(req);

  const search =
    typeof req.query.search === "string"
      ? req.query.search.trim().slice(0, 100)
      : "";

  const page = Math.max(
    1,
    Math.min(100000, Number.parseInt(String(req.query.page ?? "1"), 10) || 1)
  );

  const limit = Math.max(
    1,
    Math.min(50, Number.parseInt(String(req.query.limit ?? "20"), 10) || 20)
  );

  const offset = (page - 1) * limit;
  const pattern = `%${search}%`;

  const result = await pool.query(
    `
    SELECT
      u.id AS user_id,
      u.full_name,
      u.email,
      u.phone,
      u.is_active,
      u.created_at,
      s.roll_number,
      s.course,
      s.year_of_study,
      COUNT(*) OVER()::int AS total_count
    FROM students s
    JOIN users u ON u.id = s.user_id
    WHERE s.college_id = $1
      AND u.college_id = $1
      AND u.role = 'student'
      AND (
        $2 = ''
        OR u.full_name ILIKE $3
        OR u.email ILIKE $3
        OR COALESCE(s.roll_number, '') ILIKE $3
        OR COALESCE(s.course, '') ILIKE $3
      )
    ORDER BY u.created_at DESC, u.full_name ASC
    LIMIT $4 OFFSET $5
    `,
    [collegeId, search, pattern, limit, offset]
  );

  const students = result.rows.map((row) => ({
    userId: row.user_id as string,
    fullName: row.full_name as string,
    email: row.email as string,
    phone: (row.phone as string | null) ?? null,
    isActive: row.is_active as boolean,
    rollNumber: (row.roll_number as string | null) ?? null,
    course: (row.course as string | null) ?? null,
    yearOfStudy: row.year_of_study as number | null,
    createdAt: row.created_at,
  }));

  res.json({
    students,
    pagination: {
      page,
      limit,
      total: result.rows.length ? Number(result.rows[0].total_count) : 0,
    },
  });
});

export const updateStudentStatus = asyncHandler(async (req, res) => {
  const collegeId = collegeOf(req);
  const userId = req.params.userId as string;
  const isActive = req.body?.isActive;

  if (
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(userId)
  ) {
    throw new HttpError(400, "Invalid student account ID");
  }

  if (typeof isActive !== "boolean") {
    throw new HttpError(400, "isActive must be true or false");
  }

  const result = await pool.query(
    `
    UPDATE users u
    SET is_active = $3, updated_at = now()
    WHERE u.id = $1
      AND u.college_id = $2
      AND u.role = 'student'
      AND EXISTS (
        SELECT 1 FROM students s
        WHERE s.user_id = u.id AND s.college_id = $2
      )
    RETURNING u.id, u.full_name, u.email, u.is_active
    `,
    [userId, collegeId, isActive]
  );

  if (!result.rowCount) {
    throw new HttpError(404, "Student account not found in your college");
  }

  await logAudit({
    collegeId,
    actorId: req.user!.id,
    action: isActive ? "student.activate" : "student.deactivate",
    entityType: "student",
    entityId: userId,
    metadata: { isActive },
    ip: req.ip,
  });

  const student = result.rows[0];

  res.json({
    student: {
      userId: student.id,
      fullName: student.full_name,
      email: student.email,
      isActive: student.is_active,
    },
    message: isActive
      ? "Student account activated successfully"
      : "Student account deactivated successfully",
  });
});
