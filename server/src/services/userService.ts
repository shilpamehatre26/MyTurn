import { pool } from "../db/pool";

export async function getProfile(userId: string) {
  const { rows } = await pool.query(
    `SELECT u.id, u.email, u.full_name, u.phone, u.role, u.college_id, u.created_at, c.name AS college_name,
            s.roll_number, s.course, s.year_of_study,
            st.employee_code, st.department_id, d.name AS department_name,
            st.counter_id, ct.name AS counter_name
       FROM users u
       LEFT JOIN colleges c    ON c.id = u.college_id
       LEFT JOIN students s    ON s.user_id = u.id
       LEFT JOIN staff st      ON st.user_id = u.id
       LEFT JOIN departments d ON d.id = st.department_id
       LEFT JOIN counters ct   ON ct.id = st.counter_id
      WHERE u.id = $1`,
    [userId]
  );
  const r = rows[0];
  if (!r) return null;
  return {
    id: r.id as string,
    createdAt: r.created_at as Date,
    email: r.email as string,
    fullName: r.full_name as string,
    phone: (r.phone as string | null) ?? null,
    role: r.role as "student" | "staff" | "admin",
    collegeId: (r.college_id as string | null) ?? null,
    collegeName: (r.college_name as string | null) ?? null,
    student: r.role === "student"
      ? { rollNumber: r.roll_number as string, course: (r.course as string | null) ?? null, yearOfStudy: (r.year_of_study as number | null) ?? null }
      : null,
    staff: r.role === "staff"
      ? {
          employeeCode: r.employee_code as string,
          departmentId: (r.department_id as string | null) ?? null,
          departmentName: (r.department_name as string | null) ?? null,
          counterId: (r.counter_id as string | null) ?? null,
          counterName: (r.counter_name as string | null) ?? null,
        }
      : null,
  };
}
