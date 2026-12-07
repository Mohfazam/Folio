"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  AdminErrorNotice,
  AdminLoadingNotice,
  AdminPageHeading,
} from "@/components/admin-data-ui";
import { adminQueryKeys } from "@/lib/query/keys";
import { fetchAdminData } from "@/lib/api/admin-data";
import type { AdminOverviewResponse, SystemHealthResponse } from "@/types/admin";

const STATUS_CLASS = {
  ok: "border-[#CDE5D4] bg-[#EFF8F1] text-[#34734B]",
  degraded: "border-[#F0DFB8] bg-[#FFFAEC] text-[#8A6826]",
  down: "border-[#F0D8D4] bg-[#FFF8F7] text-[#A33A32]",
} as const;

const number = (value: number) => value.toLocaleString("en-IN");

export function UsageCreditsView() {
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
  const providers = health.data?.dependencies.filter((item) => item.category === "provider") ?? [];

  return (
    <div className="space-y-6">
      <AdminPageHeading
        title="Usage & credits"
        description="Workspace credit totals and the latest reported balances from upstream providers."
        action={
          <Link
            href="/health"
            className="inline-flex h-9 items-center rounded-[6px] border border-[#DCDDD6] bg-white px-3 font-sans text-[12px] font-semibold text-[#1B1C18] hover:bg-[#F5F4ED]"
          >
            View system health
          </Link>
        }
      />

      {overview.error ? (
        <AdminErrorNotice
          message={overview.error instanceof Error ? overview.error.message : "Unable to load platform usage."}
        />
      ) : null}
      {overview.isLoading && !overview.data ? (
        <AdminLoadingNotice label="Loading workspace credit totals…" />
      ) : null}
      {overview.data ? (
        <>
          <p className="font-sans text-[12px] text-[#747878]">
            Workspace totals reflect each organization’s current billing cycle; they are not a single platform billing period.
          </p>
          <section aria-label="Workspace credits" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {[
              ["Monthly allowance", overview.data.credits.allowance],
              ["Used this cycle", overview.data.credits.used],
              ["Reserved", overview.data.credits.reserved],
              ["Remaining", overview.data.credits.remaining],
            ].map(([label, value]) => (
              <div
                key={label}
                className="rounded-[10px] border border-[#ECEBE5] bg-white p-4"
              >
                <p className="font-sans text-[12px] font-semibold uppercase tracking-[0.08em] text-[#747878]">
                  {label}
                </p>
                <p className="mt-2 font-newsreader text-[30px] leading-none tracking-[-0.5px] text-[#1B1C18]">
                  {number(Number(value))}
                </p>
              </div>
            ))}
          </section>

          <section className="rounded-[10px] border border-[#ECEBE5] bg-white p-5">
            <h3 className="font-sans text-[14px] font-semibold text-[#1B1C18]">
              Platform call & SMS activity
            </h3>
            <p className="mt-1 font-sans text-[12px] text-[#747878]">
              Across all workspaces in the last 30 days
            </p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              <div className="rounded-[8px] bg-[#FAF9F5] p-4">
                <p className="font-sans text-[12px] text-[#747878]">Calls</p>
                <p className="mt-1 font-newsreader text-[26px] text-[#1B1C18]">
                  {number(overview.data.callsLast30Days.total)}
                </p>
              </div>
              <div className="rounded-[8px] bg-[#FAF9F5] p-4">
                <p className="font-sans text-[12px] text-[#747878]">Call credits</p>
                <p className="mt-1 font-newsreader text-[26px] text-[#1B1C18]">
                  {number(overview.data.callsLast30Days.creditsCharged)}
                </p>
              </div>
              <div className="rounded-[8px] bg-[#FAF9F5] p-4">
                <p className="font-sans text-[12px] text-[#747878]">SMS sent</p>
                <p className="mt-1 font-newsreader text-[26px] text-[#1B1C18]">
                  {number(overview.data.messagesLast30Days?.total ?? 0)}
                </p>
              </div>
              <div className="rounded-[8px] bg-[#FAF9F5] p-4">
                <p className="font-sans text-[12px] text-[#747878]">SMS delivered</p>
                <p className="mt-1 font-newsreader text-[26px] text-[#1B1C18]">
                  {number(overview.data.messagesLast30Days?.delivered ?? 0)}
                </p>
              </div>
              <div className="rounded-[8px] bg-[#FAF9F5] p-4">
                <p className="font-sans text-[12px] text-[#747878]">SMS credits</p>
                <p className="mt-1 font-newsreader text-[26px] text-[#1B1C18]">
                  {number(overview.data.messagesLast30Days?.creditsCharged ?? 0)}
                </p>
              </div>
            </div>
          </section>
        </>
      ) : null}

      <section className="space-y-3">
        <div>
          <h3 className="font-sans text-[14px] font-semibold text-[#1B1C18]">
            Upstream provider balances
          </h3>
          <p className="mt-1 font-sans text-[12px] text-[#747878]">
            Balances and credit counts are shown only when the provider reports them.
          </p>
        </div>
        {health.error ? (
          <AdminErrorNotice
            message={health.error instanceof Error ? health.error.message : "Unable to load provider balances."}
          />
        ) : null}
        {health.isLoading && !health.data ? (
          <AdminLoadingNotice label="Loading provider information…" />
        ) : null}
        {health.data && providers.length === 0 ? (
          <p className="rounded-[10px] border border-[#ECEBE5] bg-white p-4 font-sans text-[13px] text-[#747878]">
            No upstream provider balance checks are available.
          </p>
        ) : null}
        {providers.length > 0 ? (
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {providers.map((provider) => (
              <article
                key={provider.id}
                className="rounded-[10px] border border-[#ECEBE5] bg-white p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <h4 className="font-sans text-[13px] font-semibold text-[#1B1C18]">
                    {provider.name}
                  </h4>
                  <span
                    className={`shrink-0 rounded-[5px] border px-2 py-0.5 font-sans text-[10px] font-semibold uppercase ${STATUS_CLASS[provider.status]}`}
                  >
                    {provider.status}
                  </span>
                </div>
                <p className="mt-2 font-sans text-[13px] text-[#525552]">{provider.summary}</p>
                <p className="mt-2 font-sans text-[11px] text-[#747878]">
                  Checked {new Intl.DateTimeFormat("en-IN", {
                    dateStyle: "medium",
                    timeStyle: "short",
                    timeZone: "Asia/Kolkata",
                  }).format(new Date(provider.checkedAt))}
                </p>
              </article>
            ))}
          </div>
        ) : null}
      </section>
    </div>
  );
}
