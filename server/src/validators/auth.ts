import { z } from "zod";

const phone = z.string().trim().regex(/^[0-9+\-\s]{7,15}$/, "Enter a valid phone number");

const password = z
  .string()
  .min(8, "Use at least 8 characters")
  .max(72, "Use at most 72 characters")
  .regex(/[A-Za-z]/, "Include at least one letter")
  .regex(/[0-9]/, "Include at least one number");

export const registerSchema = z.object({
  collegeId: z.string().uuid("Select your college"),
  fullName: z.string().trim().min(2, "Enter your full name").max(100),
  email: z.string().trim().toLowerCase().email("Enter a valid email address").max(254),
  password,
  phone: phone.or(z.literal("")).optional(),
  rollNumber: z.string().trim().min(1, "Enter your roll number").max(30),
  course: z.string().trim().max(80).optional(),
  yearOfStudy: z.number().int().min(1).max(8).optional(),
});

export const registrationOtpRequestSchema = registerSchema.extend({
  phone,
});

export const registrationOtpVerifySchema = z.object({
  phone,
  otp: z.string().regex(/^\d{6}$/, "Enter the 6-digit verification code"),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address"),
  password: z.string().min(1, "Enter your password").max(72),
});

export const updateProfileSchema = z
  .object({
    fullName: z.string().trim().min(2, "Enter your full name").max(100).optional(),
    phone: phone.or(z.literal("")).optional(),
    course: z.string().trim().max(80).optional(),
    yearOfStudy: z.number().int().min(1).max(8).nullable().optional(),
  })
  .refine((o) => Object.keys(o).length > 0, { message: "Nothing to update" });

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Enter your current password"),
  newPassword: password,
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type RegistrationOtpRequestInput = z.infer<typeof registrationOtpRequestSchema>;
export type RegistrationOtpVerifyInput = z.infer<typeof registrationOtpVerifySchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
