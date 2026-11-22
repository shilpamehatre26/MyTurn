import { ApiError } from "../api/client";

export function errorInfo(e: unknown): { message: string; fields: Record<string, string> } {
  if (e instanceof ApiError) return { message: e.message, fields: e.fieldErrors ?? {} };
  return { message: "Something went wrong. Please try again.", fields: {} };
}

/** Most specific single message, for inline row actions. */
export function firstError(e: unknown): string {
  const i = errorInfo(e);
  return Object.values(i.fields)[0] ?? i.message;
}