import { proxyFounderBackendRequest } from "@/lib/api/backend-proxy";

export async function POST() {
  return proxyFounderBackendRequest({
    path: "/api/admin/errors/resolve-all",
    method: "POST",
    unreachableMessage: "Unable to resolve errors.",
  });
}
