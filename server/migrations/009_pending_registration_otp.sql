ALTER TABLE pending_student_registrations
ADD COLUMN IF NOT EXISTS resend_after TIMESTAMPTZ NOT NULL DEFAULT now();

DELETE FROM pending_student_registrations a
USING pending_student_registrations b
WHERE a.phone = b.phone
  AND a.created_at < b.created_at;

CREATE UNIQUE INDEX IF NOT EXISTS uq_pending_registration_phone
ON pending_student_registrations(phone);
