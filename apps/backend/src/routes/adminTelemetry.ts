import type { Request, Response } from "express";
import { desc, eq, gte, sql } from "drizzle-orm";
import { callQueue, messages, serviceErrors, supportTickets } from "@repo/db";
import { db } from "../config/db.js";
import { env } from "../config/env.js";
import { getBackendRuntimeSnapshot } from "../monitoring/runtimeMetrics.js";

type ServiceRuntimeCard = {
  service: "backend" | "calling" | "messenger" | "worker";
  label: string;
  status: "ok" | "degraded" | "down";
  uptimeSeconds: number | null;
  cpuPercent: number | null;
  heapUsedMb: number | null;
  rssMb: number | null;
  requestsTotal: number | null;
  requestsLast5m: number | null;
  error5xx: number | null;
  activeWork: number | null;
  activeWorkLabel: string;
  latencyMs: number | null;
  error: string | null;
};

async function probeServiceMetrics(
  service: "calling" | "messenger" | "worker",
  label: string,
  url: string | undefined,
  headers: Record<string, string>,
  activeWorkLabel: string
): Promise<ServiceRuntimeCard> {
  if (!url) {
    return {
      service,
      label,
      status: "down",
      uptimeSeconds: null,
      cpuPercent: null,
      heapUsedMb: null,
      rssMb: null,
      requestsTotal: null,
      requestsLast5m: null,
      error5xx: null,
      activeWork: null,
      activeWorkLabel,
      latencyMs: null,
      error: "Service URL is not configured on backend",
    };
  }

  const startedAt = Date.now();
  try {
    const res = await fetch(`${url.replace(/\/+$/, "")}/metrics`, {
      method: "GET",
      headers,
      signal: AbortSignal.timeout(5000),
    });
    const latencyMs = Date.now() - startedAt;
    if (!res.ok) {
      return {
        service,
        label,
        status: "degraded",
        uptimeSeconds: null,
        cpuPercent: null,
        heapUsedMb: null,
        rssMb: null,
        requestsTotal: null,
        requestsLast5m: null,
        error5xx: null,
        activeWork: null,
        activeWorkLabel,
        latencyMs,
        error: `HTTP ${res.status}`,
      };
    }

    const data = (await res.json().catch(() => ({}))) as Record<string, any>;
    const mem = data.memory ?? {};
    const resources = data.resources ?? {};
    const requests = data.requests ?? {};

    const heapUsedMb =
      typeof resources.heapUsedMb === "number"
        ? resources.heapUsedMb
        : typeof mem.heapUsedMb === "number"
          ? mem.heapUsedMb
          : typeof mem.heapUsed === "number"
            ? Math.round(mem.heapUsed / 1024 / 1024)
            : null;
    const rssMb =
      typeof resources.rssMb === "number"
        ? resources.rssMb
        : typeof mem.rssMb === "number"
          ? mem.rssMb
          : typeof mem.rss === "number"
            ? Math.round(mem.rss / 1024 / 1024)
            : null;

    const activeWork =
      service === "calling"
        ? typeof data.calls?.active === "number"
          ? data.calls.active
          : typeof data.activeCalls === "number"
            ? data.activeCalls
            : 0
        : service === "worker"
          ? typeof data.totalCycles === "number"
            ? data.totalCycles
            : 0
          : typeof requests.last5m === "number"
            ? requests.last5m
            : 0;

    return {
      service,
      label,
      status: "ok",
      uptimeSeconds:
        typeof data.uptimeSeconds === "number"
          ? data.uptimeSeconds
          : typeof data.uptime === "number"
            ? Math.floor(data.uptime)
            : null,
      cpuPercent: typeof resources.cpuPercent === "number" ? resources.cpuPercent : null,
      heapUsedMb,
      rssMb,
      requestsTotal: typeof requests.total === "number" ? requests.total : null,
      requestsLast5m: typeof requests.last5m === "number" ? requests.last5m : null,
      error5xx: typeof requests.error5xx === "number" ? requests.error5xx : null,
      activeWork,
      activeWorkLabel,
      latencyMs,
      error: null,
    };
  } catch (err: unknown) {
    return {
      service,
      label,
      status: "down",
      uptimeSeconds: null,
      cpuPercent: null,
      heapUsedMb: null,
      rssMb: null,
      requestsTotal: null,
      requestsLast5m: null,
      error5xx: null,
      activeWork: null,
      activeWorkLabel,
      latencyMs: Date.now() - startedAt,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

/**
 * GET /api/admin/telemetry
 * Aggregates live service runtime metrics, pending queue/job counts, and service faults.
 */
export async function getAdminTelemetryRoute(req: Request, res: Response) {
  try {
    const includeResolved = req.query.includeResolved === "1" || req.query.includeResolved === "true";
    const severityFilter = typeof req.query.severity === "string" ? req.query.severity.trim() : "";
    const callingSecret = process.env.CALLING_SERVICE_SECRET?.trim() || "";
    const workerUrl = process.env.WORKER_SERVICE_URL?.trim();
    const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);

    const backendSnap = getBackendRuntimeSnapshot();

    const [callingCard, messengerCard, workerCard, queueStatsRows, smsStatsRows, ticketStatsRows, errorRows] =
      await Promise.all([
        probeServiceMetrics(
          "calling",
          "Calling Voice Engine",
          env.callingServiceUrl,
          callingSecret ? { Authorization: `Bearer ${callingSecret}` } : {},
          "Active calls"
        ),
        probeServiceMetrics(
          "messenger",
          "Messenger SMS Service",
          env.messenger.serviceUrl,
          { "x-internal-secret": env.messenger.internalSecret },
          "Requests (5m)"
        ),
        probeServiceMetrics(
          "worker",
          "Background Worker",
          workerUrl,
          {},
          "Poll cycles"
        ),
        db
          .select({
            pending: sql<number>`count(*) filter (where ${callQueue.status} = 'pending')::int`,
            inProgress: sql<number>`count(*) filter (where ${callQueue.status} = 'in_progress')::int`,
            failed: sql<number>`count(*) filter (where ${callQueue.status} = 'failed')::int`,
          })
          .from(callQueue),
        db
          .select({
            queued: sql<number>`count(*) filter (where ${messages.status} = 'queued')::int`,
            failed24h: sql<number>`count(*) filter (where ${messages.status} in ('failed', 'undelivered') and ${messages.createdAt} >= ${twentyFourHoursAgo})::int`,
          })
          .from(messages),
        db
          .select({
            open: sql<number>`count(*) filter (where ${supportTickets.status} in ('open', 'in_progress'))::int`,
          })
          .from(supportTickets),
        db
          .select()
          .from(serviceErrors)
          .where(
            includeResolved
              ? severityFilter
                ? eq(serviceErrors.severity, severityFilter)
                : undefined
              : severityFilter
                ? sql`${serviceErrors.resolved} = false and ${serviceErrors.severity} = ${severityFilter}`
                : eq(serviceErrors.resolved, false)
          )
          .orderBy(desc(serviceErrors.lastSeenAt))
          .limit(50),
      ]);

    const backendCard: ServiceRuntimeCard = {
      service: "backend",
      label: "Backend API",
      status: "ok",
      uptimeSeconds: backendSnap.uptimeSeconds,
      cpuPercent: backendSnap.resources.cpuPercent,
      heapUsedMb: backendSnap.resources.heapUsedMb,
      rssMb: backendSnap.resources.rssMb,
      requestsTotal: backendSnap.requests.total,
      requestsLast5m: backendSnap.requests.last5m,
      error5xx: backendSnap.requests.error5xx,
      activeWork: queueStatsRows[0]?.inProgress ?? 0,
      activeWorkLabel: "Calls in progress",
      latencyMs: backendSnap.requests.avgLatencyMs,
      error: null,
    };

    const services = [backendCard, callingCard, messengerCard, workerCard];

    return res.json({
      ok: true,
      checkedAt: new Date().toISOString(),
      services,
      pending: {
        queuedCalls: queueStatsRows[0]?.pending ?? 0,
        callsInProgress: queueStatsRows[0]?.inProgress ?? 0,
        failedQueueCalls: queueStatsRows[0]?.failed ?? 0,
        queuedSms: smsStatsRows[0]?.queued ?? 0,
        failedSms24h: smsStatsRows[0]?.failed24h ?? 0,
        openSupportTickets: ticketStatsRows[0]?.open ?? 0,
      },
      errors: errorRows,
    });
  } catch (err: unknown) {
    console.error("[admin/telemetry] Error:", err);
    return res.status(500).json({ ok: false, error: "Failed to collect admin telemetry" });
  }
}

/**
 * PATCH /api/admin/errors/:id/resolve
 */
export async function resolveAdminErrorRoute(req: Request, res: Response) {
  try {
    const id = req.params.id;
    const resolvedBy = req.user?.email || "founder-admin";
    const [updated] = await db
      .update(serviceErrors)
      .set({
        resolved: true,
        resolvedAt: new Date(),
        resolvedBy,
      })
      .where(eq(serviceErrors.id, id!))
      .returning();

    if (!updated) {
      return res.status(404).json({ ok: false, error: "Error record not found" });
    }
    return res.json({ ok: true, errorRecord: updated });
  } catch (err: unknown) {
    console.error("[admin/errors/resolve] Error:", err);
    return res.status(500).json({ ok: false, error: "Failed to resolve error" });
  }
}

/**
 * POST /api/admin/errors/resolve-all
 */
export async function resolveAllAdminErrorsRoute(req: Request, res: Response) {
  try {
    const resolvedBy = req.user?.email || "founder-admin";
    await db
      .update(serviceErrors)
      .set({
        resolved: true,
        resolvedAt: new Date(),
        resolvedBy,
      })
      .where(eq(serviceErrors.resolved, false));

    return res.json({ ok: true });
  } catch (err: unknown) {
    console.error("[admin/errors/resolve-all] Error:", err);
    return res.status(500).json({ ok: false, error: "Failed to resolve errors" });
  }
}
