import { pool } from "../db/pool";
import { asyncHandler } from "../utils/asyncHandler";
import { collegeOf } from "../utils/scope";

export const dashboard = asyncHandler(async (req, res) => {
  const collegeId = collegeOf(req);

  const { rows } = await pool.query(
    `
    SELECT
      (SELECT COUNT(*) FROM users
        WHERE college_id = $1 AND role = 'student' AND is_active = true)::int
        AS active_students,

      (SELECT COUNT(*) FROM users
        WHERE college_id = $1 AND role = 'staff' AND is_active = true)::int
        AS active_staff,

      (SELECT COUNT(*) FROM departments
        WHERE college_id = $1 AND is_active = true)::int
        AS active_departments,

      (SELECT COUNT(*) FROM counters c
        JOIN departments d ON d.id = c.department_id
        WHERE d.college_id = $1)::int
        AS total_counters,

      (SELECT COUNT(*) FROM counters c
        JOIN departments d ON d.id = c.department_id
        WHERE d.college_id = $1 AND c.status = 'open')::int
        AS open_counters,

      (SELECT COUNT(*) FROM queue_tokens
        WHERE college_id = $1 AND queue_date = CURRENT_DATE)::int
        AS today_tokens,

      (SELECT COUNT(*) FROM queue_tokens
        WHERE college_id = $1 AND queue_date = CURRENT_DATE
          AND status = 'waiting')::int
        AS waiting_tokens,

      (SELECT COUNT(*) FROM queue_tokens
        WHERE college_id = $1 AND queue_date = CURRENT_DATE
          AND status = 'called')::int
        AS called_tokens,

      (SELECT COUNT(*) FROM queue_tokens
        WHERE college_id = $1 AND queue_date = CURRENT_DATE
          AND status = 'verified')::int
        AS verified_tokens,

      (SELECT COUNT(*) FROM queue_tokens
        WHERE college_id = $1 AND queue_date = CURRENT_DATE
          AND status = 'serving')::int
        AS serving_tokens,

      (SELECT COUNT(*) FROM queue_tokens
        WHERE college_id = $1 AND queue_date = CURRENT_DATE
          AND status = 'completed')::int
        AS completed_tokens
    `,
    [collegeId]
  );

  const row = rows[0];

  res.json({
    stats: {
      activeStudents: Number(row.active_students),
      activeStaff: Number(row.active_staff),
      activeDepartments: Number(row.active_departments),
      totalCounters: Number(row.total_counters),
      openCounters: Number(row.open_counters),
      todayTokens: Number(row.today_tokens),
      waitingTokens: Number(row.waiting_tokens),
      calledTokens: Number(row.called_tokens),
      verifiedTokens: Number(row.verified_tokens),
      servingTokens: Number(row.serving_tokens),
      completedTokens: Number(row.completed_tokens),
    },
  });
});
