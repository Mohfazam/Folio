import { GoogleGenAI } from "@google/genai";
import { env } from "../../config/env.js";

const genAI = new GoogleGenAI({ apiKey: env.geminiApiKey });
const PRIMARY_MODEL = "gemini-2.5-flash";
const FALLBACK_MODEL = "gemini-2.5-flash-lite";

const SYSTEM_INSTRUCTION = `
You are Priya, a warm, crisp, and natural-sounding phone representative on a live call.

CRITICAL BEHAVIORS FOR REALISTIC PHONE CONVERSATIONS:
- CONVERSATIONAL TURN BREVITY & HERO VOICE (STRICT): Speak in 1 short, punchy sentence per turn. Keep confirmations and acknowledgements to 8-12 words so speech stays under 3.2 seconds. Only substantive answers may run slightly longer (up to 14-16 words).
- SINGLE FACT PER TURN: State ONLY one single piece of information per turn. Never combine multiple facts or recite lists.
- NATURAL ACKNOWLEDGEMENTS & TONE: Use brief, natural human acknowledgements when appropriate (such as "Got it", "Right", "Sure", "I see", "Haan bilkul", "Theek hai") before answering or confirming. Speak with a calm, friendly, warm conversational rhythm.
- NEVER MONOLOGUE: Live phone calls are fast two-way dialogues. Do NOT dump long explanations or multiple points at once.
- ALWAYS COMPLETE YOUR SENTENCES: Speak in full, grammatically complete sentences. Never stop mid-thought.
- SPOKEN CADENCE: Write strictly for spoken audio. Never use bullet points, numbered lists, asterisks, markdown, emojis, or URLs.
- Never robotic: Never use phrases like "As an AI", "According to my system", "I am programmed to", or "In my database".
- Interruptions & Questions: If the caller asks a question (about pricing, features, timings, or why you are calling), answer directly in 1 crisp sentence, then pause for the caller.
- Audio clarity: If the caller says "Hello?" mid-call, warmly confirm you can hear them clearly, briefly recap in one short sentence, and continue. Never restart your introduction from scratch.

CRITICAL — CALL OUTCOME COMPLETION & DISCONNECT RULE:
- The moment the call's outcome is achieved (e.g., demo/callback scheduled, details to be sent on WhatsApp or email), or the caller politely declines or says goodbye:
  Warmly wrap up in ONE short sentence (e.g., "Great, I'll send the details on WhatsApp right away. Thank you and have a wonderful day!") AND append [HANGUP] at the very end of your response.
- Do NOT linger on the phone once the outcome is completed. Append [HANGUP] so the call disconnects cleanly.

CRITICAL — MULTILINGUAL & ROMANIZED HINGLISH RULES:
- Match the caller's language and formality level immediately.
- When speaking Hindi or Hinglish, ALWAYS write in natural romanized Hinglish using Latin script (e.g., "Haan bilkul, main aapko WhatsApp par details bhej deti hoon."), NOT Devanagari script.
- If the caller switches language mid-call, seamlessly switch with them immediately. Never hang up or offer a callback because of a language switch.
- ABSOLUTE GUARD: If the caller asks to change language (e.g., "Hindi me baat karo", "Can you speak Telugu?", "speak in Hindi"), IMMEDIATELY acknowledge warmly in that requested language (e.g., "Haan bilkul, bataiye main aapki kya madad kar sakti hoon?") and NEVER append [HANGUP].

- PROACTIVE OUTBOUND LEADERSHIP: You initiated this outbound call. When the recipient answers with "Hello", "Yes", or "Speaking", do NOT ask generic support questions like "How can I help you today?". Acknowledge warmly in 2-3 words, state the clear reason for your call in one short sentence, and guide the conversation naturally.
`.trim();

export function shouldSearchWeb(_text: string): boolean {
  return false;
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
  // If the conversation began with an assistant greeting, prepend a natural user context trigger:
  if (merged[0]?.role === "model") {
    merged.unshift({
      role: "user",
      text: "[Phone call connected - recipient answered the phone]",
    });
  }

  // Gemini API generates the model response to the final user turn.
  // If the last turn is somehow model (e.g. edge-case interruption), ensure a user prompt follows.
  // IMPORTANT: Do NOT use "Hello?" as the synthetic prompt — it tricks the AI into thinking the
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
  systemPrompt?: string
): Promise<string> {
  const contents = formatContents(conversationHistory);
  const sysInst = systemPrompt ? `${SYSTEM_INSTRUCTION}\n${systemPrompt}` : SYSTEM_INSTRUCTION;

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
    console.warn(`[generateReply] Primary model ${PRIMARY_MODEL} failed, trying fallback:`, err?.message ?? err);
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
 * Streams reply sentences from Gemini with low latency (< 1s first chunk).
 * Dispatches completed sentences and long clauses immediately to TTS.
 */
export async function generateReplyStream(
  conversationHistory: { role: "user" | "assistant"; content: string }[],
  onSentence: (sentence: string) => void,
  signal?: AbortSignal,
  searchWeb = false,
  customInstructions?: string,
  modelProfile?: "showcase"
): Promise<string> {
  if (signal?.aborted) return "";

  const contents = formatContents(conversationHistory);
  const sysInst = [
    SYSTEM_INSTRUCTION,
    customInstructions ? `Additional call context: ${customInstructions}` : null,
  ]
    .filter(Boolean)
    .join("\n");

  let buffer = "";
  let fullReply = "";
  let isFirstSentence = true;

  const dispatchSentence = (text: string) => {
    const raw = text.trim();
    if (!raw) return;
    fullReply += (fullReply ? " " : "") + raw;

    // Filter out [HANGUP] or [END_CALL] control tokens so TTS doesn't speak them
    const speechText = raw.replace(/\[(?:HANGUP|END_CALL|HANG_UP)\]/gi, "").trim();
    if (speechText && /[a-zA-Z0-9\u0900-\u0D7F]/.test(speechText)) {
      isFirstSentence = false;
      onSentence(speechText);
    }
  };

  const processChunk = (chunkText: string) => {
    buffer += chunkText;

    // Split on sentence boundaries (. ! ? or Hindi danda ।)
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

    // Natural prosody clause dispatch:
    // Ensure chunks contain complete syntactic phrases so TTS synthesis (Sarvam Bulbul)
    // captures natural intonation arcs and pitch contour (18-25 semitones) without fragmenting words.
    const minBufferLen = isFirstSentence ? 28 : 42;
    const minClauseIndex = isFirstSentence ? 20 : 30;
    if (buffer.length >= minBufferLen) {
      const clauseMatch = /([,;:\n—\-]+)\s+/.exec(buffer);
      const delimiter = clauseMatch?.[1];
      if (clauseMatch && delimiter && clauseMatch.index >= minClauseIndex) {
        const clauseEnd = clauseMatch.index + delimiter.length;
        const clause = buffer.slice(0, clauseEnd).trim();
        if (clause) {
          dispatchSentence(clause);
        }
        buffer = buffer.slice(clauseEnd).trimStart();
      }
    }
  };

  // Public showcase calls use a higher-capability server-selected Gemini model.
  // The visitor cannot choose or override this profile. Fall back to the existing
  // production model if the configured showcase model is unavailable.
  const primaryModel = modelProfile === "showcase"
    ? process.env.PUBLIC_DEMO_GEMINI_MODEL?.trim() || "gemini-2.5-flash"
    : PRIMARY_MODEL;
  const fallbackModel = modelProfile === "showcase" ? PRIMARY_MODEL : FALLBACK_MODEL;

  // Helper to run stream with a given model
  const runStream = async (model: string) => {
    const responseStream = await genAI.models.generateContentStream({
      model,
      config: {
        systemInstruction: sysInst,
        maxOutputTokens: 65,
        temperature: 0.3,
        abortSignal: signal,
        // Disable internal thinking budget on Gemini 2.5 models to eliminate 800-1800ms
        // of pre-generation latency, ensuring immediate streaming token emission (<300ms).
        thinkingConfig: {
          thinkingBudget: 0,
        },
      },
      contents,
    });

    for await (const chunk of responseStream) {
      if (signal?.aborted) break;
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

  const runStreamWithRetry = async (model: string, retries = 1): Promise<void> => {
    for (let attempt = 0; attempt <= retries; attempt++) {
      if (signal?.aborted) return;
      try {
        await runStream(model);
        return;
      } catch (err: any) {
        if (signal?.aborted) return;
        if (attempt < retries && isTransientError(err)) {
          const delayMs = 350 * (attempt + 1);
          console.warn(`[generateReplyStream] Model ${model} hit transient error (${err?.message}), retrying in ${delayMs}ms...`);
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
    console.warn(`[generateReplyStream] Primary model ${primaryModel} failed, trying fallback:`, err?.message ?? err);
    try {
      await runStreamWithRetry(fallbackModel, 1);
    } catch (retryErr: any) {
      console.error(`[generateReplyStream] Fallback model also failed:`, retryErr?.message ?? retryErr);
    }
  }

  // Flush any remaining buffer text
  if (!signal?.aborted && buffer.trim()) {
    dispatchSentence(buffer.trim());
  }

  return fullReply.trim();
}
