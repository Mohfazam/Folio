import { proxyMessages } from "@/lib/auth/messages-proxy";

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return proxyMessages(request, `messages/opt-outs/${encodeURIComponent(id)}`);
}
