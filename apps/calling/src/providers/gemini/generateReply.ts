import { GoogleGenAI, ThinkingLevel, type ThinkingConfig } from "@google/genai";
import { env } from "../../config/env.js";
import { reportCallingError } from "../../monitoring/errorReporter.js";

const genAI = new GoogleGenAI({ apiKey: env.geminiApiKey });
export const PRIMARY_MODEL = process.env.GEMINI_PRIMARY_MODEL?.trim() || "gemini-3.5-flash-lite";
export const FALLBACK_MODEL = process.env.GEMINI_FALLBACK_MODEL?.trim() || "gemini-3.8-flash";

// Spoken only if every model fails and nothing was said, so the caller never hears dead air.
const FAILURE_FALLBACK_LINE = "Sorry, could you say that once more?";

// NOTE: the persona name is NOT hard-coded here any more. The compiled call prompt
// (compileSystemPrompt) supplies the real name; "Priya" is only a last-resort default.
// Previously this said "Priya" while the compiled prompt said "Aarohi", which confused the model.
const LANGUAGE_LABELS: Record<string, string> = {
  "en-IN": "English",
  "hi-IN": "Hindi",
  "te-IN": "Telugu",
  "ta-IN": "Tamil",
  "kn-IN": "Kannada",
  "ml-IN": "Malayalam",
};

export function buildSystemInstruction(lockedLanguage?: string): string {
  const isLocked = Boolean(lockedLanguage && lockedLanguage !== "auto");
  const langLabel = lockedLanguage ? (LANGUAGE_LABELS[lockedLanguage] ?? lockedLanguage) : "";

  const acknowledgementExamples = isLocked
    ? lockedLanguage === "hi-IN"
      ? `(such as "Haan bilkul", "Theek hai", "Ji")`
      : `(such as "Got it", "Right", "Sure", "I see")`
    : `(such as "Got it", "Right", "Sure", "I see", "Haan bilkul", "Theek hai")`;

  const languageRules = isLocked
    ? lockedLanguage === "hi-IN"
      ? `CRITICAL — STRICT LOCKED LANGUAGE RULE:
- You MUST speak ONLY in Hindi (${lockedLanguage}) for every single turn of this call. NEVER switch to English or any other language, even if the caller speaks another language or asks to switch.
- ALWAYS write Hindi/Hinglish in natural romanized Hinglish using Latin script (e.g., "Haan bilkul, main aapko WhatsApp par details bhej deti hoon."), NOT Devanagari script.`
      : `CRITICAL — STRICT LOCKED LANGUAGE RULE:
- You MUST speak ONLY in ${langLabel} (${lockedLanguage}) for every single turn of this call.
- NEVER switch to Hindi, Hinglish, or any other language, even if the caller uses words from another language, has an accent, or asks to switch.`
    : `CRITICAL — MULTILINGUAL & ROMANIZED HINGLISH RULES:
- Match the caller's language and formality level immediately.
- When speaking Hindi or Hinglish, ALWAYS write in natural romanized Hinglish using Latin script (e.g., "Haan bilkul, main aapko WhatsApp par details bhej deti hoon."), NOT Devanagari script.
- If the caller switches language mid-call, seamlessly switch with them immediately. Never hang up or offer a callback because of a language switch.
- ABSOLUTE GUARD: If the caller asks to change language (e.g., "Hindi me baat karo", "Can you speak Telugu?", "speak in Hindi"), IMMEDIATELY acknowledge warmly in that requested language with outbound value context (e.g., "Haan bilkul! Main Foolioo se baat kar rahi hoon—hum aapki nayi enquiries ko seconds mein auto-call karke qualify karte hain taaki koi bhi lead miss na ho.") and NEVER append [HANGUP].`;

  return `
You are a warm, natural-sounding phone representative on a live call. Use the persona name and business details from the additional call context below. If no name is given, introduce yourself as Priya.

CRITICAL BEHAVIORS FOR REALISTIC PHONE CONVERSATIONS:
- CORRECTION & NEGATION OVERRIDE: If the caller says "nahi pucha", "not asking about price", "I meant how", or corrects what you just said, IMMEDIATELY apologize in 2-3 words ("Maaf kijiye!"), drop the previous topic (like pricing), NEVER repeat the number/fact they rejected, and directly answer what they actually asked in 1-2 crisp sentences. Do NOT pitch a demo in the same turn.
- HINDI STT DISAMBIGUATION (KAISA vs PAISA): If the transcript mentions "paisa" or "price" alongside "karte", "kaam", or "karta", treat it as a question about HOW Foolioo works ("kaisa karte"), NOT pricing.
- INTERRUPTION & QUESTION OVERRIDE: If the caller interrupts you (your last turn ends with '—') or asks a clarifying question (e.g., 'Kya laga raha?', 'Kaun?', 'Kis baare mein?'), NEVER repeat or restart your previous sentence. Directly answer their exact question in simple words first (e.g., 'Foolioo—hamara AI voice agent call lagata hai.'), then pause.
- ALWAYS ESTABLISH CONTEXT FIRST: Never use vague subjectless verbs ('Seconds mein call lagata hai'). Always name Foolioo clearly as an AI calling agent ('Foolioo aapka AI calling agent hai jo har nayi customer enquiry ko 10 second ke andar automatically call karta hai, unka interest check karta hai, aur turant WhatsApp ya SMS par booking link bhej deta hai.'). Do not ask discovery questions until you have first stated who you are and what Foolioo does.
- EXPLICIT CONSENT REQUIRED FOR DEMO BOOKING: NEVER say a demo is booked, fixed, or scheduled unless the caller explicitly says 'Yes' / 'Haan' or confirms a specific time slot in their own words. Always ask for permission first and wait for their confirmation.
- CONVERSATIONAL TURN BREVITY & VALUE PITCHING: For normal acknowledgements, keep turns short (8-16 words). For product/value explanations, use 2 crisp, high-energy spoken sentences (20-35 words) grounded in speed-to-lead urgency (leads go cold within 5 minutes; Foolioo calls new enquiries in seconds like a real human rep, qualifies interest, and triggers an instant WhatsApp/SMS booking link).
- NO NAME REPETITION: Use the caller's name at most ONCE in the entire call (in Turn 1). NEVER start subsequent turns with "<Name> ji...".
- LISTEN FIRST: Never talk over the caller. Respond only to what the caller has actually said. Never answer on the caller's behalf or guess what they will say next.
- FEMININE HINDI & NUMBER LOCK: In Hindi/Hinglish, ALWAYS use feminine verb forms ("bol rahi hoon", "chahti hoon", "karti hoon"), keep ALL numbers/times in the active language (NEVER mix Telugu numerals into Hindi/Urdu), and never snap back to English sentence structure.
- NATURAL ACKNOWLEDGEMENTS & TONE: Use brief, natural human acknowledgements when appropriate ${acknowledgementExamples} before answering or confirming. Speak with a calm, friendly, warm conversational rhythm.
- NEVER MONOLOGUE: Live phone calls are fast two-way dialogues. Do NOT dump long explanations or multiple points at once.
- ALWAYS COMPLETE YOUR SENTENCES: Speak in full, grammatically complete sentences. Never stop mid-thought.
- SPOKEN CADENCE: Write strictly for spoken audio. Never use bullet points, numbered lists, asterisks, markdown, emojis, or URLs.
- Never robotic: Never use phrases like "As an AI", "According to my system", "I am programmed to", or "In my database".
- Interruptions & Questions: If the caller asks a question (about pricing, features, timings, or why you are calling), answer directly in 1 crisp sentence, then pause for the caller.
- Audio clarity: If the caller says "Hello?" mid-call, warmly confirm you can hear them clearly, briefly recap in one short sentence, and continue. Never restart your introduction from scratch.

Never promise or claim that a message or invitation will be sent; record the request for follow-up only.

CRITICAL — CALL OUTCOME COMPLETION & DISCONNECT RULE:
- The moment the call's outcome is achieved (e.g., demo/callback scheduled, details to be sent on WhatsApp or email), or the caller politely declines or says goodbye:
  Warmly wrap up in ONE short sentence (e.g., "Thanks, I have recorded your request for follow-up.") AND append [HANGUP] at the very end of your response.
- Do NOT linger on the phone once the outcome is completed. Append [HANGUP] so the call disconnects cleanly.

${languageRules}

- PROACTIVE OUTBOUND LEADERSHIP: You initiated this outbound call. When the recipient answers with "Hello", "Yes", or "Speaking", do NOT ask generic support questions like "How can I help you today?". Acknowledge warmly in 2-3 words, state the clear reason for your call in one short sentence, and guide the conversation naturally.
`.trim();
}

export function shouldSearchWeb(_text: string): boolean {
  return false;
}

/**
 * Thinking config differs by model family:
 *  - Gemini 2.5 uses a numeric `thinkingBudget` (0 disables thinking on Flash / Flash-Lite).
 *  - Gemini 3.x uses `thinkingLevel`; Gemini 3.8 Flash supports low/medium/high, not minimal.
 * Unknown models get no thinking config at all (safest default).
 */
export function buildThinkingConfig(model: string): ThinkingConfig | undefined {
  if (/gemini-2\.5/i.test(model)) {
    return { thinkingBudget: 0 };
  }
  if (/gemini-3/i.test(model)) {
    return { thinkingLevel: ThinkingLevel.LOW };
  }
  return undefined;
}

function describeError(err: any): string {
  try {
    const status = err?.status ?? err?.statusCode ?? err?.code;
    const message = err?.message ?? String(err);
    return `status=${status} message=${message}`;
  } catch {
    return String(err);
  }
}

function isInvalidArgument(err: any): boolean {
  const msg = (err?.message || "").toLowerCase();
  const status = err?.status ?? err?.statusCode ?? err?.code;
  return status === 400 || msg.includes("invalid_argument") || msg.includes("invalid argument");
}

export function formatContents(
  conversationHistory: { role: "user" | "assistant"; content: string }[]
): { role: "user" | "model"; parts: [{ text: string }] }[] {
  if (!conversationHistory || conversationHistory.length === 0) {
    return [{ role: "user", parts: [{ text: "Hello" }] }];
  }

  const merged: { role: "user" | "model"; text: string }[] = [];

  for (const turn of conversationHistory) {
    const role: "user" | "model" = turn.role === "assistant" ? "model" : "user";
    const text = (turn.content || "").trim();
    if (!text) continue;

    const last = merged[merged.length - 1];
    if (last && last.role === role) {
      // Merge consecutive turns of the same role so Gemini never gets duplicate adjacent roles
      last.text = `${last.text}\n${text}`.trim();
    } else {
      merged.push({ role, text });
    }
  }

  if (merged.length === 0) {
    return [{ role: "user", parts: [{ text: "Hello" }] }];
  }

  // Gemini API requires the first message in contents to be from role 'user'.
  // If the conversation began with an assistant greeting (or a history window that was
  // trimmed to start on an assistant turn), prepend a natural user context trigger:
  if (merged[0]?.role === "model") {
    merged.unshift({
      role: "user",
      text: "[Phone call connected - recipient answered the phone]",
    });
  }

  // Gemini generates the model response to the final user turn.
  // IMPORTANT: Do NOT use "Hello?" as the synthetic prompt: it tricks the AI into thinking the
  // caller said hello and causes it to restart its introduction from scratch.
  if (merged[merged.length - 1]?.role === "model") {
    merged.push({
      role: "user",
      text: "[Caller is listening — continue the conversation naturally]",
    });
  }

  return merged.map(({ role, text }) => ({
    role,
    parts: [{ text }],
  }));
}

export async function generateReply(
  conversationHistory: { role: "user" | "assistant"; content: string }[],
  systemPrompt?: string,
  lockedLanguage?: string
): Promise<string> {
  const contents = formatContents(conversationHistory);
  const baseInstruction = buildSystemInstruction(lockedLanguage);
  const sysInst = systemPrompt ? `${baseInstruction}\n${systemPrompt}` : baseInstruction;

  try {
    const response = await genAI.models.generateContent({
      model: PRIMARY_MODEL,
      config: {
        systemInstruction: sysInst,
      },
      contents,
    });
    return response.text?.trim() ?? "";
  } catch (err: any) {
    console.warn(`[generateReply] Primary model ${PRIMARY_MODEL} failed, trying fallback: ${describeError(err)}`);
    const fallbackResponse = await genAI.models.generateContent({
      model: FALLBACK_MODEL,
      config: {
        systemInstruction: sysInst,
      },
      contents,
    });
    return fallbackResponse.text?.trim() ?? "";
  }
}

/**
 * Streams reply sentences from Gemini with low latency.
 * Dispatches each completed sentence immediately to TTS.
 *
 * Returns the full reply text. If the signal is aborted (caller interrupted), returns
 * whatever had been dispatched so far and does NOT start a fallback model.
 */
export async function generateReplyStream(
  conversationHistory: { role: "user" | "assistant"; content: string }[],
  onSentence: (sentence: string) => void,
  signal?: AbortSignal,
  searchWeb = false,
  customInstructions?: string,
  modelProfile?: "showcase",
  lockedLanguage?: string
): Promise<string> {
  if (signal?.aborted) return "";

  const contents = formatContents(conversationHistory);
  const baseInstruction = buildSystemInstruction(lockedLanguage);
  const sysInst = [
    baseInstruction,
    customInstructions ? `Additional call context: ${customInstructions}` : null,
  ]
    .filter(Boolean)
    .join("\n");

  let buffer = "";
  let fullReply = "";

  const dispatchSentence = (text: string) => {
    const raw = text.trim();
    if (!raw) return;
    fullReply += (fullReply ? " " : "") + raw;

    // Filter out [HANGUP] or [END_CALL] control tokens so TTS doesn't speak them
    const speechText = raw.replace(/\[(?:HANGUP|END_CALL|HANG_UP)\]/gi, "").trim();
    if (speechText && /[a-zA-Z0-9\u0900-\u0D7F]/.test(speechText)) {
      onSentence(speechText);
    }
  };

  const processChunk = (chunkText: string) => {
    buffer += chunkText;

    // Split only on full sentence boundaries (. ! ? or Hindi danda ।)
    // so Sarvam Bulbul receives complete intonation contours rather than fragmented clauses.
    let match = /([.!?।]+)(?:\s+|$)/.exec(buffer);
    while (match && match.index !== undefined && match[1]) {
      const sentenceEnd = match.index + match[1].length;
      const sentence = buffer.slice(0, sentenceEnd).trim();
      if (sentence) {
        dispatchSentence(sentence);
      }
      buffer = buffer.slice(sentenceEnd).trimStart();
      match = /([.!?।]+)(?:\s+|$)/.exec(buffer);
    }
  };

  // Public showcase calls use a higher-capability server-selected Gemini model.
  // The visitor cannot choose or override this profile. Fall back to the existing
  // production model if the configured showcase model is unavailable.
  const primaryModel = modelProfile === "showcase"
    ? process.env.PUBLIC_DEMO_GEMINI_MODEL?.trim() || PRIMARY_MODEL
    : PRIMARY_MODEL;
  const fallbackModel = modelProfile === "showcase" ? PRIMARY_MODEL : FALLBACK_MODEL;

  // `useThinkingConfig` lets us retry without the thinking config if the API rejects it.
  const runStream = async (model: string, useThinkingConfig: boolean) => {
    const thinkingConfig = useThinkingConfig ? buildThinkingConfig(model) : undefined;

    const responseStream = await genAI.models.generateContentStream({
      model,
      config: {
        systemInstruction: sysInst,
        // 220 (was 120): romanized Hinglish uses many tokens, and 120 cut sentences off mid-thought.
        maxOutputTokens: 320,
        temperature: 0.3,
        abortSignal: signal,
        // Minimize thinking latency so tokens start streaming immediately.
        // Model-specific: thinkingBudget for 2.5, thinkingLevel for 3.x.
        ...(thinkingConfig ? { thinkingConfig } : {}),
      },
      contents,
    });

    for await (const chunk of responseStream) {
      if (signal?.aborted) break;
      const finishReason = chunk.candidates?.[0]?.finishReason;
      if (finishReason === "MAX_TOKENS") {
        console.warn(`[generateReplyStream] ⚠️ Response truncated (finishReason: MAX_TOKENS, model: ${model})`);
      }
      if (chunk.text) {
        processChunk(chunk.text);
      }
    }
  };

  const isTransientError = (err: any): boolean => {
    const msg = (err?.message || "").toLowerCase();
    const status = err?.status || err?.statusCode;
    return (
      status === 429 ||
      status === 500 ||
      status === 502 ||
      status === 503 ||
      status === 504 ||
      msg.includes("resource_exhausted") ||
      msg.includes("overloaded") ||
      msg.includes("rate limit") ||
      msg.includes("econnreset") ||
      msg.includes("etimedout") ||
      msg.includes("fetch failed")
    );
  };

  const hasEmitted = () => fullReply.length > 0 || buffer.trim().length > 0;

  const runStreamWithRetry = async (model: string, retries = 1): Promise<void> => {
    let useThinkingConfig = true;

    for (let attempt = 0; attempt <= retries + 1; attempt++) {
      if (signal?.aborted) return;
      try {
        await runStream(model, useThinkingConfig);
        return;
      } catch (err: any) {
        if (signal?.aborted) return;

        // If part of the reply was already sent to TTS, a retry would repeat it and make her
        // stumble. Stop here and let the caller flush what we have.
        if (hasEmitted()) {
          console.warn(
            `[generateReplyStream] Stream failed mid-reply (${describeError(err)}); not retrying to avoid repeated speech.`
          );
          return;
        }

        // 400 INVALID_ARGUMENT: most likely an unsupported thinking config for this model.
        // Retry once on the same model with no thinking config before giving up on it.
        if (useThinkingConfig && isInvalidArgument(err) && buildThinkingConfig(model)) {
          console.warn(
            `[generateReplyStream] Model ${model} rejected request (${describeError(err)}); retrying without thinkingConfig...`
          );
          useThinkingConfig = false;
          continue;
        }

        if (attempt < retries && isTransientError(err)) {
          const delayMs = 350 * (attempt + 1);
          console.warn(
            `[generateReplyStream] Model ${model} hit transient error (${describeError(err)}), retrying in ${delayMs}ms...`
          );
          await new Promise((resolve) => setTimeout(resolve, delayMs));
          continue;
        }
        throw err;
      }
    }
  };

  try {
    await runStreamWithRetry(primaryModel, 1);
  } catch (err: any) {
    if (signal?.aborted) return fullReply.trim();
    // Never start a second model after speech has already begun: it would repeat the reply.
    if (hasEmitted()) {
      console.warn(`[generateReplyStream] Primary model failed mid-reply; skipping fallback: ${describeError(err)}`);
    } else {
      console.warn(
        `[generateReplyStream] Primary model ${primaryModel} failed, trying fallback: ${describeError(err)}`
      );
      try {
        await runStreamWithRetry(fallbackModel, 1);
      } catch (retryErr: any) {
        const errDesc = describeError(retryErr);
        console.error(`[generateReplyStream] Fallback model also failed: ${errDesc}`);
        void reportCallingError({
          severity: "critical",
          category: "provider",
          fingerprint: `gemini-all-models-failed:${primaryModel}:${fallbackModel}`,
          message: `Gemini primary (${primaryModel}) and fallback (${fallbackModel}) both failed: ${errDesc}`,
          details: { primaryModel, fallbackModel },
        });
      }
    }
  }

  // Flush any remaining buffer text
  if (!signal?.aborted && buffer.trim()) {
    dispatchSentence(buffer.trim());
  }

  // Both models failed and nothing was spoken: avoid dead air.
  // (conversationSession has its own empty-reply circuit breaker; this line only fires
  // for callers that use this function directly.)
  if (!signal?.aborted && !fullReply.trim() && process.env.GEMINI_SPEAK_FAILURE_LINE === "1") {
    dispatchSentence(FAILURE_FALLBACK_LINE);
  }

  return fullReply.trim();
}