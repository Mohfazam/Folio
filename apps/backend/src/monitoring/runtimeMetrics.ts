import type { NextFunction, Request, Response } from "express";
import { and, eq, gte, sql } from "drizzle-orm";
import { serviceErrors } from "@repo/db";
import { db } from "../config/db.js";

const startedAt = Date.now();
let totalRequests = 0;
let error5xxCount = 0;
let totalLatencyMs = 0;
const recentRequestTimestamps: number[] = [];
let lastCpuUsage = process.cpuUsage();
let lastCpuSampleTime = Date.now();

function pruneRecentRequests(now: number) {
  const cutoff = now - 5 * 60 * 1000;
  while (recentRequestTimestamps.length > 0 && recentRequestTimestamps[0]! < cutoff) {
    recentRequestTimestamps.shift();
  }
}

export function runtimeMetricsMiddleware(req: Request, res: Response, next: NextFunction) {
  const start = performance.now();
  totalRequests++;
  const now = Date.now();
  recentRequestTimestamps.push(now);
  pruneRecentRequests(now);

  res.on("finish", () => {
    totalLatencyMs += performance.now() - start;
    if (res.statusCode >= 500) {
      error5xxCount++;
      if (!req.originalUrl.startsWith("/api/internal/telemetry")) {
        void reportServiceError({
          service: "backend",
          severity: "error",
          category: "runtime",
          fingerprint: `http-5xx:${req.method}:${req.route?.path || req.path}`,
          message: `HTTP ${res.statusCode} on ${req.method} ${req.originalUrl}`,
          details: { statusCode: res.statusCode, method: req.method, path: req.originalUrl },
        });
      }
    }
  });

  next();
}

export function getBackendRuntimeSnapshot() {
  const now = Date.now();
  pruneRecentRequests(now);

  const mem = process.memoryUsage();
  const elapsedMs = Math.max(1, now - lastCpuSampleTime);
  const cpuDelta = process.cpuUsage(lastCpuUsage);
  lastCpuUsage = process.cpuUsage();
  lastCpuSampleTime = now;
  const cpuPercent = Number((((cpuDelta.user + cpuDelta.system) / 1000 / elapsedMs) * 100).toFixed(1));

  return {
    service: "backend",
    status: "ok" as const,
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

export interface ReportServiceErrorInput {
  service: string;
  severity?: "warning" | "error" | "critical";
  category?: "provider" | "webhook" | "database" | "runtime" | "queue";
  fingerprint: string;
  message: string;
  details?: Record<string, unknown>;
}

/**
 * Persists or deduplicates a service fault in `service_errors`.
 * Unresolved errors with the same service+fingerprint within 24 hours increment `occurrenceCount`.
 */
export async function reportServiceError(input: ReportServiceErrorInput): Promise<void> {
  try {
    const now = new Date();
    const windowStart = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const [existing] = await db
      .select({ id: serviceErrors.id })
      .from(serviceErrors)
      .where(
        and(
          eq(serviceErrors.service, input.service),
          eq(serviceErrors.fingerprint, input.fingerprint),
          eq(serviceErrors.resolved, false),
          gte(serviceErrors.lastSeenAt, windowStart)
        )
      )
      .limit(1);

    if (existing) {
      await db
        .update(serviceErrors)
        .set({
          occurrenceCount: sql`${serviceErrors.occurrenceCount} + 1`,
          message: input.message,
          severity: input.severity ?? "error",
          details: input.details ?? {},
          lastSeenAt: now,
        })
        .where(eq(serviceErrors.id, existing.id));
      return;
    }

    await db.insert(serviceErrors).values({
      service: input.service,
      severity: input.severity ?? "error",
      category: input.category ?? "runtime",
      fingerprint: input.fingerprint,
      message: input.message,
      details: input.details ?? {},
      firstSeenAt: now,
      lastSeenAt: now,
    });
  } catch (err) {
    console.warn("[telemetry] Failed to persist service error:", err instanceof Error ? err.message : err);
  }
}
