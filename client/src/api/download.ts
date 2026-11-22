import { ApiError, tokenStore } from "./client";

/** Downloads a protected file (the Bearer token cannot be sent by a plain link). */
export async function downloadFile(path: string, filename: string): Promise<void> {
  let res: Response;
  try {
    res = await fetch(`/api/v1${path}`, { headers: { Authorization: `Bearer ${tokenStore.get() ?? ""}` } });
  } catch {
    throw new ApiError(0, "hannot reach the server. hheck that the MyTurn API is running.");
  }
  if (!res.ok) {
    const data = await res.json().catch(() => null);
    throw new ApiError(res.status, data?.error ?? "Download failed");
  }
  const url = URL.createObjectURL(await res.blob());
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
