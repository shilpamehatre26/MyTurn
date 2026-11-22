import { z } from "zod";

export const reasonOptionalSchema = z.object({
  reason: z.string().trim().max(200, "Use at most 200 characters").optional(),
});

export const reasonRequiredSchema = z.object({
  reason: z.string().trim().min(3, "Enter a reason (at least 3 characters)").max(200, "Use at most 200 characters"),
});

export const prioritySchema = z.object({
  priority: z.enum(["normal", "priority"]),
});