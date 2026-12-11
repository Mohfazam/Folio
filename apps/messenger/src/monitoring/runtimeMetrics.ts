import type { NextFunction, Request, Response } from "express";
import { env } from "../config/env.js";

const startedAt = Date.now();
let totalRequests = 0;
let error5xxCount = 0;
let totalLatencyMs = 0;
const recentRequestTimestamps: number[] = [];
let lastCpuUsage = process.cpuUsage();
let lastCpuSampleTime = Date.now();

function pruneRecent(now: number) {
  const cutoff = now - 5 * 60 * 1000;
  while (recentRequestTimestamps.length > 0 && recentRequestTimestamps[0]! < cutoff) {
    recentRequestTimestamps.shift();
  }
}

export function messengerMetricsMiddleware(req: Request, res: Response, next: NextFunction) {
  const start = performance.now();
  totalRequests++;
  const now = Date.now();
  recentRequestTimestamps.push(now);
  pruneRecent(now);

  res.on("finish", () => {
    totalLatencyMs += performance.now() - start;
    if (res.statusCode >= 500) {
      error5xxCount++;
      void reportMessengerError({
        severity: "error",
        category: "runtime",
        fingerprint: `messenger-5xx:${req.method}:${req.path}`,
        message: `HTTP ${res.statusCode} on ${req.method} ${req.originalUrl}`,
        details: { statusCode: res.statusCode },
      });
    }
  });

  next();
}

export function getMessengerMetricsSnapshot() {
  const now = Date.now();
  pruneRecent(now);
  const mem = process.memoryUsage();
  const elapsedMs = Math.max(1, now - lastCpuSampleTime);
  const cpuDelta = process.cpuUsage(lastCpuUsage);
  lastCpuUsage = process.cpuUsage();
  lastCpuSampleTime = now;
  const cpuPercent = Number((((cpuDelta.user + cpuDelta.system) / 1000 / elapsedMs) * 100).toFixed(1));

  return {
    service: "messenger",
    uptimeSeconds: Math.floor((now - startedAt) / 1000),
    requests: {
      total: totalRequests,
      last5m: recentRequestTimestamps.length,
      error5xx: error5xxCount,
      avgLatencyMs: totalRequests > 0 ? Math.round(totalLatencyMs / totalRequests) : 0,
    },
    resources: {
      cpuPercent,
      heapUsedMb: Math.round(mem.heapUsed / 1024 / 1024),
      rssMb: Math.round(mem.rss / 1024 / 1024),
    },
    timestamp: new Date().toISOString(),
  };
}

export async function reportMessengerError(input: {
  severity?: "warning" | "error" | "critical";
  category?: "provider" | "webhook" | "database" | "runtime" | "queue";
  fingerprint: string;
  message: string;
  details?: Record<string, unknown>;
}): Promise<void> {
  if (!env.backendUrl || !env.backendWorkerSecret) return;
  try {
    const response = await fetch(`${env.backendUrl.replace(/\/+$/, "")}/api/internal/telemetry/error`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${env.backendWorkerSecret}`,
        "x-worker-secret": env.backendWorkerSecret,
      },
      body: JSON.stringify({
        service: "messenger",
        severity: input.severity ?? "error",
        category: input.category ?? "runtime",
        fingerprint: input.fingerprint,
        message: input.message,
        details: input.details ?? {},
      }),
      signal: AbortSignal.timeout(4000),
    });
    if (!response.ok) {
      console.warn(`[messenger-telemetry] Backend rejected fault report with HTTP ${response.status}`);
    }
  } catch (error) {
    console.warn(
      "[messenger-telemetry] Failed to deliver fault report:",
      error instanceof Error ? error.message : String(error),
    );
  }
}
