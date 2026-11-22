import { z } from "zod";

export const verifySchema = z.object({
  payload: z.string().trim().min(4, "Scan or type a code").max(200, "That code is too long"),
});