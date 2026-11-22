import type { CounterStatus } from "./catalog";
import type { TokenStatus } from "./tokens";

export interface QueueToken {
  id: string;
  label: string;
  number: number;
  status: TokenStatus;
  priority: "normal" | "priority";
  queueDate: string;
  bookedAt: string;
  calledAt: string | null;
  startedAt: string | null;
  completedAt: string | null;
  counterId: string | null;
  counterName: string | null;
  studentName: string;
  rollNumber: string;
}

export interface CounterLive {
  id: string;
  name: string;
  status: CounterStatus;
  current: QueueToken | null;
}

export interface QueueStats {
  waiting: number;
  called: number;
  verified: number;
  serving: number;
  completed: number;
  skipped: number;
  noShow: number;
  cancelled: number;
  avgServiceMinutes: number | null;
  avgWaitMinutes: number | null;
}

export interface ActivityItem {
  id: string;
  label: string;
  toStatus: TokenStatus;
  note: string | null;
  actor: string | null;
  createdAt: string;
}

export interface Overview {
  department: { id: string; name: string; code: string; avgServiceMinutes: number };
  counters: CounterLive[];
  myCounterId: string | null;
  waiting: QueueToken[];
  stats: QueueStats;
  recent: ActivityItem[];
}