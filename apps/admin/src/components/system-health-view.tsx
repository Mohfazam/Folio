"use client";

import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ToastNotice } from "@/components/ui/toast-notice";
import { adminQueryKeys } from "@/lib/query/keys";
import type { DependencyCheck, ServiceHealthLevel, SystemHealthResponse } from "@/types/admin";

type HealthToast = { message: string; tone: "success" | "error" };

const STATUS_META: Record<
  ServiceHealthLevel,
  { dot: string; label: string; badge: string }
> = {
  ok: {
    dot: "bg-[#34734B]",
    label: "Operational",
    badge: "border-[#CDE5D4] bg-[#EFF8F1] text-[#34734B]",
  },
  degraded: {
    dot: "bg-[#C98A1A]",
    label: "Degraded",
    badge: "border-[#F0DFB8] bg-[#FFFAEC] text-[#8A6826]",
  },
  down: {
    dot: "bg-[#A33A32]",
    label: "Down",
    badge: "border-[#F0D8D4] bg-[#FFF8F7] text-[#A33A32]",
  },
};

function formatTimestamp(value: string | null | undefined): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "medium",
    timeZone: "Asia/Kolkata",
  }).format(date);
}

async function fetchSystemHealth(forceRefresh: boolean): Promise<SystemHealthResponse> {
  const res = await fetch(`/api/health${forceRefresh ? "?refresh=1" : ""}`, {
    method: "GET",
    cache: "no-store",
  });
  const payload = (await res.json().catch(() => null)) as SystemHealthResponse | null;
  if (!res.ok || !payload?.ok) {
    throw new Error(payload?.error || `Health check failed (HTTP ${res.status}).`);
  }
  return payload;
}

function DependencyRow({ item }: { item: DependencyCheck }) {
  const meta = STATUS_META[item.status];
  const detailEntries = item.details
    ? Object.entries(item.details).filter(([, val]) => val !== null && val !== undefined && val !== "")
    : [];

  return (
    <div className="flex flex-col gap-3 rounded-[10px] border border-[#ECEBE5] bg-white p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className={`h-2 w-2 shrink-0 rounded-full ${meta.dot}`} aria-hidden="true" />
            <h3 className="truncate font-sans text-[15px] font-semibold text-[#1B1C18]">
              {item.name}
            </h3>
          </div>
          <p className="mt-1 font-sans text-[13px] text-[#525552]">{item.summary}</p>
        </div>

        <span
          className={`shrink-0 rounded-[5px] border px-2 py-0.5 font-sans text-[11.5px] font-semibold ${meta.badge}`}
        >
          {meta.label}
        </span>
      </div>

      <dl className="grid grid-cols-2 gap-2 border-t border-[#F2F1EB] pt-3 font-sans text-[12.5px]">
        <div>
          <dt className="text-[11px] uppercase tracking-[0.06em] text-[#747878]">Latency</dt>
          <dd className="mt-0.5 tabular-nums font-semibold text-[#1B1C18]">
            {item.latencyMs !== null ? `${item.latencyMs} ms` : "—"}
          </dd>
        </div>
        <div>
          <dt className="text-[11px] uppercase tracking-[0.06em] text-[#747878]">Last Checked</dt>
          <dd className="mt-0.5 truncate font-medium text-[#1B1C18]">
            {formatTimestamp(item.checkedAt)}
          </dd>
        </div>
        {detailEntries.map(([key, value]) => (
          <div key={key} className="col-span-2 flex items-center justify-between gap-2 text-[12px]">
            <dt className="capitalize text-[#747878]">{key.replace(/([A-Z])/g, " $1")}</dt>
            <dd className="truncate font-mono text-[#1B1C18]">{String(value)}</dd>
          </div>
        ))}
      </dl>

      {item.error ? (
        <p
          role="status"
          className="rounded-lg border border-[#F0D8D4] bg-[#FFF8F7] px-3 py-2 font-sans text-[12px] leading-[18px] text-[#A33A32]"
        >
          {item.error}
        </p>
      ) : null}
    </div>
  );
}

export function SystemHealthView() {
  const queryClient = useQueryClient();
  const [manualRefreshPending, setManualRefreshPending] = useState(false);
  const [toast, setToast] = useState<HealthToast | null>(null);

  const { data, isLoading, isFetching, error } = useQuery({
    queryKey: adminQueryKeys.health(),
    queryFn: () => fetchSystemHealth(false),
    staleTime: 30_000,
  });

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const handleManualCheck = async () => {
    setManualRefreshPending(true);
    setToast(null);
    try {
      const fresh = await fetchSystemHealth(true);
      queryClient.setQueryData(adminQueryKeys.health(), fresh);
      setToast({
        message:
          fresh.overallStatus === "ok"
            ? "Health check completed. All services are operational."
            : `Health check completed: ${STATUS_META[fresh.overallStatus].label}.`,
        tone: fresh.overallStatus === "ok" ? "success" : "error",
      });
    } catch (err: unknown) {
      setToast({
        message:
          err instanceof Error ? `Health check failed: ${err.message}` : "Health check failed.",
        tone: "error",
      });
      await queryClient.invalidateQueries({ queryKey: adminQueryKeys.health() });
    } finally {
      setManualRefreshPending(false);
    }
  };

  const overallStatus = data?.overallStatus ?? (error ? "down" : "ok");
  const overallMeta = STATUS_META[overallStatus];
  const coreChecks = data?.dependencies.filter((d) => d.category === "core") ?? [];
  const providerChecks = data?.dependencies.filter((d) => d.category === "provider") ?? [];
  const isBusy = isLoading || isFetching || manualRefreshPending;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#ECEBE5] pb-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h2 className="font-newsreader text-[30px] leading-tight tracking-[-0.6px] text-[#1B1C18]">
              System health
            </h2>
            {!isLoading && data ? (
              <span
                className={`rounded-[5px] border px-2.5 py-0.5 font-sans text-[12px] font-semibold ${overallMeta.badge}`}
              >
                {overallMeta.label}
              </span>
            ) : null}
          </div>
          <p className="mt-1 font-sans text-[13.5px] text-[#747878]">
            Live dependency diagnostics for Folio backend, database, auth, email proxy, web app, and AI providers.
            {data?.checkedAt ? ` Last checked ${formatTimestamp(data.checkedAt)} (IST).` : ""}
          </p>
        </div>

        <button
          type="button"
          onClick={() => void handleManualCheck()}
          disabled={isBusy}
          className="inline-flex h-9 items-center justify-center rounded-[6px] bg-[#1B1C18] px-4 font-sans text-[13.5px] font-semibold text-white transition hover:bg-[#34352F] disabled:opacity-60"
        >
          {isBusy ? "Running Check…" : "Run Health Check"}
        </button>
      </div>

      {error ? (
        <div
          role="alert"
          className="rounded-[8px] border border-[#F0D8D4] bg-[#FFF8F7] px-4 py-3 font-sans text-[13.5px] text-[#A33A32]"
        >
          {error instanceof Error ? error.message : "Failed to run system health check."}
        </div>
      ) : null}

      <ToastNotice
        message={toast?.message}
        tone={toast?.tone}
        onDismiss={() => setToast(null)}
      />

      {isLoading && !data ? (
        <div className="grid gap-4 md:grid-cols-2">
          {[0, 1, 2, 3].map((slot) => (
            <div
              key={slot}
              className="animate-pulse rounded-[10px] border border-[#ECEBE5] bg-white p-5"
            >
              <div className="h-4 w-44 rounded bg-[#ECEBE5]" />
              <div className="mt-2 h-3 w-56 rounded bg-[#F5F4ED]" />
              <div className="mt-4 h-8 w-full rounded bg-[#F5F4ED]" />
            </div>
          ))}
        </div>
      ) : null}

      {coreChecks.length > 0 ? (
        <section className="space-y-3">
          <h3 className="font-sans text-[11.5px] font-bold uppercase tracking-[0.09em] text-[#747878]">
            Core Infrastructure
          </h3>
          <div className="grid gap-4 md:grid-cols-2">
            {coreChecks.map((item) => (
              <DependencyRow key={item.id} item={item} />
            ))}
          </div>
        </section>
      ) : null}

      {providerChecks.length > 0 ? (
        <section className="space-y-3">
          <h3 className="font-sans text-[11.5px] font-bold uppercase tracking-[0.09em] text-[#747878]">
            Upstream Voice &amp; AI Providers
          </h3>
          <div className="grid gap-4 md:grid-cols-3">
            {providerChecks.map((item) => (
              <DependencyRow key={item.id} item={item} />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
