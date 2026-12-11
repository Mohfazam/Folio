"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AdminErrorNotice,
  AdminLoadingNotice,
  AdminPageHeading,
} from "@/components/admin-data-ui";
import { fetchAdminData } from "@/lib/api/admin-data";
import { adminQueryKeys } from "@/lib/query/keys";
import type {
  AdminTelemetryResponse,
  ServiceErrorItem,
  ServiceHealthLevel,
  ServiceRuntimeCard,
} from "@/types/admin";

const STATUS_META: Record<ServiceHealthLevel, { dot: string; label: string; badge: string }> = {
  ok: {
    dot: "bg-[#34734B]",
    label: "Live",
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

const SEVERITY_BADGE: Record<string, string> = {
  critical: "border-[#E5B8B3] bg-[#FDECEB] text-[#8F2821]",
  error: "border-[#F0D8D4] bg-[#FFF8F7] text-[#A33A32]",
  warning: "border-[#F0DFB8] bg-[#FFFAEC] text-[#8A6826]",
};

function formatUptime(seconds: number | null): string {
  if (seconds === null || seconds < 0) return "—";
  const d = Math.floor(seconds / 86400);
  const h = Math.floor((seconds % 86400) / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m ${seconds % 60}s`;
}

function formatTime(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "short",
    timeStyle: "medium",
    timeZone: "Asia/Kolkata",
  }).format(d);
}

function ServiceCard({ item }: { item: ServiceRuntimeCard }) {
  const meta = STATUS_META[item.status];
  return (
    <div className="rounded-[10px] border border-[#ECEBE5] bg-white p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className={`h-2 w-2 shrink-0 rounded-full ${meta.dot}`} aria-hidden="true" />
          <h3 className="truncate font-sans text-[14px] font-semibold text-[#1B1C18]">
            {item.label}
          </h3>
        </div>
        <span className={`shrink-0 rounded-[5px] border px-2 py-0.5 font-sans text-[11px] font-semibold ${meta.badge}`}>
          {meta.label}
        </span>
      </div>

      <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 border-t border-[#F2F1EB] pt-3 font-sans text-[12px]">
        <div>
          <dt className="text-[10.5px] uppercase tracking-[0.06em] text-[#747878]">Instance uptime</dt>
          <dd className="mt-0.5 font-semibold tabular-nums text-[#1B1C18]">{formatUptime(item.uptimeSeconds)}</dd>
        </div>
        <div>
          <dt className="text-[10.5px] uppercase tracking-[0.06em] text-[#747878]">CPU / Heap</dt>
          <dd className="mt-0.5 font-semibold tabular-nums text-[#1B1C18]">
            {item.cpuPercent !== null ? `${item.cpuPercent}%` : "—"} ·{" "}
            {item.heapUsedMb !== null ? `${item.heapUsedMb} MB` : "—"}
          </dd>
        </div>
        {item.availability30d ? (
          <div>
            <dt className="text-[10.5px] uppercase tracking-[0.06em] text-[#747878]">30-day availability</dt>
            <dd className="mt-0.5 font-semibold tabular-nums text-[#1B1C18]">
              {item.availability30d.uptimePercent === null
                ? "Collecting history"
                : `${item.availability30d.uptimePercent.toFixed(2)}%`}
            </dd>
            <dd className="text-[10.5px] text-[#747878]">
              {item.availability30d.coveragePercent.toFixed(2)}% monitored
            </dd>
            <dd className="text-[10.5px] text-[#747878]">
              Last probe {formatTime(item.availability30d.lastCheckedAt)}
            </dd>
          </div>
        ) : null}
        <div>
          <dt className="text-[10.5px] uppercase tracking-[0.06em] text-[#747878]">Requests (5m / Instance)</dt>
          <dd className="mt-0.5 font-semibold tabular-nums text-[#1B1C18]">
            {item.requestsLast5m !== null ? item.requestsLast5m.toLocaleString("en-IN") : "—"} /{" "}
            {item.requestsTotal !== null ? item.requestsTotal.toLocaleString("en-IN") : "—"}
          </dd>
        </div>
        <div>
          <dt className="text-[10.5px] uppercase tracking-[0.06em] text-[#747878]">{item.activeWorkLabel}</dt>
          <dd className="mt-0.5 font-semibold tabular-nums text-[#1B1C18]">
            {item.activeWork !== null ? item.activeWork.toLocaleString("en-IN") : "—"}
            {item.error5xx ? (
              <span className="ml-1.5 text-[#A33A32]">({item.error5xx} 5xx)</span>
            ) : null}
          </dd>
        </div>
      </dl>

      {item.error ? (
        <p className="mt-2.5 rounded-md border border-[#F0D8D4] bg-[#FFF8F7] px-2.5 py-1.5 font-sans text-[11.5px] text-[#A33A32]">
          {item.error}
        </p>
      ) : null}
    </div>
  );
}

export function OperationsMonitorView() {
  const queryClient = useQueryClient();
  const [includeResolved, setIncludeResolved] = useState(false);
  const [severity, setSeverity] = useState<string>("");
  const [resolvingId, setResolvingId] = useState<string | null>(null);
  const [resolvingAll, setResolvingAll] = useState(false);

  const queryParams = new URLSearchParams();
  if (includeResolved) queryParams.set("includeResolved", "1");
  if (severity) queryParams.set("severity", severity);
  const qs = queryParams.toString();

  const { data, isLoading, isFetching, error } = useQuery({
    queryKey: adminQueryKeys.telemetry({ includeResolved, severity }),
    queryFn: () => fetchAdminData<AdminTelemetryResponse>(`/api/admin/telemetry${qs ? `?${qs}` : ""}`),
    refetchInterval: 15_000,
    staleTime: 10_000,
  });

  const handleResolve = async (id: string) => {
    setResolvingId(id);
    try {
      await fetch(`/api/admin/errors/${encodeURIComponent(id)}/resolve`, { method: "PATCH" });
      await queryClient.invalidateQueries({ queryKey: adminQueryKeys.all });
    } finally {
      setResolvingId(null);
    }
  };

  const handleResolveAll = async () => {
    setResolvingAll(true);
    try {
      await fetch("/api/admin/errors/resolve-all", { method: "POST" });
      await queryClient.invalidateQueries({ queryKey: adminQueryKeys.all });
    } finally {
      setResolvingAll(false);
    }
  };

  return (
    <div className="space-y-6">
      <AdminPageHeading
        title="Live Monitor & Faults"
        description="Real-time service runtime, CPU/memory, pending queue work, and centralized error feed across Backend, Calling, Messenger, and Worker."
        action={
          <button
            type="button"
            onClick={() => void queryClient.invalidateQueries({ queryKey: adminQueryKeys.all })}
            disabled={isFetching}
            className="inline-flex h-9 items-center rounded-[6px] border border-[#DCDDD6] bg-white px-3.5 font-sans text-[12px] font-semibold text-[#1B1C18] hover:bg-[#F5F4ED] disabled:opacity-60"
          >
            {isFetching ? "Refreshing…" : "Refresh now"}
          </button>
        }
      />

      {error ? (
        <AdminErrorNotice
          message={error instanceof Error ? error.message : "Failed to load telemetry."}
        />
      ) : null}

      {isLoading && !data ? <AdminLoadingNotice label="Collecting service telemetry…" /> : null}

      {data ? (
        <>
          <section aria-label="Services runtime" className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {data.services.map((svc) => (
              <ServiceCard key={svc.service} item={svc} />
            ))}
          </section>

          <section aria-label="Pending work" className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {[
              ["Queued calls", data.pending.queuedCalls],
              ["Calls in progress", data.pending.callsInProgress],
              ["Failed queue calls", data.pending.failedQueueCalls],
              ["Queued SMS", data.pending.queuedSms],
              ["Failed SMS (24h)", data.pending.failedSms24h],
              ["Open tickets", data.pending.openSupportTickets],
            ].map(([label, val]) => (
              <div key={String(label)} className="rounded-[10px] border border-[#ECEBE5] bg-white p-3.5">
                <p className="font-sans text-[11px] font-semibold uppercase tracking-[0.06em] text-[#747878]">
                  {label}
                </p>
                <p className="mt-1.5 font-newsreader text-[26px] leading-none text-[#1B1C18]">
                  {Number(val).toLocaleString("en-IN")}
                </p>
              </div>
            ))}
          </section>

          <section className="rounded-[10px] border border-[#ECEBE5] bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F2F1EB] pb-4">
              <div>
                <h2 className="font-sans text-[15px] font-semibold text-[#1B1C18]">
                  Faults & Reported Errors
                </h2>
                <p className="mt-0.5 font-sans text-[12px] text-[#747878]">
                  Provider quota errors, 5xx failures, and webhook faults deduplicated over 24h windows.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Filter by severity"
                  value={severity}
                  onChange={(e) => setSeverity(e.target.value)}
                  className="h-8 rounded-[6px] border border-[#DCDDD6] bg-white px-2.5 font-sans text-[12px] text-[#1B1C18]"
                >
                  <option value="">All severities</option>
                  <option value="critical">Critical</option>
                  <option value="error">Error</option>
                  <option value="warning">Warning</option>
                </select>

                <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[6px] border border-[#DCDDD6] bg-white px-2.5 font-sans text-[12px] text-[#1B1C18]">
                  <input
                    type="checkbox"
                    checked={includeResolved}
                    onChange={(e) => setIncludeResolved(e.target.checked)}
                    className="accent-[#644ABB]"
                  />
                  Show resolved
                </label>

                {data.errors.some((e) => !e.resolved) ? (
                  <button
                    type="button"
                    onClick={() => void handleResolveAll()}
                    disabled={resolvingAll}
                    className="h-8 rounded-[6px] bg-[#644ABB] px-3 font-sans text-[12px] font-semibold text-white hover:bg-[#5338A8] disabled:opacity-60"
                  >
                    {resolvingAll ? "Resolving…" : "Resolve all"}
                  </button>
                ) : null}
              </div>
            </div>

            {data.errors.length === 0 ? (
              <div className="py-10 text-center font-sans text-[13px] text-[#747878]">
                No {includeResolved ? "" : "unresolved "}faults reported. All pipelines look healthy.
              </div>
            ) : (
              <div className="divide-y divide-[#F2F1EB]">
                {data.errors.map((errItem: ServiceErrorItem) => (
                  <div key={errItem.id} className="flex flex-col gap-2 py-3.5 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-[4px] border px-1.5 py-0.5 font-sans text-[10.5px] font-semibold uppercase ${
                            SEVERITY_BADGE[errItem.severity] ?? SEVERITY_BADGE.error
                          }`}
                        >
                          {errItem.severity}
                        </span>
                        <span className="rounded-[4px] bg-[#F3F2EC] px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[#1B1C18]">
                          {errItem.service}
                        </span>
                        <span className="rounded-[4px] bg-[#FAF9F5] px-1.5 py-0.5 font-sans text-[11px] text-[#747878]">
                          {errItem.category}
                        </span>
                        <span className="font-sans text-[11px] font-semibold tabular-nums text-[#525552]">
                          {errItem.occurrenceCount}×
                        </span>
                        <span className="font-sans text-[11px] text-[#747878]">
                          Last seen {formatTime(errItem.lastSeenAt)}
                        </span>
                      </div>
                      <p className="font-sans text-[13px] font-medium text-[#1B1C18] break-words">
                        {errItem.message}
                      </p>
                      <p className="font-mono text-[11px] text-[#747878]">
                        {errItem.fingerprint}
                      </p>
                    </div>

                    <div className="shrink-0">
                      {errItem.resolved ? (
                        <span className="inline-flex rounded-[5px] border border-[#CDE5D4] bg-[#EFF8F1] px-2.5 py-1 font-sans text-[11px] font-semibold text-[#34734B]">
                          Resolved
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void handleResolve(errItem.id)}
                          disabled={resolvingId === errItem.id}
                          className="rounded-[6px] border border-[#DCDDD6] bg-white px-2.5 py-1 font-sans text-[11.5px] font-semibold text-[#1B1C18] hover:bg-[#F5F4ED] disabled:opacity-60"
                        >
                          {resolvingId === errItem.id ? "Resolving…" : "Mark resolved"}
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </>
      ) : null}
    </div>
  );
}
