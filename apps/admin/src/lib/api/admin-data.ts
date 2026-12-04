type ApiEnvelope = {
  ok?: boolean;
  error?: string;
};

export async function fetchAdminData<T>(path: string): Promise<T> {
  const response = await fetch(path, { method: "GET", cache: "no-store" });
  const payload: unknown = await response.json().catch(() => null);

  if (!response.ok || typeof payload !== "object" || payload === null) {
    const error = (payload as ApiEnvelope | null)?.error;
    throw new Error(error || `Admin request failed (HTTP ${response.status}).`);
  }

  const envelope = payload as ApiEnvelope;
  if (envelope.ok !== true) {
    throw new Error(envelope.error || "Admin request failed.");
  }

  return payload as T;
}
