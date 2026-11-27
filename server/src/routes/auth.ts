import { Router } from "express";
import rateLimit from "express-rate-limit";
import { changePassword, login, me, requestRegistrationOtp, updateMe, verifyRegistrationOtp } from "../controllers/authController";
import { requireAuth } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { changePasswordSchema, loginSchema, registrationOtpRequestSchema, registrationOtpVerifySchema, updateProfileSchema } from "../validators/auth";

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many attempts. Please try again in a few minutes." },
});

const router = Router();
const registrationOtpLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many verification requests. Please try again later." },
});
router.post("/register/request-otp", registrationOtpLimiter, validate(registrationOtpRequestSchema), requestRegistrationOtp);
router.post("/register/verify-otp", limiter, validate(registrationOtpVerifySchema), verifyRegistrationOtp);
router.post("/login", limiter, validate(loginSchema), login);
router.get("/me", requireAuth, me);
router.patch("/me", requireAuth, validate(updateProfileSchema), updateMe);
router.post("/me/password", requireAuth, validate(changePasswordSchema), changePassword);

export default router;
