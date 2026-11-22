import { z } from "zod";

const nonEmpty = (o: object) => Object.keys(o).length > 0;
const name = (max: number) => z.string().trim().min(2, "Enter at least 2 characters").max(max, `Use at most ${max} characters`);
const code = z.string().trim().toUpperCase().regex(/^[A-Z0-9-]{2,10}$/, "Use 2 to 10 letters, numbers or hyphens");
const minutes = z.number().int("Use a whole number").min(1, "Minimum 1 minute").max(120, "Maximum 120 minutes");
const optText = (max: number) => z.string().trim().max(max, `Use at most ${max} characters`).optional();
const email = z.string().trim().toLowerCase().email("Enter a valid email address").or(z.literal(""));
const status = z.enum(["open", "closed", "on_break"]);

export const collegeCreateSchema = z.object({
  name: name(120), code, address: optText(200), contactEmail: email.optional(),
});
export const collegeUpdateSchema = z
  .object({ name: name(120).optional(), address: optText(200), contactEmail: email.optional() })
  .refine(nonEmpty, { message: "Nothing to update" });

export const departmentCreateSchema = z.object({
  name: name(80), code, description: optText(300), avgServiceMinutes: minutes.optional(),
});
export const departmentUpdateSchema = z
  .object({
    name: name(80).optional(), code: code.optional(), description: optText(300),
    avgServiceMinutes: minutes.optional(), isActive: z.boolean().optional(),
  })
  .refine(nonEmpty, { message: "Nothing to update" });

export const counterCreateSchema = z.object({
  departmentId: z.string().uuid("Select a department"),
  name: z.string().trim().min(1, "Enter a counter name").max(40, "Use at most 40 characters"),
  status: status.optional(),
});
export const counterUpdateSchema = z.object({
  name: z.string().trim().min(1, "Enter a counter name").max(40, "Use at most 40 characters"),
});
export const counterStatusSchema = z.object({ status });

export const staffCreateSchema = z.object({
  fullName: name(100),
  email: z.string().trim().toLowerCase().email("Enter a valid email address"),
  employeeCode: code,
  password: z.string().min(8, "Password must contain at least 8 characters").max(72, "Password is too long"),
  departmentId: z.string().uuid("Select a department"),
  counterId: z.string().uuid().nullable().optional(),
});
export const staffAssignmentSchema = z.object({
  departmentId: z.string().uuid().nullable(),
  counterId: z.string().uuid().nullable(),
});

export type CollegeCreateInput = z.infer<typeof collegeCreateSchema>;
export type CollegeUpdateInput = z.infer<typeof collegeUpdateSchema>;
export type DepartmentCreateInput = z.infer<typeof departmentCreateSchema>;
export type DepartmentUpdateInput = z.infer<typeof departmentUpdateSchema>;
export type CounterCreateInput = z.infer<typeof counterCreateSchema>;
export type CounterUpdateInput = z.infer<typeof counterUpdateSchema>;
export type CounterStatusInput = z.infer<typeof counterStatusSchema>;
export type StaffAssignmentInput = z.infer<typeof staffAssignmentSchema>;
export type StaffCreateInput = z.infer<typeof staffCreateSchema>;
