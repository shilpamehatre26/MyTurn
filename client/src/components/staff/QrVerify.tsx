import { useCallback, useState } from "react";
import type { FormEvent } from "react";
import { api } from "../../api/client";
import { useAuth } from "../../context/AuthContext";
import type { QueueToken } from "../../types/queue";
import { firstError } from "../../utils/errors";
import { TokenStatusPill } from "../TokenStatus";
import { Alert, Spinner } from "../ui";
import { QrScanner } from "./QrScanner";
import { TokenActions } from "./TokenActions";
import "../../styles/notifications.css";

type Result = "valid" | "not_active" | "expired" | "wrong_department" | "invalid";

interface VerifyResponse {
  result: Result;
  message: string;
  token: QueueToken | null;
  summary: { label: string; departmentName: string; status: string } | null;
}

interface Props {
  onChanged: () => void;
  onMessage: (kind: "ok" | "error", text: string) => void;
  departmentId?: string;

}

export function QrVerify({ onChanged, onMessage, departmentId }: Props) {
  const { user } = useAuth();
  const activeDepartmentId = departmentId || user?.staff?.departmentId || "";
const [scanning, setScanning] = useState(false);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [res, setRes] = useState<VerifyResponse | null>(null);

  const verify = useCallback(async (payload: string) => {
    if (!activeDepartmentId) {
      setError("Please select a department first.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      setRes(await api<VerifyResponse>("/queue/verify", { method: "POST", body: { payload, departmentId: activeDepartmentId } }));
    } catch (e) {
      setRes(null);
      setError(firstError(e));
    } finally {
      setBusy(false);
    }
  }, [activeDepartmentId]);

  const onScan = useCallback((text: string) => {
    setScanning(false);
    setCode(text);
    void verify(text);
  }, [verify]);

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (code.trim()) void verify(code.trim());
  }

  const tone = res ? (res.result === "valid" ? "verify-valid" : res.result === "invalid" || res.result === "wrong_department" ? "verify-bad" : "verify-warn") : "";

  return (
    <section className="panel">
      <div className="toolbar" style={{ marginBottom: 12 }}>
        <h2 className="panel-title" style={{ margin: 0 }}>Verify QR</h2>
        <button className="btn btn-ghost btn-sm" onClick={() => setScanning((s) => !s)}>{scanning ? "Stop camera" : "Scan with camera"}</button>
      </div>

      {scanning && <div style={{ marginBottom: 12 }}><QrScanner onScan={onScan} /></div>}

      <form className="inline-form" onSubmit={submit}>
        <input className="input" aria-label="QR text or manual code" placeholder="Scanner input or 10-character code"
          value={code} onChange={(e) => setCode(e.target.value)} />
        <button className="btn btn-primary btn-sm" disabled={busy || code.trim().length < 4}>
          {busy && <Spinner label="Verifying" />} Verify
        </button>
      </form>

      {error && <div style={{ marginTop: 12 }}><Alert>{error}</Alert></div>}

      {res && (
        <div className={`verify-result ${tone}`} role="status">
          <strong>{res.message}</strong>
          {res.token ? (
            <>
              <div>
                <strong>{res.token.label}</strong> - {res.token.studentName} ({res.token.rollNumber}) <TokenStatusPill status={res.token.status} />
              </div>
              {res.result === "valid" && (
                <TokenActions
                  token={res.token}
                  departmentId={activeDepartmentId}
                  onDone={(m, nextStatus) => {
                    setRes((current) => {
                      if (!current?.token) return current;

                      const guessedStatus =
                        current.token.status === "verified" ? "serving" :
                        current.token.status === "serving" ? "completed" :
                        current.token.status;

                      return {
                        ...current,
                        message: m,
                        token: { ...current.token, status: nextStatus ?? guessedStatus },
                      };
                    });
                    onMessage("ok", m);
                    onChanged();
                  }}
                  onError={(m) => onMessage("error", m)}
                />
              )}
            </>
          ) : res.summary ? (
            <div className="small">{res.summary.label} - {res.summary.departmentName}</div>
          ) : null}
        </div>
      )}
    </section>
  );
}

