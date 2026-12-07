import type { Request, Response } from "express";
import { desc, eq, gte, ilike, inArray, or, sql } from "drizzle-orm";
import { auditLog, calls, clients, messages, supportTickets, users } from "@repo/db";
import { db } from "../config/db.js";

type Pagination = { limit: number; offset: number };

function parseIntegerParam(
  value: unknown,
  fallback: number,
  min: number,
  max: number,
): number | null {
  if (value === undefined) return fallback;
  if (typeof value !== "string" || !/^\d+$/.test(value)) return null;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed >= min && parsed <= max ? parsed : null;
}

function parsePagination(req: Request): Pagination | null {
  const limit = parseIntegerParam(req.query.limit, 25, 1, 100);
  const offset = parseIntegerParam(req.query.offset, 0, 0, 1_000_000);
  return limit === null || offset === null ? null : { limit, offset };
}

function readSearch(req: Request): string | null {
  const value = req.query.search;
  if (value === undefined) return "";
  if (typeof value !== "string" || value.length > 100) return null;
  return value.trim();
}

function invalidPagination(res: Response) {
  return res.status(400).json({
    ok: false,
    error: "limit must be 1–100 and offset must be a non-negative integer.",
  });
}

function invalidSearch(res: Response) {
  return res.status(400).json({
    ok: false,
    error: "search must be a string of 100 characters or fewer.",
  });
}

export async function getAdminOverviewRoute(_req: Request, res: Response) {
  try {
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const [organizationRows, userRows, ticketRows, creditRows, callRows, messageRows, recentActivity] =
      await Promise.all([
        db
          .select({
            total: sql<number>`count(*)::int`,
            active: sql<number>`count(*) filter (where ${clients.status} = 'active')::int`,
            trialing: sql<number>`count(*) filter (where ${clients.status} = 'trialing')::int`,
            paused: sql<number>`count(*) filter (where ${clients.status} = 'paused')::int`,
            suspended: sql<number>`count(*) filter (where ${clients.status} = 'suspended')::int`,
          })
          .from(clients),
        db
          .select({
            total: sql<number>`count(*)::int`,
            unassigned: sql<number>`count(*) filter (where ${users.clientId} is null)::int`,
          })
          .from(users),
        db
          .select({
            total: sql<number>`count(*)::int`,
            open: sql<number>`count(*) filter (where ${supportTickets.status} = 'open')::int`,
            inProgress: sql<number>`count(*) filter (where ${supportTickets.status} = 'in_progress')::int`,
          })
          .from(supportTickets),
        db
          .select({
            allowance: sql<number>`coalesce(sum(${clients.monthlyCreditsAllowance}), 0)::int`,
            used: sql<number>`coalesce(sum(${clients.creditsUsedThisCycle}), 0)::int`,
            reserved: sql<number>`coalesce(sum(${clients.creditsReservedThisCycle}), 0)::int`,
            remaining: sql<number>`coalesce(sum(greatest(${clients.monthlyCreditsAllowance} - ${clients.creditsUsedThisCycle} - ${clients.creditsReservedThisCycle}, 0)), 0)::int`,
          })
          .from(clients),
        db
          .select({
            total: sql<number>`count(*)::int`,
            creditsCharged: sql<number>`coalesce(sum(${calls.creditsCharged}), 0)::int`,
          })
          .from(calls)
          .where(gte(calls.startedAt, thirtyDaysAgo)),
        db
          .select({
            total: sql<number>`count(*) filter (where ${messages.direction} = 'outbound')::int`,
            delivered: sql<number>`count(*) filter (where ${messages.status} = 'delivered')::int`,
            failed: sql<number>`count(*) filter (where ${messages.status} in ('failed', 'undelivered'))::int`,
            creditsCharged: sql<number>`coalesce(sum(${messages.numSegments}) filter (where ${messages.direction} = 'outbound' and ${messages.status} != 'failed'), 0)::int`,
          })
          .from(messages)
          .where(gte(messages.createdAt, thirtyDaysAgo)),
        db
          .select({
            id: auditLog.id,
            action: auditLog.action,
            actorName: users.displayName,
            actorEmail: users.email,
            organizationName: clients.name,
            createdAt: auditLog.createdAt,
          })
          .from(auditLog)
          .leftJoin(users, eq(auditLog.userId, users.id))
          .leftJoin(clients, eq(auditLog.clientId, clients.id))
          .orderBy(desc(auditLog.createdAt))
          .limit(8),
      ]);

    return res.status(200).json({
      ok: true,
      checkedAt: new Date().toISOString(),
      organizations: organizationRows[0] ?? {
        total: 0,
        active: 0,
        trialing: 0,
        paused: 0,
        suspended: 0,
      },
      users: userRows[0] ?? { total: 0, unassigned: 0 },
      support: ticketRows[0] ?? { total: 0, open: 0, inProgress: 0 },
      credits: creditRows[0] ?? { allowance: 0, used: 0, reserved: 0, remaining: 0 },
      callsLast30Days: callRows[0] ?? { total: 0, creditsCharged: 0 },
      messagesLast30Days: messageRows[0] ?? { total: 0, delivered: 0, failed: 0, creditsCharged: 0 },
      recentActivity,
    });
  } catch (err: unknown) {
    console.error("[admin/overview] Unexpected error:", err);
    return res.status(500).json({ ok: false, error: "Failed to load the admin overview." });
  }
}

export async function getAdminOrganizationsRoute(req: Request, res: Response) {
  const pagination = parsePagination(req);
  if (!pagination) return invalidPagination(res);

  const search = readSearch(req);
  if (search === null) return invalidSearch(res);
  const whereClause = search
    ? or(ilike(clients.name, `%${search}%`), ilike(clients.contactEmail, `%${search}%`))
    : undefined;

  try {
    const [items, countRows] = await Promise.all([
      db
        .select({
          id: clients.id,
          name: clients.name,
          status: clients.status,
          planTier: clients.planTier,
          monthlyCreditsAllowance: clients.monthlyCreditsAllowance,
          creditsUsedThisCycle: clients.creditsUsedThisCycle,
          creditsReservedThisCycle: clients.creditsReservedThisCycle,
          createdAt: clients.createdAt,
        })
        .from(clients)
        .where(whereClause)
        .orderBy(desc(clients.createdAt))
        .limit(pagination.limit)
        .offset(pagination.offset),
      db
        .select({ total: sql<number>`count(*)::int` })
        .from(clients)
        .where(whereClause),
    ]);

    const organizationIds = items.map((item) => item.id);
    const memberRows = organizationIds.length
      ? await db
          .select({
            clientId: users.clientId,
            count: sql<number>`count(*)::int`,
          })
          .from(users)
          .where(inArray(users.clientId, organizationIds))
          .groupBy(users.clientId)
      : [];
    const membersByOrganization = new Map(
      memberRows.map((row) => [row.clientId, row.count]),
    );

    return res.status(200).json({
      ok: true,
      organizations: items.map((item) => ({
        ...item,
        memberCount: membersByOrganization.get(item.id) ?? 0,
        creditsRemaining: Math.max(
          0,
          item.monthlyCreditsAllowance -
            item.creditsUsedThisCycle -
            item.creditsReservedThisCycle,
        ),
      })),
      total: countRows[0]?.total ?? 0,
      ...pagination,
    });
  } catch (err: unknown) {
    console.error("[admin/organizations] Unexpected error:", err);
    return res.status(500).json({ ok: false, error: "Failed to load organizations." });
  }
}

export async function getAdminUsersRoute(req: Request, res: Response) {
  const pagination = parsePagination(req);
  if (!pagination) return invalidPagination(res);

  const search = readSearch(req);
  if (search === null) return invalidSearch(res);
  const whereClause = search
    ? or(
        ilike(users.displayName, `%${search}%`),
        ilike(users.email, `%${search}%`),
        ilike(clients.name, `%${search}%`),
      )
    : undefined;

  try {
    const [items, countRows] = await Promise.all([
      db
        .select({
          id: users.id,
          displayName: users.displayName,
          email: users.email,
          role: users.role,
          clientId: users.clientId,
          organizationName: clients.name,
          lastLoginAt: users.lastLoginAt,
          createdAt: users.createdAt,
        })
        .from(users)
        .leftJoin(clients, eq(users.clientId, clients.id))
        .where(whereClause)
        .orderBy(desc(users.createdAt))
        .limit(pagination.limit)
        .offset(pagination.offset),
      db
        .select({ total: sql<number>`count(*)::int` })
        .from(users)
        .leftJoin(clients, eq(users.clientId, clients.id))
        .where(whereClause),
    ]);

    return res.status(200).json({
      ok: true,
      users: items,
      total: countRows[0]?.total ?? 0,
      ...pagination,
    });
  } catch (err: unknown) {
    console.error("[admin/users] Unexpected error:", err);
    return res.status(500).json({ ok: false, error: "Failed to load users." });
  }
}

export async function getAdminAuditLogsRoute(req: Request, res: Response) {
  const pagination = parsePagination(req);
  if (!pagination) return invalidPagination(res);

  const search = readSearch(req);
  if (search === null) return invalidSearch(res);
  const whereClause = search
    ? or(
        ilike(auditLog.action, `%${search}%`),
        ilike(users.displayName, `%${search}%`),
        ilike(users.email, `%${search}%`),
        ilike(clients.name, `%${search}%`),
      )
    : undefined;

  try {
    const [items, countRows] = await Promise.all([
      db
        .select({
          id: auditLog.id,
          action: auditLog.action,
          actorName: users.displayName,
          actorEmail: users.email,
          organizationName: clients.name,
          createdAt: auditLog.createdAt,
        })
        .from(auditLog)
        .leftJoin(users, eq(auditLog.userId, users.id))
        .leftJoin(clients, eq(auditLog.clientId, clients.id))
        .where(whereClause)
        .orderBy(desc(auditLog.createdAt))
        .limit(pagination.limit)
        .offset(pagination.offset),
      db
        .select({ total: sql<number>`count(*)::int` })
        .from(auditLog)
        .leftJoin(users, eq(auditLog.userId, users.id))
        .leftJoin(clients, eq(auditLog.clientId, clients.id))
        .where(whereClause),
    ]);

    return res.status(200).json({
      ok: true,
      auditLogs: items,
      total: countRows[0]?.total ?? 0,
      ...pagination,
    });
  } catch (err: unknown) {
    console.error("[admin/audit-logs] Unexpected error:", err);
    return res.status(500).json({ ok: false, error: "Failed to load audit logs." });
  }
}
