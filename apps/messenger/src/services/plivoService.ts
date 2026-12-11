import plivo from "plivo";
import { env } from "../config/env.js";
import { calculateSmsSegments } from "./aiComposer.js";
import { reportMessengerError } from "../monitoring/runtimeMetrics.js";

let plivoClient: plivo.Client | null = null;

function getPlivo(): plivo.Client {
  if (!plivoClient) {
    plivoClient = new plivo.Client(env.plivoAuthId, env.plivoAuthToken);
  }
  return plivoClient;
}

export interface SendSmsOptions {
  fromNumber?: string;
  dltEntityId?: string;
  dltTemplateId?: string;
  dltTemplateCategory?: string;
}

export interface SendSmsResult {
  providerMessageId: string;
  status: "queued" | "sent" | "failed";
  numSegments: number;
  error?: string;
}

/**
 * Sends an SMS message using Plivo REST API with DLR callback and optional DLT parameters.
 */
export async function sendPlivoSms(
  toNumber: string,
  body: string,
  options?: string | SendSmsOptions
): Promise<SendSmsResult> {
  if (process.env.FEATURE_SMS_ENABLED !== "true") {
    return { providerMessageId: "", status: "failed", numSegments: calculateSmsSegments(body), error: "SMS is currently disabled" };
  }
  const client = getPlivo();
  const opts: SendSmsOptions = typeof options === "string" ? { fromNumber: options } : (options ?? {});
  const from = opts.fromNumber || env.plivoPhoneNumber;
  const numSegments = calculateSmsSegments(body);

  const optionalParams: Record<string, string> = {};
  if (env.publicUrl) {
    optionalParams.url = `${env.publicUrl.replace(/\/+$/, "")}/api/messenger/webhook/status`;
    optionalParams.method = "POST";
  }

  const dltEntityId = opts.dltEntityId || env.dltEntityId;
  const dltTemplateId = opts.dltTemplateId || env.dltTemplateId;
  const dltTemplateCategory = opts.dltTemplateCategory || env.dltTemplateCategory;
  if (dltEntityId) optionalParams.dlt_entity_id = dltEntityId;
  if (dltTemplateId) optionalParams.dlt_template_id = dltTemplateId;
  if (dltTemplateCategory) optionalParams.dlt_template_category = dltTemplateCategory;

  try {
    const res = await client.messages.create(
      from,
      toNumber,
      body,
      Object.keys(optionalParams).length > 0 ? (optionalParams as any) : undefined
    );
    const messageUuid =
      (res as any).messageUuid?.[0] ||
      (res as any).message_uuid?.[0] ||
      (res as any).apiId ||
      "";

    return {
      providerMessageId: messageUuid,
      status: "queued",
      numSegments,
    };
  } catch (err: unknown) {
    const errMsg = err instanceof Error ? err.message : String(err);
    console.error(`[messenger/plivo] Failed to send SMS to ${toNumber}:`, err);
    void reportMessengerError({
      severity: "error",
      category: "provider",
      fingerprint: "plivo-sms-send-failed",
      message: `Plivo SMS send failed: ${errMsg}`,
      details: { toNumber },
    });
    return {
      providerMessageId: "",
      status: "failed",
      numSegments,
      error: errMsg,
    };
  }
}
