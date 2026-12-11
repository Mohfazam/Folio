import { proxyWhatsApp } from "@/lib/auth/whatsapp-proxy";
export function GET(request: Request) { return proxyWhatsApp(request, "templates"); }
