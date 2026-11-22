import { tokenStore } from "./client";

export type LiveEvent =
  | { type: "queue"; departmentId: string | null }
  | { type: "notification" }
  | { type: "status"; connected: boolean; reconnected: boolean };

type Listener = (e: LiveEvent) => void;

// One shared connection per browser tab, opened on the first subscriber and closed after the last.
const listeners = new Set<Listener>();
let controller: AbortController | null = null;
let closeTimer: number | undefined;
let connected = false;
let everConnected = false;

function emit(e: LiveEvent) {
  listeners.forEach((l) => l(e));
}

function setConnected(value: boolean, reconnected = false) {
  connected = value;
  emit({ type: "status", connected: value, reconnected });
}

function handleBlock(block: string) {
  let event = "message";
  let data = "";
  for (const line of block.split("\n")) {
    if (line.startsWith("event:")) event = line.slice(6).trim();
    else if (line.startsWith("data:")) data += line.slice(5).trim();
  }
  if (event === "notification") {
    emit({ type: "notification" });
    return;
  }
  if (event === "queue") {
    try {
      emit({ type: "queue", departmentId: JSON.parse(data).departmentId ?? null });
    } catch {
      /* ignore malformed event */
    }
  }
}

async function run(signal: AbortSignal) {
  let delay = 1000;
  while (!signal.aborted) {
    try {
      const res = await fetch("/api/v1/queue/stream", {
        headers: { Authorization: `Bearer ${tokenStore.get() ?? ""}`, Accept: "text/event-stream" },
        signal,
      });
      if (res.status === 401 || res.status === 403) return; // signed out: stop quietly
      if (!res.ok || !res.body) throw new Error(`stream ${res.status}`);

      setConnected(true, everConnected);
      everConnected = true;
      delay = 1000;

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        let idx: number;
        while ((idx = buffer.indexOf("\n\n")) !== -1) {
          handleBlock(buffer.slice(0, idx));
          buffer = buffer.slice(idx + 2);
        }
      }
    } catch {
      /* fall through to reconnect */
    }
    if (signal.aborted) return;
    if (connected) setConnected(false);
    await new Promise((r) => setTimeout(r, delay));
    delay = Math.min(delay * 2, 15000);
  }
}

export function subscribeQueue(listener: Listener): () => void {
  window.clearTimeout(closeTimer);
  listeners.add(listener);
  listener({ type: "status", connected, reconnected: false });
  if (!controller) {
    controller = new AbortController();
    void run(controller.signal);
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      // Small delay avoids closing and reopening while pages swap during navigation.
      closeTimer = window.setTimeout(stopQueueStream, 1000);
    }
  };
}

export function stopQueueStream() {
  controller?.abort();
  controller = null;
  connected = false;
  everConnected = false;
}