import { proxyFounderBackendRequest } from "@/lib/api/backend-proxy";

export async function GET() {
  return proxyFounderBackendRequest({
    path: "/api/admin/overview",
    method: "GET",
    unreachableMessage: "Unable to load the platform overview.",
  });
}
