import { env } from "../config/env.js";
import { backendApi } from "../config/backendClient.js";
import { mapMessageTypeToDb } from "../utils/messageType.js";
import {
  normalizeWhatsAppPhone,
  sendWhatsAppText,
  sendWhatsAppTemplate,
  type WhatsAppTemplateComponent,
} from "./whatsappService.js";

export interface DirectWhatsAppRequest {
  clientId: string;
  contactId?: string | null;
  callId?: string | null;
  templateId?: string | null;
  phoneNumber: string;
  body?: string;
  templateName?: string;
  languageCode?: string;
  components?: WhatsAppTemplateComponent[];
  type?: string;
  metadata?: Record<string, unknown>;
}

export interface CampaignWhatsAppRecipient {
  contactId?: string | null;
  phoneNumber: string;
  body?: string;
  variables?: Record<string, string | null | undefined>;
}

export interface CampaignWhatsAppRequest {
  clientId: string;
  campaignId?: string | null;
  templateId?: string | null;
  templateName: string;
  languageCode?: string;
  bodyPreview?: string;
  type?: string;
  recipients: CampaignWhatsAppRecipient[];
}

/**
 * Sends a single 1:1 WhatsApp message (text within 24h window or approved template)
 * with opt-out check, credit check, Meta Cloud API dispatch, and DB logging.
 * Failed attempts are recorded in DB with 0 credits deducted.
 */
export async function sendDirectWhatsApp(payload: DirectWhatsAppRequest): Promise<{
  ok: boolean;
  messageId?: string | null;
  providerMessageId?: string;
  status: "sent" | "failed" | "suppressed";
  creditsCharged: number;
  reason?: string;
}> {
  // A single global Meta sender must never serve arbitrary workspaces.
  if (!env.whatsappEnabled || !process.env.WHATSAPP_PREVIEW_CLIENT_ID || payload.clientId !== process.env.WHATSAPP_PREVIEW_CLIENT_ID) {
    return { ok: false, status: "suppressed", creditsCharged: 0, reason: "WhatsApp unavailable for this workspace." };
  }
  const canonicalPhone = `+${normalizeWhatsAppPhone(payload.phoneNumber)}`;
  if (!/^\+[1-9]\d{7,14}$/.test(canonicalPhone)) return { ok: false, status: "suppressed", creditsCharged: 0, reason: "Invalid recipient." };
  if (!payload.templateName && (typeof payload.body !== "string" || !payload.body.trim() || payload.body.length > 4096)) return { ok: false, status: "suppressed", creditsCharged: 0, reason: "Enter a valid message (1–4096 characters)." };
  const optedOut = await backendApi.checkOptOut(payload.clientId, canonicalPhone, "whatsapp") || (canonicalPhone !== payload.phoneNumber && await backendApi.checkOptOut(payload.clientId, payload.phoneNumber, "whatsapp"));
  if (optedOut) {
    return {
      ok: false,
      status: "suppressed",
      creditsCharged: 0,
      reason: "Recipient has opted out of WhatsApp communications.",
    };
  }

  const creditCheck = await backendApi.checkCredits(payload.clientId, 1);
  if (!creditCheck.allowed) {
    return {
      ok: false,
      status: "suppressed",
      creditsCharged: 0,
      reason: `Insufficient credits (required: 1, available: ${creditCheck.creditsRemaining}).`,
    };
  }

  if (!payload.templateName && !(await backendApi.isWhatsAppWindowOpen(payload.clientId, canonicalPhone))) {
    return { ok: false, status: "suppressed", creditsCharged: 0, reason: "Customer service window closed. Send an approved template instead." };
  }
  const sendResult = payload.templateName
    ? await sendWhatsAppTemplate(
        payload.phoneNumber,
        payload.templateName,
        payload.languageCode || "en",
        payload.components || []
      )
    : await sendWhatsAppText(payload.phoneNumber, (payload.body || "").trim());

  const creditsCharged = sendResult.status === "failed" ? 0 : 1;
  const loggedBody =
    payload.body?.trim() || `[Template: ${payload.templateName || "unknown"}]`;

  const messageId = await backendApi.logMessage({
    clientId: payload.clientId,
    contactId: payload.contactId ?? null,
    callId: payload.callId ?? null,
    templateId: payload.templateId ?? null,
    channel: "whatsapp",
    direction: "outbound",
    status: sendResult.status,
    type: mapMessageTypeToDb(payload.type ?? "manual"),
    fromNumber: env.whatsappPhoneNumberId || "whatsapp-cloud",
    toNumber: canonicalPhone,
    body: loggedBody,
    numSegments: 1,
    creditsCharged,
    providerMessageId: sendResult.providerMessageId || null,
    errorMessage: sendResult.error || null,
    metadata: payload.metadata ?? null,
  });

  if (!messageId) throw new Error("Message persistence could not be confirmed; do not automatically retry.");

  return {
    ok: sendResult.status === "sent",
    messageId,
    providerMessageId: sendResult.providerMessageId || undefined,
    status: sendResult.status,
    creditsCharged,
    reason: sendResult.error,
  };
}

/**
 * Processes a campaign/bulk WhatsApp template batch sequentially with per-recipient opt-out checks.
 */
export async function sendCampaignWhatsAppBatch(payload: CampaignWhatsAppRequest): Promise<{
  total: number;
  sent: number;
  failed: number;
  suppressed: number;
  unknown: number;
  results: { contactId?: string | null; status: string; reason?: string }[];
}> {
  let sent = 0;
  let failed = 0;
  let suppressed = 0;
  let unknown = 0;
  const results: { contactId?: string | null; status: string; reason?: string }[] = [];

  for (const recipient of payload.recipients) {
    const bodyParams = Object.values(recipient.variables || {})
      .filter((v): v is string => typeof v === "string" && v.length > 0)
      .map((text) => ({ type: "text" as const, text }));

    const components: WhatsAppTemplateComponent[] =
      bodyParams.length > 0 ? [{ type: "body", parameters: bodyParams }] : [];

    try {
    const result = await sendDirectWhatsApp({
      clientId: payload.clientId,
      contactId: recipient.contactId ?? null,
      templateId: payload.templateId ?? null,
      phoneNumber: recipient.phoneNumber,
      templateName: payload.templateName,
      languageCode: payload.languageCode || "en",
      components,
      body: recipient.body ?? payload.bodyPreview,
      type: payload.type ?? "campaign",
      metadata: payload.campaignId ? { campaignId: payload.campaignId } : undefined,
    });

    if (result.status === "sent") sent++;
    else if (result.status === "suppressed") suppressed++;
    else failed++;
    results.push({ contactId: recipient.contactId, status: result.status, reason: result.reason });
    } catch {
      unknown++;
      results.push({ contactId: recipient.contactId, status: "unknown", reason: "Check history before retrying." });
    }
  }

  return { total: payload.recipients.length, sent, failed, suppressed, unknown, results };
}
