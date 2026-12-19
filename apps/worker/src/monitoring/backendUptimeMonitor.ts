import { env } from "../config/env.js";
import {
  isTelemetryStorageConfigured,
  persistBackendUptimeCheck,
  pruneBackendUptimeChecks,
  reportWorkerFault,
  resolveBackendProbeFault,
} from "./telemetryStorage.js";

const PROBE_INTERVAL_MS = 45 * 60 * 1000;
const PROBE_TIMEOUT_MS = 8_000;
const RETENTION_CLEANUP_INTERVAL_MS = 24 * 60 * 60 * 1000;

export function startBackendUptimeMonitor(): NodeJS.Timeout | null {
  if (!isTelemetryStorageConfigured()) {
    console.warn("[uptime-monitor] DATABASE_URL is not configured; historical availability is disabled.");
    return null;
  }

  let probeRunning = false;
  let lastCleanupAt = 0;

  const checkBackend = async (): Promise<void> => {
    if (probeRunning) return;
    probeRunning = true;

    const startedAt = Date.now();
    let healthy = false;
    let statusCode: number | null = null;
    let errorMessage: string | null = null;

    try {
      const response = await fetch(`${env.backendUrl}/health/ready`, {
        cache: "no-store",
        signal: AbortSignal.timeout(PROBE_TIMEOUT_MS),
      });
      statusCode = response.status;
      const payload = (await response.json().catch(() => null)) as { status?: string } | null;
      healthy = response.ok && payload?.status === "ready";
      if (!healthy) {
        errorMessage = payload?.status
          ? `Readiness probe returned HTTP ${response.status} (${payload.status})`
          : `Readiness probe returned HTTP ${response.status}`;
      }
    } catch (error) {
      errorMessage = error instanceof Error ? error.message : String(error);
    }

    try {
      await persistBackendUptimeCheck({
        checkedAt: new Date(),
        healthy,
        latencyMs: Date.now() - startedAt,
        statusCode,
        error: errorMessage?.slice(0, 1000) ?? null,
      });

      if (healthy) {
        await resolveBackendProbeFault();
      } else {
        await reportWorkerFault({
          service: "backend",
          severity: "critical",
          category: "runtime",
          fingerprint: "backend-readiness-probe",
          message: `Backend readiness probe failed: ${errorMessage ?? "Backend is not ready"}`,
          details: { statusCode, latencyMs: Date.now() - startedAt },
        });
      }

      if (Date.now() - lastCleanupAt >= RETENTION_CLEANUP_INTERVAL_MS) {
        await pruneBackendUptimeChecks();
        lastCleanupAt = Date.now();
      }
    } catch (error) {
      console.error(
        "[uptime-monitor] Failed to store backend probe result:",
        error instanceof Error ? error.message : String(error),
      );
    } finally {
      probeRunning = false;
    }
  };

  void checkBackend();
  const timer = setInterval(() => void checkBackend(), PROBE_INTERVAL_MS);
  timer.unref();
  return timer;
}
