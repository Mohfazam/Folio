import { NextRequest } from "next/server";
import { proxyFounderBackendRequest } from "@/lib/api/backend-proxy";

export async function GET(request: NextRequest) {
  const query = request.nextUrl.searchParams.toString();
  return proxyFounderBackendRequest({
    path: `/api/admin/telemetry${query ? `?${query}` : ""}`,
    method: "GET",
    unreachableMessage: "Unable to load live service telemetry.",
  });
}
