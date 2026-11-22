import jwt from "jsonwebtoken";
import { env } from "../config/env";

export function signToken(user: { id: string; role: string }): string {
  return jwt.sign({ role: user.role }, env.JWT_SECRET, {
    subject: user.id,
    expiresIn: 60 * 60 * 24 * 7, // 7 days
  });
}