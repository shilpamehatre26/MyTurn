-- Add a persisted verification state for staff identity checks.
ALTER TYPE token_status ADD VALUE IF NOT EXISTS 'verified';