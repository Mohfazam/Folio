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


export function isUnicodeSms(text: string) { return !GSM7_REGEX.test(text); }
