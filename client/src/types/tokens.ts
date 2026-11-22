export type TokenStatus = "waiting" | "called" | "verified" | "serving" | "completed" | "skipped" | "cancelled" | "no_show";

export interface TokenSummary {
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
  cancelledAt: string | null;
  cancelReason: string | null;
  department: { id: string; name: string; code: string };
  counterName: string | null;
  position: number | null;
  estimatedWaitMinutes: number | null;
  nowServing: string | null;
}

export interface TokenDetail extends TokenSummary {
  tokenCode?: string;
  qrDataUrl: string | null;
  history: { fromStatus: TokenStatus | null; toStatus: TokenStatus; note: string | null; createdAt: string }[];
}

export interface MyTokens {
  active: TokenSummary[];
  history: TokenSummary[];
}