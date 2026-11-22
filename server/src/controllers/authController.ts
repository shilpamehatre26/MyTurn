import bcrypt from "bcryptjs";
import { createHmac, randomInt, timingSafeEqual } from "node:crypto";
import { pool, withTransaction } from "../db/pool";
import { logAudit } from "../services/audit";
import { signToken } from "../services/tokenService";
import { getProfile } from "../services/userService";
import { notify } from "../services/notify";
import { sendRegistrationOtp } from "../services/sms";
import { mailer } from "../services/mailer";
import { HttpError } from "../utils/httpError";
import { asyncHandler } from "../utils/asyncHandler";
import type { ChangePasswordInput, LoginInput, RegistrationOtpRequestInput, RegistrationOtpVerifyInput, UpdateProfileInput } from "../validators/auth";

const BCRYPT_ROUNDS = 12;
// Compared against when the email is unknown, so response time does not reveal which emails exist.
const DUMMY_HASH = bcrypt.hashSync("myturn-timing-guard", BCRYPT_ROUNDS);

function normalizeIndianPhone(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  const normalized = raw.trim().startsWith("+") ? `+${digits}` : digits.length === 10 ? `+91${digits}` : `+${digits}`;
  if (!/^\+91[6-9]\d{9}$/.test(normalized)) {
    throw new HttpError(400, "Enter a valid Indian mobile number with country code +91", { phone: "Use +91 followed by your 10-digit mobile number" });
  }
  return normalized;
}

function otpDigest(phone: string, otp: string): string {
  return createHmac("sha256", process.env.JWT_SECRET || "")
    .update(`${phone}:${otp}`)
    .digest("hex");
}

export const requestRegistrationOtp = asyncHandler(async (req, res) => {
  const b = req.body as RegistrationOtpRequestInput;
  const phone = normalizeIndianPhone(b.phone || "");
  await pool.query("DELETE FROM pending_student_registrations WHERE expires_at < now()");

  const college = await pool.query("SELECT id FROM colleges WHERE id = $1 AND is_active", [b.collegeId]);
  if (!college.rowCount) throw new HttpError(400, "Selected college is not available", { collegeId: "Select a valid college" });

  const duplicate = await pool.query(
    `SELECT email FROM users WHERE email = $1
     UNION ALL
     SELECT u.email FROM students s JOIN users u ON u.id = s.user_id
       WHERE s.college_id = $2 AND s.roll_number = $3 LIMIT 1`,
    [b.email, b.collegeId, b.rollNumber]
  );
  if (duplicate.rowCount) throw new HttpError(409, "An account with this email or roll number already exists");

  const existing = await pool.query(
    "SELECT resend_after > now() AS wait FROM pending_student_registrations WHERE phone = $1",
    [phone]
  );
  if (existing.rows[0]?.wait) throw new HttpError(429, "Please wait 60 seconds before requesting another verification code.");

  const otp = String(randomInt(100000, 1000000));
  const passwordHash = await bcrypt.hash(b.password, BCRYPT_ROUNDS);
  await pool.query(
    `INSERT INTO pending_student_registrations
      (phone, college_id, email, password_hash, full_name, roll_number, course, year_of_study,
       otp_hash, expires_at, resend_after, attempts)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,
       now() + interval '5 minutes', now() + interval '60 seconds', 0)
     ON CONFLICT (phone) DO UPDATE SET
       college_id=EXCLUDED.college_id,
       email=EXCLUDED.email,
       password_hash=EXCLUDED.password_hash,
       full_name=EXCLUDED.full_name,
       roll_number=EXCLUDED.roll_number,
       course=EXCLUDED.course,
       year_of_study=EXCLUDED.year_of_study,
       otp_hash=EXCLUDED.otp_hash,
       expires_at=EXCLUDED.expires_at,
       resend_after=EXCLUDED.resend_after,
       attempts=0`,
    [phone, b.collegeId, b.email, passwordHash, b.fullName, b.rollNumber,
      b.course || null, b.yearOfStudy ?? null, otpDigest(phone, otp)]
  );

  const emailPromise =
    (process.env.EMAIL_MODE || "console").toLowerCase() === "ses"
      ? mailer.send({
          to: b.email,
          subject: "Your MyTurn registration verification code",
          text: `Your MyTurn verification code is ${otp}. It expires in 5 minutes. Do not share this code with anyone.`,
        })
      : Promise.reject(new Error("EMAIL_MODE must be set to ses for registration OTP emails"));

  const [smsResult, emailResult] = await Promise.allSettled([
    sendRegistrationOtp(phone, otp),
    emailPromise,
  ]);

  const smsSent = smsResult.status === "fulfilled";
  const emailSent = emailResult.status === "fulfilled";

  if (!smsSent && !emailSent) {
    await pool.query(
      "DELETE FROM pending_student_registrations WHERE phone = $1 AND otp_hash = $2",
      [phone, otpDigest(phone, otp)]
    );

    console.error("Registration OTP delivery failed:", {
      sms: smsResult.status === "rejected" ? smsResult.reason : undefined,
      email: emailResult.status === "rejected" ? emailResult.reason : undefined,
    });

    throw new HttpError(503, "We could not send your verification code by SMS or email. Please try again later.");
  }

  const message = smsSent && emailSent
    ? "Verification code sent to your mobile number and email address. It expires in 5 minutes."
    : smsSent
      ? "Verification code sent by SMS. Email delivery was unsuccessful. It expires in 5 minutes."
      : "Verification code sent by email. SMS delivery was unsuccessful. It expires in 5 minutes.";

  res.status(200).json({
    message,
    expiresInSeconds: 300,
    resendAfterSeconds: 60,
  });

});

export const verifyRegistrationOtp = asyncHandler(async (req, res) => {
  const b = req.body as RegistrationOtpVerifyInput;
  const phone = normalizeIndianPhone(b.phone);
  const result = await withTransaction(async (c) => {
    const pending = await c.query(
      "SELECT * FROM pending_student_registrations WHERE phone = $1 FOR UPDATE", [phone]
    );
    if (!pending.rowCount) return { error: "No pending registration was found. Please request a new code." };
    const row = pending.rows[0];
    if (new Date(row.expires_at).getTime() <= Date.now()) {
      await c.query("DELETE FROM pending_student_registrations WHERE phone = $1", [phone]);
      return { error: "This verification code has expired. Please request a new one." };
    }
    const expected = Buffer.from(String(row.otp_hash), "hex");
    const supplied = Buffer.from(otpDigest(phone, b.otp), "hex");
    const valid = expected.length === supplied.length && timingSafeEqual(expected, supplied);
    if (!valid) {
      const attempts = Number(row.attempts) + 1;
      if (attempts >= 5) await c.query("DELETE FROM pending_student_registrations WHERE phone = $1", [phone]);
      else await c.query("UPDATE pending_student_registrations SET attempts = $2 WHERE phone = $1", [phone, attempts]);
      return { error: attempts >= 5 ? "Too many incorrect codes. Please request a new verification code." : `Incorrect code. ${5 - attempts} attempts remaining.` };
    }

    const u = await c.query(
      `INSERT INTO users(college_id, email, password_hash, full_name, phone, role)
       VALUES ($1,$2,$3,$4,$5,'student') RETURNING id`,
      [row.college_id, row.email, row.password_hash, row.full_name, phone]
    );
    const userId = u.rows[0].id as string;
    await c.query(
      `INSERT INTO students(user_id, college_id, roll_number, course, year_of_study)
       VALUES ($1,$2,$3,$4,$5)`,
      [userId, row.college_id, row.roll_number, row.course, row.year_of_study]
    );
    await logAudit({ collegeId: row.college_id, actorId: userId, action: "auth.register", entityType: "user", entityId: userId, ip: req.ip }, c);
    await c.query("DELETE FROM pending_student_registrations WHERE phone = $1", [phone]);
    return { userId };
  });

  if ("error" in result && typeof result.error === "string") throw new HttpError(400, result.error);
  await notify({
    userId: result.userId,
    type: "auth.registered",
    title: "Welcome to MyTurn!",
    message: "Your MyTurn student account has been successfully created. You can now log in and book queue tokens at your college.",
  });
  res.status(201).json({ token: signToken({ id: result.userId, role: "student" }), user: await getProfile(result.userId) });
});

export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body as LoginInput;
  const { rows } = await pool.query(
    "SELECT id, password_hash, is_active, college_id, role FROM users WHERE email = $1",
    [email]
  );
  const u = rows[0];
  const ok = await bcrypt.compare(password, u?.password_hash ?? DUMMY_HASH);
  if (!u || !ok) throw new HttpError(401, "Incorrect email or password");
  if (!u.is_active) throw new HttpError(403, "This account has been disabled. Contact your college administrator.");

  await logAudit({ collegeId: u.college_id, actorId: u.id, action: "auth.login", entityType: "user", entityId: u.id, ip: req.ip });
  res.json({ token: signToken({ id: u.id, role: u.role }), user: await getProfile(u.id) });
});

export const me = asyncHandler(async (req, res) => {
  const user = await getProfile(req.user!.id);
  if (!user) throw new HttpError(404, "User not found");
  res.json({ user });
});

export const updateMe = asyncHandler(async (req, res) => {
  const b = req.body as UpdateProfileInput;
  const { id, role, collegeId } = req.user!;

  await withTransaction(async (c) => {
    await c.query(
      `UPDATE users
          SET full_name = COALESCE($2, full_name),
              phone = CASE WHEN $3::boolean THEN $4 ELSE phone END,
              updated_at = now()
        WHERE id = $1`,
      [id, b.fullName ?? null, b.phone !== undefined, b.phone || null]
    );
    if (role === "student" && (b.course !== undefined || b.yearOfStudy !== undefined)) {
      await c.query(
        `UPDATE students
            SET course = CASE WHEN $2::boolean THEN $3 ELSE course END,
                year_of_study = CASE WHEN $4::boolean THEN $5::int ELSE year_of_study END
          WHERE user_id = $1`,
        [id, b.course !== undefined, b.course || null, b.yearOfStudy !== undefined, b.yearOfStudy ?? null]
      );
    }
    await logAudit({ collegeId, actorId: id, action: "profile.update", entityType: "user", entityId: id, ip: req.ip }, c);
  });

  res.json({ user: await getProfile(id) });
});

export const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body as ChangePasswordInput;
  const { id, collegeId } = req.user!;
  const { rows } = await pool.query("SELECT password_hash FROM users WHERE id = $1", [id]);
  const ok = await bcrypt.compare(currentPassword, rows[0].password_hash);
  if (!ok) throw new HttpError(400, "Current password is incorrect", { currentPassword: "Current password is incorrect" });

  const hash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
  await pool.query("UPDATE users SET password_hash = $2, updated_at = now() WHERE id = $1", [id, hash]);
  await logAudit({ collegeId, actorId: id, action: "auth.password_change", entityType: "user", entityId: id, ip: req.ip });
  res.json({ message: "Password updated" });
});



