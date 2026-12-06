import { env } from "../config/env.js";
import { backendApi } from "../config/backendClient.js";
import { calculateSmsSegments, composePostCallMessage } from "./aiComposer.js";
import { sendPlivoSms } from "./plivoService.js";

export interface PostCallMessageRequest {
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

/**
 * Orchestrates idempotency, opt-out compliance, credit checks, AI message synthesis,
 * Plivo SMS dispatch, and database audit record persistence via backend internal API.
 */
export async function processPostCallMessage(
  payload: PostCallMessageRequest
): Promise<{ ok: boolean; messageId?: string; reason?: string; duplicate?: boolean }> {
  // 0. Idempotency: Prevent duplicate post-call SMS if call completion webhook retries
  const existingMessageId = await backendApi.checkCallDuplicate(payload.callId);
  if (existingMessageId) {
    console.log(`[messenger] Duplicate post-call SMS skipped for call=${payload.callId} (existing=${existingMessageId})`);
    return { ok: true, duplicate: true, messageId: existingMessageId, reason: "Post-call SMS already dispatched." };
  }

  // 1. Compliance: Check if recipient has opted out of SMS via backend
  const optedOut = await backendApi.checkOptOut(payload.clientId, payload.phoneNumber, "sms");
  if (optedOut) {
    console.log(`[messenger] Contact ${payload.phoneNumber} is opted out. Suppressing SMS.`);
    return { ok: false, reason: "Recipient has opted out of SMS communications." };
  }

  // 2. Compose AI customized SMS
  const smsBody = await composePostCallMessage({
    contactName: payload.contactName,
    businessName: payload.businessName,
    callSummary: payload.callSummary,
    interestLevel: payload.interestLevel,
    sentiment: payload.sentiment,
    infoRequested: payload.infoRequested,
    requestedInfo: payload.requestedInfo,
    fallbackLink: payload.businessWebsite || payload.fallbackLink,
    language: payload.language,
  });

  const estimatedSegments = calculateSmsSegments(smsBody);

  // 3. Credits: Ensure workspace has sufficient credits (1 credit per SMS segment)
  const creditCheck = await backendApi.checkCredits(payload.clientId, estimatedSegments);
  if (!creditCheck.allowed) {
    console.warn(
      `[messenger] Insufficient credits for client=${payload.clientId} (need=${estimatedSegments}, remaining=${creditCheck.creditsRemaining}). Suppressing SMS.`
    );
    return { ok: false, reason: "Insufficient credits for SMS." };
  }

  // 4. Dispatch SMS via Plivo
  const sendResult = await sendPlivoSms(payload.phoneNumber, smsBody, { fromNumber: env.plivoPhoneNumber });
  const creditsCharged = sendResult.status === "failed" ? 0 : sendResult.numSegments;

  // 5. Save record to messages table & deduct credits atomically via backend API
  const messageId = await backendApi.logMessage({
    clientId: payload.clientId,
    contactId: payload.contactId,
    callId: payload.callId,
    channel: "sms",
    direction: "outbound",
    status: sendResult.status === "failed" ? "failed" : "queued",
    type: "post_call_followup",
    fromNumber: env.plivoPhoneNumber,
    toNumber: payload.phoneNumber,
    body: smsBody,
    numSegments: sendResult.numSegments,
    creditsCharged,
    providerMessageId: sendResult.providerMessageId || null,
    errorMessage: sendResult.error || null,
    metadata: {
      generatedBy: env.geminiPrimaryModel,
      callSummary: payload.callSummary,
      interestLevel: payload.interestLevel,
      requestedInfo: payload.requestedInfo,
      language: payload.language ?? null,
    },
  });

  if (messageId) {
    console.log(
      `[messenger] Logged post-call SMS (id=${messageId}, segments=${sendResult.numSegments}, credits=${creditsCharged}) for call=${payload.callId}`
    );
    return { ok: true, messageId };
  }

  return { ok: true, reason: "SMS sent, backend logged status." };
}
