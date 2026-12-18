import { proxyWhatsApp } from "@/lib/auth/whatsapp-proxy";
export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response(null, { status: 400 });
  return proxyWhatsApp(request, `campaign/${id}`);
}
