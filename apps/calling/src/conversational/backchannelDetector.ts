/**
 * Detects conversational backchannels (passive affirmations / listening signals)
 * such as "hmm", "haan", "okay", "right", "uh-huh", "theek hai".
 * In human conversation, these signify that the listener is paying attention,
 * NOT that the speaker should stop talking.
 */
/**
 * Pure non-committal vocal murmurs that merely indicate the user is passively listening
 * and should NEVER be treated as an affirmative answer or conversational turn.
 */
export const PASSIVE_LISTENING_TOKENS = new Set([
  "hm",
  "hmm",
  "mhm",
  "uh",
  "um",
  "ah",
  "er",
  "huh",
  "हूँ",
  "हम्म",
]);

/**
 * Affirmative conversational signals indicating agreement, confirmation, or consent.
 * When spoken as a standalone utterance, these represent valid caller responses.
 */
export const AFFIRMATIVE_TOKENS = new Set([
  "haan",
  "han",
  "ha",
  "yes",
  "yeah",
  "ya",
  "yep",
  "ok",
  "okay",
  "k",
  "sure",
  "right",
  "theek",
  "thik",
  "theek hai",
  "accha",
  "acha",
  "sahi",
  "bilkul",
  "cool",
  "हाँ",
  "हां",
  "जी",
  "ठीक",
  "सही",
  "बिल्कुल",
  "अच्छा",
]);

/**
 * Combined set of conversational backchannels and brief signals.
 */
const BACKCHANNEL_WORDS = new Set([
  ...PASSIVE_LISTENING_TOKENS,
  ...AFFIRMATIVE_TOKENS,
]);

export function isAffirmativeResponse(text: string): boolean {
  const clean = text
    .replace(/\[.*?\]/g, "")
    .replace(/[^\p{L}\p{N}\s]/gu, "")
    .trim()
    .toLowerCase();

  if (!clean) return false;
  if (AFFIRMATIVE_TOKENS.has(clean)) return true;

  const words = clean.split(/\s+/);
  return words.length <= 2 && words.every((w) => AFFIRMATIVE_TOKENS.has(w));
}

export function isPassiveMurmur(text: string): boolean {
  const clean = text
    .replace(/\[.*?\]/g, "")
    .replace(/[^\p{L}\p{N}\s]/gu, "")
    .trim()
    .toLowerCase();

  if (!clean) return true;
  return PASSIVE_LISTENING_TOKENS.has(clean);
}

export function isBackchannel(text: string): boolean {
  const clean = text
    .replace(/\[.*?\]/g, "")
    .replace(/[^\p{L}\p{N}\s]/gu, "")
    .trim()
    .toLowerCase();

  if (!clean) return true; // noise or empty punctuation
  if (BACKCHANNEL_WORDS.has(clean)) return true;

  const words = clean.split(/\s+/);
  if (words.length <= 2 && words.every((w) => BACKCHANNEL_WORDS.has(w))) {
    return true; // e.g. "haan theek", "okay right", "haan haan"
  }

  return false;
}
