export type Role = "student" | "staff" | "admin";

export interface User {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  role: Role;
  collegeId: string | null;
  collegeName: string | null;
  student: { rollNumber: string; course: string | null; yearOfStudy: number | null } | null;
  staff: {
    employeeCode: string;
    departmentId: string | null;
    departmentName: string | null;
    counterId: string | null;
    counterName: string | null;
  } | null;
}

export interface College {
  id: string;
  name: string;
  code: string;
}

export interface RegisterPayload {
  collegeId: string;
  fullName: string;
  email: string;
  password: string;
  rollNumber: string;
  phone?: string;
  course?: string;
  yearOfStudy?: number;
}