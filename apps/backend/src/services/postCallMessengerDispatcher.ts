import { env } from "../config/env.js";

export interface PostCallMessengerPayload {
  callId: string;
  clientId: string;
  contactId: string;
  contactName?: string | null;
  phoneNumber: string;
  callSummary?: string | null;
  interestLevel?: "high" | "medium" | "low" | "unknown" | null;
  sentiment?: "positive" | "neutral" | "negative" | null;
  infoRequested?: boolean;
  requestedInfo?: string | null;
  businessName?: string | null;
  businessWebsite?: string | null;
  fallbackLink?: string | null;
  language?: string | null;
}

export interface DirectSmsDispatchPayload {
  clientId: string;
  contactId?: string | null;
  callId?: string | null;
  templateId?: string | null;
  phoneNumber: string;
  body: string;
  type?: "manual" | "post_call_followup" | "campaign" | "reminder" | "transactional" | "otp";
  dltEntityId?: string;
  dltTemplateId?: string;
  dltTemplateCategory?: string;
  metadata?: Record<string, unknown>;
}

export interface CampaignSmsDispatchPayload {
  clientId: string;
  campaignId?: string | null;
  templateId?: string | null;
  bodyTemplate: string;
  type?: "campaign" | "reminder" | "transactional";
  dltEntityId?: string;
  dltTemplateId?: string;
  dltTemplateCategory?: string;
  recipients: Array<{
    contactId?: string | null;
    phoneNumber: string;
    variables?: Record<string, string | null | undefined>;
  }>;
}

function messengerUrl(path: string): string {
  return `${env.messenger.serviceUrl.replace(/\/+$/, "")}${path}`;
}

function messengerHeaders(): Record<string, string> {
  return {
    "Content-Type": "application/json",
    "x-internal-secret": env.messenger.internalSecret,
  };
}

/**
 * Dispatches an asynchronous request to the Messenger service to compose
 * and send a contextual AI follow-up SMS.
 */
export async function triggerPostCallMessage(payload: PostCallMessengerPayload): Promise<void> {
  const targetUrl = messengerUrl("/api/messenger/post-call");
  try {
    const res = await fetch(targetUrl, {
      method: "POST",
      headers: messengerHeaders(),
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) {
      console.warn(`[triggerPostCallMessage] Messenger service returned ${res.status}: ${res.statusText}`);
    } else {
      console.log(`[triggerPostCallMessage] Dispatched post-call SMS trigger for call ${payload.callId}`);
    }
  } catch (err: unknown) {
    console.warn(`[triggerPostCallMessage] Failed to reach messenger service at ${targetUrl}:`, err instanceof Error ? err.message : err);
  }
}

/**
 * Dispatches a 1:1 SMS via the Messenger service.
 */
export async function triggerDirectSms(payload: DirectSmsDispatchPayload): Promise<{
  ok: boolean;
  statusCode: number;
  data: Record<string, unknown>;
}> {
  const targetUrl = messengerUrl("/api/messenger/send");
  const res = await fetch(targetUrl, {
    method: "POST",
    headers: messengerHeaders(),
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(10000),
  });
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  return { ok: res.ok, statusCode: res.status, data };
}

/**
 * Dispatches a campaign / bulk SMS batch via the Messenger service.
 */
export async function triggerCampaignSms(payload: CampaignSmsDispatchPayload): Promise<{
  ok: boolean;
  statusCode: number;
  data: Record<string, unknown>;
}> {
  const targetUrl = messengerUrl("/api/messenger/campaign");
  const res = await fetch(targetUrl, {
    method: "POST",
    headers: messengerHeaders(),
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(30000),
  });
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  return { ok: res.ok, statusCode: res.status, data };
}
