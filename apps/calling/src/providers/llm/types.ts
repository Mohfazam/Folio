export type LlmProviderId = "groq" | "cerebras" | "gemini";

export type LlmFailureKind = "rate_limit" | "timeout" | "server" | "auth" | "bad_request" | "aborted";

export class LlmProviderError extends Error {
  readonly provider: LlmProviderId;
  readonly kind: LlmFailureKind;
  readonly statusCode?: number;
  readonly retryAfterMs?: number;

  constructor(
    provider: LlmProviderId,
    kind: LlmFailureKind,
    message: string,
    statusCode?: number,
    retryAfterMs?: number
  ) {
    super(message);
    this.name = "LlmProviderError";
    this.provider = provider;
    this.kind = kind;
    this.statusCode = statusCode;
    this.retryAfterMs = retryAfterMs;
  }
}

export interface ChatTurn {
  role: "user" | "assistant";
  content: string;
}

export interface StreamReplyOptions {
  history: ChatTurn[];
  onSentence: (sentence: string) => void;
  signal?: AbortSignal;
  customInstructions?: string;
  modelProfile?: "showcase";
  lockedLanguage?: string;
  preferredProvider?: LlmProviderId;
  onProviderSelected?: (provider: LlmProviderId) => void;
}
