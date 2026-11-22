import { z } from "zod";

export const bookSchema = z.object({
  departmentId: z.string().uuid("Select a department"),
  counterId: z.string().uuid("Select an open counter"),
});

export const cancelSchema = z.object({
  reason: z.string().trim().max(200, "Use at most 200 characters").optional(),
});

export type BookInput = z.infer<typeof bookSchema>;
export type CancelInput = z.infer<typeof cancelSchema>;