import { NextRequest } from "next/server";
import { proxyFounderBackendRequest } from "@/lib/api/backend-proxy";

export async function PATCH(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  return proxyFounderBackendRequest({
    path: `/api/admin/errors/${encodeURIComponent(id)}/resolve`,
    method: "PATCH",
    unreachableMessage: "Unable to resolve error record.",
  });
}
