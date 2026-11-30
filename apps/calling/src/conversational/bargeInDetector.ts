import { isBackchannel, isAffirmativeResponse } from "./backchannelDetector.js";
import { isGenericGreeting } from "./genericGreetingTracker.js";
import { isLanguageSwitchIntent } from "../utils/language.js";

/**
 * Clearly non-directed household / background chatter.
 * (The old list also blocked normal phrases such as "in the", "i think", "you know",
 * "theek hai na", which rejected real caller speech. Keep this list tiny and unambiguous.)
 */
const AMBIENT_MURMUR_PATTERNS = [
  /^(yeah\s+yeah|oh\s+yeah|so\s+yeah)\b/i,
  /^(arre\s+yaar|pani\s+lao|idhar\s+aao|chalo\s+aao)\b/i,
  /^(ikkadiki\s+ra)\b/i,
];

/**
 * Explicit conversational interruption commands directed at the speaker.
 */
const EXPLICIT_INTERRUPT_COMMANDS =
  /\b(wait|hold on|please wait|stop|listen|just listen|ruko|ruk jao|ek second|ek sec|ek minute|ek min|suno|zara suno|achha suno|are suno|sunlo|suniye|aagandi|aagu|thamba|oru nimisham|wait a sec)\b/i;

/**
 * Short refusals / declines. These are real turns, even when only one or two words long,
 * and must be able to cut the agent off ("no", "nahi chahiye", "not interested").
 */
const SHORT_DECLINE =
  /^(no|nope|nahi|nahin|nahi chahiye|not interested|bas|enough|stop it|mat karo)\b/i;

/**
 * Question markers indicating the caller is actively asking a question mid-speech.
 */
const QUESTION_PATTERNS = [
  // English questions
  /\b(what|why|how|when|where|who|which|how much|can you|could you|tell me|what is)\b/i,
  // Hindi questions
  /\b(kya|kyun|kaise|kab|kahan|kaun|kitna|kitne|kitni|bataiye|batao)\b/i,
  // Telugu questions
  /\b(enti|enduku|ela|eppudu|ekkada|evvaru|enta|cheppandi)\b/i,
  // Tamil questions
  /\b(enna|yen|eppadi|eppo|enge|yaar|evvalavu|sollunga)\b/i,
];

export interface BargeInOptions {
  /**
   * What the agent is saying (or just said). Pass the text of the CURRENT utterance
   * plus the previous one so echo is compared against what is actually playing.
   */
  lastAssistantReply?: string;
  currentLanguage?: string;
}

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .filter(Boolean);
}

/**
 * Detects acoustic echo (the agent's own voice leaking back through the caller's phone).
 *
 * FIX: the old version used substring matching ("the" matched inside "other"), so real caller
 * speech was often discarded as echo. This version matches whole words only, ignores
 * single-word partials, and needs a stronger overlap.
 */
export function isAcousticEcho(partialText: string, assistantSpeech?: string): boolean {
  if (!assistantSpeech || !partialText) return false;
  // Affirmative confirmations (e.g. "haan", "yes", "sahi", "theek") must never be discarded as echo
  if (isAffirmativeResponse(partialText)) return false;

  const callerWords = tokenize(partialText).filter((w) => w.length > 2);
  if (callerWords.length < 2) return false;

  const assistantWords = new Set(tokenize(assistantSpeech));
  let matchCount = 0;
  for (const word of callerWords) {
    if (assistantWords.has(word)) matchCount++;
  }
  return matchCount / callerWords.length >= 0.7;
}

/**
 * Decides whether an STT partial transcript is a genuine caller interruption
 * while the agent is speaking.
 *
 * Accepts: explicit interrupt words, short declines, language-switch requests, questions,
 * and any real utterance of 2+ words (8+ characters) that is not echo or background chatter.
 * Rejects: echo of the agent's own words, passive backchannels ("hmm", "haan"), lone greetings,
 * and clearly non-directed chatter.
 */
export function shouldBargeIn(partialText: string, options?: BargeInOptions): boolean {
  const clean = partialText.trim();
  if (!clean || clean.length < 2) return false;

  // 1. Echo suppression
  if (options?.lastAssistantReply && isAcousticEcho(clean, options.lastAssistantReply)) {
    return false;
  }

  // 2. Short decline is always a real turn ("no", "nahi", "not interested")
  if (SHORT_DECLINE.test(clean)) {
    return true;
  }

  // 3. Passive backchannels and lone greetings never cut the agent off
  if (isBackchannel(clean) || isGenericGreeting(clean)) {
    return false;
  }

  // 4. Clearly non-directed chatter
  if (AMBIENT_MURMUR_PATTERNS.some((p) => p.test(clean))) {
    return false;
  }

  // 5. Explicit interruption command
  if (EXPLICIT_INTERRUPT_COMMANDS.test(clean)) {
    return true;
  }

  // 6. Language switch request
  if (isLanguageSwitchIntent(clean)) {
    return true;
  }

  // 7. Direct question
  if (clean.endsWith("?") || QUESTION_PATTERNS.some((p) => p.test(clean))) {
    return true;
  }

  // 8. Substantive statement: 2+ words and 8+ characters (was 3 words / 10 chars).
  const words = clean.split(/\s+/);
  if (words.length >= 2 && clean.length >= 8) {
    return true;
  }

  return false;
}