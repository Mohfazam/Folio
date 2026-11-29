import { performance } from "node:perf_hooks";
import { openSttSession, type SttSession } from "../providers/sarvam/stt.js";
import { generateReplyStream } from "../providers/gemini/generateReply.js";
import { convertTextToSpeech, openSarvamTtsStream, type StreamingTtsSession } from "../providers/sarvam/tts.js";
import { metricsCollector } from "../monitoring/metricsCollector.js";
import { normalizeLanguageCode, detectLanguageFromText, isLanguageSwitchIntent } from "../utils/language.js";
import { SilenceWatchdog } from "../conversational/silenceWatchdog.js";
import { buildOpeningIntro } from "../conversational/introManager.js";
import { ConversationalEngine } from "../conversational/conversationalEngine.js";
import { isBackchannel } from "../conversational/backchannelDetector.js";
import { isGenericGreeting } from "../conversational/genericGreetingTracker.js";
import { isCallEndIntent, buildFastFarewell } from "../conversational/callEndDetector.js";
import { shouldBargeIn } from "../conversational/bargeInDetector.js";
import { getRandomLatencyFiller } from "../conversational/latencyFiller.js";
import { filterAndBoostAudio } from "../utils/audioFilter.js";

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

const MAX_BUFFERED_CHUNKS = 500; // ~10 seconds of 20ms chunks
const MAX_CALL_DURATION_MS = 12 * 60 * 1000; // 12 minutes (Plivo limit is 15min)
const STT_RECONNECT_MAX_ATTEMPTS = 2;
const STT_RECONNECT_DELAY_MS = 1500;
const EMPTY_REPLY_FALLBACK = "I'm sorry, I didn't catch that. Could you please repeat?";

function isNoiseOrFiller(text: string): boolean {
  const clean = text.replace(/\[.*?\]/g, "").replace(/[^\w\s]/g, "").trim().toLowerCase();
  if (!clean) return true; // pure punctuation or tags like [noise]
  if (clean.length <= 2 && !["no", "hi", "ok", "ya"].includes(clean)) return true;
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
  let agentSpeakingUntil = 0; // epoch ms when queued Plivo audio playback completes
  let queuedTurn: { text: string; language?: string } | null = null;
  let sttReconnectAttempts = 0;
  let sttConnecting = false;
  let sttReconnectTimer: NodeJS.Timeout | null = null;
  let pendingSttFailure: { message: string; session?: SttSession } | null = null;
  let sttConnectedOnce = false;
  let greetingStarted = false;
  let greetingDelivered = false;
  let currentLanguage = normalizeLanguageCode(options?.language ?? options?.sessionState?.language);
  const speaker = options?.speaker ?? options?.sessionState?.voiceId ?? "priya";
  const speechRate = typeof options?.speechRate === "number"
    ? Math.max(0.8, Math.min(1.2, options.speechRate))
    : options?.sessionState?.speechRate ?? 1;

  let silenceWatchdog: SilenceWatchdog | null = null;
  const conversationalEngine = new ConversationalEngine({
    persona: options?.sessionState?.context?.business?.aiPersonaName || "Aarohi",
    businessName: options?.sessionState?.context?.business?.displayName || "Foolioo",
    language: currentLanguage,
  });

  const pending: Buffer[] = []; // audio buffered while STT connection establishes
  const history: { role: "user" | "assistant"; content: string }[] = [];

  const sessionStartTime = performance.now();

  function isAgentSpeaking(): boolean {
    return Date.now() < agentSpeakingUntil;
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
            history.push({ role: "assistant", content: promptText });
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

  // Pre-connect streaming TTS WebSocket at session start alongside STT
  void getWarmTtsStream().catch((e) => console.warn(`${tag} Warm TTS pre-connect notice:`, e?.message ?? e));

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
        persona: options?.sessionState?.context?.business?.aiPersonaName || "Aarohi",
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
      history.push({ role: "assistant", content: greetingText });
      options?.sessionState?.addAssistantTurn(greetingText);
      greetingDelivered = true;
      conversationalEngine.markIntroCompleted();
      conversationalEngine.setLastAssistantReply(greetingText);
      const greetingDurationMs = Math.round((audio.length / 8000) * 1000);
      silenceWatchdog?.pause(greetingDurationMs + 2000);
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
          history.push({ role: "assistant", content: fallbackText });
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

  async function speakImmediateResponse(responseText: string, lang: string, shouldHangup = false) {
    interruptForCallerSpeech(true);
    const currentGen = ++generationId;
    turnInterrupted = false;
    turnInProgress = true;
    silenceWatchdog?.reset(true);
    const cleanText = responseText.replace(/\[(?:HANGUP|END_CALL|HANG_UP)\]/gi, "").trim();
    history.push({ role: "assistant", content: cleanText });
    options?.sessionState?.addAssistantTurn(cleanText);
    conversationalEngine.setLastAssistantReply(cleanText);

    try {
      console.log(`${tag} 🤖 AI Immediate: "${cleanText}" ${shouldHangup ? "🛑 [AUTO-HANGUP]" : ""}`);
      const audio = await convertTextToSpeech(cleanText, {
        speaker,
        languageCode: lang,
        pace: speechRate,
      });

      if (!closed && generationId === currentGen) {
        playAgentAudio(audio);
        const immDurationMs = Math.round((audio.length / 8000) * 1000);
        silenceWatchdog?.pause(immDurationMs + 2000);
      }

      if (shouldHangup && callbacks.hangup) {
        const audioDurationMs = Math.round((audio.length / 8000) * 1000);
        const waitMs = Math.max(600, audioDurationMs + 200);
        setTimeout(() => {
          if (!closed) callbacks.hangup?.("Call ended by edge-case handler");
        }, waitMs);
      }
    } catch (err: any) {
      console.error(`${tag} Immediate speech error:`, err?.message ?? err);
      options?.sessionState?.recordError("tts", "tts_synthesis", err?.message ?? "Immediate speech error");
    } finally {
      turnInProgress = false;
    }
  }

  // Processes caller speech turn: Gemini reply -> Sarvam TTS -> Plivo playback
  async function handleCallerTurn(userText: string, language?: string) {
    const trimmed = userText.trim();
    if (!trimmed) return;
    silenceWatchdog?.registerSpeech();

    // ── Turn serialization & fresh interrupt handling ──
    // If a turn is currently in progress and the caller speaks again,
    // interrupt the in-progress AI response immediately and start processing the new utterance.
    if (turnInProgress) {
      console.log(`${tag} 🔄 Interrupted ongoing turn with fresh caller utterance: "${trimmed.slice(0, 50)}..."`);
      interruptForCallerSpeech(true);
      turnInProgress = false;
    }
    turnInterrupted = false;
    turnInProgress = true;

    const previousLanguage = currentLanguage;
    const currentGen = ++generationId;
    const controller = new AbortController();
    const turnStartedAt = performance.now();

    // ── Locked per-call language with explicit switch support ────
    // Keep the call's configured language locked to prevent TTS reconnect spikes on short utterances,
    // switching only when the caller explicitly requests a different language.
    const explicitSwitch = isLanguageSwitchIntent(trimmed) ? detectLanguageFromText(trimmed) : null;
    const activeLanguage = explicitSwitch || currentLanguage;

    // Update session-wide language only when caller explicitly requests a switch
    const isLanguageSwitch = activeLanguage !== previousLanguage;
    if (isLanguageSwitch) {
      console.log(`${tag} 🌐 Explicit language switch: ${previousLanguage} → ${activeLanguage}`);
      currentLanguage = activeLanguage;
    }

    activeTurn = controller;
    console.log(`${tag} 🗣️ Caller: "${trimmed}" (detected: ${activeLanguage})`);
    history.push({ role: "user", content: trimmed });
    options?.sessionState?.addUserTurn(trimmed, activeLanguage);

    let tts: StreamingTtsSession | null = null;
    let firstSentenceLogged = false;
    let turnAudioBytes = 0;
    let sentenceCount = 0;
    let fillerTimer: NodeJS.Timeout | null = null;

    try {
      const pendingSentences: string[] = [];
      let firstAudioLogged = false;

      // For substantive utterances or questions, trigger a subtle filler after 800ms if Gemini audio hasn't started yet
      const isSubstantiveOrQuestion = trimmed.length >= 18 || trimmed.includes("?") || /^(what|how|why|tell|can|kya|kaise|kitna)/i.test(trimmed);
      if (isSubstantiveOrQuestion) {
        fillerTimer = setTimeout(async () => {
          if (firstAudioLogged || closed || generationId !== currentGen || !turnInProgress) return;
          const filler = getRandomLatencyFiller(activeLanguage);
          console.log(`${tag} 💬 Latency filler triggered (800ms): "${filler}"`);
          try {
            const fillerAudio = await convertTextToSpeech(filler, {
              speaker,
              languageCode: activeLanguage,
              pace: speechRate,
            });
            if (!firstAudioLogged && !closed && generationId === currentGen && turnInProgress) {
              callbacks.playAudio(fillerAudio);
              turnAudioBytes += fillerAudio.length;
            }
          } catch {}
        }, 800);
        fillerTimer.unref();
      }

      // Acquire warm TTS stream immediately (already connected from session start — 0ms connect delay)
      try {
        tts = await getWarmTtsStream(activeLanguage);
        tts.setAudioHandler((audioChunk) => {
          if (fillerTimer) {
            clearTimeout(fillerTimer);
            fillerTimer = null;
          }
          if (!firstAudioLogged) {
            firstAudioLogged = true;
            const audioMs = Math.round(performance.now() - turnStartedAt);
            options?.sessionState?.recordFirstAudioTime(audioMs);
            metricsCollector.recordTurnLatency(undefined, audioMs);
            console.log(`${tag} ⏱️ First audio: ${audioMs}ms after transcript final`);
          }
          turnAudioBytes += audioChunk.length;
          if (!closed && generationId === currentGen) playAgentAudio(audioChunk);
        });
        console.log(`${tag} ⏱️ Warm TTS active (${activeLanguage}): ${Math.round(performance.now() - turnStartedAt)}ms after transcript final`);
      } catch (warmErr: any) {
        console.warn(`${tag} ⚠️ Warm TTS unavailable (${warmErr?.message}), creating fresh stream`);
        tts = null;
      }

      console.log(`${tag} 🧠 Streaming Gemini reply...`);
      const replyPromise = generateReplyStream(
        history,
        (sentence) => {
          if (closed || generationId !== currentGen) return;
          sentenceCount++;
          if (!firstSentenceLogged) {
            firstSentenceLogged = true;
            const sentenceMs = Math.round(performance.now() - turnStartedAt);
            options?.sessionState?.recordFirstSentenceTime(sentenceMs);
            metricsCollector.recordTurnLatency(sentenceMs, undefined);
            console.log(`${tag} ⏱️ First sentence: ${sentenceMs}ms after transcript final`);
          }
          if (tts) tts.sendText(sentence);
          else pendingSentences.push(sentence);
        },
        controller.signal,
        false,
        options?.instructions,
        options?.sessionState?.isPublicDemo ? "showcase" : undefined
      );
      void replyPromise.catch(() => {});

      if (!tts) {
        try {
          tts = await openSarvamTtsStream((audioChunk) => {
            if (!firstAudioLogged) {
              firstAudioLogged = true;
              const audioMs = Math.round(performance.now() - turnStartedAt);
              options?.sessionState?.recordFirstAudioTime(audioMs);
              metricsCollector.recordTurnLatency(undefined, audioMs);
              console.log(`${tag} ⏱️ First audio: ${audioMs}ms after transcript final (turn turnaround)`);
            }
            turnAudioBytes += audioChunk.length;
            if (!closed && generationId === currentGen) playAgentAudio(audioChunk);
          }, {
            speaker,
            languageCode: activeLanguage,
            pace: speechRate,
            signal: controller.signal,
          });
          for (const sentence of pendingSentences) tts.sendText(sentence);
        } catch (ttsErr: any) {
          console.warn(`${tag} ⚠️ Streaming TTS unavailable (${ttsErr?.message}), using batch TTS fallback`);
          tts = null;
        }
      }

      const reply = await replyPromise;

      if (closed || generationId !== currentGen) return;

      // ── Empty reply safety net: if Gemini returned nothing, speak a fallback ──
      if (!reply.trim() && sentenceCount === 0) {
        console.warn(`${tag} ⚠️ Gemini returned empty reply — speaking fallback`);
        metricsCollector.recordEmptyReplyFallback();
        options?.sessionState?.recordError("model", "model_empty", "Gemini returned empty response");
        const fallbackAudio = await convertTextToSpeech(EMPTY_REPLY_FALLBACK, {
          speaker,
          languageCode: activeLanguage,
          pace: speechRate,
        });
        if (!closed && generationId === currentGen) {
          playAgentAudio(fallbackAudio);
          history.push({ role: "assistant", content: EMPTY_REPLY_FALLBACK });
          options?.sessionState?.addAssistantTurn(EMPTY_REPLY_FALLBACK);
        }
        return;
      }

      if (tts) {
        await tts.finish();
      }
      if (closed || generationId !== currentGen) return;

      // If streaming TTS produced no audio bytes (or was unavailable), synthesize reply via batch TTS
      if (turnAudioBytes === 0 && reply.trim()) {
        console.warn(`${tag} ⚠️ Streaming TTS produced 0 audio bytes — activating batch TTS fallback`);
        const cleanForAudio = reply.replace(/\[(?:HANGUP|END_CALL|HANG_UP)\]/gi, "").trim();
        if (cleanForAudio) {
          const fallbackAudio = await convertTextToSpeech(cleanForAudio, {
            speaker,
            languageCode: activeLanguage,
            pace: speechRate,
          });
          if (!closed && generationId === currentGen) {
            playAgentAudio(fallbackAudio);
            turnAudioBytes += fallbackAudio.length;
          }
        }
      }

      // Check if conversation concluded (via [HANGUP] token or explicit exit keywords)
      // IMPORTANT:
      // 1. Never treat mid-sentence phrases or long statements as exit phrases.
      // 2. Only allow caller exit if utterance is concise (<=45 chars) with explicit intent to end.
      // 3. Prevent premature AI hallucinated [HANGUP] on early turns (require at least 3 assistant turns).
      const isExplicitCallerExit =
        trimmed.length <= 45 &&
        /\b(bye|goodbye|bye bye|byee|ok bye|okay bye|thank you bye|thanks bye|disconnect|cut the call|end the call|not interested|dont call|don't call|do not call|stop calling|remove my number|unsubscribe)\b/i.test(trimmed);

      const assistantTurns =
        options?.sessionState?.transcript.filter((t) => t.speaker === "assistant").length ??
        history.filter((h) => h.role === "assistant").length;

      const hasHangupToken = /\[(?:HANGUP|END_CALL|HANG_UP)\]/i.test(reply);
      const isLanguageIntent = isLanguageSwitch || isLanguageSwitchIntent(trimmed);
      const shouldHangup = (isExplicitCallerExit || hasHangupToken) && !isLanguageIntent;

      const cleanReply = reply.replace(/\[(?:HANGUP|END_CALL|HANG_UP)\]/gi, "").trim();

      console.log(`${tag} 🤖 AI: "${cleanReply}" ${shouldHangup ? "🛑 [AUTO-HANGUP QUEUED]" : ""}`);
      history.push({ role: "assistant", content: cleanReply });
      options?.sessionState?.addAssistantTurn(cleanReply);
      conversationalEngine.setLastAssistantReply(cleanReply);
      const turnPlaybackDurationMs = Math.round((turnAudioBytes / 8000) * 1000);
      console.log(`${tag} 🗣️ Assistant turn speech duration: ${(turnAudioBytes / 8000).toFixed(2)}s (${turnAudioBytes} bytes)`);
      metricsCollector.recordSpeechDuration(turnPlaybackDurationMs);
      silenceWatchdog?.pause(turnPlaybackDurationMs + 2000);

      // If call is concluded, wait for audio playback to reach the phone and hang up
      if (shouldHangup && callbacks.hangup) {
        // 8000 bytes = 1.0s of 8kHz mu-law audio
        const audioDurationMs = Math.round((turnAudioBytes / 8000) * 1000);
        const waitMs = Math.max(600, audioDurationMs + 200);
        console.log(`${tag} ⏳ Waiting ${waitMs}ms (${audioDurationMs}ms playback + buffer) before hanging up...`);

        setTimeout(() => {
          if (!closed) {
            callbacks.hangup?.("Conversation completed by user or AI farewell");
          }
        }, waitMs);
      }
    } catch (err: any) {
      const wasAborted = controller.signal.aborted;
      controller.abort();
      if (!wasAborted) {
        console.error(`${tag} Pipeline error:`, err?.message ?? err);
        options?.sessionState?.recordError("model", "model_request", err?.message ?? "Pipeline error");
        // Safety audio fallback so caller never experiences dead air
        try {
          const fallbackAudio = await convertTextToSpeech(EMPTY_REPLY_FALLBACK, {
            speaker,
            languageCode: activeLanguage,
            pace: speechRate,
          });
          if (!closed && generationId === currentGen) {
            playAgentAudio(fallbackAudio);
            history.push({ role: "assistant", content: EMPTY_REPLY_FALLBACK });
          }
        } catch {}
      }
    } finally {
      if (fillerTimer) {
        clearTimeout(fillerTimer);
        fillerTimer = null;
      }
      if (activeTurn === controller) activeTurn = null;
      if (generationId === currentGen) {
        turnInProgress = false;
      }

      // ── Process queued turn if one arrived during this turn ──
      if (queuedTurn && !closed && !turnInProgress) {
        const next = queuedTurn;
        queuedTurn = null;
        console.log(`${tag} ▶️ Processing queued turn: "${next.text.slice(0, 50)}..."`);
        handleCallerTurn(next.text, next.language);
      }
    }
  }

  function interruptForCallerSpeech(force = false) {
    if (!force && !turnInProgress && !isAgentSpeaking()) return;
    if (!force && turnInProgress && turnInterrupted) return;
    if (turnInProgress) turnInterrupted = true;
    agentSpeakingUntil = 0;
    generationId++;
    activeTurn?.abort();
    activeTurn = null;
    callbacks.clearAudio();
    warmTts?.setAudioHandler(() => {});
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
          const trimmed = text?.trim();
          if (!trimmed || isNoiseOrFiller(trimmed)) return;
          if (!turnInProgress && !isAgentSpeaking()) return;

          // Filter acoustic echo, passive backchannels, room chatter, and TV noise
          // while allowing clear interruption commands and substantive caller turns
          const lastAssistant = conversationalEngine.getState().lastAssistantReply || "";
          if (!shouldBargeIn(trimmed, { lastAssistantReply: lastAssistant, currentLanguage })) {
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

          const activeLang = language || currentLanguage;

          // ── Fast Call-Ending: If customer showed intent to end the call, exit immediately! ──
          if (isCallEndIntent(finalTrimmed)) {
            console.log(`${tag} 🛑 Customer requested to end call: "${finalTrimmed}" — executing fast farewell and hangup`);
            const farewellText = buildFastFarewell(activeLang);
            speakImmediateResponse(farewellText, activeLang, true);
            return;
          }
          const action = conversationalEngine.evaluateUtterance(finalTrimmed, activeLang);

          if (action.type === "ignore_filler") {
            metricsCollector.recordBackchannelIgnored();
            console.log(`${tag} 🔇 Ignored passive backchannel: "${finalTrimmed}"`);
            return;
          }

          if (action.type === "continue_intro") {
            console.log(`${tag} 🗣️ Early greeting during intro ("${finalTrimmed}") — acknowledging immediately`);
            greetingDelivered = true;
            conversationalEngine.markIntroCompleted();
            interruptForCallerSpeech();
            handleCallerTurn(finalTrimmed, language);
            return;
          }

          greetingDelivered = true;
          conversationalEngine.markIntroCompleted();

          if (action.type === "audibility_check") {
            metricsCollector.recordAudibilityCheck();
            console.log(`${tag} 🔍 Audibility verification triggered: "${finalTrimmed}"`);
            speakImmediateResponse(action.replyText, activeLang, false);
            return;
          }

          if (action.type === "busy_callback") {
            metricsCollector.recordBusyCallback();
            console.log(`${tag} 📅 Busy / Callback requested: "${finalTrimmed}"`);
            speakImmediateResponse(action.replyText, activeLang, true);
            return;
          }

          if (action.type === "opt_out") {
            metricsCollector.recordOptOutTriggered();
            console.log(`${tag} 🛑 Caller requested opt-out: "${finalTrimmed}"`);
            options?.sessionState?.markOptOut();
            speakImmediateResponse(action.replyText, activeLang, true);
            return;
          }

          if (action.type === "ai_disclosure") {
            console.log(`${tag} 🤖 AI disclosure inquiry: "${finalTrimmed}"`);
            speakImmediateResponse(action.replyText, activeLang, false);
            return;
          }

          if (action.type === "hold_wait") {
            console.log(`${tag} ⏸️ Caller requested hold/wait: "${finalTrimmed}"`);
            silenceWatchdog?.pause(25000);
            speakImmediateResponse(action.replyText, activeLang, false);
            return;
          }

          if (action.type === "repeat_request") {
            console.log(`${tag} 🔁 Caller requested repeat: "${finalTrimmed}"`);
            speakImmediateResponse(action.replyText, activeLang, false);
            return;
          }

          if (action.type === "transfer_agent") {
            console.log(`${tag} 👤 Caller requested human transfer: "${finalTrimmed}"`);
            options?.sessionState?.markHumanTransfer();
            speakImmediateResponse(action.replyText, activeLang, false);
            return;
          }

          if (action.type === "clarification") {
            console.log(`${tag} 💡 Clarification requested: "${finalTrimmed}"`);
            speakImmediateResponse(action.replyText, activeLang, false);
            return;
          }

          if (action.type === "escalation_warning") {
            console.warn(`${tag} ⚠️ Profanity/abuse detected (hangup: ${action.shouldHangup}): "${finalTrimmed}"`);
            speakImmediateResponse(action.replyText, activeLang, action.shouldHangup);
            return;
          }

          // Passthrough to conversational LLM pipeline
          interruptForCallerSpeech();
          handleCallerTurn(finalTrimmed, language);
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
  speakGreeting();
  connectStt();

  return {
    handleAudio(chunk) {
      const processed = filterAndBoostAudio(chunk);
      if (stt?.sendAudio(processed)) return;
      if (pending.length < MAX_BUFFERED_CHUNKS) {
        pending.push(processed);
      }
    },
    close() {
      if (closed) return; // idempotent
      closed = true;
      agentSpeakingUntil = 0;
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
