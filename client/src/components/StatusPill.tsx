import type { CounterStatus } from "../types/catalog";

const LABEL: Record<CounterStatus, string> = { open: "Open", on_break: "On break", closed: "Closed" };

export function StatusPill({ status }: { status: CounterStatus }) {
  return <span className={`status status-${status}`}>{LABEL[status]}</span>;
}