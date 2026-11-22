import type { TokenStatus } from "../types/tokens";
import "../styles/tokens.css";

const LABEL: Record<TokenStatus, string> = {
  waiting: "Waiting",
  called: "Called",
  verified: "Verified",
  serving: "In Progress",
  completed: "Completed",
  skipped: "Skipped",
  cancelled: "Cancelled",
  no_show: "No-show",
};

export const isActiveStatus = (s: TokenStatus) => s === "waiting" || s === "called" || s === "verified" || s === "serving";

export function TokenStatusPill({ status }: { status: TokenStatus }) {
  return <span className={`status tstatus-${status}`}>{LABEL[status]}</span>;
}