import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  const callingServiceUrl = process.env.CALLING_SERVICE_URL?.trim();
  const callbackUrl = process.env.WEBHOOK_CALLBACK_URL?.trim();
  const serviceSecret = process.env.CALLING_SERVICE_SECRET?.trim();
  if (!callingServiceUrl || !callbackUrl || !serviceSecret) {
    return NextResponse.json(
      {
        ok: false,
        error: "Outbound calling is not configured for this deployment",
      },
      { status: 503 }
    );
  }

  try {
    const body = await req.json();
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ ok: false, error: "Invalid request body" }, { status: 400 });
    }

    const dialEndpoint = `${callingServiceUrl.replace(/\/$/, "")}/dial`;
    const payload = {
      phoneNumber: body.phoneNumber,
      recordCall: body.recordCall,
      greetingText: body.greetingText,
      instructions: body.instructions,
      context: body.context,
      callbackUrl,
    };

    const res = await fetch(dialEndpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${serviceSecret}`,
      },
      body: JSON.stringify(payload),
    });

    const responseBody = await res.json();
    return NextResponse.json(responseBody, { status: res.status });
  } catch (err) {
    console.error("[dial-proxy] Dial request failed:", err);
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "Failed to connect to calling service",
      },
      { status: 502 }
    );
  }
}
