"use client";

import { useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  AdminEmptyNotice,
  AdminErrorNotice,
  AdminLoadingNotice,
  AdminPageHeading,
  AdminPagination,
  formatAdminDate,
} from "@/components/admin-data-ui";
import { fetchAdminData } from "@/lib/api/admin-data";
import { adminQueryKeys } from "@/lib/query/keys";
import type { AdminAuditLogsResponse } from "@/types/admin";

const PAGE_SIZE = 25;

export function AuditLogsView() {
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [offset, setOffset] = useState(0);
  const query = useQuery({
    queryKey: adminQueryKeys.auditLogs({ search, offset }),
    queryFn: () => {
      const params = new URLSearchParams({ limit: String(PAGE_SIZE), offset: String(offset) });
      if (search) params.set("search", search);
      return fetchAdminData<AdminAuditLogsResponse>(`/api/admin/audit-logs?${params}`);
    },
    staleTime: 30_000,
  });

  const submitSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSearch(searchInput.trim());
    setOffset(0);
  };

  return (
    <div className="space-y-5">
      <AdminPageHeading
        title="Audit logs"
        description="Recent recorded actions across platform workspaces. Sensitive event metadata is not exposed here."
      />
      <form onSubmit={submitSearch} className="flex flex-wrap gap-2">
        <input
          value={searchInput}
          onChange={(event) => setSearchInput(event.target.value)}
          aria-label="Search audit logs"
          placeholder="Search action, user, or organization"
          className="h-9 w-full max-w-sm rounded-[6px] border border-[#DCDDD6] bg-white px-3 font-sans text-[13px] text-[#1B1C18] outline-none focus:border-[#7852D6]"
        />
        <button
          type="submit"
          className="h-9 rounded-[6px] bg-[#1B1C18] px-4 font-sans text-[12px] font-semibold text-white hover:bg-[#34352F]"
        >
          Search
        </button>
      </form>

      {query.error ? (
        <AdminErrorNotice message={query.error instanceof Error ? query.error.message : "Unable to load audit logs."} />
      ) : null}
      {query.isLoading && !query.data ? <AdminLoadingNotice label="Loading audit history…" /> : null}
      {query.data?.auditLogs.length === 0 ? (
        <AdminEmptyNotice>No audit events match this search.</AdminEmptyNotice>
      ) : null}
      {query.data && query.data.auditLogs.length > 0 ? (
        <div className="overflow-hidden rounded-[10px] border border-[#ECEBE5] bg-white">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] border-collapse text-left">
              <thead className="bg-[#FAF9F5] font-sans text-[11px] uppercase tracking-[0.06em] text-[#747878]">
                <tr>
                  <th className="px-4 py-3 font-semibold">Action</th>
                  <th className="px-4 py-3 font-semibold">Actor</th>
                  <th className="px-4 py-3 font-semibold">Organization</th>
                  <th className="px-4 py-3 font-semibold">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F2F1EB]">
                {query.data.auditLogs.map((entry) => (
                  <tr key={entry.id} className="font-sans text-[12px] text-[#1B1C18]">
                    <td className="px-4 py-3 font-medium">{entry.action}</td>
                    <td className="px-4 py-3">
                      {entry.actorName || entry.actorEmail || "System"}
                      {entry.actorName && entry.actorEmail ? (
                        <span className="mt-0.5 block text-[11px] text-[#747878]">{entry.actorEmail}</span>
                      ) : null}
                    </td>
                    <td className="px-4 py-3">{entry.organizationName || "—"}</td>
                    <td className="px-4 py-3 text-[#747878]">{formatAdminDate(entry.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="border-t border-[#ECEBE5] px-4 py-3">
            <AdminPagination
              offset={offset}
              limit={PAGE_SIZE}
              total={query.data.total}
              onPrevious={() => setOffset(Math.max(0, offset - PAGE_SIZE))}
              onNext={() => setOffset(offset + PAGE_SIZE)}
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}
