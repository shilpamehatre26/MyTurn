import { z } from "zod";

export const feedbackSchema = z.object({
  tokenId: z.string().uuid("Invalid token"),
  rating: z.number().int("Choose a rating").min(1, "Choose a rating").max(5, "Choose a rating"),
  comment: z.string().trim().max(500, "Use at most 500 characters").optional(),
});

export type FeedbackInput = z.infer<typeof feedbackSchema>;