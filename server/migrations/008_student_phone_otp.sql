CREATE TABLE IF NOT EXISTS student_phone_otp (
    phone VARCHAR(16) PRIMARY KEY,
    otp_hash CHAR(64) NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0 CHECK (attempts >= 0 AND attempts <= 5),
    resend_after TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_student_phone_otp_expiry
ON student_phone_otp (expires_at);
