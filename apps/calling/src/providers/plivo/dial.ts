import { randomUUID } from "node:crypto";
import { plivoClient } from "./client.js";
import { env } from "../../config/env.js";
import { activeCallRegistry } from "../../session/ActiveCallRegistry.js";
import type { CallRequest } from "../../types/callTypes.js";
import type { PromptContext } from "../../prompts/compileSystemPrompt.js";

export interface InitiateCallParams {
  phoneNumber?: string;
  clientId?: string;
  contactId?: string;
  campaignId?: string;
  queueEntryId?: string;
  maxDurationSeconds?: number;
  instructions?: string;
  context?: PromptContext;
  greetingText?: string;
  callbackUrl?: string;
  recordCall?: boolean;
  language?: string;
}

export async function initiateOutboundCall(params?: InitiateCallParams) {
  const targetPhone = params?.phoneNumber || env.myTestPhoneNumber;
  if (!targetPhone) {
    throw new Error("Missing phoneNumber (and MY_TEST_PHONE_NUMBER is not set)");
  }
  const clientId = params?.clientId || "default-client";
  const contactId = params?.contactId || "test-contact";
  const campaignId = params?.campaignId;
  const queueEntryId = params?.queueEntryId;
  const maxDurationSeconds = params?.maxDurationSeconds;
  const instructions = params?.instructions;
  const context = params?.context;
  const greetingText = params?.greetingText;
  const callbackUrl = params?.callbackUrl;
  const recordCall = params?.recordCall;
  const language = params?.language || "en-IN";
  const isPublicDemo = Boolean(process.env.PUBLIC_DEMO_CLIENT_ID && clientId === process.env.PUBLIC_DEMO_CLIENT_ID);
  const displayTarget = isPublicDemo ? `+91******${targetPhone.slice(-4)}` : targetPhone;

  // Check concurrency lock: is there an active call ongoing or initiating to this phone?
  const check = activeCallRegistry.canInitiate(targetPhone);
  if (!check.allowed) {
    console.warn(`[plivo/dial] ⚠️ Blocked duplicate call to ${displayTarget}: ${check.reason}`);
    const err = new Error(check.reason ?? "A call is already in progress for this number");
    (err as any).code = "CALL_ALREADY_ACTIVE";
    (err as any).existingCall = check.existingCall;
    throw err;
  }

  const callRequest: CallRequest = {
    requestId: randomUUID(),
    contactId,
    clientId,
    campaignId,
    queueEntryId,
    phoneNumber: targetPhone,
    instructions,
    context,
    greetingText,
    callbackUrl,
    recordCall,
    language,
  };

  // Register initiation in registry to lock the phone number immediately
  const activeRecord = activeCallRegistry.registerInitiation(callRequest);

  // Pre-synthesize the greeting audio in background while the phone is ringing.
  // When the recipient answers, greeting audio plays instantly with 0ms synthesis delay.
  activeRecord.sessionState.prewarmGreetingAudio();

  try {
    const answerUrl = `${env.publicUrl}/plivo-voice`;
    const hangupUrl = `${env.publicUrl}/plivo-hangup`;

    console.log(`[plivo/dial] 📞 Initiating call from ${env.plivoPhoneNumber} to ${displayTarget}...`);

    const callCreateOptions: Record<string, any> = {
      answer_method: "POST",
      hangup_url: hangupUrl,
      hangup_method: "POST",
      time_limit: Math.min(Math.max(Math.floor(maxDurationSeconds ?? 900), 30), 900),
    };

    if (recordCall) {
      callCreateOptions.record = true;
      callCreateOptions.record_when_answer = true;
      callCreateOptions.recordWhenAnswer = true;
      callCreateOptions.recording_callback_url = `${env.publicUrl}/plivo-recording`;
      callCreateOptions.recordingCallbackUrl = `${env.publicUrl}/plivo-recording`;
      callCreateOptions.recording_callback_method = "POST";
      callCreateOptions.recordingCallbackMethod = "POST";
    }

    const plivoResponse = await plivoClient.calls.create(
      env.plivoPhoneNumber,
      targetPhone,
      answerUrl,
      callCreateOptions
    );

    const requestUuid = Array.isArray(plivoResponse.requestUuid)
      ? plivoResponse.requestUuid[0]
      : plivoResponse.requestUuid;

    if (requestUuid) {
      activeCallRegistry.bindPlivoCall(requestUuid, requestUuid, targetPhone);
      activeRecord.requestUuid = requestUuid;
    }

    console.log(`[plivo/dial] ✅ Plivo call fired successfully:`, {
      message: plivoResponse.message,
      requestUuid,
      apiId: plivoResponse.apiId,
    });

    return {
      ok: true as const,
      requestId: callRequest.requestId,
      requestUuid,
      plivoCallId: requestUuid,
      message: plivoResponse.message,
      phoneNumber: targetPhone,
    };
  } catch (error: any) {
    console.error(`[plivo/dial] ❌ Plivo call creation failed:`, error?.message ?? error);
    activeCallRegistry.markEnded(callRequest.requestId, "failed", error?.message ?? "Plivo API error");
    throw error;
  }
}

// Retain dialTestCall for backwards compatibility
export async function dialTestCall() {
  return initiateOutboundCall();
}
