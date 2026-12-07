import type { TranscriptTurn } from "../types/callTypes.js";

const infoPatterns = [
  /\b(send|share|text|sms|whatsapp|message|email|mail)\s+(me\s+)?(the\s+)?(link|details|info|information|brochure|catalog|pricing|rates|quote|specs|website|address)\b/i,
  /\b(can you|could you|please)\s+(text|sms|send|email|whatsapp)\b/i,
  /\b(text|sms|email|message)\s+(it\s+to\s+me|them\s+to\s+me|me)\b/i,
  /\b(drop|ping)\s+me\s+(a\s+)?(message|text|link|details)\b/i,
  /\b(?:send|share)\s+(?:me\s+)?(?:(?:an?|the)\s+)?(?:sms|text(?:\s+message)?|message)\b/i,
  /\b(?:text|sms|message)\s+me\b/i,
];

export function detectInfoRequest(
  transcript: TranscriptTurn[]
): { requested: boolean; infoDetail?: string } {
  const matchingTurn = transcript.find(
    (turn) => turn.speaker === "user" && infoPatterns.some((pattern) => pattern.test(turn.text))
  );
  return matchingTurn
    ? { requested: true, infoDetail: matchingTurn.text }
    : { requested: false };
}
