import { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { env } from "../config/env";
import { pool } from "../db/pool";
import { HttpError } from "../utils/httpError";

export type Role = "student" | "staff" | "admin";

export interface AuthUser {
  id: string;
  role: Role;
  collegeId: string | null;
  email: string;
  fullName: string;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

/** Verifies the Bearer token AND re-checks the user in the database on every request. */
export async function requireAuth(req: Request, _res: Response, next: NextFunction) {
  try {
    const header = req.headers.authorization;
    if (!header || !header.startsWith("Bearer ")) throw new HttpError(401, "Authentication required");
    let payload: jwt.JwtPayload;
    try {
      payload = jwt.verify(header.slice(7), env.JWT_SECRET) as jwt.JwtPayload;
    } catch {
      throw new HttpError(401, "Your session has expired. Please sign in again.");
    }
    const { rows } = await pool.query(
      "SELECT id, role, college_id, email, full_name, is_active FROM users WHERE id = $1",
      [payload.sub]
    );
    const u = rows[0];
    if (!u || !u.is_active) throw new HttpError(401, "Account not found or disabled");
    req.user = { id: u.id, role: u.role, collegeId: u.college_id, email: u.email, fullName: u.full_name };
    next();
  } catch (e) {
    next(e);
  }
}

export const requireRole =
  (...roles: Role[]) =>
  (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) return next(new HttpError(401, "Authentication required"));
    if (!roles.includes(req.user.role)) return next(new HttpError(403, "You do not have permission to do this"));
    next();
  };