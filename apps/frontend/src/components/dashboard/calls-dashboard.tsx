"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { dashboardKeys } from "@/lib/query/keys";
import type { FormEvent, ReactNode } from "react";
import Link from "next/link";
import { ConfirmDialog } from "@/components/dashboard/accessible-dialog";
import { ToastNotice } from "@/components/dashboard/toast-notice";
import { cancelQueuedCallAction, getLiveCallStatusAction } from "@/app/(dashboard)/dashboard/actions";
import { formatPhoneNumber } from "@/lib/utils/format-phone";

export type CallRecord = {
  id: string;
  contactId: string | null;
  campaignId: string | null;
  contactName: string | null;
  phoneNumber: string | null;
  attemptNumber: number;
  startedAt: string | null;
  endedAt: string | null;
  durationSeconds: number | null;
  outcome: string;
  isBillable: boolean;
  creditsCharged: number;
  summary: string | null;
  interestLevel: string | null;
  sentiment: string | null;
  followUpRequested: boolean;
  costTotal: number | null;
  recordingUrl: string | null;
  campaignName: string | null;
};

type LiveQueueEntry = {
  id: string;
  contactName: string | null;
  phoneNumber: string | null;
  campaignName: string | null;
  status: "pending" | "in_progress";
  scheduledFor: string | null;
  updatedAt: string | null;
};

type LiveCallStatus = {
  pendingCount: number;
  inProgressCount: number;
  duePendingCount: number;
  nextPendingAt: string | null;
  entries: LiveQueueEntry[];
};

export type CallFilters = {
  search: string;
  outcome: string;
  sentiment: string;
  interestLevel: string;
  startDate: string;
  endDate: string;
  limit: number;
  offset: number;
};

const OUTCOME_LABELS: Record<string, string> = {
  connected: "Connected",
  no_answer: "No answer",
  busy: "Busy",
  voicemail: "Voicemail",
  dropped_early: "Dropped early",
  failed: "Failed",
};

const OUTCOME_STYLES: Record<string, string> = {
  connected: "border-[#CDE5D4] bg-[#EFF8F1] text-[#34734B]",
  no_answer: "border-[#E5E1D5] bg-[#F7F5EF] text-[#696B62]",
  busy: "border-[#F0DFB8] bg-[#FFFAEC] text-[#8A6826]",
  voicemail: "border-[#D9DDE7] bg-[#F2F4F8] text-[#59647C]",
  dropped_early: "border-[#F0DFB8] bg-[#FFFAEC] text-[#8A6826]",
  failed: "border-[#F0D8D4] bg-[#FFF8F7] text-[#A33A32]",
};

function normalizeSearchText(value: string | null | undefined): string {
  return (value ?? "").toLowerCase().trim();
}

function levenshteinDistance(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;

  const prev = Array.from({ length: b.length + 1 }, (_, idx) => idx);
  for (let i = 1; i <= a.length; i++) {
    let currPrev = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      const nextVal = Math.min(
        prev[j] + 1,
        currPrev + 1,
        prev[j - 1] + cost,
      );
      prev[j - 1] = currPrev;
      currPrev = nextVal;
    }
    prev[b.length] = currPrev;
  }
  return prev[b.length];
}

function computeClosenessScore(call: CallRecord, rawQuery: string): number {
  const query = normalizeSearchText(rawQuery);
  if (!query) return 0;

  const candidates = [
    { text: normalizeSearchText(call.contactName), weight: 1.3 },
    { text: normalizeSearchText(call.phoneNumber), weight: 1.2 },
    { text: normalizeSearchText(call.campaignName), weight: 1.0 },
    { text: normalizeSearchText(call.summary), weight: 0.9 },
    { text: normalizeSearchText(call.outcome.replaceAll("_", " ")), weight: 0.8 },
  ];

  let bestScore = -1;

  for (const { text, weight } of candidates) {
    if (!text) continue;

    if (text === query) {
      bestScore = Math.max(bestScore, 100 * weight);
      continue;
    }

    if (text.startsWith(query)) {
      bestScore = Math.max(bestScore, (88 + (query.length / Math.max(text.length, 1)) * 10) * weight);
      continue;
    }

    if (text.includes(query)) {
      bestScore = Math.max(bestScore, (72 + (query.length / Math.max(text.length, 1)) * 14) * weight);
      continue;
    }

    const words = text.split(/[\s._-]+/).filter(Boolean);
    for (const word of words) {
      if (word.startsWith(query)) {
        bestScore = Math.max(bestScore, 78 * weight);
      } else if (word.includes(query)) {
        bestScore = Math.max(bestScore, 66 * weight);
      }
    }

    const maxLen = Math.max(query.length, text.length, 1);
    if (text.length <= query.length + 6) {
      const dist = levenshteinDistance(query, text);
      const similarity = Math.max(0, 1 - dist / maxLen);
      bestScore = Math.max(bestScore, similarity * 60 * weight);
    } else {
      const step = Math.max(1, Math.floor(Math.max(query.length, 3) / 2));
      for (let i = 0; i <= Math.max(0, text.length - query.length); i += step) {
        const slice = text.slice(i, i + query.length);
        const dist = levenshteinDistance(query, slice);
        const similarity = Math.max(0, 1 - dist / Math.max(query.length, 1));
        bestScore = Math.max(bestScore, similarity * 52 * weight);
      }
    }
  }

  return bestScore;
}

function formatNumber(value: number): string {
  return new Intl.NumberFormat("en-IN").format(value);
}

function formatDate(value: string | null): string {
  if (!value) return "Time unavailable";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Time unavailable";

  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

function formatDuration(seconds: number | null): string {
  if (seconds === null || seconds < 0) return "—";
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;
  return minutes > 0 ? `${minutes}m ${remainingSeconds}s` : `${remainingSeconds}s`;
}

function Badge({
  children,
  tone = "neutral",
}: {
  children: ReactNode;
  tone?: "neutral" | "green" | "purple" | "amber" | "red";
}) {
  const dots = {
    neutral: "bg-[#8E918B]",
    green: "bg-[#2F7A4D]",
    purple: "bg-[#644ABB]",
    amber: "bg-[#B87D1E]",
    red: "bg-[#C24138]",
  };

  return (
    <span className="inline-flex items-center gap-1.5 rounded-[5px] border border-[#E6E5DD] bg-[#FAF9F5] px-2 py-0.5 font-['Space_Grotesk'] text-[12px] font-medium text-[#2E302B]">
      <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${dots[tone]}`} aria-hidden="true" />
      {children}
    </span>
  );
}

function MetricCard({
  label,
  value,
  detail,
}: {
  label: string;
  value: string;
  detail: string;
}) {
  return (
    <div className="rounded-[8px] border border-[#ECEBE5] bg-[#FFFEFB] px-4 py-4 sm:px-5">
      <p className="font-['Space_Grotesk'] text-[13px] font-medium text-[#747878]">{label}</p>
      <p className="mt-2 font-['Newsreader'] text-[32px] leading-none tracking-[-0.5px] text-[#1B1C18]">{value}</p>
      <p className="mt-2 font-['Space_Grotesk'] text-[12px] text-[#92938C]">{detail}</p>
    </div>
  );
}

function filterHref(filters: CallFilters, changes: Partial<CallFilters>) {
  const next = { ...filters, ...changes };
  const query = new URLSearchParams();
  if (next.search) query.set("search", next.search);
  if (next.outcome) query.set("outcome", next.outcome);
  if (next.sentiment) query.set("sentiment", next.sentiment);
  if (next.interestLevel) query.set("interestLevel", next.interestLevel);
  if (next.startDate) query.set("startDate", next.startDate);
  if (next.endDate) query.set("endDate", next.endDate);
  query.set("limit", String(next.limit));
  query.set("offset", String(next.offset));
  const serialized = query.toString();
  return serialized ? `/dashboard/calls?${serialized}` : "/dashboard/calls";
}


export function CallsDashboard({
  calls,
  total,
  filters,
  initialError,
  refreshCalls,
  refreshingCalls,
}: {
  calls: CallRecord[];
  total: number;
  filters: CallFilters;
  initialError: string | null;
  refreshCalls: () => Promise<unknown>;
  refreshingCalls: boolean;
}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [searchInput, setSearchInput] = useState(filters.search);
  const [outcomeInput, setOutcomeInput] = useState(filters.outcome);
  const [sentimentInput, setSentimentInput] = useState(filters.sentiment);
  const [interestInput, setInterestInput] = useState(filters.interestLevel);
  const [startDateInput, setStartDateInput] = useState(filters.startDate);
  const [endDateInput, setEndDateInput] = useState(filters.endDate);
  const [callRefreshError, setCallRefreshError] = useState<string | null>(null);

  useEffect(() => {
    setSearchInput(filters.search);
    setOutcomeInput(filters.outcome);
    setSentimentInput(filters.sentiment);
    setInterestInput(filters.interestLevel);
    setStartDateInput(filters.startDate);
    setEndDateInput(filters.endDate);
  }, [filters]);

  const hasSelectedCallFilter = Boolean(
    searchInput.trim() ||
      outcomeInput ||
      sentimentInput ||
      interestInput ||
      startDateInput ||
      endDateInput,
  );

  const hasCallFilterChanges =
    searchInput.trim() !== filters.search ||
    outcomeInput !== filters.outcome ||
    sentimentInput !== filters.sentiment ||
    interestInput !== filters.interestLevel ||
    startDateInput !== filters.startDate ||
    endDateInput !== filters.endDate;

  const canApplyCallFilter = hasSelectedCallFilter && hasCallFilterChanges;
  const hasAnyAppliedOrSelectedCallFilter = Boolean(
    hasSelectedCallFilter ||
      filters.search ||
      filters.outcome ||
      filters.sentiment ||
      filters.interestLevel ||
      filters.startDate ||
      filters.endDate,
  );

  const handleApplyCallFilters = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!canApplyCallFilter) return;
    router.push(
      filterHref(filters, {
        search: searchInput.trim(),
        outcome: outcomeInput,
        sentiment: sentimentInput,
        interestLevel: interestInput,
        startDate: startDateInput,
        endDate: endDateInput,
        offset: 0,
      }),
    );
  };

  const handleClearCallFilters = () => {
    setSearchInput("");
    setOutcomeInput("");
    setSentimentInput("");
    setInterestInput("");
    setStartDateInput("");
    setEndDateInput("");
    router.push("/dashboard/calls");
  };

  const handleRefreshCalls = async () => {
    setCallRefreshError(null);
    try {
      await refreshCalls();
    } catch (error) {
      setCallRefreshError(
        error instanceof Error ? error.message : "Call history could not be refreshed.",
      );
    }
  };

  const [liveRefreshKey, setLiveRefreshKey] = useState(0);
  const [liveStatus, setLiveStatus] = useState<LiveCallStatus>({
    pendingCount: 0,
    inProgressCount: 0,
    duePendingCount: 0,
    nextPendingAt: null,
    entries: [],
  });
  const [liveStatusError, setLiveStatusError] = useState<string | null>(null);
  const [cancellingQueueId, setCancellingQueueId] = useState<string | null>(null);
  const [queueActionError, setQueueActionError] = useState<string | null>(null);
  const [pendingCancelEntry, setPendingCancelEntry] = useState<LiveQueueEntry | null>(null);

  useEffect(() => {
    let disposed = false;
    let timer: number | undefined;

    const refreshLiveStatus = async () => {
      if (document.visibilityState === "hidden") return;

      try {
        const result = await getLiveCallStatusAction();
        if (disposed) return;

        if (!result.ok) {
          setLiveStatusError(result.error || "Live call status is temporarily unavailable.");
          timer = window.setTimeout(refreshLiveStatus, 15000);
          return;
        }

        if (!result.data) {
          setLiveStatusError("Live call status is temporarily unavailable.");
          timer = window.setTimeout(refreshLiveStatus, 15000);
          return;
        }

        const data = result.data;
        const entries = Array.isArray(data.entries)
          ? data.entries.filter((entry): entry is LiveQueueEntry =>
              typeof entry === "object" && entry !== null &&
              typeof (entry as LiveQueueEntry).id === "string" &&
              ((entry as LiveQueueEntry).status === "pending" || (entry as LiveQueueEntry).status === "in_progress"),
            )
          : [];
        const nextStatus: LiveCallStatus = {
          pendingCount: typeof data.pendingCount === "number" ? data.pendingCount : 0,
          inProgressCount: typeof data.inProgressCount === "number" ? data.inProgressCount : 0,
          duePendingCount: typeof data.duePendingCount === "number" ? data.duePendingCount : 0,
          nextPendingAt: typeof data.nextPendingAt === "string" ? data.nextPendingAt : null,
          entries,
        };
        setLiveStatus(nextStatus);
        setLiveStatusError(null);

        const hasImmediateWork = nextStatus.inProgressCount > 0 || nextStatus.duePendingCount > 0;
        if (hasImmediateWork) {
          timer = window.setTimeout(refreshLiveStatus, 8000);
        } else if (nextStatus.pendingCount > 0 && nextStatus.nextPendingAt) {
          const nextAttemptAt = new Date(nextStatus.nextPendingAt).getTime();
          const waitMs = Number.isFinite(nextAttemptAt)
            ? Math.max(1000, nextAttemptAt - Date.now())
            : 30000;
          timer = window.setTimeout(refreshLiveStatus, waitMs);
        }
      } catch (error) {
        if (disposed) return;
        setLiveStatusError(error instanceof Error ? error.message : "Live call status is temporarily unavailable.");
        timer = window.setTimeout(refreshLiveStatus, 15000);
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        if (timer !== undefined) window.clearTimeout(timer);
        void refreshLiveStatus();
      }
    };

    void refreshLiveStatus();
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      disposed = true;
      if (timer !== undefined) window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [liveRefreshKey]);

  const [callNotice, setCallNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!callNotice) return;
    const timer = window.setTimeout(() => {
      setCallNotice(null);
    }, 3000);
    return () => window.clearTimeout(timer);
  }, [callNotice]);

  const handleCancelQueuedCall = (entry: LiveQueueEntry) => {
    if (entry.status !== "pending" || cancellingQueueId) return;
    setQueueActionError(null);
    setPendingCancelEntry(entry);
  };

  const confirmCancelQueuedCall = async () => {
    const entry = pendingCancelEntry;
    if (!entry || cancellingQueueId) return;
    const recipient = entry.contactName || formatPhoneNumber(entry.phoneNumber) || "this recipient";

    setCancellingQueueId(entry.id);
    setQueueActionError(null);
    const result = await cancelQueuedCallAction(entry.id);
    setCancellingQueueId(null);

    if (!result.ok) {
      setQueueActionError(result.error || "The queued call could not be cancelled.");
      setLiveRefreshKey((value) => value + 1);
      return;
    }

    setLiveStatus((current) => ({
      ...current,
      pendingCount: Math.max(0, current.pendingCount - 1),
      duePendingCount: Math.max(0, current.duePendingCount - (entry.scheduledFor && new Date(entry.scheduledFor).getTime() <= Date.now() ? 1 : 0)),
      entries: current.entries.filter((item) => item.id !== entry.id),
    }));
    setCallNotice(`Queued call to ${recipient} cancelled.`);
    setPendingCancelEntry(null);
    setLiveRefreshKey((value) => value + 1);
    void Promise.all([
      queryClient.invalidateQueries({ queryKey: dashboardKeys.calls().slice(0, 2) }),
      queryClient.invalidateQueries({ queryKey: dashboardKeys.workspaceSetup() }),
    ]);
    router.refresh();
  };

  const trimmedSearch = searchInput.trim();
  const { visibleCalls, hasDirectMatch } = useMemo(() => {
    if (!trimmedSearch) {
      return { visibleCalls: calls, hasDirectMatch: true };
    }

    const normalizedQuery = normalizeSearchText(trimmedSearch);
    const ranked = calls.map((call, idx) => {
      const fields = [
        normalizeSearchText(call.contactName),
        normalizeSearchText(call.phoneNumber),
        normalizeSearchText(call.campaignName),
        normalizeSearchText(call.summary),
        normalizeSearchText(call.outcome.replaceAll("_", " ")),
      ];
      const isDirect = fields.some((val) => val.includes(normalizedQuery));
      const score = computeClosenessScore(call, trimmedSearch);
      return { call, idx, isDirect, score };
    });

    const anyDirect = ranked.some((entry) => entry.isDirect);
    const sorted = [...ranked].sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return a.idx - b.idx;
    });

    if (anyDirect) {
      return {
        visibleCalls: sorted
          .filter((entry) => entry.isDirect || entry.score >= 42)
          .map((entry) => entry.call),
        hasDirectMatch: true,
      };
    }

    return {
      visibleCalls: sorted.map((entry) => entry.call),
      hasDirectMatch: false,
    };
  }, [calls, trimmedSearch]);

  const connectedOnPage = visibleCalls.filter((call) => call.outcome === "connected").length;
  const followUpsOnPage = visibleCalls.filter((call) => call.followUpRequested).length;
  const creditsOnPage = visibleCalls.reduce((sum, call) => sum + call.creditsCharged, 0);
  const currentPage = Math.floor(filters.offset / filters.limit) + 1;
  const pageCount = Math.max(1, Math.ceil(total / filters.limit));
  const firstResult = total === 0 ? 0 : filters.offset + 1;
  const lastResult = Math.min(filters.offset + filters.limit, total);


  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-['Newsreader'] text-[36px] leading-tight tracking-[-0.8px] text-[#1B1C18] sm:text-[42px]">
            Calls
          </h1>
          <p className="mt-2 max-w-[620px] font-['Space_Grotesk'] text-[14px] leading-[1.55] text-[#747878]">
            Review call outcomes, conversation summaries, recordings and AI-generated insights.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/dashboard/testing"
            className="inline-flex h-10 items-center gap-2 rounded-[5px] border border-[#DCDDD6] bg-white px-4 font-['Space_Grotesk'] text-[13px] font-semibold text-[#444748] transition-colors hover:bg-[#F7F6F1] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7852D6]"
          >
            Place test call →
          </Link>
        </div>
      </header>

      <ToastNotice message={callNotice} onDismiss={() => setCallNotice(null)} />
      <ConfirmDialog
        open={pendingCancelEntry !== null}
        title="Cancel queued call?"
        description={`Cancel the queued call to ${pendingCancelEntry?.contactName || formatPhoneNumber(pendingCancelEntry?.phoneNumber) || "this recipient"}? It will not be attempted.`}
        confirmLabel="Cancel call"
        busy={cancellingQueueId !== null}
        onCancel={() => setPendingCancelEntry(null)}
        onConfirm={() => void confirmCancelQueuedCall()}
      />

      {initialError ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[6px] border border-[#F0D8D4] bg-[#FFF8F7] px-4 py-3">
          <p className="font-['Space_Grotesk'] text-[14px] leading-[1.55] text-[#A33A32]">
            Calls could not be loaded: {initialError}
          </p>
          <Link href="/dashboard/calls" className="rounded-[4px] border border-[#E5C7C3] bg-white px-3 py-2 font-['Space_Grotesk'] text-[13px] font-semibold text-[#8D3028]">
            Try again
          </Link>
        </div>
      ) : null}

      {(liveStatus.pendingCount > 0 || liveStatus.inProgressCount > 0 || liveStatusError) ? (
        <section className="overflow-hidden rounded-[8px] border border-[#E8E3F2] bg-white" aria-live="polite">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#ECEBE5] px-4 py-3 sm:px-5">
            <div>
              <h2 className="font-['Space_Grotesk'] text-[15px] font-semibold text-[#1B1C18]">Live call activity</h2>
              <p className="mt-1 font-['Space_Grotesk'] text-[12px] text-[#85877F]">Updates automatically while calls are queued or in progress.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Badge tone="purple">{formatNumber(liveStatus.pendingCount)} pending</Badge>
              <Badge tone="green">{formatNumber(liveStatus.inProgressCount)} in progress</Badge>
            </div>
          </div>
          {liveStatusError ? (
            <p className="px-4 py-3 font-['Space_Grotesk'] text-[13px] text-[#8A6826]">Live status could not refresh. Retrying automatically.</p>
          ) : null}
          {queueActionError ? (
            <p role="alert" className="px-4 py-3 font-['Space_Grotesk'] text-[13px] text-[#A33A32]">{queueActionError}</p>
          ) : null}
          {liveStatus.entries.length > 0 ? (
            <div className="divide-y divide-[#F0EFE9]">
              {liveStatus.entries.slice(0, 8).map((entry) => (
                <div key={entry.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 sm:px-5">
                  <div className="min-w-0">
                    <p className="truncate font-['Space_Grotesk'] text-[13px] font-semibold text-[#1B1C18]">{entry.contactName || formatPhoneNumber(entry.phoneNumber) || "Unknown recipient"}</p>
                    <p className="mt-0.5 truncate font-['Space_Grotesk'] text-[12px] text-[#92938C]">{entry.campaignName || "Direct call"}{entry.phoneNumber && entry.contactName ? ` · ${formatPhoneNumber(entry.phoneNumber)}` : ""}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge tone={entry.status === "in_progress" ? "green" : "amber"}>{entry.status === "in_progress" ? "Calling now" : "Queued"}</Badge>
                    {entry.status === "pending" ? (
                      <button
                        type="button"
                        onClick={() => void handleCancelQueuedCall(entry)}
                        disabled={cancellingQueueId !== null}
                        className="rounded-[5px] border border-[#E7C9C5] bg-white px-3 py-1.5 font-['Space_Grotesk'] text-[12px] font-semibold text-[#A33A32] transition-colors hover:bg-[#FFF5F3] disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {cancellingQueueId === entry.id ? "Cancelling…" : "Cancel"}
                      </button>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          ) : null}
        </section>
      ) : null}

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="Call metrics for current filter">
        <MetricCard label="Matching calls" value={formatNumber(total)} detail="Across all matching results" />
        <MetricCard label="Connected calls" value={formatNumber(connectedOnPage)} detail="On this page" />
        <MetricCard label="Follow-ups requested" value={formatNumber(followUpsOnPage)} detail="On this page" />
        <MetricCard label="Credits charged" value={formatNumber(creditsOnPage)} detail="On this page" />
      </section>

      <section className="overflow-hidden rounded-[8px] border border-[#ECEBE5] bg-white">
        <div className="border-b border-[#ECEBE5] p-4 sm:p-5">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-['Space_Grotesk'] text-[15px] font-semibold text-[#1B1C18] sm:text-[16px]">Call history</h2>
              <p className="mt-1 font-['Space_Grotesk'] text-[13px] text-[#85877F]">
                Search and filter calls recorded in this workspace.
              </p>
              {callRefreshError ? (
                <p role="alert" className="mt-1 font-['Space_Grotesk'] text-[12px] text-[#A33A32]">
                  {callRefreshError}
                </p>
              ) : null}
            </div>
            <button
              type="button"
              onClick={() => void handleRefreshCalls()}
              disabled={refreshingCalls}
              className="inline-flex h-9 items-center gap-2 rounded-[5px] border border-[#DCDDD6] bg-white px-3 font-['Space_Grotesk'] text-[13px] font-semibold text-[#444748] transition-colors hover:bg-[#F7F6F1] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7852D6] disabled:cursor-not-allowed disabled:opacity-55"
            >
              <svg
                viewBox="0 0 24 24"
                className={`h-3.5 w-3.5 ${refreshingCalls ? "animate-spin" : ""}`}
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M20 7v5h-5" />
                <path d="M4.9 9a7.5 7.5 0 0 1 12.4-2L20 12M4 17v-5h5" />
                <path d="M19.1 15a7.5 7.5 0 0 1-12.4 2L4 12" />
              </svg>
              {refreshingCalls ? "Refreshing…" : "Refresh"}
            </button>
          </div>

          <form onSubmit={handleApplyCallFilters} className="grid gap-3 sm:grid-cols-2 xl:grid-cols-6">
            <label className="sm:col-span-2 xl:col-span-2">
              <span className="mb-1.5 block font-['Space_Grotesk'] text-[12px] font-semibold text-[#747878]">SEARCH</span>
              <input
                type="search"
                name="search"
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                placeholder="Contact, phone or summary"
                maxLength={200}
                className="h-10 w-full rounded-[5px] border border-[#E5E4DC] bg-[#FFFEFB] px-3 font-['Space_Grotesk'] text-[14px] text-[#1B1C18] outline-none focus:border-[#7852D6]"
              />
            </label>

            <label>
              <span className="mb-1.5 block font-['Space_Grotesk'] text-[12px] font-semibold text-[#747878]">OUTCOME</span>
              <select name="outcome" value={outcomeInput} onChange={(event) => setOutcomeInput(event.target.value)} className="h-10 w-full rounded-[5px] border border-[#E5E4DC] bg-[#FFFEFB] px-2.5 font-['Space_Grotesk'] text-[13px] text-[#1B1C18] outline-none focus:border-[#7852D6]">
                <option value="">All outcomes</option>
                <option value="connected">Connected</option>
                <option value="no_answer">No answer</option>
                <option value="busy">Busy</option>
                <option value="voicemail">Voicemail</option>
                <option value="dropped_early">Dropped early</option>
                <option value="failed">Failed</option>
              </select>
            </label>

            <label>
              <span className="mb-1.5 block font-['Space_Grotesk'] text-[12px] font-semibold text-[#747878]">SENTIMENT</span>
              <select name="sentiment" value={sentimentInput} onChange={(event) => setSentimentInput(event.target.value)} className="h-10 w-full rounded-[5px] border border-[#E5E4DC] bg-[#FFFEFB] px-2.5 font-['Space_Grotesk'] text-[13px] text-[#1B1C18] outline-none focus:border-[#7852D6]">
                <option value="">All sentiments</option>
                <option value="positive">Positive</option>
                <option value="neutral">Neutral</option>
                <option value="negative">Negative</option>
              </select>
            </label>

            <label>
              <span className="mb-1.5 block font-['Space_Grotesk'] text-[12px] font-semibold text-[#747878]">INTEREST</span>
              <select name="interestLevel" value={interestInput} onChange={(event) => setInterestInput(event.target.value)} className="h-10 w-full rounded-[5px] border border-[#E5E4DC] bg-[#FFFEFB] px-2.5 font-['Space_Grotesk'] text-[13px] text-[#1B1C18] outline-none focus:border-[#7852D6]">
                <option value="">All levels</option>
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
                <option value="unknown">Unknown</option>
              </select>
            </label>

            <label>
              <span className="mb-1.5 block font-['Space_Grotesk'] text-[12px] font-semibold text-[#747878]">FROM</span>
              <input type="date" name="startDate" value={startDateInput} onChange={(event) => setStartDateInput(event.target.value)} className="h-10 w-full rounded-[5px] border border-[#E5E4DC] bg-[#FFFEFB] px-2 font-['Space_Grotesk'] text-[13px] text-[#1B1C18] outline-none focus:border-[#7852D6]" />
            </label>

            <label>
              <span className="mb-1.5 block font-['Space_Grotesk'] text-[12px] font-semibold text-[#747878]">TO</span>
              <input type="date" name="endDate" value={endDateInput} min={startDateInput || undefined} onChange={(event) => setEndDateInput(event.target.value)} className="h-10 w-full rounded-[5px] border border-[#E5E4DC] bg-[#FFFEFB] px-2 font-['Space_Grotesk'] text-[13px] text-[#1B1C18] outline-none focus:border-[#7852D6]" />
            </label>

            <div className="flex items-end gap-2 sm:col-span-2 xl:col-span-6">
              <button
                type="submit"
                disabled={!canApplyCallFilter}
                className="h-10 rounded-[5px] bg-[#1B1C18] px-5 font-['Space_Grotesk'] text-[13px] font-semibold text-white transition-colors hover:bg-[#34352F] disabled:cursor-not-allowed disabled:opacity-45"
              >
                Apply filters
              </button>
              <button
                type="button"
                onClick={handleClearCallFilters}
                disabled={!hasAnyAppliedOrSelectedCallFilter}
                className="inline-flex h-10 items-center rounded-[5px] border border-[#DCDDD6] bg-white px-4 font-['Space_Grotesk'] text-[13px] font-semibold text-[#444748] transition-colors hover:bg-[#F7F6F1] disabled:cursor-not-allowed disabled:opacity-45"
              >
                Clear
              </button>
            </div>
          </form>
        </div>

        {visibleCalls.length > 0 ? (
          <>
            {trimmedSearch && !hasDirectMatch ? (
              <div className="border-b border-[#ECEBE5] bg-[#FFFEFB] px-4 py-2.5 sm:px-5">
                <p className="font-['Space_Grotesk'] text-[13px] text-[#747878]">
                  No exact match for <span className="font-semibold text-[#1B1C18]">"{trimmedSearch}"</span> — showing closest matches sorted by similarity.
                </p>
              </div>
            ) : null}
            <div className="divide-y divide-[#F0EFE9]">
              {visibleCalls.map((call) => {
                const outcomeTone = call.outcome === "connected" ? "green" : call.outcome === "failed" ? "red" : call.outcome === "busy" || call.outcome === "dropped_early" ? "amber" : "neutral";
                const interestTone = call.interestLevel === "high" ? "green" : call.interestLevel === "medium" ? "purple" : "neutral";

                return (
                  <Link
                    key={call.id}
                    href={`/dashboard/calls/${encodeURIComponent(call.id)}`}
                    className="grid gap-3 px-4 py-4 transition-colors hover:bg-[#FFFEFB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#7852D6] sm:px-5 lg:grid-cols-[minmax(0,1.25fr)_minmax(130px,0.7fr)_minmax(150px,0.8fr)_auto] lg:items-center"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-['Space_Grotesk'] text-[15px] font-semibold text-[#1B1C18]">
                        {call.contactName || "Unknown contact"}
                      </p>
                      <p className="mt-1 truncate font-['Space_Grotesk'] text-[13px] text-[#747878]">
                        {formatPhoneNumber(call.phoneNumber) || "No phone number"}
                        {call.campaignName ? ` · ${call.campaignName}` : ""}
                      </p>
                      <p className="mt-1 font-['Space_Grotesk'] text-[12px] text-[#92938C]">{formatDate(call.startedAt)}</p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone={outcomeTone}>{OUTCOME_LABELS[call.outcome] ?? call.outcome.replaceAll("_", " ")}</Badge>
                      {call.followUpRequested ? <Badge tone="purple">Follow-up</Badge> : null}
                      {call.recordingUrl ? (
                        <span
                          className="inline-flex items-center gap-1 rounded-[5px] border border-[#E6E5DD] bg-white px-2 py-0.5 font-['Space_Grotesk'] text-[12px] font-medium text-[#525552]"
                          title="Saved audio recording available to play"
                        >
                          <svg className="h-2.5 w-2.5 text-[#525552]" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
                            <path d="M2.5 6.5v3M5.5 4v8M8.5 5.5v5M11.5 3.5v9M14 6.5v3" />
                          </svg>
                          Audio saved
                        </span>
                      ) : (call.startedAt && Date.now() - new Date(call.startedAt).getTime() < 120_000) ? (
                        <span
                          className="inline-flex items-center gap-1.5 rounded-[5px] border border-[#E9E5F5] bg-[#FAF8FE] px-2 py-0.5 font-['Space_Grotesk'] text-[12px] font-medium text-[#7852D6]"
                          title="Recording is processing, usually ready within ~60s"
                        >
                          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#7852D6]" aria-hidden="true" />
                          Processing audio…
                        </span>
                      ) : null}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {call.interestLevel ? (
                        <span className="inline-flex items-center rounded-[5px] border border-[#ECEBE5] bg-[#FAF9F5] px-2 py-0.5 font-['Space_Grotesk'] text-[12px] font-medium capitalize text-[#525552]">
                          {call.interestLevel} interest
                        </span>
                      ) : null}
                      {call.sentiment ? (
                        <span className="inline-flex items-center rounded-[5px] border border-[#ECEBE5] bg-white px-2 py-0.5 font-['Space_Grotesk'] text-[12px] font-medium capitalize text-[#666A68]">
                          {call.sentiment}
                        </span>
                      ) : null}
                    </div>

                    <div className="flex items-center justify-between gap-4 lg:justify-end">
                      <div className="text-left lg:text-right">
                        <p className="font-['Space_Grotesk'] text-[14px] font-semibold text-[#1B1C18]">{formatDuration(call.durationSeconds)}</p>
                        <p className="mt-1 font-['Space_Grotesk'] text-[12px] text-[#92938C]">{formatNumber(call.creditsCharged)} credits</p>
                      </div>
                      <span className="font-['Space_Grotesk'] text-[13px] font-semibold text-[#7852D6]">Details →</span>
                    </div>
                  </Link>
                );
              })}
            </div>
          </>
        ) : (
          <div className="flex flex-col items-center px-5 py-14 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#F2EEFA] text-[#705AA8]">
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M6.5 3.5h3l1.5 4-2 1.8a15 15 0 0 0 5.7 5.7l1.8-2 4 1.5v3c0 1.1-.9 2-2 2A15.5 15.5 0 0 1 4.5 5.5c0-1.1.9-2 2-2Z" />
              </svg>
            </span>
            <h3 className="mt-4 font-['Newsreader'] text-[25px] leading-tight text-[#1B1C18] sm:text-[26px]">{total === 0 ? "No calls recorded yet" : "No calls match these filters"}</h3>
            <p className="mt-2 max-w-[390px] font-['Space_Grotesk'] text-[13px] leading-5 text-[#85877F]">
              {total === 0 ? "Completed calls will appear here with their outcomes, summaries and conversation details." : "Try changing your search, date range or filters."}
            </p>
            {total === 0 ? (
              <p className="mt-3 font-['Space_Grotesk'] text-[12px] text-[#92938C]">Test calls and campaign calls are recorded here after completion.</p>
            ) : (
              <Link href="/dashboard/calls" className="mt-4 rounded-[5px] border border-[#DCDDD6] px-4 py-2 font-['Space_Grotesk'] text-[13px] font-semibold text-[#444748]">Clear filters</Link>
            )}
          </div>
        )}

        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-[#ECEBE5] px-4 py-3 sm:px-5">
          <p className="font-['Space_Grotesk'] text-[12px] tabular-nums text-[#85877F]">
            Showing {formatNumber(firstResult)}–{formatNumber(lastResult)} of {formatNumber(total)} calls
          </p>
          <div className="flex items-center gap-2">
            <Link
              aria-disabled={filters.offset <= 0}
              tabIndex={filters.offset <= 0 ? -1 : 0}
              href={filterHref(filters, { offset: Math.max(0, filters.offset - filters.limit) })}
              className={`rounded-[5px] border px-3 py-2 font-['Space_Grotesk'] text-[12px] font-semibold ${filters.offset <= 0 ? "pointer-events-none border-[#ECEBE5] text-[#B7B8B2]" : "border-[#DCDDD6] text-[#444748] hover:bg-[#F7F6F1]"}`}
            >
              Previous
            </Link>
            <span className="min-w-[70px] text-center font-['Space_Grotesk'] text-[12px] tabular-nums text-[#747878]">Page {currentPage} / {pageCount}</span>
            <Link
              aria-disabled={filters.offset + filters.limit >= total}
              tabIndex={filters.offset + filters.limit >= total ? -1 : 0}
              href={filterHref(filters, { offset: filters.offset + filters.limit })}
              className={`rounded-[5px] border px-3 py-2 font-['Space_Grotesk'] text-[12px] font-semibold ${filters.offset + filters.limit >= total ? "pointer-events-none border-[#ECEBE5] text-[#B7B8B2]" : "border-[#DCDDD6] text-[#444748] hover:bg-[#F7F6F1]"}`}
            >
              Next
            </Link>
          </div>
        </footer>
      </section>


    </div>
  );
}
