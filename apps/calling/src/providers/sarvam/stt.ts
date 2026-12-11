import { SarvamAIClient } from "sarvamai";
import { env } from "../../config/env.js";

delete (globalThis as any).WebSocket;

const KEY = env.sarvamApiKey;
const sarvam = new SarvamAIClient({ apiSubscriptionKey: KEY });

export interface SttHandlers {
  onSpeechStart?: () => void;
  /** Fires if Sarvam emits a VAD speech-end event (harmless if it never does). */
  onSpeechEnd?: () => void;
  onPartial?: (text: string) => void;
  onFinal: (text: string, language?: string) => void;
  onError?: (message: string) => void;
  onClose?: (code?: number, reason?: string) => void;
}

export interface SttSession {
  sendAudio: (mulawChunk: Buffer) => boolean;
  close: () => void;
}

/**
 * VAD tuning, all overridable from the environment so you can experiment
 * without redeploying code. Values are strings because the SDK expects strings.
 *
 *  STT_VAD_THRESHOLD       speech-probability threshold (default "0.20")
 *  STT_MIN_SPEECH_MS       minimum speech length to count as speech (default "80")
 *  STT_PREFIX_PADDING_MS   audio kept from BEFORE speech starts, so first syllables are not clipped (default "300")
 *  STT_SILENCE_MS          silence required to end the caller's turn (default "500")
 *  STT_DEBUG=1             log every non-audio event Sarvam sends (use this to confirm which events exist)
 */
function vadSettings() {
  return {
    threshold: process.env.STT_VAD_THRESHOLD?.trim() || "0.45",
    min_speech_duration_ms: process.env.STT_MIN_SPEECH_MS?.trim() || "150",
    prefix_padding_ms: process.env.STT_PREFIX_PADDING_MS?.trim() || "300",
    silence_duration_ms: process.env.STT_SILENCE_MS?.trim() || "550",
  };
}

// Opens ONE realtime STT connection for ONE call.
// Sarvam's own voice-activity detection decides when the caller's turn ends:
// that moment arrives as a "transcript.final" message.
export async function openSttSession(handlers: SttHandlers, languageCode = "en-IN"): Promise<SttSession> {
  const vad = vadSettings();
  const debugEvents = process.env.STT_DEBUG === "1";

  const socket = await sarvam.speechToTextRealtimeStreaming.connect({
    language_code: languageCode as any,
    model: "saaras:v3-realtime",
    encoding: "mulaw",
    sample_rate: "8000",
    endpointing: "vad",
    threshold: vad.threshold,
    min_speech_duration_ms: vad.min_speech_duration_ms,
    prefix_padding_ms: vad.prefix_padding_ms,
    silence_duration_ms: vad.silence_duration_ms,
    "Api-Subscription-Key": KEY,
    debug: false,
  } as any);

  console.log(`[stt.ts] VAD settings: ${JSON.stringify(vad)}`);

  let opened = false;
  let intentionallyClosed = false;
  let failureReported = false;
  let rejectOpenFailure: ((error: Error) => void) | null = null;
  const openFailure = new Promise<never>((_, reject) => {
    rejectOpenFailure = reject;
  });

  const reportFailure = (message: string) => {
    if (intentionallyClosed || failureReported) return;
    failureReported = true;
    const error = new Error(message);
    if (opened) handlers.onError?.(message);
    else rejectOpenFailure?.(error);
  };

  socket.on("message", (msg) => {
    const event = (msg as any).event;
    if (debugEvents && event !== "audio_input") {
      console.log(`[stt.ts] event=${event} ${JSON.stringify(msg).slice(0, 200)}`);
    }
    switch (event) {
      case "session.begin":
        console.log(`[stt.ts] ✅ session.begin received — key accepted!`);
        break;
      case "vad.speech_start":
        handlers.onSpeechStart?.();
        break;
      case "vad.speech_end":
        handlers.onSpeechEnd?.();
        break;
      case "transcript.partial": {
        const text = (msg as any).text;
        if (typeof text === "string" && text.trim()) handlers.onPartial?.(text);
        break;
      }
      case "transcript.final": {
        const detected =
          (msg as any).detected_language ??
          (msg as any).language_code ??
          (msg as any).language;
        handlers.onFinal((msg as any).text, detected);
        break;
      }
      case "error":
        console.error(`[stt.ts] ❌ Sarvam error event:`, JSON.stringify(msg));
        reportFailure(`${(msg as any).code}: ${(msg as any).message}`);
        break;
      default:
        break;
    }
  });

  socket.on("error", (err) => reportFailure(err.message));
  socket.on("close", (event) => {
    if (intentionallyClosed) return;
    if (opened) {
      handlers.onClose?.(event?.code, event?.reason);
    } else {
      reportFailure("Sarvam STT WebSocket closed before opening");
    }
  });

  // NOTE: do NOT call socket.connect() here. The SDK already opens the connection.
  let openTimeoutTimer: NodeJS.Timeout | null = null;
  const openTimeout = new Promise<never>((_, reject) => {
    openTimeoutTimer = setTimeout(() => reject(new Error("Sarvam STT connect timeout (3500ms)")), 3500);
    openTimeoutTimer.unref();
  });
  try {
    await Promise.race([socket.waitForOpen(), openFailure, openTimeout]);
    opened = true;
  } catch (error) {
    intentionallyClosed = true;
    try {
      socket.close();
    } catch {
      // The socket may already have closed while its connection was opening.
    }
    throw error;
  } finally {
    if (openTimeoutTimer) clearTimeout(openTimeoutTimer);
  }

  return {
    sendAudio: (chunk) => {
      if (socket.readyState !== 1) return false; // 1 = OPEN
      try {
        socket.sendRealtimeAudioInput({
          event: "audio_input",
          audio: chunk.toString("base64"),
        });
        return true;
      } catch (error) {
        reportFailure(error instanceof Error ? error.message : String(error));
        return false;
      }
    },
    close: () => {
      intentionallyClosed = true;
      socket.close();
    },
  };
}