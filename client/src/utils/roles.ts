import type { Role } from "../types";

export const homePath = (role: Role): string =>
  role === "admin" ? "/admin" : role === "staff" ? "/staff" : "/student";