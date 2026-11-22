export type CounterStatus = "open" | "closed" | "on_break";

export interface CollegeDetail {
  id: string;
  name: string;
  code: string;
  address: string | null;
  contactEmail: string | null;
  isActive: boolean;
}

export interface Department {
  id: string;
  name: string;
  code: string;
  description: string | null;
  avgServiceMinutes: number;
  isActive: boolean;
  counters: { total: number; open: number; onBreak: number };
  waiting: number;
  nowServing: string | null;
  estimatedWaitMinutes: number | null;
}

export interface Counter {
  id: string;
  departmentId: string;
  counterNumber: number;
  counterCode: string | null;
  name: string;
  status: CounterStatus;
  staffNames: string[];
}

export interface StaffMember {
  userId: string;
  fullName: string;
  email: string;
  isActive: boolean;
  employeeCode: string;
  departmentId: string | null;
  departmentName: string | null;
  counterId: string | null;
  counterName: string | null;
}