-- A counter can hold only one called/serving token at a time (enforced by the database).
CREATE UNIQUE INDEX IF NOT EXISTS uq_counter_active_token
  ON queue_tokens(counter_id)
  WHERE status IN ('called','serving');