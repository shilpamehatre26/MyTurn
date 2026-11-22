import { ErrorRequestHandler } from "express";
import { HttpError } from "../utils/httpError";

const UNIQUE: Record<string, { message: string; field?: string }> = {
  users_email_key: { message: "An account with this email already exists", field: "email" },
  students_college_id_roll_number_key: { message: "This roll number is already registered for the selected college", field: "rollNumber" },
  colleges_code_key: { message: "A college with this code already exists", field: "code" },
  departments_college_id_name_key: { message: "A department with this name already exists", field: "name" },
  departments_college_id_code_key: { message: "A department with this code already exists", field: "code" },
  counters_department_id_name_key: { message: "This department already has a counter with this name", field: "name" },
  staff_employee_code_key: { message: "This employee code is already in use", field: "employeeCode" },
};

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: err.message, fieldErrors: err.details });
    return;
  }
  if (err?.code === "23505") {
    const hit = UNIQUE[err.constraint as string];
    res.status(409).json({
      error: hit?.message ?? "This record already exists",
      fieldErrors: hit?.field ? { [hit.field]: hit.message } : undefined,
    });
    return;
  }
  if (err?.code === "22P02") {
    res.status(400).json({ error: "Invalid identifier" });
    return;
  }
  if (err?.type === "entity.parse.failed") {
    res.status(400).json({ error: "Request body is not valid JSON" });
    return;
  }
  console.error(err);
  res.status(500).json({ error: "Internal server error" });
};