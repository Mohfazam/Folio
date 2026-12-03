import type { NextRequest } from "next/server";
import { proxyFounderBackendRequest } from "@/lib/api/backend-proxy";

export async function GET(request: NextRequest) {
  const search = request.nextUrl.searchParams.toString();
  return proxyFounderBackendRequest({
    path: `/api/admin/audit-logs${search ? `?${search}` : ""}`,
    method: "GET",
    unreachableMessage: "Unable to load audit history.",
  });
}
