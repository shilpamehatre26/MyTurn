export function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString(undefined, {
    day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit",
  });
}

export function waitText(minutes: number | null): string {
  if (minutes === null) return "-";
  if (minutes === 0) return "Next";
  return `~${minutes} min`;
}