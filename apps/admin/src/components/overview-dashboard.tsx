"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { AdminErrorNotice, AdminLoadingNotice, AdminMetricCard, AdminPageHeading, formatAdminDate } from "@/components/admin-data-ui";
import { adminQueryKeys } from "@/lib/query/keys";
import { fetchAdminData } from "@/lib/api/admin-data";
import type { AdminOverviewResponse, SystemHealthResponse } from "@/types/admin";

const HEALTH_BADGE = {
  ok: "border-[#CDE5D4] bg-[#EFF8F1] text-[#34734B]",
  degraded: "border-[#F0DFB8] bg-[#FFFAEC] text-[#8A6826]",
  down: "border-[#F0D8D4] bg-[#FFF8F7] text-[#A33A32]",
} as const;

const number = (value: number) => value.toLocaleString("en-IN");

export function OverviewDashboard() {
  const overview = useQuery({
    queryKey: adminQueryKeys.overview(),
    queryFn: () => fetchAdminData<AdminOverviewResponse>("/api/admin/overview"),
    staleTime: 30_000,
  });
  const health = useQuery({
    queryKey: adminQueryKeys.health(),
    queryFn: () => fetchAdminData<SystemHealthResponse>("/api/health"),
    staleTime: 30_000,
  });

  const unavailableDependencies =
    health.data?.dependencies.filter((item) => item.status !== "ok") ?? [];

  return (
    <div className="space-y-6">
      <AdminPageHeading
        title="Platform overview"
        description="A live snapshot of support, service health, customers, and platform usage."
      />

      {overview.error ? (
        <AdminErrorNotice
          message={overview.error instanceof Error ? overview.error.message : "Unable to load platform metrics."}
        />
      ) : null}
      {overview.isLoading && !overview.data ? (
        <AdminLoadingNotice label="Loading platform metrics…" />
      ) : null}

      {overview.data ? (
        <>
          <section aria-label="Platform metrics" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
            <AdminMetricCard
              label="Organizations"
              value={number(overview.data.organizations.total)}
              detail={`${number(overview.data.organizations.active)} active · ${number(overview.data.organizations.trialing)} trial`}
              href="/organizations"
            />
            <AdminMetricCard
              label="Users"
              value={number(overview.data.users.total)}
              detail={`${number(overview.data.users.unassigned)} not assigned to a workspace`}
              href="/users"
            />
            <AdminMetricCard
              label="Open tickets"
              value={number(overview.data.support.open)}
              detail={`${number(overview.data.support.inProgress)} in progress`}
              href="/support/tickets"
            />
            <AdminMetricCard
              label="Credits remaining"
              value={number(overview.data.credits.remaining)}
              detail={`${number(overview.data.credits.used)} used across workspace cycles`}
              href="/usage"
            />
            <AdminMetricCard
              label="Calls · 30 days"
              value={number(overview.data.callsLast30Days.total)}
              detail={`${number(overview.data.callsLast30Days.creditsCharged)} credits charged`}
              href="/usage"
            />
          </section>

          <div className="grid gap-4 lg:grid-cols-2">
            <section className="rounded-[10px] border border-[#ECEBE5] bg-white p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="font-sans text-[14px] font-semibold text-[#1B1C18]">
                    System health
                  </h3>
                  <p className="mt-1 font-sans text-[12px] text-[#747878]">
                    {health.data?.checkedAt
                      ? `Checked ${formatAdminDate(health.data.checkedAt)}`
                      : "Current service status"}
                  </p>
                </div>
                {health.data ? (
                  <span
                    className={`rounded-[5px] border px-2.5 py-1 font-sans text-[11px] font-semibold uppercase ${HEALTH_BADGE[health.data.overallStatus]}`}
                  >
                    {health.data.overallStatus}
                  </span>
                ) : null}
              </div>
              {health.error ? (
                <p className="mt-4 font-sans text-[12px] text-[#A33A32]">
                  {health.error instanceof Error ? health.error.message : "Unable to load service health."}
                </p>
              ) : null}
              {health.isLoading && !health.data ? (
                <p className="mt-4 font-sans text-[12px] text-[#747878]">Checking services…</p>
              ) : null}
              {health.data ? (
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#F2F1EB] pt-3">
                  <p className="font-sans text-[12px] text-[#525552]">
                    {unavailableDependencies.length === 0
                      ? "All monitored dependencies are operational."
                      : `${unavailableDependencies.length} dependency ${unavailableDependencies.length === 1 ? "needs" : "need"} attention: ${unavailableDependencies
                          .slice(0, 3)
                          .map((item) => item.name)
                          .join(", ")}`}
                  </p>
                  <Link
                    href="/health"
                    className="whitespace-nowrap font-sans text-[12px] font-semibold text-[#644ABB] hover:underline"
                  >
                    Open health →
                  </Link>
                </div>
              ) : null}
            </section>

            <section className="rounded-[10px] border border-[#ECEBE5] bg-white p-5">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h3 className="font-sans text-[14px] font-semibold text-[#1B1C18]">
                    Recent activity
                  </h3>
                  <p className="mt-1 font-sans text-[12px] text-[#747878]">
                    Latest recorded workspace events
                  </p>
                </div>
                <Link
                  href="/audit"
                  className="whitespace-nowrap font-sans text-[12px] font-semibold text-[#644ABB] hover:underline"
                >
                  View audit log →
                </Link>
              </div>
              {overview.data.recentActivity.length > 0 ? (
                <ul className="mt-3 divide-y divide-[#F2F1EB]">
                  {overview.data.recentActivity.slice(0, 5).map((activity) => (
                    <li
                      key={activity.id}
                      className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2.5"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-sans text-[12px] font-medium text-[#1B1C18]">
                          {activity.action}
                        </p>
                        <p className="truncate font-sans text-[11px] text-[#747878]">
                          {activity.actorName || activity.actorEmail || "System"}
                          {activity.organizationName ? ` · ${activity.organizationName}` : ""}
                        </p>
                      </div>
                      <time
                        dateTime={activity.createdAt}
                        className="shrink-0 font-sans text-[11px] text-[#747878]"
                      >
                        {formatAdminDate(activity.createdAt)}
                      </time>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-4 font-sans text-[12px] text-[#747878]">
                  No audit events have been recorded yet.
                </p>
              )}
            </section>
          </div>
        </>
      ) : null}
    </div>
  );
}
