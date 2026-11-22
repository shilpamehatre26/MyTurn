-- Stable, human-readable token label (e.g. EXM-042) stored with the token,
-- so it never changes if a department code is edited later.
ALTER TABLE queue_tokens ADD COLUMN token_label TEXT;
UPDATE queue_tokens SET token_label = 'T-' || token_number WHERE token_label IS NULL;
ALTER TABLE queue_tokens ALTER COLUMN token_label SET NOT NULL;