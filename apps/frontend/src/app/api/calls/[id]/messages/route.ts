import { proxyMessages } from "@/lib/auth/messages-proxy";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return proxyMessages(request, `calls/${encodeURIComponent(id)}/messages`);
}
