import type { NextRequest } from "next/server";
import { proxyFounderBackendRequest } from "@/lib/api/backend-proxy";

export async function GET(request: NextRequest) {
  const search = request.nextUrl.searchParams.toString();
  const path = `/api/support/tickets${search ? `?${search}` : ""}`;

  return proxyFounderBackendRequest({
    path,
    method: "GET",
    timeoutMs: 10_000,
    unreachableMessage: "Unable to reach the Folio backend to load support tickets.",
  });
}
