import { GoogleGenAI } from "@google/genai";
import { env } from "../config/env.js";

const genAI = new GoogleGenAI({ apiKey: env.geminiApiKey });

// Standard GSM-7 basic + extension character check (ASCII-safe subset for SMS segment calculation)
const GSM7_REGEX = /^[\r\n\x20-\x5F\x61-\x7E€£¥èéùìòÇØøÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ¤¡ÄÖÑÜ§¿äöñüà^{}\\[~\]|]*$/;

/**
 * Calculates the number of SMS carrier segments for a message body.
 * GSM-7: 160 chars for 1 segment, 153 chars per segment for multi-part.
 * UCS-2 (Unicode / emojis / Devanagari): 70 chars for 1 segment, 67 chars per segment for multi-part.
 */
export function calculateSmsSegments(text: string): number {
  const body = text ?? "";
  if (body.length === 0) return 1;
  const isGsm7 = GSM7_REGEX.test(body);
  if (isGsm7) {
    return body.length <= 160 ? 1 : Math.ceil(body.length / 153);
  }
  return body.length <= 70 ? 1 : Math.ceil(body.length / 67);
}

export interface GeneratePostCallMessageOptions {
  contactName?: string | null;
  businessName?: string | null;
  callSummary?: string | null;
  interestLevel?: "high" | "medium" | "low" | "unknown" | null;
  sentiment?: "positive" | "neutral" | "negative" | null;
  infoRequested?: boolean;
  requestedInfo?: string | null;
  fallbackLink?: string | null;
  language?: string | null;
}

/**
 * Uses Gemini AI to compose a tailor-made, human-sounding post-call SMS.
 * Produces crisp, actionable copy (<= 160 GSM-7 characters = 1 SMS segment)
 * including the relevant link, inquiry answer, or next step.
 */
export async function composePostCallMessage(
  options: GeneratePostCallMessageOptions
): Promise<string> {
  const contactName = options.contactName ? options.contactName.split(" ")[0] : "there";
  const business = options.businessName || "Folio";
  const link = options.fallbackLink ? ` ${options.fallbackLink}` : "";

  const isHindi = options.language === "hi-IN";
  const defaultFallback = isHindi
    ? `Hi ${contactName}, ${business} se baat karne ke liye shukriya! Aapki requested details yahan hain:${link}`.trim()
    : `Hi ${contactName}, thanks for speaking with ${business} today! Here are the details you requested:${link}`.trim();

  if (!options.callSummary && !options.requestedInfo && !options.fallbackLink) {
    return defaultFallback;
  }

  const languageRule = isHindi
    ? `Language: Write in natural romanized Hinglish (Latin script only, NO Devanagari, NO emojis) so it stays within 1 GSM-7 SMS segment.`
    : `Language: Write in clear English (Latin/ASCII characters only, NO emojis) so it stays within 1 GSM-7 SMS segment.`;

  const prompt = `You are a professional SMS copywriter for "${business}".
Write a personalized follow-up SMS to a customer who just finished a phone call with us.

Call Details:
- Contact Name: ${options.contactName || "Customer"}
- Call Summary: ${options.callSummary || "Discussed business offerings"}
- Caller Interest Level: ${options.interestLevel || "medium"}
- What they asked for: ${options.requestedInfo || (options.infoRequested ? "Requested details/links" : "General follow-up")}
- Resource / Website link to include: ${options.fallbackLink || "N/A"}

STRICT Guidelines:
1. Length: Keep the message concise (100 to 155 characters maximum so it fits in 1 SMS segment).
2. ${languageRule}
3. Tone: Warm, professional, helpful, direct.
4. Content: Reference specifically what was discussed or requested (e.g. quote, booking, catalog, pricing).
5. If a link is provided, embed it cleanly at the end.
6. Output ONLY the raw SMS text, nothing else.`;

  const models = Array.from(new Set([env.geminiPrimaryModel, env.geminiFallbackModel].filter(Boolean)));
  for (const model of models) {
    try {
      const response = await genAI.models.generateContent({
        model,
        contents: [{ role: "user", parts: [{ text: prompt }] }],
      });

      const generated = response.text?.trim();
      if (generated && generated.length >= 15 && generated.length <= 300) {
        return generated;
      }
    } catch (err: unknown) {
      console.warn(`[messenger/ai] Gemini model ${model} failed:`, err instanceof Error ? err.message : err);
    }
  }

  return defaultFallback;
}
