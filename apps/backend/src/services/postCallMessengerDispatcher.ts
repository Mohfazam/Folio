import { env } from "../config/env.js";
import { reportServiceError } from "../monitoring/runtimeMetrics.js";

export interface PostCallMessengerPayload {
  callId: string;
  smsEligible?: boolean;
  whatsappEligible?: boolean;
  whatsappConsent?: boolean;
  campaignId?: string | null;
  campaignMetadata?: unknown;
  callbackTime?: string | null;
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
  if (payload.whatsappEligible && payload.whatsappConsent && payload.campaignId && process.env.FEATURE_WHATSAPP_PREVIEW_ENABLED === "true" && payload.clientId === process.env.WHATSAPP_PREVIEW_CLIENT_ID) {
    await dispatchWhatsAppFollowup(payload).catch(err => { console.error("[post-call WhatsApp] Dispatch unconfirmed", payload.callId, err); });
  }
  if (payload.smsEligible === false || process.env.FEATURE_SMS_ENABLED !== "true") return;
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
      void reportServiceError({
        service: "messenger",
        severity: res.status >= 500 ? "error" : "warning",
        category: "runtime",
        fingerprint: `messenger-post-call-http-${res.status}`,
        message: `Messenger /post-call returned HTTP ${res.status} (${res.statusText})`,
        details: { callId: payload.callId, status: res.status },
      });
    } else {
      console.log(`[triggerPostCallMessage] Dispatched post-call SMS trigger for call ${payload.callId}`);
    }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    console.warn(`[triggerPostCallMessage] Failed to reach messenger service at ${targetUrl}:`, msg);
    void reportServiceError({
      service: "messenger",
      severity: "critical",
      category: "runtime",
      fingerprint: "messenger-unreachable",
      message: `Messenger service unreachable at ${targetUrl}: ${msg}`,
      details: { callId: payload.callId },
    });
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

// Campaign metadata explicitly selects an approved template and ordered fields.
async function dispatchWhatsAppFollowup(payload: PostCallMessengerPayload): Promise<void> {
  const metadata = payload.campaignMetadata as { whatsappFollowup?: { enabled?: boolean; templateName?: string; languageCode?: string; fields?: string[] } } | null;
  const rule = metadata?.whatsappFollowup;
  if (!rule || rule.enabled !== true || typeof rule.templateName !== "string" || typeof rule.languageCode !== "string" || !Array.isArray(rule.fields) || rule.fields.length > 30) return;
  if (!payload.infoRequested && !payload.callbackTime) return;
  const fields: Record<string, string | null | undefined> = { contactName: payload.contactName, requestedInfo: payload.requestedInfo, callbackTime: payload.callbackTime, businessName: payload.businessName, defaultLink: payload.fallbackLink };
  const values = rule.fields.map(key => Object.prototype.hasOwnProperty.call(fields, key) ? fields[key] : undefined);
  if (values.some(v => typeof v !== "string" || !v.trim() || v.length > 1024)) return;
  const response = await fetch(messengerUrl("/api/messenger/whatsapp/templates"), { headers: messengerHeaders(), signal: AbortSignal.timeout(15000) });
  if (!response.ok) throw new Error("Approved templates unavailable");
  const data = await response.json() as { templates?: Array<{ name: string; language: string; body: string; parameterCount: number }> };
  const template = data.templates?.find(t => t.name === rule.templateName && t.language === rule.languageCode && t.parameterCount === values.length);
  if (!template) return;
  const body = template.body.replace(/\{\{(\d+)\}\}/g, (_, index) => values[Number(index)-1] ?? "");
  const result = await fetch(messengerUrl("/api/messenger/whatsapp/send"), { method: "POST", headers: messengerHeaders(), signal: AbortSignal.timeout(30000), body: JSON.stringify({ clientId: payload.clientId, contactId: payload.contactId, callId: payload.callId, phoneNumber: payload.phoneNumber, templateName: template.name, languageCode: template.language, body, type: "post_call_followup", metadata: { campaignId: payload.campaignId, automatedCallFollowup: true, consentSource: "explicit_call_request" }, components: values.length ? [{ type: "body", parameters: values.map(text => ({ type: "text", text })) }] : [] }) });
  if (!result.ok) throw new Error(`WhatsApp follow-up not accepted: ${result.status}`);
}
