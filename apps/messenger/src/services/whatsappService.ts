import crypto from "crypto";
import { env } from "../config/env.js";

export interface WhatsAppSendResult {
  status: "sent" | "failed";
  providerMessageId: string;
  error?: string;
}

export interface WhatsAppTemplateComponent {
  type: "header" | "body" | "button";
  sub_type?: "quick_reply" | "url";
  index?: string;
  parameters: Array<{
    type: "text" | "currency" | "date_time";
    text?: string;
  }>;
}

/**
 * Normalizes a phone number to Meta WhatsApp Cloud API format (digits only, E.164 without '+').
 * Defaults 10-digit Indian numbers to '91' prefix.
 */
export function normalizeWhatsAppPhone(phone: string): string {
  const digits = phone.replace(/[^\d]/g, "");
  if (!phone.trim().startsWith("+") && digits.length === 10) {
    return `91${digits}`;
  }
  return digits;
}

/**
 * Verifies Meta X-Hub-Signature-256 webhook header using HMAC-SHA256.
 */
export function verifyWhatsAppWebhookSignature(
  rawBody: string | Buffer,
  signatureHeader?: string,
  appSecret: string = env.whatsappAppSecret
): boolean {
  if (!appSecret) return false;
  if (!signatureHeader || !/^sha256=[a-f0-9]{64}$/i.test(signatureHeader)) return false;

  const expected = crypto
    .createHmac("sha256", appSecret)
    .update(rawBody)
    .digest("hex");
  const received = signatureHeader.slice("sha256=".length);

  try {
    return crypto.timingSafeEqual(Buffer.from(expected, "hex"), Buffer.from(received, "hex"));
  } catch {
    return false;
  }
}

async function postWhatsAppGraphApi(payload: Record<string, unknown>): Promise<WhatsAppSendResult> {
  if (!env.whatsappEnabled) {
    return { status: "failed", providerMessageId: "", error: "WhatsApp messaging is disabled." };
  }
  if (!env.whatsappPhoneNumberId || !env.whatsappAccessToken) {
    return {
      status: "failed",
      providerMessageId: "",
      error: "Missing WHATSAPP_PHONE_NUMBER_ID or WHATSAPP_ACCESS_TOKEN.",
    };
  }

  const url = `https://graph.facebook.com/${env.whatsappApiVersion}/${env.whatsappPhoneNumberId}/messages`;

  try {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.whatsappAccessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(15000),
    });

    const data = (await res.json()) as any;
    if (!res.ok) {
      if (res.status >= 500 || res.status === 408) throw new Error("Ambiguous provider response");
      const errMsg = data?.error?.message || `Meta Graph API error (${res.status})`;
      return { status: "failed", providerMessageId: "", error: errMsg };
    }

    const messageId = data?.messages?.[0]?.id || "";
    if (typeof messageId !== "string" || !messageId) throw new Error("Meta response did not confirm a message ID.");
    return { status: "sent", providerMessageId: messageId };
  } catch {
    throw new Error("WhatsApp send outcome unknown. Check history before retrying.");
  }
}

/**
 * Sends a 1:1 free-form text message (valid within the 24-hour customer service window).
 */
export async function sendWhatsAppText(
  toNumber: string,
  body: string,
  previewUrl = false,
  callbackId?: string
): Promise<WhatsAppSendResult> {
  return postWhatsAppGraphApi({
    messaging_product: "whatsapp",
    ...(callbackId ? { biz_opaque_callback_data: callbackId } : {}),
    recipient_type: "individual",
    to: normalizeWhatsAppPhone(toNumber),
    type: "text",
    text: {
      preview_url: previewUrl,
      body,
    },
  });
}

/**
 * Sends an approved WhatsApp template message (required for outbound business-initiated conversations).
 */
export async function sendWhatsAppTemplate(
  toNumber: string,
  templateName: string,
  languageCode = "en",
  components: WhatsAppTemplateComponent[] = [],
  callbackId?: string
): Promise<WhatsAppSendResult> {
  return postWhatsAppGraphApi({
    messaging_product: "whatsapp",
    ...(callbackId ? { biz_opaque_callback_data: callbackId } : {}),
    recipient_type: "individual",
    to: normalizeWhatsAppPhone(toNumber),
    type: "template",
    template: {
      name: templateName,
      language: { code: languageCode },
      ...(components.length > 0 ? { components } : {}),
    },
  });
}
