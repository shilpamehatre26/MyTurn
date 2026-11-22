import { NextFunction, Request, Response } from "express";
import { ZodType } from "zod";
import { HttpError } from "../utils/httpError";

export const validate =
  (schema: ZodType) =>
  (req: Request, _res: Response, next: NextFunction) => {
    const result = schema.safeParse(req.body ?? {});
    if (!result.success) {
      const fieldErrors: Record<string, string> = {};
      for (const issue of result.error.issues) {
        const key = issue.path.join(".") || "form";
        if (!fieldErrors[key]) fieldErrors[key] = issue.message;
      }
      return next(new HttpError(400, "Please check the highlighted fields", fieldErrors));
    }
    req.body = result.data;
    next();
  };