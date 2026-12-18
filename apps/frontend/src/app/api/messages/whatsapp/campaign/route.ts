import { proxyWhatsApp } from "@/lib/auth/whatsapp-proxy";
export function POST(request: Request) { return proxyWhatsApp(request, "campaign"); }
