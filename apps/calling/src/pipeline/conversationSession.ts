import { performance } from "node:perf_hooks";
import { openSttSession, type SttSession } from "../providers/sarvam/stt.js";
import { streamOrchestratedReply } from "../providers/llm/orchestrator.js";
import type { LlmProviderId } from "../providers/llm/types.js";
import { convertTextToSpeech, openSarvamTtsStream, type StreamingTtsSession } from "../providers/sarvam/tts.js";
import { metricsCollector } from "../monitoring/metricsCollector.js";
import { normalizeLanguageCode, detectLanguageFromText, isLanguageSwitchIntent } from "../utils/language.js";
import { SilenceWatchdog } from "../conversational/silenceWatchdog.js";
import { buildOpeningIntro } from "../conversational/introManager.js";
import { ConversationalEngine } from "../conversational/conversationalEngine.js";
import { isCallEndIntent, buildFastFarewell } from "../conversational/callEndDetector.js";
import { shouldBargeIn } from "../conversational/bargeInDetector.js";
import { createAudioFilter } from "../utils/audioFilter.js";

import type { CallSessionState } from "../session/CallSessionState.js";

export interface SessionCallbacks {
  playAudio: (mulawChunk: Buffer) => void;
  clearAudio: () => void;
  hangup?: (reason?: string) => void;
}

export interface ConversationSession {
  handleAudio: (mulawChunk: Buffer) => void;
  close: () => void;
}

export interface ConversationSessionOptions {
  instructions?: string;
  language?: string;
  greetingText?: string;
  speaker?: string;
  speechRate?: number;
  sessionState?: CallSessionState;
}

type HistoryEntry = { role: "user" | "assistant"; content: string };

/**
 * Tracks what the agent is saying / just said, so that when the caller interrupts we can work
 * out roughly how much of it was actually HEARD and put only that into the conversation history.
 */
interface AgentUtterance {
  /** Text dispatched to TTS for this utterance so far. */
  text: string;
  /** Audio bytes received for it so far (8000 bytes = 1 second of 8kHz mu-law). */
  audioBytes: number;
  /** The history entry that holds this utterance once the turn has been committed. */
  historyEntry: HistoryEntry | null;
}

const MAX_BUFFERED_CHUNKS = 500; // ~10 seconds of 20ms chunks
const MAX_CALL_DURATION_MS = 12 * 60 * 1000; // 12 minutes (Plivo limit is 15min)
const STT_RECONNECT_MAX_ATTEMPTS = 2;
const STT_RECONNECT_DELAY_MS = 1500;
const HISTORY_WINDOW = 20; // only the most recent entries are sent to Gemini (keeps latency flat on long calls)
const EMPTY_REPLY_FALLBACK_EN = "I'm sorry, I didn't catch that. Could you please repeat?";
const EMPTY_REPLY_FALLBACK_HI = "Maaf kijiye, kya aap ek baar phir se bol sakte hain?";
const PROVIDER_OUTAGE_EXIT_EN = "We are experiencing a brief system update right now. Let me have our team call you right back.";
const PROVIDER_OUTAGE_EXIT_HI = "Abhi hamare system me ek chhota update chal raha hai. Hamari team aapko turant wapas call karegi.";

function getEmptyReplyFallback(lang?: string): string {
  return lang?.toLowerCase().startsWith("hi") ? EMPTY_REPLY_FALLBACK_HI : EMPTY_REPLY_FALLBACK_EN;
}

function getProviderOutageExit(lang?: string): string {
  return lang?.toLowerCase().startsWith("hi") ? PROVIDER_OUTAGE_EXIT_HI : PROVIDER_OUTAGE_EXIT_EN;
}

function stripControlTokens(text: string): string {
  return text.replace(/\[(?:HANGUP|END_CALL|HANG_UP)\]/gi, "").trim();
}

function isNoiseOrFiller(text: string): boolean {
  const clean = text.replace(/\[.*?\]/g, "").replace(/[^\p{L}\p{N}\s]/gu, "").trim().toLowerCase();
  if (!clean) return true; // pure punctuation or tags like [noise]
  // Only filter ultra-short ASCII fragments (1-2 chars); allow single-char/short Indic words
  const isAscii = /^[\x00-\x7F]+$/.test(clean);
  if (isAscii && clean.length <= 2 && !["no", "hi", "ok", "ya", "ha", "ji"].includes(clean)) return true;
  if (["uh", "um", "ah", "er", "hmm", "hm", "mhm", "huh"].includes(clean)) return true;
  return false;
}

// One instance per live call:
// 1. Caller speaks -> Sarvam STT transcribes.
// 2. STT final transcript -> Gemini generates conversational reply.
// 3. Reply text -> Sarvam TTS generates 8kHz mu-law audio.
// 4. Audio buffer -> Plivo playAudio outputs sound to the caller's phone.
// 5. Caller interruption (barge-in) -> cancels ongoing AI speech and clears Plivo queue.
export function createConversationSession(
  callId: string,
  callbacks: SessionCallbacks,
  options?: ConversationSessionOptions
): ConversationSession {
  const tag = `[call ${callId.slice(0, 8)}]`;
  let stt: SttSession | null = null;
  let closed = false;
  let generationId = 0; // increments on each turn to invalidate stale/interrupted responses
  let activeTurn: AbortController | null = null;
  let turnInProgress = false; // serialize turns to prevent history corruption
  let turnInterrupted = false;
  let preferredLlmProvider: LlmProviderId | undefined;
  let turnAudioStarted = false; // has the agent actually started speaking in the current turn?
  let agentSpeakingUntil = 0; // epoch ms when queued Plivo audio playback completes
  let sttReconnectAttempts = 0;
  let sttConnecting = false;
  let sttReconnectTimer: NodeJS.Timeout | null = null;
  let pendingSttFailure: { message: string; session?: SttSession } | null = null;
  let sttConnectedOnce = false;
  const CALL_CONNECT_BARGE_IN_GRACE_MS = 2600;
  const POST_TTS_ECHO_TAIL_MS = 250;
  let greetingStarted = false;
  let greetingDelivered = false;
  const stageFlags = {
    greeting_sent: false,
    language_confirmed: false,
    pitch_delivered: false,
    booking_proposed: false,
    slot_confirmed: false,
  };

  function isCarrierAnnouncement(text: string): boolean {
    return /\b(this call (?:is|may be) (?:now )?being recorded|call is being recorded|now being recorded|record this call|recorded for quality|recording|press \d+ to)\b/i.test(text);
  }
  let consecutiveModelFailures = 0;
  let currentLanguage = normalizeLanguageCode(options?.language ?? options?.sessionState?.language);
  const speaker = options?.speaker ?? options?.sessionState?.voiceId ?? "priya";

  // Speech pace. Defaults to 1.15 for a crisp, energetic sales cadence (~155 WPM).
  const configuredRate = typeof options?.speechRate === "number"
    ? Math.max(0.8, Math.min(1.25, options.speechRate))
    : options?.sessionState?.speechRate ?? 1.15;
  const paceScaleEnv = Number(process.env.TTS_PACE_SCALE);
  const paceScale = Number.isFinite(paceScaleEnv) && paceScaleEnv > 0 ? paceScaleEnv : 1.0;
  const speechRate = Math.max(0.75, Math.min(1.25, configuredRate * paceScale));

  // Per-call audio pre-processor (stateful AGC). Set AUDIO_FILTER=off to bypass for A/B testing.
  const audioFilter = createAudioFilter();
  const audioFilterEnabled = process.env.AUDIO_FILTER?.trim().toLowerCase() !== "off";

  let silenceWatchdog: SilenceWatchdog | null = null;
  const conversationalEngine = new ConversationalEngine({
    persona:
      options?.sessionState?.context?.agentSettings?.agentName?.trim() ||
      options?.sessionState?.context?.business?.aiPersonaName?.trim() ||
      "Priya",
    businessName: options?.sessionState?.context?.business?.displayName || "Foolioo",
    language: currentLanguage,
  });

  const pending: Buffer[] = []; // audio buffered while STT connection establishes
  const history: HistoryEntry[] = [];

  // What the agent is/was saying (rolling text) - used for echo detection during barge-in.
  let recentAgentSpeech = "";
  // The utterance currently being spoken (see AgentUtterance).
  let utterance: AgentUtterance | null = null;
  // The most recent caller entry in history, used to merge a caller sentence that STT split in two.
  let lastUserEntry: HistoryEntry | null = null;

  const sessionStartTime = performance.now();

  function pushHistory(role: "user" | "assistant", content: string): HistoryEntry {
    const entry: HistoryEntry = { role, content };
    history.push(entry);
    return entry;
  }

  function rememberAgentSpeech(text: string): void {
    recentAgentSpeech = `${recentAgentSpeech} ${text}`.trim().slice(-600);
  }

  function isAgentSpeaking(): boolean {
    return Date.now() < agentSpeakingUntil + POST_TTS_ECHO_TAIL_MS;
  }

  function playAgentAudio(audio: Buffer): void {
    const now = Date.now();
    const durationMs = Math.round((audio.length / 8000) * 1000);
    agentSpeakingUntil = (agentSpeakingUntil > now ? agentSpeakingUntil : now) + durationMs;
    callbacks.playAudio(audio);
  }

  silenceWatchdog = new SilenceWatchdog(
    {
      onNudge: async (promptText) => {
        if (closed || turnInProgress) return;
        metricsCollector.recordSilencePromptTriggered();
        console.log(`${tag} ⏱️ Silence watchdog nudging caller: "${promptText}"`);
        try {
          const audio = await convertTextToSpeech(promptText, {
            speaker,
            languageCode: currentLanguage,
            pace: speechRate,
          });
          if (!closed && !turnInProgress) {
            playAgentAudio(audio);
            const entry = pushHistory("assistant", promptText);
            rememberAgentSpeech(promptText);
            utterance = { text: promptText, audioBytes: audio.length, historyEntry: entry };
            silenceWatchdog?.pause(Math.round((audio.length / 8000) * 1000) + 2000);
          }
        } catch (e: any) {
          console.warn(`${tag} Silence prompt TTS error:`, e?.message ?? e);
        }
      },
      onHangup: async (exitText) => {
        if (closed) return;
        console.log(`${tag} ⏱️ Silence watchdog terminating call due to persistent silence (>45s)`);
        try {
          const audio = await convertTextToSpeech(exitText, {
            speaker,
            languageCode: currentLanguage,
            pace: speechRate,
          });
          if (!closed) {
            playAgentAudio(audio);
          }
        } catch {}
        setTimeout(() => {
          if (!closed) callbacks.hangup?.("Call ended due to persistent caller silence");
        }, 3000);
      },
    },
    { nudgeTimeoutMs: 7000, language: currentLanguage }
  );

  // ── Safety: max call duration timer ─────────────────────────────
  // If auto-hangup never triggers (edge case), force-terminate the call
  // before Plivo's 15-minute hard limit to cleanly deliver results.
  const maxDurationTimer = setTimeout(() => {
    if (!closed) {
      console.warn(`${tag} ⏰ MAX CALL DURATION (${MAX_CALL_DURATION_MS / 60000}min) reached — forcing hangup`);
      metricsCollector.recordMaxDurationHangup();
      options?.sessionState?.recordError("plivo", "plivo_disconnect", "Max call duration exceeded");
      callbacks.hangup?.("Maximum call duration exceeded");
    }
  }, MAX_CALL_DURATION_MS);
  maxDurationTimer.unref();

  // ── Warm Persistent Streaming TTS WebSocket ──────────────────────
  // Keep an authenticated, configured TTS WebSocket alive across turns
  // to eliminate the 400-800ms connection handshake delay on caller replies.
  let warmTts: StreamingTtsSession | null = null;
  let warmTtsPromise: Promise<StreamingTtsSession> | null = null;

  async function getWarmTtsStream(targetLanguage?: string): Promise<StreamingTtsSession> {
    const lang = targetLanguage || currentLanguage;
    if (warmTts && warmTts.isReady() && warmTts.languageCode === lang) {
      return warmTts;
    }
    // Clean up mismatched or dead session before acquiring a new one
    if (warmTts && (warmTts.languageCode !== lang || !warmTts.isReady())) {
      try {
        warmTts.close();
      } catch {}
      warmTts = null;
    }
    if (warmTtsPromise) {
      try {
        const session = await warmTtsPromise;
        if (session.isReady() && session.languageCode === lang) {
          warmTts = session;
          return warmTts;
        }
        try {
          session.close();
        } catch {}
      } catch {
        // failed, retry below
      }
    }
    warmTtsPromise = openSarvamTtsStream(() => {}, {
      speaker,
      languageCode: lang,
      pace: speechRate,
    });
    try {
      warmTts = await warmTtsPromise;
      return warmTts;
    } finally {
      warmTtsPromise = null;
    }
  }

  /**
   * Throws away the current warm TTS socket (cancelling any synthesis still in flight so stale
   * audio can never leak into the next turn) and starts connecting a fresh one in the background.
   */
  function recycleWarmTts(): void {
    const old = warmTts;
    warmTts = null;
    if (old) {
      try {
        old.cancel();
      } catch {}
    }
    if (!closed) {
      void getWarmTtsStream().catch((e) => console.warn(`${tag} Warm TTS re-connect notice:`, e?.message ?? e));
    }
  }

  // Pre-connect streaming TTS WebSocket at session start alongside STT
  void getWarmTtsStream().catch((e) => console.warn(`${tag} Warm TTS pre-connect notice:`, e?.message ?? e));

  /**
   * When the caller interrupts, work out roughly how much of the agent's utterance they actually
   * heard (from how much queued audio had not yet played) and store ONLY that in the history,
   * ending with a dash. Gemini is told in its system prompt that a trailing dash means "I was
   * interrupted", so it answers the caller instead of repeating or restarting.
   */
  function reconcileInterruptedUtterance(): void {
    const u = utterance;
    utterance = null;
    if (!u) return;

    const text = u.text.trim();
    if (!text) return;

    const remainingMs = Math.max(0, agentSpeakingUntil - Date.now());
    if (u.historyEntry && remainingMs <= 0) return; // committed and fully played: nothing was cut off

    const totalMs = u.audioBytes / 8;
    const fraction = totalMs <= 0 ? 0 : Math.max(0, Math.min(1, 1 - remainingMs / totalMs));
    if (u.historyEntry && fraction >= 0.97) return;

    const words = text.split(/\s+/);
    const heardCount = Math.floor(words.length * fraction);
    const heardText = words.slice(0, heardCount).join(" ").trim();

    if (u.historyEntry) {
      if (heardText) {
        u.historyEntry.content = `${heardText} —`;
      } else {
        const idx = history.lastIndexOf(u.historyEntry);
        if (idx >= 0) history.splice(idx, 1);
      }
      options?.sessionState?.reconcileAssistantTurn(heardText ? `${heardText} —` : "");
    } else if (heardText) {
      pushHistory("assistant", `${heardText} —`);
      options?.sessionState?.addAssistantTurn(`${heardText} —`, false);
    }
    console.log(`${tag} ✂️ Interrupted after ~${Math.round(fraction * 100)}% of agent utterance: "${heardText}"`);
  }

  function interruptForCallerSpeech(force = false) {
    const turnActive = turnInProgress;
    if (!force && !turnActive && !isAgentSpeaking()) return;

    reconcileInterruptedUtterance();

    if (turnActive) turnInterrupted = true;
    agentSpeakingUntil = 0;
    generationId++;
    activeTurn?.abort();
    activeTurn = null;
    callbacks.clearAudio();

    if (turnActive) {
      // A reply was still being synthesized: cancel it and swap in a fresh TTS socket,
      // otherwise its late audio / "final" events would corrupt the next turn.
      recycleWarmTts();
    } else {
      warmTts?.setAudioHandler(() => {});
    }
    // The interrupted turn is invalid now. (Previously this flag stayed true until the next turn,
    // which also silenced the silence-watchdog.)
    turnInProgress = false;
  }

  // Plays a welcome greeting and introduction when the call connects
  async function speakGreeting() {
    if (greetingStarted || closed) return;
    greetingStarted = true;

    // Highest priority: client's campaign opening greeting or configured custom greeting
    const greetingText =
      options?.sessionState?.greetingText?.trim() ||
      options?.greetingText?.trim() ||
      buildOpeningIntro({
        contactName: options?.sessionState?.contactName?.trim(),
        persona:
          options?.sessionState?.context?.agentSettings?.agentName?.trim() ||
          options?.sessionState?.context?.business?.aiPersonaName?.trim() ||
          "Priya",
        businessName: options?.sessionState?.context?.business?.displayName || "Foolioo",
        customGreeting: options?.greetingText,
        language: currentLanguage,
      });

    const currentGen = ++generationId;
    try {
      console.log(`${tag} 🤖 AI Greeting: "${greetingText}"`);
      // Use pre-warmed audio synthesized during phone ringing for 0ms startup delay
      const audio = options?.sessionState
        ? await options.sessionState.getGreetingAudio()
        : await convertTextToSpeech(greetingText, {
            speaker,
            languageCode: currentLanguage,
            pace: speechRate,
          });

      if (closed || generationId !== currentGen) return;

      console.log(`${tag} 🔊 Playing greeting to caller (${audio.length} bytes)`);
      playAgentAudio(audio);
      const entry = pushHistory("assistant", greetingText);
      rememberAgentSpeech(greetingText);
      utterance = { text: greetingText, audioBytes: audio.length, historyEntry: entry };
      options?.sessionState?.addAssistantTurn(greetingText);
      greetingDelivered = true;
      stageFlags.greeting_sent = true;
      conversationalEngine.markIntroCompleted();
      conversationalEngine.setLastAssistantReply(greetingText);
      const greetingDurationMs = Math.round((audio.length / 8000) * 1000);
      silenceWatchdog?.pause(greetingDurationMs + 4500);
      options?.sessionState?.recordGreetingPlayed(Math.round(performance.now() - sessionStartTime));
    } catch (err: any) {
      console.error(`${tag} Greeting error:`, err?.message ?? err);
      options?.sessionState?.recordError("tts", "tts_synthesis", err?.message ?? "Greeting error");
      if (closed || generationId !== currentGen) return;
      // Automatic retry with concise greeting fallback to prevent silent calls
      try {
        const fallbackText = "Hello! Can you hear me okay?";
        const retryAudio = await convertTextToSpeech(fallbackText, {
          speaker,
          languageCode: currentLanguage,
          pace: speechRate,
        });
        if (!closed && generationId === currentGen) {
          playAgentAudio(retryAudio);
          const entry = pushHistory("assistant", fallbackText);
          rememberAgentSpeech(fallbackText);
          utterance = { text: fallbackText, audioBytes: retryAudio.length, historyEntry: entry };
          options?.sessionState?.addAssistantTurn(fallbackText);
          greetingDelivered = true;
          conversationalEngine.markIntroCompleted();
          silenceWatchdog?.reset();
        }
      } catch (retryErr: any) {
        console.error(`${tag} Greeting retry also failed:`, retryErr?.message ?? retryErr);
      }
    }
  }

  /**
   * Speaks a canned/edge-case response (audibility check, busy, opt-out, farewell...).
   * `callerText` is the caller utterance that triggered it. FIX: it is now recorded in the
   * history, so Gemini keeps the full context. Previously these exchanges only stored the agent's
   * side, leaving holes in the conversation.
   */
  async function speakImmediateResponse(
    responseText: string,
    lang: string,
    shouldHangup = false,
    callerText?: string
  ) {
    interruptForCallerSpeech(true);
    const currentGen = ++generationId;
    turnInterrupted = false;
    turnInProgress = true;
    turnAudioStarted = false;
    silenceWatchdog?.reset(true);
    const cleanText = stripControlTokens(responseText);

    if (callerText) {
      lastUserEntry = pushHistory("user", callerText);
      options?.sessionState?.addUserTurn(callerText, lang);
    }
    const entry = pushHistory("assistant", cleanText);
    options?.sessionState?.addAssistantTurn(cleanText);
    conversationalEngine.setLastAssistantReply(cleanText);
    rememberAgentSpeech(cleanText);

    try {
      console.log(`${tag} 🤖 AI Immediate: "${cleanText}" ${shouldHangup ? "🛑 [AUTO-HANGUP]" : ""}`);
      const audio = await convertTextToSpeech(cleanText, {
        speaker,
        languageCode: lang,
        pace: speechRate,
      });

      if (!closed && generationId === currentGen) {
        playAgentAudio(audio);
        turnAudioStarted = true;
        utterance = { text: cleanText, audioBytes: audio.length, historyEntry: entry };
        const immDurationMs = Math.round((audio.length / 8000) * 1000);
        silenceWatchdog?.pause(immDurationMs + 2000);

        if (shouldHangup && callbacks.hangup) {
          const waitMs = Math.max(600, immDurationMs + 200);
          setTimeout(() => {
            if (!closed) callbacks.hangup?.("Call ended by edge-case handler");
          }, waitMs);
        }
      }
    } catch (err: any) {
      console.error(`${tag} Immediate speech error:`, err?.message ?? err);
      options?.sessionState?.recordError("tts", "tts_synthesis", err?.message ?? "Immediate speech error");
    } finally {
      if (generationId === currentGen) turnInProgress = false;
    }
  }

  // Processes caller speech turn: Gemini reply -> Sarvam TTS -> Plivo playback
  async function handleCallerTurn(userText: string, language?: string) {
    const trimmed = userText.trim();
    if (!trimmed) return;
    silenceWatchdog?.registerSpeech();

    // ── Merge a caller sentence that STT split in two ──
    // If the previous caller utterance is still the last history entry and the agent has not
    // started speaking yet, the new fragment is the continuation of the same thought. Merge them
    // into one turn instead of answering each half separately (which sounds like fumbling).
    let effectiveText = trimmed;
    if (
      turnInProgress &&
      !turnAudioStarted &&
      lastUserEntry &&
      history[history.length - 1] === lastUserEntry
    ) {
      console.log(`${tag} 🔗 Merging split caller utterance: "${lastUserEntry.content}" + "${trimmed}"`);
      history.pop();
      effectiveText = `${lastUserEntry.content} ${trimmed}`.trim();
      lastUserEntry = null;
    }

    // Stop whatever the agent is doing/saying (no-op if nothing is active).
    // This also records how much of an interrupted utterance the caller actually heard.
    interruptForCallerSpeech();

    turnInterrupted = false;
    turnInProgress = true;
    turnAudioStarted = false;

    const previousLanguage = currentLanguage;
    const currentGen = ++generationId;
    const controller = new AbortController();
    const turnStartedAt = performance.now();

    // ── Locked per-call language with explicit switch support ────
    // Keep the call's configured language locked to prevent TTS reconnect spikes on short utterances,
    // switching only when the caller explicitly requests a different language.
    const campaignLanguage = options?.sessionState?.context?.campaign?.language;
    const languageLocked = Boolean(campaignLanguage && campaignLanguage !== "auto");
    const lockedLanguage =
      campaignLanguage && campaignLanguage !== "auto"
        ? normalizeLanguageCode(campaignLanguage)
        : undefined;
    const explicitSwitch =
      !languageLocked && isLanguageSwitchIntent(effectiveText)
        ? detectLanguageFromText(effectiveText)
        : null;
    const implicitDetected =
      !languageLocked && !stageFlags.language_confirmed
        ? detectLanguageFromText(effectiveText) ||
          (language ? normalizeLanguageCode(language) : null)
        : null;
    const activeLanguage = explicitSwitch || implicitDetected || currentLanguage;
    if (!languageLocked && (explicitSwitch || implicitDetected)) {
      stageFlags.language_confirmed = true;
    }

    // Update session-wide language only when caller explicitly requests a switch
    const isLanguageSwitch = activeLanguage !== previousLanguage;
    if (isLanguageSwitch) {
      console.log(`${tag} 🌐 Explicit language switch: ${previousLanguage} → ${activeLanguage}`);
      currentLanguage = activeLanguage;
      // Reconnect STT dynamically so Sarvam STT listens in the newly selected language (e.g. hi-IN)
      try {
        stt?.close();
      } catch {}
      stt = null;
      sttConnecting = false;
      void connectStt();
    }

    activeTurn = controller;
    console.log(`${tag} 🗣️ Caller: "${effectiveText}" (detected: ${activeLanguage})`);
    const llmTurnText = turnInterrupted
      ? `[Caller interrupted your previous sentence — answer their question directly without repeating] ${effectiveText}`
      : effectiveText;
    turnInterrupted = false;
    lastUserEntry = pushHistory("user", llmTurnText);
    options?.sessionState?.addUserTurn(trimmed, activeLanguage);

    const myUtterance: AgentUtterance = { text: "", audioBytes: 0, historyEntry: null };
    utterance = myUtterance;

    let tts: StreamingTtsSession | null = null;
    let ownedTts: StreamingTtsSession | null = null; // a one-off stream we must close ourselves
    let ttsUnavailable = false;
    let firstSentenceLogged = false;
    let firstAudioLogged = false;
    let turnAudioBytes = 0;
    let sentenceCount = 0;
    const pendingSentences: string[] = [];

    const isStale = () => closed || generationId !== currentGen;

    try {
      const onAudio = (audioChunk: Buffer) => {
        if (isStale()) return;
        if (!firstAudioLogged) {
          firstAudioLogged = true;
          const audioMs = Math.round(performance.now() - turnStartedAt);
          options?.sessionState?.recordFirstAudioTime(audioMs);
          metricsCollector.recordTurnLatency(undefined, audioMs);
          console.log(`${tag} ⏱️ First audio: ${audioMs}ms after transcript final`);
        }
        turnAudioBytes += audioChunk.length;
        myUtterance.audioBytes = turnAudioBytes;
        turnAudioStarted = true;
        playAgentAudio(audioChunk);
      };

      const safeSend = (sentence: string) => {
        try {
          tts?.sendText(sentence);
        } catch (e: any) {
          console.warn(`${tag} ⚠️ TTS sendText failed: ${e?.message ?? e}`);
        }
      };

      const attachTts = (session: StreamingTtsSession) => {
        if (isStale()) return; // interrupted while connecting: do not hijack the new turn's handler
        session.setAudioHandler(onAudio);
        tts = session;
        for (const s of pendingSentences) safeSend(s);
        pendingSentences.length = 0;
      };

      // ── Start the LLM and the TTS connection IN PARALLEL ──
      // Sentences that arrive before TTS is attached are queued, then flushed in order.
      // (Previously the LLM call waited for the TTS socket, adding connect latency after every
      // interruption.)
      console.log(`${tag} 🧠 Streaming LLM reply...`);
      const replyPromise = streamOrchestratedReply({
        history: history.slice(-HISTORY_WINDOW),
        onSentence: (sentence) => {
          if (isStale()) return;
          sentenceCount++;
          if (!firstSentenceLogged) {
            firstSentenceLogged = true;
            const sentenceMs = Math.round(performance.now() - turnStartedAt);
            options?.sessionState?.recordFirstSentenceTime(sentenceMs);
            metricsCollector.recordTurnLatency(sentenceMs, undefined);
            console.log(`${tag} ⏱️ First sentence: ${sentenceMs}ms after transcript final`);
          }
          myUtterance.text = `${myUtterance.text} ${sentence}`.trim();
          rememberAgentSpeech(sentence);
          if (tts) safeSend(sentence);
          else pendingSentences.push(sentence);
        },
        signal: controller.signal,
        customInstructions: options?.instructions,
        modelProfile: options?.sessionState?.isPublicDemo ? "showcase" : undefined,
        lockedLanguage,
        preferredProvider: preferredLlmProvider,
        onProviderSelected: (provider) => {
          preferredLlmProvider = provider;
        },
      });
      void replyPromise.catch(() => {});

      const ttsSetup = (async () => {
        try {
          const warm = await getWarmTtsStream(activeLanguage);
          attachTts(warm);
          console.log(`${tag} ⏱️ Warm TTS active (${activeLanguage}): ${Math.round(performance.now() - turnStartedAt)}ms after transcript final`);
          return;
        } catch (warmErr: any) {
          console.warn(`${tag} ⚠️ Warm TTS unavailable (${warmErr?.message}), creating fresh stream`);
        }
        try {
          const fresh = await openSarvamTtsStream(onAudio, {
            speaker,
            languageCode: activeLanguage,
            pace: speechRate,
            signal: controller.signal,
          });
          ownedTts = fresh;
          attachTts(fresh);
        } catch (ttsErr: any) {
          console.warn(`${tag} ⚠️ Streaming TTS unavailable (${ttsErr?.message}), using batch TTS fallback`);
          ttsUnavailable = true;
        }
      })();
      void ttsSetup.catch(() => {});

      const reply = await replyPromise;

      if (isStale()) return;

      // ── Empty reply safety net / circuit breaker ──
      if (!reply.trim() && sentenceCount === 0 && !turnInterrupted && !controller.signal.aborted) {
        consecutiveModelFailures++;
        console.warn(`${tag} ⚠️ Gemini returned empty reply (${consecutiveModelFailures}/2) — speaking fallback`);
        metricsCollector.recordEmptyReplyFallback();
        options?.sessionState?.recordError("model", "model_empty", "Gemini returned empty response");

        const isOutage = consecutiveModelFailures >= 2;
        if (isOutage) {
          console.error(`${tag} 🚨 [CRITICAL PROVIDER FAILURE] Consecutive Gemini empty/failed responses — tripping circuit breaker and ending call`);
        }

        const fallbackText = isOutage
          ? getProviderOutageExit(activeLanguage)
          : getEmptyReplyFallback(activeLanguage);

        const fallbackAudio = await convertTextToSpeech(fallbackText, {
          speaker,
          languageCode: activeLanguage,
          pace: speechRate,
        });
        if (!isStale()) {
          playAgentAudio(fallbackAudio);
          const entry = pushHistory("assistant", fallbackText);
          rememberAgentSpeech(fallbackText);
          myUtterance.text = fallbackText;
          myUtterance.audioBytes = fallbackAudio.length;
          myUtterance.historyEntry = entry;
          options?.sessionState?.addAssistantTurn(fallbackText);
          if (isOutage && callbacks.hangup) {
            const waitMs = Math.max(800, Math.round((fallbackAudio.length / 8000) * 1000) + 250);
            setTimeout(() => {
              if (!closed) callbacks.hangup?.("Upstream LLM provider failure circuit breaker");
            }, waitMs);
          }
        }
        return;
      }

      consecutiveModelFailures = 0;

      // Make sure the TTS connection attempt has finished and queued sentences were flushed.
      await ttsSetup;
      if (isStale()) return;

      const activeTts = tts as StreamingTtsSession | null;
      if (activeTts && !ttsUnavailable) {
        await activeTts.finish();
      }
      if (isStale()) return;

      // If streaming TTS produced no audio bytes (or was unavailable), synthesize reply via batch TTS
      if (turnAudioBytes === 0 && reply.trim()) {
        console.warn(`${tag} ⚠️ Streaming TTS produced 0 audio bytes — activating batch TTS fallback`);
        const cleanForAudio = stripControlTokens(reply);
        if (cleanForAudio) {
          const fallbackAudio = await convertTextToSpeech(cleanForAudio, {
            speaker,
            languageCode: activeLanguage,
            pace: speechRate,
          });
          if (!isStale()) {
            playAgentAudio(fallbackAudio);
            turnAudioBytes += fallbackAudio.length;
            myUtterance.audioBytes = turnAudioBytes;
            turnAudioStarted = true;
          }
        }
      }
      if (isStale()) return;

      // Check if conversation concluded (via [HANGUP] token or explicit exit keywords)
      // IMPORTANT:
      // 1. Never treat mid-sentence phrases or long statements as exit phrases.
      // 2. Only allow caller exit if utterance is concise (<=45 chars) with explicit intent to end.
      // 3. Prevent premature AI hallucinated [HANGUP] on early turns (require at least 3 assistant turns).
      const isExplicitCallerExit =
        effectiveText.length <= 45 &&
        /\b(bye|goodbye|bye bye|byee|ok bye|okay bye|thank you bye|thanks bye|disconnect|cut the call|end the call|not interested|dont call|don't call|do not call|stop calling|remove my number|unsubscribe)\b/i.test(effectiveText);

      const assistantTurns =
        options?.sessionState?.transcript.filter((t) => t.speaker === "assistant").length ??
        history.filter((h) => h.role === "assistant").length;

      const hasHangupToken = /\[(?:HANGUP|END_CALL|HANG_UP)\]/i.test(reply);
      const allowAiHangup = hasHangupToken && assistantTurns >= 3;
      const isLanguageIntent = isLanguageSwitch || isLanguageSwitchIntent(effectiveText);
      const shouldHangup = (isExplicitCallerExit || allowAiHangup) && !isLanguageIntent;

      const cleanReply = stripControlTokens(reply);

      console.log(`${tag} 🤖 AI: "${cleanReply}" ${shouldHangup ? "🛑 [AUTO-HANGUP QUEUED]" : ""}`);
      const replyEntry = pushHistory("assistant", cleanReply);
      myUtterance.text = cleanReply;
      myUtterance.historyEntry = replyEntry;
      options?.sessionState?.addAssistantTurn(cleanReply);
      conversationalEngine.setLastAssistantReply(cleanReply);
      const turnPlaybackDurationMs = Math.round((turnAudioBytes / 8000) * 1000);
      console.log(`${tag} 🗣️ Assistant turn speech duration: ${(turnAudioBytes / 8000).toFixed(2)}s (${turnAudioBytes} bytes)`);
      metricsCollector.recordSpeechDuration(turnPlaybackDurationMs);
      silenceWatchdog?.pause(turnPlaybackDurationMs + 2000);

      // If call is concluded, wait for audio playback to reach the phone and hang up
      if (shouldHangup && callbacks.hangup) {
        // 8000 bytes = 1.0s of 8kHz mu-law audio
        const waitMs = Math.max(600, turnPlaybackDurationMs + 200);
        console.log(`${tag} ⏳ Waiting ${waitMs}ms (${turnPlaybackDurationMs}ms playback + buffer) before hanging up...`);

        setTimeout(() => {
          if (!closed) {
            callbacks.hangup?.("Conversation completed by user or AI farewell");
          }
        }, waitMs);
      }
    } catch (err: any) {
      const wasAborted = controller.signal.aborted;
      controller.abort();
      if (!wasAborted && !isStale()) {
        console.error(`${tag} Pipeline error:`, err?.message ?? err);
        options?.sessionState?.recordError("model", "model_request", err?.message ?? "Pipeline error");
        // Safety audio fallback so caller never experiences dead air
        try {
          const fallbackText = getEmptyReplyFallback(activeLanguage);
          const fallbackAudio = await convertTextToSpeech(fallbackText, {
            speaker,
            languageCode: activeLanguage,
            pace: speechRate,
          });
          if (!isStale()) {
            playAgentAudio(fallbackAudio);
            pushHistory("assistant", fallbackText);
          }
        } catch {}
      }
    } finally {
      // A one-off TTS stream is never reused, so always close it (it used to leak).
      if (ownedTts) {
        try {
          (ownedTts as StreamingTtsSession).close();
        } catch {}
      }
      if (activeTurn === controller) activeTurn = null;
      if (generationId === currentGen) {
        turnInProgress = false;
      }
    }
  }

  // ── STT Connection with auto-reconnect ─────────────────────────
  function handleSttFailure(
    message: string,
    failedSession?: SttSession,
    stage: "stt_stream" | "stt_connection" = "stt_stream"
  ) {
    if (closed || (failedSession && stt && stt !== failedSession)) return;

    console.error(`${tag} STT error: ${message}`);
    options?.sessionState?.recordError("stt", stage, message);

    if (failedSession && stt === failedSession) {
      stt = null;
      try {
        failedSession.close();
      } catch (error) {
        console.warn(`${tag} STT socket close warning:`, error);
      }
    }

    if (sttConnecting) {
      pendingSttFailure = { message, session: failedSession };
      return;
    }
    if (sttReconnectTimer) return;
    if (sttReconnectAttempts >= STT_RECONNECT_MAX_ATTEMPTS) {
      console.error(`${tag} ❌ STT reconnect attempts exhausted — hanging up call`);
      callbacks.hangup?.("STT connection failed after retries");
      return;
    }

    sttReconnectAttempts++;
    metricsCollector.recordSttReconnect();
    console.warn(`${tag} 🔄 Attempting STT reconnect (${sttReconnectAttempts}/${STT_RECONNECT_MAX_ATTEMPTS}) in ${STT_RECONNECT_DELAY_MS}ms...`);
    sttReconnectTimer = setTimeout(() => {
      sttReconnectTimer = null;
      void connectStt();
    }, STT_RECONNECT_DELAY_MS);
  }

  function runCallerTurn(text: string, language?: string) {
    void handleCallerTurn(text, language).catch((err: any) => {
      console.error(`${tag} handleCallerTurn crashed:`, err?.message ?? err);
    });
  }

  function runImmediate(text: string, lang: string, hangup: boolean, callerText: string) {
    void speakImmediateResponse(text, lang, hangup, callerText).catch((err: any) => {
      console.error(`${tag} speakImmediateResponse crashed:`, err?.message ?? err);
    });
  }

  async function connectStt() {
    if (closed || sttConnecting) return;
    sttConnecting = true;
    let session: SttSession | null = null;
    let connectionError: string | null = null;
    let connectionFailure: unknown;

    try {
      session = await openSttSession({
        onSpeechStart: () => {
          silenceWatchdog?.pause(2500);
          console.log(`${tag} ⚡ Speech detected; pausing silence watchdog`);
        },
        onPartial: (text) => {
          silenceWatchdog?.pause(2500);
          // Do not barge-in before the opening greeting has actually started playing
          if (!greetingDelivered) return;
          // Ignore carrier announcements / early "Hello?" during initial 2.6s connect grace window
          if (performance.now() - sessionStartTime < CALL_CONNECT_BARGE_IN_GRACE_MS) return;
          const trimmed = text?.trim();
          if (!trimmed || isNoiseOrFiller(trimmed) || isCarrierAnnouncement(trimmed)) return;
          if (!turnInProgress && !isAgentSpeaking()) return;

          // Compare against what the agent is saying RIGHT NOW (current + recent speech), not just the
          // previous completed reply, so echo of the live utterance is recognised.
          const agentSpeech =
            recentAgentSpeech || conversationalEngine.getState().lastAssistantReply || "";
          if (!shouldBargeIn(trimmed, { lastAssistantReply: agentSpeech, currentLanguage })) {
            return;
          }

          // Genuine intentional caller barge-in: stop AI speech immediately
          interruptForCallerSpeech();
          console.log(`${tag} 🛑 Caller interrupted (barge-in): "${trimmed}"`);
        },
        onFinal: (text, language) => {
          silenceWatchdog?.registerSpeech();
          const finalTrimmed = text?.trim() || "";
          if (!finalTrimmed || isNoiseOrFiller(finalTrimmed)) {
            return;
          }

          if (isCarrierAnnouncement(finalTrimmed)) {
            console.log(`${tag} 🔇 Ignored carrier announcement: "${finalTrimmed}"`);
            return;
          }

          if (performance.now() - sessionStartTime < CALL_CONNECT_BARGE_IN_GRACE_MS) {
            console.log(`${tag} 🔇 Ignored audio during 2.2s call-connect grace window: "${finalTrimmed}"`);
            return;
          }

          if (!greetingStarted && !greetingDelivered) {
            console.log(`${tag} 🔇 Ignored pre-greeting audio: "${finalTrimmed}"`);
            return;
          }

          const activeLang = language || currentLanguage;

          // ── Fast Call-Ending: If customer showed intent to end the call, exit immediately! ──
          if (isCallEndIntent(finalTrimmed)) {
            console.log(`${tag} 🛑 Customer requested to end call: "${finalTrimmed}" — executing fast farewell and hangup`);
            const farewellText = buildFastFarewell(activeLang);
            runImmediate(farewellText, activeLang, true, finalTrimmed);
            return;
          }
          const action = conversationalEngine.evaluateUtterance(finalTrimmed, activeLang);

          if (action.type === "ignore_filler") {
            metricsCollector.recordBackchannelIgnored();
            console.log(`${tag} 🔇 Ignored passive backchannel: "${finalTrimmed}"`);
            return;
          }

          if (action.type === "continue_intro") {
            // An early "hello" while the greeting is still playing: let the greeting finish
            // instead of cutting it off and talking over it.
            if (isAgentSpeaking()) {
              console.log(`${tag} 🔇 Early greeting during intro ("${finalTrimmed}") — letting the intro finish`);
              return;
            }
            console.log(`${tag} 🗣️ Early greeting during intro ("${finalTrimmed}") — acknowledging immediately`);
            greetingDelivered = true;
            conversationalEngine.markIntroCompleted();
            runCallerTurn(finalTrimmed, language);
            return;
          }

          greetingDelivered = true;
          conversationalEngine.markIntroCompleted();

          if (action.type === "audibility_check") {
            metricsCollector.recordAudibilityCheck();
            console.log(`${tag} 🔍 Audibility verification triggered: "${finalTrimmed}"`);
            runImmediate(action.replyText, activeLang, false, finalTrimmed);
            return;
          }

          if (action.type === "busy_callback") {
            metricsCollector.recordBusyCallback();
            console.log(`${tag} 📅 Busy / Callback requested: "${finalTrimmed}"`);
            runImmediate(action.replyText, activeLang, true, finalTrimmed);
            return;
          }

          if (action.type === "opt_out") {
            metricsCollector.recordOptOutTriggered();
            console.log(`${tag} 🛑 Caller requested opt-out: "${finalTrimmed}"`);
            options?.sessionState?.markOptOut();
            runImmediate(action.replyText, activeLang, true, finalTrimmed);
            return;
          }

          if (action.type === "ai_disclosure") {
            console.log(`${tag} 🤖 AI disclosure inquiry: "${finalTrimmed}"`);
            runImmediate(action.replyText, activeLang, false, finalTrimmed);
            return;
          }

          if (action.type === "hold_wait") {
            console.log(`${tag} ⏸️ Caller requested hold/wait: "${finalTrimmed}"`);
            silenceWatchdog?.pause(25000);
            runImmediate(action.replyText, activeLang, false, finalTrimmed);
            return;
          }

          if (action.type === "repeat_request") {
            console.log(`${tag} 🔁 Caller requested repeat: "${finalTrimmed}"`);
            runImmediate(action.replyText, activeLang, false, finalTrimmed);
            return;
          }

          if (action.type === "transfer_agent") {
            console.log(`${tag} 👤 Caller requested human transfer: "${finalTrimmed}"`);
            options?.sessionState?.markHumanTransfer();
            runImmediate(action.replyText, activeLang, false, finalTrimmed);
            return;
          }

          if (action.type === "clarification") {
            console.log(`${tag} 💡 Clarification requested: "${finalTrimmed}"`);
            runImmediate(action.replyText, activeLang, false, finalTrimmed);
            return;
          }

          if (action.type === "escalation_warning") {
            console.warn(`${tag} ⚠️ Profanity/abuse detected (hangup: ${action.shouldHangup}): "${finalTrimmed}"`);
            runImmediate(action.replyText, activeLang, action.shouldHangup, finalTrimmed);
            return;
          }

          // Passthrough to conversational LLM pipeline.
          // (handleCallerTurn itself stops any agent speech and records what was heard.)
          runCallerTurn(finalTrimmed, language);
        },
        onError: (message) => {
          if (session && stt === session) handleSttFailure(message, session);
          else connectionError = message;
        },
        onClose: (code, reason) => {
          console.warn(`${tag} ⚠️ STT socket closed (code=${code}, reason=${reason ?? "unknown"})`);
          const message = `Sarvam STT WebSocket closed (code=${code ?? "unknown"}, reason=${reason ?? "unknown"})`;
          if (session && stt === session) handleSttFailure(message, session);
          else connectionError = message;
        },
      }, currentLanguage);

      if (connectionError) throw new Error(connectionError);
      if (closed) {
        session.close();
        return;
      }

      stt = session;
      sttReconnectAttempts = 0; // reset on successful connect
      if (!sttConnectedOnce) {
        sttConnectedOnce = true;
        options?.sessionState?.recordSttConnectTime(Math.round(performance.now() - sessionStartTime));
      }
      console.log(`${tag} STT connected, flushing ${pending.length} buffered chunks`);
      while (pending.length > 0 && stt === session) {
        const chunk = pending[0];
        if (!chunk || !session.sendAudio(chunk)) break;
        pending.shift();
      }
    } catch (err: any) {
      if (session && stt !== session) {
        try {
          session.close();
        } catch (closeError) {
          console.warn(`${tag} STT socket close warning:`, closeError);
        }
      }
      connectionFailure = err;
    } finally {
      sttConnecting = false;
    }

    if (connectionFailure) {
      pendingSttFailure = null;
      const message = connectionFailure instanceof Error
        ? connectionFailure.message
        : String(connectionFailure);
      console.error(`${tag} could not open STT: ${message}`);
      handleSttFailure(message, session ?? undefined, "stt_connection");
    } else if (pendingSttFailure) {
      const failure = pendingSttFailure;
      pendingSttFailure = null;
      handleSttFailure(failure.message, failure.session);
    }
  }

  // Parallel initialization: deliver opening greeting AND connect STT immediately
  void speakGreeting();
  void connectStt();

  return {
    handleAudio(chunk) {
      const processed = audioFilterEnabled ? audioFilter.process(chunk) : chunk;
      if (stt?.sendAudio(processed)) return;
      if (pending.length < MAX_BUFFERED_CHUNKS) {
        pending.push(processed);
      }
    },
    close() {
      if (closed) return; // idempotent
      reconcileInterruptedUtterance();
      closed = true;
      agentSpeakingUntil = 0;
      utterance = null;
      clearTimeout(maxDurationTimer);
      if (sttReconnectTimer) clearTimeout(sttReconnectTimer);
      silenceWatchdog?.stop();
      generationId++;
      activeTurn?.abort();
      callbacks.clearAudio();
      warmTts?.close();
      stt?.close();
      const durationSec = ((performance.now() - sessionStartTime) / 1000).toFixed(1);
      console.log(`${tag} session closed (duration: ${durationSec}s, turns: ${history.length})`);
    },
  };
}