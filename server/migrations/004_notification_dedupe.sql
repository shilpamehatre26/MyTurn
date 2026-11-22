-- A token can receive at most one "your turn is near" notification.
CREATE UNIQUE INDEX IF NOT EXISTS uq_notification_turn_near
  ON notifications(token_id)
  WHERE type = 'token.near';