import { env } from "../config/env.js";
import { backendApi } from "../config/backendClient.js";
import { calculateSmsSegments } from "./aiComposer.js";
import { sendPlivoSms } from "./plivoService.js";
import { mapMessageTypeToDb } from "../utils/messageType.js";

export type DirectMessageType =
  | "manual"
  | "post_call_followup"
  | "campaign"
  | "reminder"
  | "transactional"
  | "otp";

export interface DirectSmsRequest {
  clientId: string;
  contactId?: string | null;
  callId?: string | null;
  templateId?: string | null;
  phoneNumber: string;
  body: string;
  type?: DirectMessageType;
  dltEntityId?: string;
  dltTemplateId?: string;
  dltTemplateCategory?: string;
  metadata?: Record<string, unknown>;
}

export interface CampaignSmsRecipient {
  contactId?: string | null;
  phoneNumber: string;
  variables?: Record<string, string | null | undefined>;
}

export interface CampaignSmsRequest {
  clientId: string;
  campaignId?: string | null;
  templateId?: string | null;
  bodyTemplate: string;
  type?: DirectMessageType;
  dltEntityId?: string;
  dltTemplateId?: string;
  dltTemplateCategory?: string;
  recipients: CampaignSmsRecipient[];
}

export function renderSmsTemplate(
  template: string,
  variables?: Record<string, string | null | undefined>
): string {
  if (!variables) return template;
  return template.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_match, key: string) => {
    const val = variables[key];
    return val !== undefined && val !== null ? String(val) : "";
  });
}

/**
 * Sends a single 1:1 SMS (manual reply, reminder, transactional, OTP, etc.)
 * with opt-out check, credit check, Plivo dispatch, and DB/credit logging.
 */
export async function sendDirectSms(payload: DirectSmsRequest): Promise<{
  ok: boolean;
  messageId?: string | null;
  providerMessageId?: string;
  status: "queued" | "failed" | "suppressed";
  numSegments: number;
  creditsCharged: number;
  reason?: string;
}> {
  const body = payload.body.trim();
  const estimatedSegments = calculateSmsSegments(body);

  const optedOut = await backendApi.checkOptOut(payload.clientId, payload.phoneNumber, "sms");
  if (optedOut) {
    return {
      ok: false,
      status: "suppressed",
      numSegments: estimatedSegments,
      creditsCharged: 0,
      reason: "Recipient has opted out of SMS communications.",
    };
  }

  const creditCheck = await backendApi.checkCredits(payload.clientId, estimatedSegments);
  if (!creditCheck.allowed) {
    return {
      ok: false,
      status: "suppressed",
      numSegments: estimatedSegments,
      creditsCharged: 0,
      reason: `Insufficient credits (required: ${estimatedSegments}, available: ${creditCheck.creditsRemaining}).`,
    };
  }

  const sendResult = await sendPlivoSms(payload.phoneNumber, body, {
    fromNumber: env.plivoPhoneNumber,
    dltEntityId: payload.dltEntityId,
    dltTemplateId: payload.dltTemplateId,
    dltTemplateCategory: payload.dltTemplateCategory,
  });

  const creditsCharged = sendResult.status === "failed" ? 0 : sendResult.numSegments;
  const messageId = await backendApi.logMessage({
    clientId: payload.clientId,
    contactId: payload.contactId ?? null,
    callId: payload.callId ?? null,
    templateId: payload.templateId ?? null,
    channel: "sms",
    direction: "outbound",
    status: sendResult.status === "failed" ? "failed" : "queued",
    type: mapMessageTypeToDb(payload.type ?? "manual"),
    fromNumber: env.plivoPhoneNumber,
    toNumber: payload.phoneNumber,
    body,
    numSegments: sendResult.numSegments,
    creditsCharged,
    providerMessageId: sendResult.providerMessageId || null,
    errorMessage: sendResult.error || null,
    metadata: payload.metadata ?? null,
  });

  return {
    ok: sendResult.status !== "failed",
    messageId,
    providerMessageId: sendResult.providerMessageId || undefined,
    status: sendResult.status === "failed" ? "failed" : "queued",
    numSegments: sendResult.numSegments,
    creditsCharged,
    reason: sendResult.error,
  };
}

/**
 * Processes a campaign/bulk SMS batch sequentially with per-recipient opt-out and credit checks.
 */
export async function sendCampaignSmsBatch(payload: CampaignSmsRequest): Promise<{
  ok: boolean;
  total: number;
  sentCount: number;
  suppressedCount: number;
  failedCount: number;
  totalCreditsCharged: number;
  results: Array<{
    phoneNumber: string;
    contactId?: string | null;
    status: "queued" | "failed" | "suppressed";
    messageId?: string | null;
    creditsCharged: number;
    reason?: string;
  }>;
}> {
  const results: Array<{
    phoneNumber: string;
    contactId?: string | null;
    status: "queued" | "failed" | "suppressed";
    messageId?: string | null;
    creditsCharged: number;
    reason?: string;
  }> = [];

  let sentCount = 0;
  let suppressedCount = 0;
  let failedCount = 0;
  let totalCreditsCharged = 0;

  for (const recipient of payload.recipients) {
    const renderedBody = renderSmsTemplate(payload.bodyTemplate, recipient.variables).trim();
    if (!renderedBody) {
      suppressedCount++;
      results.push({
        phoneNumber: recipient.phoneNumber,
        contactId: recipient.contactId ?? null,
        status: "suppressed",
        creditsCharged: 0,
        reason: "Rendered SMS body was empty",
      });
      continue;
    }

    const res = await sendDirectSms({
      clientId: payload.clientId,
      contactId: recipient.contactId ?? null,
      templateId: payload.templateId ?? null,
      phoneNumber: recipient.phoneNumber,
      body: renderedBody,
      type: payload.type ?? "campaign",
      dltEntityId: payload.dltEntityId,
      dltTemplateId: payload.dltTemplateId,
      dltTemplateCategory: payload.dltTemplateCategory,
      metadata: payload.campaignId ? { campaignId: payload.campaignId } : undefined,
    });

    if (res.status === "queued") sentCount++;
    else if (res.status === "suppressed") suppressedCount++;
    else failedCount++;

    totalCreditsCharged += res.creditsCharged;
    results.push({
      phoneNumber: recipient.phoneNumber,
      contactId: recipient.contactId ?? null,
      status: res.status,
      messageId: res.messageId,
      creditsCharged: res.creditsCharged,
      reason: res.reason,
    });
  }

  return {
    ok: true,
    total: payload.recipients.length,
    sentCount,
    suppressedCount,
    failedCount,
    totalCreditsCharged,
    results,
  };
}
