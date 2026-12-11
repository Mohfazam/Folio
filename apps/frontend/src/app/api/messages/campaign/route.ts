import { proxyMessages } from "@/lib/auth/messages-proxy";

export function POST(request: Request) { return proxyMessages(request, "messages/campaign"); }
