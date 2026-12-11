import { and, eq, gte, lt, sql } from "drizzle-orm";
import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import { backendUptimeChecks, serviceErrors } from "@repo/db";
import * as schema from "@repo/db";
import { env } from "../config/env.js";

const db = env.databaseUrl
  ? drizzle(neon(env.databaseUrl), { schema })
  : null;

export function isTelemetryStorageConfigured(): boolean {
  return db !== null;
}

export async function persistBackendUptimeCheck(check: {
  checkedAt: Date;
  healthy: boolean;
  latencyMs: number;
  statusCode: number | null;
  error: string | null;
}): Promise<void> {
  if (!db) return;
  await db.insert(backendUptimeChecks).values(check).onConflictDoNothing();
}

export async function pruneBackendUptimeChecks(): Promise<void> {
  if (!db) return;
  const retentionCutoff = new Date(Date.now() - 31 * 24 * 60 * 60 * 1000);
  await db.delete(backendUptimeChecks).where(lt(backendUptimeChecks.checkedAt, retentionCutoff));
}

export async function reportWorkerFault(input: {
  service: "backend" | "worker";
  severity?: "warning" | "error" | "critical";
  category?: "provider" | "webhook" | "database" | "runtime" | "queue";
  fingerprint: string;
  message: string;
  details?: Record<string, unknown>;
}): Promise<void> {
  if (!db) return;
  const now = new Date();
  const windowStart = new Date(now.getTime() - 24 * 60 * 60 * 1000);

  try {
    const [existing] = await db
      .select({ id: serviceErrors.id })
      .from(serviceErrors)
      .where(
        and(
          eq(serviceErrors.service, input.service),
          eq(serviceErrors.fingerprint, input.fingerprint),
          eq(serviceErrors.resolved, false),
          gte(serviceErrors.lastSeenAt, windowStart),
        ),
      )
      .limit(1);

    if (existing) {
      await db
        .update(serviceErrors)
        .set({
          occurrenceCount: sql`${serviceErrors.occurrenceCount} + 1`,
          message: input.message,
          severity: input.severity ?? "error",
          category: input.category ?? "runtime",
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
  } catch (error) {
    console.warn(
      "[worker-telemetry] Failed to persist service fault:",
      error instanceof Error ? error.message : String(error),
    );
  }
}

export async function resolveBackendProbeFault(): Promise<void> {
  if (!db) return;
  const now = new Date();
  try {
    await db
      .update(serviceErrors)
      .set({ resolved: true, resolvedAt: now, resolvedBy: "uptime-monitor" })
      .where(
        and(
          eq(serviceErrors.service, "backend"),
          eq(serviceErrors.fingerprint, "backend-readiness-probe"),
          eq(serviceErrors.resolved, false),
        ),
      );
  } catch (error) {
    console.warn(
      "[worker-telemetry] Failed to resolve backend probe fault:",
      error instanceof Error ? error.message : String(error),
    );
  }
}
