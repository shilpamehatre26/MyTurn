import "../styles/live.css";

export function LiveBadge({ live }: { live: boolean }) {
  return (
    <span className={`live-badge ${live ? "on" : "off"}`} role="status">
      <span className="live-dot" aria-hidden /> {live ? "LIVE" : "OFFLINE"}
    </span>
  );
}