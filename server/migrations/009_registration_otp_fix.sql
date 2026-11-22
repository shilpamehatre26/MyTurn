ALTER TABLE pending_student_registrations
ADD COLUMN IF NOT EXISTS resend_after TIMESTAMPTZ;

UPDATE pending_student_registrations
SET resend_after = COALESCE(resend_after, last_sent_at + interval '60 seconds');

ALTER TABLE pending_student_registrations
ALTER COLUMN resend_after SET DEFAULT now() + interval '60 seconds';

ALTER TABLE pending_student_registrations
ALTER COLUMN resend_after SET NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_pending_registration_phone
ON pending_student_registrations(phone);
