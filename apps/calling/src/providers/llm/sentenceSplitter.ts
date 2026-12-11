/**
 * Stateful sentence-boundary splitter for streaming LLM tokens into Sarvam TTS.
 * Splits only on full sentence endings (. ! ? or Hindi danda ।) and strips
 * control tokens like [HANGUP] before dispatching to TTS.
 */
export class SentenceStreamSplitter {
  private buffer = "";
  private fullReply = "";
  private emitted = false;
  private readonly onSentence: (sentence: string) => void;

  constructor(onSentence: (sentence: string) => void) {
    this.onSentence = onSentence;
  }

  hasEmitted(): boolean {
    return this.emitted || this.fullReply.length > 0 || this.buffer.trim().length > 0;
  }

  push(chunkText: string): void {
    if (!chunkText) return;
    this.buffer += chunkText;

    let match = /([.!?।]+)(?:\s+|$)/.exec(this.buffer);
    while (match && match.index !== undefined && match[1]) {
      const sentenceEnd = match.index + match[1].length;
      const sentence = this.buffer.slice(0, sentenceEnd).trim();
      const wordCount = sentence.split(/\s+/).filter(Boolean).length;
      // Avoid 1-word TTS pauses like "Haan." or "Sure." by buffering until >= 4 words
      if (wordCount < 4) {
        break;
      }
      if (sentence) {
        this.dispatch(sentence);
      }
      this.buffer = this.buffer.slice(sentenceEnd).trimStart();
      match = /([.!?।]+)(?:\s+|$)/.exec(this.buffer);
    }
  }

  flush(aborted = false): string {
    if (!aborted && this.buffer.trim()) {
      this.dispatch(this.buffer.trim());
      this.buffer = "";
    }
    return this.fullReply.trim();
  }

  private dispatch(text: string): void {
    const raw = text.trim();
    if (!raw) return;
    this.fullReply += (this.fullReply ? " " : "") + raw;

    const speechText = raw.replace(/\[(?:HANGUP|END_CALL|HANG_UP)\]/gi, "").trim();
    if (speechText && /[a-zA-Z0-9\u0900-\u0D7F]/.test(speechText)) {
      this.emitted = true;
      this.onSentence(speechText);
    }
  }
}
