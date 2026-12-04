import type { NextRequest } from "next/server";
import { proxyFounderBackendRequest } from "@/lib/api/backend-proxy";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const body = await request.json().catch(() => null);

  return proxyFounderBackendRequest({
    path: `/api/support/tickets/${encodeURIComponent(id)}`,
    method: "PATCH",
    body,
    timeoutMs: 10_000,
    unreachableMessage: "Unable to reach the Folio backend to update ticket status.",
  });
}
