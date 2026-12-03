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
import type { AdminOrganizationsResponse } from "@/types/admin";

const PAGE_SIZE = 25;

function statusStyle(status: string) {
  if (status === "active") return "border-[#CDE5D4] bg-[#EFF8F1] text-[#34734B]";
  if (status === "trialing") return "border-[#F0DFB8] bg-[#FFFAEC] text-[#8A6826]";
  return "border-[#E5E1D5] bg-[#F7F5EF] text-[#696B62]";
}

export function OrganizationsView() {
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [offset, setOffset] = useState(0);
  const query = useQuery({
    queryKey: adminQueryKeys.organizations({ search, offset }),
    queryFn: () => {
      const params = new URLSearchParams({ limit: String(PAGE_SIZE), offset: String(offset) });
      if (search) params.set("search", search);
      return fetchAdminData<AdminOrganizationsResponse>(`/api/admin/organizations?${params}`);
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
        title="Organizations"
        description="Workspace status, plans, current-cycle credits, and member counts."
      />
      <form onSubmit={submitSearch} className="flex flex-wrap gap-2">
        <input
          value={searchInput}
          onChange={(event) => setSearchInput(event.target.value)}
          aria-label="Search organizations"
          placeholder="Search organization name"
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
        <AdminErrorNotice message={query.error instanceof Error ? query.error.message : "Unable to load organizations."} />
      ) : null}
      {query.isLoading && !query.data ? <AdminLoadingNotice label="Loading organizations…" /> : null}
      {query.data?.organizations.length === 0 ? (
        <AdminEmptyNotice>No organizations match this search.</AdminEmptyNotice>
      ) : null}
      {query.data && query.data.organizations.length > 0 ? (
        <div className="overflow-hidden rounded-[10px] border border-[#ECEBE5] bg-white">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse text-left">
              <thead className="bg-[#FAF9F5] font-sans text-[11px] uppercase tracking-[0.06em] text-[#747878]">
                <tr>
                  <th className="px-4 py-3 font-semibold">Organization</th>
                  <th className="px-4 py-3 font-semibold">Status / plan</th>
                  <th className="px-4 py-3 text-right font-semibold">Members</th>
                  <th className="px-4 py-3 text-right font-semibold">Credits remaining</th>
                  <th className="px-4 py-3 font-semibold">Created</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F2F1EB]">
                {query.data.organizations.map((organization) => (
                  <tr key={organization.id} className="font-sans text-[12px] text-[#1B1C18]">
                    <td className="px-4 py-3">
                      <p className="font-semibold">{organization.name}</p>
                      <p className="mt-0.5 text-[10px] text-[#92938C]">{organization.id}</p>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`rounded-[5px] border px-2 py-0.5 text-[10px] font-semibold capitalize ${statusStyle(organization.status)}`}>
                        {organization.status}
                      </span>
                      <span className="ml-2 text-[#747878]">{organization.planTier}</span>
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">{organization.memberCount}</td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      {organization.creditsRemaining.toLocaleString("en-IN")}
                    </td>
                    <td className="px-4 py-3 text-[#747878]">{formatAdminDate(organization.createdAt)}</td>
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
