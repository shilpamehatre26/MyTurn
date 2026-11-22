-- Keep verified tokens active for counter and student uniqueness.

DROP INDEX IF EXISTS uq_counter_active_token;

CREATE UNIQUE INDEX uq_counter_active_token
  ON queue_tokens(counter_id)
  WHERE status IN ('called', 'verified', 'serving');

DROP INDEX IF EXISTS uq_active_token_per_student_dept;

CREATE UNIQUE INDEX uq_active_token_per_student_dept
  ON queue_tokens(student_id, department_id, queue_date)
  WHERE status IN ('waiting', 'called', 'verified', 'serving');