export function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
}

export function minutesText(v: number | null): string {
  return v === null ? "-" : `${v} min`;
}