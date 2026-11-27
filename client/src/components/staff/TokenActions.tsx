import { useState } from "react";
import { api } from "../../api/client";
import { useAuth } from "../../context/AuthContext";
import type { QueueToken } from "../../types/queue";
import { firstError } from "../../utils/errors";

interface Props {
  token: Pick<QueueToken, "id" | "label" | "status" | "priority">;
  onDone: (message: string, nextStatus?: QueueToken["status"]) => void;
  onError: (message: string) => void;
  departmentId?: string;
}

export function TokenActions({ token, onDone, onError, departmentId }: Props) {
  const { user } = useAuth();
  const activeDepartmentId = departmentId ?? user?.staff?.departmentId ?? "";
  const [busy, setBusy] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [reason, setReason] = useState("");

  async function run(key: string, path: string, body: Record<string, unknown>, okText: string) {
    if (!activeDepartmentId) {
      onError("Please select a department first.");
      return;
    }

    setBusy(key);
    try {
      const url = `/queue/tokens/${token.id}/${path}?departmentId=${encodeURIComponent(activeDepartmentId)}`;
      const result = await api<{ token: QueueToken }>(url, { method: "POST", body });
      setCancelling(false);
      setReason("");
      onDone(okText, result.token.status);
    } catch (e) {
      onError(firstError(e));
    } finally {
      setBusy(null);
    }
  }

  const s = token.status;
  const off = busy !== null;

  if (cancelling) {
    return (
      <form
        className="inline-form"
        onSubmit={(e) => { e.preventDefault(); run("cancel", "cancel", { reason }, `${token.label} cancelled.`); }}
      >
        <input className="input" aria-label={`Reason for cancelling ${token.label}`} placeholder="Reason (required)"
          value={reason} onChange={(e) => setReason(e.target.value)} autoFocus />
        <button className="btn btn-danger btn-sm" disabled={off || !reason.trim()}>Confirm cancel</button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setCancelling(false)}>Back</button>
      </form>
    );
  }

  return (
    <div className="actions-compact">
      {(s === "called" || s === "verified") && (
        <>
          <button className="btn btn-ghost btn-sm" disabled={off} onClick={() => run("recall", "recall", {}, `${token.label} recalled.`)}>Recall</button>
          <button className="btn btn-ghost btn-sm" disabled={off} onClick={() => run("noshow", "no-show", {}, `${token.label} marked as no-show.`)}>No-show</button>
        </>
      )}
      {s === "verified" && (
        <button className="btn btn-primary btn-sm" disabled={off} onClick={() => run("serve", "serve", {}, `${token.label} is now In Progress.`)}>Start Service</button>
      )}
      {(s === "verified" || s === "serving") && (
        <button className="btn btn-primary btn-sm" disabled={off} onClick={() => run("complete", "complete", {}, `${token.label} completed.`)}>Complete</button>
      )}
      {s === "waiting" && (
        <button
          className="btn btn-ghost btn-sm" disabled={off}
          onClick={() => run("priority", "priority", { priority: token.priority === "priority" ? "normal" : "priority" },
            token.priority === "priority" ? `Priority removed from ${token.label}.` : `${token.label} moved up as priority.`)}
        >
          {token.priority === "priority" ? "Remove priority" : "Priority"}
        </button>
      )}
      {(s === "waiting" || s === "called" || s === "verified") && (
        <>
          <button className="btn btn-ghost btn-sm" disabled={off} onClick={() => run("skip", "skip", {}, `${token.label} skipped.`)}>Skip</button>
          <button className="btn btn-danger btn-sm" disabled={off} onClick={() => setCancelling(true)}>Cancel</button>
        </>
      )}
    </div>
  );
}

