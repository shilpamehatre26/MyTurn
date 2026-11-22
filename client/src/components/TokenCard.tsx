import { Link } from "react-router-dom";
import type { TokenSummary } from "../types/tokens";
import { waitText } from "../utils/format";
import { TokenStatusPill } from "./TokenStatus";

export function TokenCard({ t }: { t: TokenSummary }) {
  return (
    <Link to={`/student/tokens/${t.id}`} className="token-card-link" aria-label={`Token ${t.label}, ${t.department.name}`}>
      <div>
        <div className="tlabel">{t.label}</div>
        <div className="muted small">{t.department.name}</div>
      </div>
      <div className="token-card-meta">
        {t.position !== null && (
          <>
            <div className="fact-inline"><b>#{t.position}</b><span>Position</span></div>
            <div className="fact-inline"><b>{t.status === "called" ? "Now" : waitText(t.estimatedWaitMinutes)}</b><span>Est. wait</span></div>
          </>
        )}
        <TokenStatusPill status={t.status} />
      </div>
    </Link>
  );
}