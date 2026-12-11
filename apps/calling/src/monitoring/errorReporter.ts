/**
 * Non-blocking fault reporter for Calling service.
 * Derives backend base URL from CALLBACK_URL (e.g. https://backend.../api/calls/complete)
 * and posts structured provider/runtime faults to /api/internal/telemetry/error.
 */
export async function reportCallingError(input: {
  severity?: "warning" | "error" | "critical";
  category?: "provider" | "webhook" | "database" | "runtime" | "queue";
  fingerprint: string;
  message: string;
  details?: Record<string, unknown>;
}): Promise<void> {
  const callbackUrl = process.env.CALLBACK_URL?.trim();
  const backendUrl =
    process.env.BACKEND_URL?.trim() ||
    (callbackUrl ? callbackUrl.replace(/\/api\/calls\/complete\/?$/, "") : "");
  const secret =
    process.env.BACKEND_WORKER_SECRET?.trim() ||
    process.env.WEBHOOK_SECRET?.trim() ||
    process.env.CALLING_WEBHOOK_SECRET?.trim();

  if (!backendUrl || !secret) return;

  try {
    const response = await fetch(`${backendUrl.replace(/\/+$/, "")}/api/internal/telemetry/error`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${secret}`,
        "x-webhook-secret": secret,
      },
      body: JSON.stringify({
        service: "calling",
        severity: input.severity ?? "error",
        category: input.category ?? "provider",
        fingerprint: input.fingerprint,
        message: input.message,
        details: input.details ?? {},
      }),
      signal: AbortSignal.timeout(4000),
    });
    if (!response.ok) {
      console.warn(`[calling-telemetry] Backend rejected fault report with HTTP ${response.status}`);
    }
  } catch (error) {
    console.warn(
      "[calling-telemetry] Failed to deliver fault report:",
      error instanceof Error ? error.message : String(error),
    );
  }
}
