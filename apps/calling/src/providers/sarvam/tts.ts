// In Node 22+, globalThis.WebSocket drops custom headers in constructor.
// Deleting it forces sarvamai SDK to use the 'ws' package with full header support.
delete (globalThis as any).WebSocket;

import { SarvamAIClient } from "sarvamai";
import { env } from "../../config/env.js";

const sarvam = new SarvamAIClient({ apiSubscriptionKey: env.sarvamApiKey });

/** In-memory cache for common repeated audio chunks (fillers, greetings, quick acknowledgements) */
const TTS_AUDIO_CACHE = new Map<string, Buffer>();
const MAX_CACHE_ENTRIES = 200;

function getCacheKey(codec: string, rate: number, speaker: string, lang: string, pace: number, text: string): string {
  return `${codec}:${rate}:${speaker}:${lang}:${pace}:${text}`;
}

export interface TextToSpeechOptions {
  /** Sarvam Bulbul v3 speaker ID. */
  speaker?: string;
  languageCode?: string;
  /** Sarvam's `pace` parameter. Bulbul v3 supports 0.5–2.0. */
  pace?: number;
}

function normalizePace(value: number | undefined): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return 1.18;
  return Math.max(0.5, Math.min(2, value));
}

export function sanitizeTextForSpeech(text: string, languageCode?: string): string {
  const isHindiOrUrdu = !!languageCode && /^(hi|ur)/i.test(languageCode);
  const slashWord = isHindiOrUrdu ? " ya " : " or ";
  return text
    .replace(/\[(?:HANGUP|END_CALL|HANG_UP|interrupted)\]/gi, "")
    .replace(/\[.*?\]/g, "")
    .replace(/[*_#`~]/g, "")
    .replace(/\b(?:uh+|um+|hmm+|err+)\b,?\s*/gi, "")
    .replace(/([a-zA-Z0-9])[_-]+([a-zA-Z0-9])/g, "$1 $2")
    .replace(/([a-zA-Z0-9])\s*\/\s*([a-zA-Z0-9])/g, `$1${slashWord}$2`)
    .replace(/\bfoolioo\b/gi, isHindiOrUrdu ? "फूलियो" : "Fooliyo")
    .trim();
}

/**
 * Converts text into 8kHz mu-law audio Buffer directly compatible with Plivo phone streams.
 */
export async function convertTextToSpeech(
  text: string,
  options?: TextToSpeechOptions
): Promise<Buffer> {
  const speaker = options?.speaker ?? "priya";
  const languageCode = options?.languageCode ?? "en-IN";
  const cleanText = sanitizeTextForSpeech(text, languageCode);
  if (!cleanText) {
    return Buffer.alloc(0);
  }
  const pace = normalizePace(options?.pace);

  const cacheKey = getCacheKey("mulaw", 8000, speaker, languageCode, pace, cleanText);
  const cached = TTS_AUDIO_CACHE.get(cacheKey);
  if (cached) {
    return cached;
  }

  const response = await sarvam.textToSpeech.convert({
    text: cleanText,
    model: "bulbul:v3",
    language_code: languageCode as any,
    speaker: speaker as any,
    output_audio_codec: "mulaw",
    speech_sample_rate: 8000,
    pace,
  });

  const audioBase64 = response.audios[0];
  if (!audioBase64) {
    throw new Error("No audio returned from Sarvam TTS");
  }

  const buffer = Buffer.from(audioBase64, "base64");
  if (cleanText.length <= 120 && TTS_AUDIO_CACHE.size < MAX_CACHE_ENTRIES) {
    TTS_AUDIO_CACHE.set(cacheKey, buffer);
  }
  return buffer;
}

/**
 * Converts text into 24kHz wideband uncompressed PCM/WAV audio Buffer
 * for high-fidelity browser/WebRTC playback (used in web demo and preview).
 */
export async function convertTextToSpeechWideband(
  text: string,
  options?: TextToSpeechOptions
): Promise<Buffer> {
  const speaker = options?.speaker ?? "priya";
  const languageCode = options?.languageCode ?? "en-IN";
  const cleanText = sanitizeTextForSpeech(text, languageCode);
  if (!cleanText) {
    return Buffer.alloc(0);
  }
  const pace = normalizePace(options?.pace);

  const cacheKey = getCacheKey("wav", 24000, speaker, languageCode, pace, cleanText);
  const cached = TTS_AUDIO_CACHE.get(cacheKey);
  if (cached) {
    return cached;
  }

  const response = await sarvam.textToSpeech.convert({
    text: cleanText,
    model: "bulbul:v3",
    language_code: languageCode as any,
    speaker: speaker as any,
    output_audio_codec: "wav",
    speech_sample_rate: 24000,
    pace,
  });

  const audioBase64 = response.audios[0];
  if (!audioBase64) {
    throw new Error("No audio returned from Sarvam wideband TTS");
  }

  const buffer = Buffer.from(audioBase64, "base64");
  if (cleanText.length <= 150 && TTS_AUDIO_CACHE.size < MAX_CACHE_ENTRIES) {
    TTS_AUDIO_CACHE.set(cacheKey, buffer);
  }
  return buffer;
}

export interface StreamingTtsSession {
  sendText: (text: string) => void;
  finish: () => Promise<void>;
  close: () => void;
  /**
   * Hard-stops this session: drops any audio still in flight, unblocks anyone
   * awaiting finish(), and closes the socket. Use it when the caller interrupts.
   * A cancelled session reports isReady() === false so it gets replaced by a fresh one.
   */
  cancel: () => void;
  languageCode: string;
  setLanguage?: (languageCode: string) => void;
  setAudioHandler: (handler: (chunk: Buffer) => void) => void;
  isReady: () => boolean;
}

export async function openSarvamTtsStream(
  onAudioChunk: (chunk: Buffer) => void,
  options?: TextToSpeechOptions & { signal?: AbortSignal }
): Promise<StreamingTtsSession> {
  const socket = await sarvam.textToSpeechStreaming.connect({
    model: "bulbul:v3",
    send_completion_event: "true",
  });

  let opened = false;
  let rejectOpenFailure: ((error: Error) => void) | null = null;
  const openFailure = new Promise<never>((_, reject) => {
    rejectOpenFailure = reject;
  });
  let resolveCompletion!: () => void;
  let rejectCompletion!: (error: Error) => void;
  let closed = false;
  let cancelled = false;
  // Set when a turn timed out waiting for Sarvam's "final" event. Late events from that turn
  // could corrupt the next turn's counters, so the session must be replaced, not reused.
  let poisoned = false;
  let finishCalled = false;
  let pendingFlushes = 0;
  let currentAudioHandler = onAudioChunk;

  let completion = new Promise<void>((resolve, reject) => {
    resolveCompletion = resolve;
    rejectCompletion = reject;
  });
  void completion.catch(() => {});

  const fail = (error: Error) => {
    if (closed) return;
    closed = true;
    rejectCompletion(error);
    if (!opened) rejectOpenFailure?.(error);
  };

  const abort = () => {
    fail(new Error("TTS stream aborted"));
    try {
      socket.close();
    } catch {
      // ignore
    }
  };

  socket.on("message", (message) => {
    if (cancelled) return; // drop anything that arrives after cancel()
    if (message.type === "audio") {
      currentAudioHandler(Buffer.from(message.data.audio, "base64"));
    } else if (message.type === "event" && message.data.event_type === "final") {
      pendingFlushes = Math.max(0, pendingFlushes - 1);
      if (finishCalled && pendingFlushes === 0) {
        resolveCompletion();
      }
    } else if (message.type === "error") {
      fail(new Error(message.data.message));
    }
  });

  socket.on("error", (error) => fail(error));
  socket.on("close", () => {
    if (!closed) fail(new Error("Sarvam TTS stream closed before completion"));
  });

  if (options?.signal?.aborted) {
    abort();
  } else {
    options?.signal?.addEventListener("abort", abort, { once: true });
  }
  let openTimeoutTimer: NodeJS.Timeout | null = null;
  const openTimeout = new Promise<never>((_, reject) => {
    openTimeoutTimer = setTimeout(() => reject(new Error("Sarvam TTS WebSocket connect timeout (2500ms)")), 2500);
    openTimeoutTimer.unref();
  });
  try {
    await Promise.race([socket.waitForOpen(), openFailure, openTimeout]);
    if (closed || options?.signal?.aborted) throw new Error("TTS stream aborted");
    opened = true;
  } catch (error) {
    options?.signal?.removeEventListener("abort", abort);
    try {
      socket.close();
    } catch {
      // The socket may already have closed while its connection was opening.
    }
    throw error;
  } finally {
    if (openTimeoutTimer) clearTimeout(openTimeoutTimer);
  }

  const speaker = options?.speaker ?? "priya";
  const languageCode = options?.languageCode ?? "en-IN";
  const pace = normalizePace(options?.pace);

  // Avoid socket.configureConnection() because the sarvamai SDK automatically
  // injects `min_buffer_size: 50`, which causes Sarvam's bulbul:v3 API to reject
  // the configuration with 422: "Input parameters has to be a valid dictionary".
  (socket as any).sendJson({
    type: "config",
    data: {
      language_code: languageCode,
      speaker,
      speech_sample_rate: 8000,
      output_audio_codec: "mulaw",
      pace,
    },
  });

  return {
    languageCode,
    isReady() {
      return !closed && !poisoned && !cancelled && (socket as any).readyState === 1;
    },
    setAudioHandler(handler) {
      currentAudioHandler = handler;
    },
    sendText(text) {
      if (closed || cancelled || options?.signal?.aborted) return;
      const clean = sanitizeTextForSpeech(text, languageCode);
      if (!clean) return;
      pendingFlushes++;
      try {
        socket.convert(clean);
        socket.flush();
      } catch (error) {
        pendingFlushes = Math.max(0, pendingFlushes - 1);
        fail(error instanceof Error ? error : new Error(String(error)));
        throw error;
      }
    },
    setLanguage(_newLang: string) {
      // Sarvam Bulbul:v3 WebSocket does not support dynamic reconfiguration mid-stream;
      // callers recreate a clean stream with the new language instead.
    },
    async finish() {
      if (pendingFlushes === 0 || cancelled) return;
      finishCalled = true;
      // Safety timeout: give up to 8000ms for Sarvam TTS to finish streaming audio
      let timedOut = false;
      let timer: NodeJS.Timeout | null = null;
      const timeoutPromise = new Promise<void>((resolve) => {
        timer = setTimeout(() => {
          timedOut = true;
          resolve();
        }, 8000);
        timer.unref();
      });
      try {
        await Promise.race([completion, timeoutPromise]);
      } finally {
        if (timer) clearTimeout(timer);
      }
      if (timedOut) {
        // Late "final" events from this turn may still arrive: never reuse this session.
        poisoned = true;
        console.warn("[tts.ts] finish() timed out waiting for Sarvam; session will be replaced");
      }
      // Reset for next turn so socket stays warm across turns
      finishCalled = false;
      pendingFlushes = 0;
      completion = new Promise<void>((resolve, reject) => {
        resolveCompletion = resolve;
        rejectCompletion = reject;
      });
      void completion.catch(() => {});
    },
    cancel() {
      if (cancelled) return;
      cancelled = true;
      currentAudioHandler = () => {};
      options?.signal?.removeEventListener("abort", abort);
      closed = true;
      pendingFlushes = 0;
      resolveCompletion(); // unblock anyone awaiting finish()
      try {
        socket.close();
      } catch {
        // ignore
      }
    },
    close() {
      options?.signal?.removeEventListener("abort", abort);
      closed = true;
      try {
        socket.close();
      } catch {
        // ignore
      }
    },
  };
}

export type TtsSocket = {
  sendText: (text: string) => Promise<void> | void;
  close?: () => void;
};

export function connectSarvamTTS(onAudioChunk: (chunk: Buffer) => void): TtsSocket {
  return {
    async sendText(text: string) {
      const audioBuffer = await convertTextToSpeech(text);
      onAudioChunk(audioBuffer);
    },
    close() {},
  };
}

export function sendTextToSpeak(ws: TtsSocket | null | undefined, text: string) {
  if (!ws || typeof ws.sendText !== "function") return;
  return ws.sendText(text);
}