import { proxyMessages } from "@/lib/auth/messages-proxy";

export function GET(request: Request) { return proxyMessages(request, "messages/opt-outs"); }
export function POST(request: Request) { return proxyMessages(request, "messages/opt-outs"); }
