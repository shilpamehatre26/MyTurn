-- Predicted minutes per student for a department.
-- Blends the configured value with real service times from the last 14 days.
-- With n real samples, the result is (n * real_average + 5 * configured) / (n + 5),
-- so a few unusual visits cannot swing the estimate and a new department starts at its configured value.
CREATE OR REPLACE FUNCTION effective_service_minutes(p_department UUID, p_configured INT)
RETURNS DOUBLE PRECISION
LANGUAGE sql STABLE AS $$
  SELECT (CASE WHEN s.n = 0 THEN p_configured::numeric
               ELSE ROUND((s.n * s.avg_min + 5 * p_configured) / (s.n + 5), 2) END)::double precision
    FROM (
      SELECT COUNT(*) AS n,
             COALESCE(AVG(EXTRACT(EPOCH FROM (completed_at - started_at)) / 60), 0) AS avg_min
        FROM queue_tokens
       WHERE department_id = p_department
         AND status = 'completed'
         AND started_at IS NOT NULL AND completed_at IS NOT NULL
         AND completed_at > now() - interval '14 days'
         AND completed_at - started_at BETWEEN interval '10 seconds' AND interval '60 minutes'
    ) s
$$;

CREATE INDEX IF NOT EXISTS idx_tokens_completed
  ON queue_tokens(department_id, completed_at)
  WHERE status = 'completed';