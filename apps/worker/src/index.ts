import { env } from "./config/env.js";
import { createWorkerServer } from "./server.js";
import { workerMetrics } from "./metrics/registry.js";
import { collectAndForwardPlivoRecordings } from "./services/plivoCollector.js";
import { triggerQueueCleanup } from "./services/queueCleaner.js";
import { startBackendUptimeMonitor } from "./monitoring/backendUptimeMonitor.js";

const app = createWorkerServer();

let isRunningTask = false;
let campaignRunning = false;
let campaignTimer: NodeJS.Timeout | null = null;
async function pollCampaign() {
  if (campaignRunning || !env.workerSecret) return;
  campaignRunning = true;
  try {
    if (env.workerSecret) {
      try {
        const response = await fetch(`${env.backendUrl}/api/worker/whatsapp/process`, { method: "POST", headers: { "x-worker-secret": env.workerSecret }, signal: AbortSignal.timeout(45000) });
        if (!response.ok) console.warn("[worker] WhatsApp campaign poll failed", response.status);
      } catch (error) { console.warn("[worker] WhatsApp campaign poll failed", error); }
    }
  } finally { campaignRunning = false; }
}
let pollTimer: NodeJS.Timeout | null = null;
let cleanupTimer: NodeJS.Timeout | null = null;
let uptimeMonitorTimer: NodeJS.Timeout | null = null;
const QUEUE_CLEANUP_INTERVAL_MS = 15 * 60 * 1000;

async function executeCycle() {
  if (isRunningTask) return;
  isRunningTask = true;
  workerMetrics.recordCycle();

  try {
    // 1. Harvest & ingest Plivo recordings on every cycle
    await collectAndForwardPlivoRecordings();
  } catch (err: unknown) {
    console.error("[worker-daemon] Unhandled error during worker cycle:", err);
  } finally {
    isRunningTask = false;
  }
}

const server = app.listen(env.port, "0.0.0.0", () => {
  console.log(`[folio-worker] 🚀 24/7 Worker Service running on port ${env.port}`);
  console.log(`[folio-worker] 📡 Connected to backend at: ${env.backendUrl}`);
  console.log(`[folio-worker] 📊 Metrics endpoint ready at: http://0.0.0.0:${env.port}/metrics`);
  console.log(`[folio-worker] ⏱️ Polling interval: ${env.pollIntervalMs}ms`);

  uptimeMonitorTimer = startBackendUptimeMonitor();

  // Run first cycle immediately
  void executeCycle();

  // Start background interval
  pollTimer = setInterval(() => {
    void executeCycle();
  }, env.pollIntervalMs);
  pollTimer.unref();

  void pollCampaign();
  campaignTimer = setInterval(() => void pollCampaign(), env.pollIntervalMs);
  campaignTimer.unref();

  void triggerQueueCleanup();
  cleanupTimer = setInterval(() => {
    void triggerQueueCleanup();
  }, QUEUE_CLEANUP_INTERVAL_MS);
  cleanupTimer.unref();
});

// Graceful shutdown
const shutdown = (signal: string) => {
  console.log(`[folio-worker] 🛑 Received ${signal}. Shutting down worker...`);
  if (campaignTimer) clearInterval(campaignTimer);
  if (pollTimer) {
    clearInterval(pollTimer);
    pollTimer = null;
  }
  if (cleanupTimer) {
    clearInterval(cleanupTimer);
    cleanupTimer = null;
  }
  if (uptimeMonitorTimer) {
    clearInterval(uptimeMonitorTimer);
    uptimeMonitorTimer = null;
  }
  server.close(() => {
    console.log("[folio-worker] Worker HTTP server closed.");
    process.exit(0);
  });

  // Force exit after 5s timeout
  setTimeout(() => process.exit(1), 5000).unref();
};

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));

process.on("unhandledRejection", (reason) => {
  console.error("[folio-worker] Unhandled Rejection:", reason);
});
