import { LlmProviderError, type ChatTurn, type LlmProviderId } from "./types.js";
import { SentenceStreamSplitter } from "./sentenceSplitter.js";

export interface OpenAiCompatibleStreamConfig {
  provider: LlmProviderId;
  endpointUrl: string;
  apiKey: string;
  model: string;
  systemInstruction: string;
  history: ChatTurn[];
  onSentence: (sentence: string) => void;
  signal?: AbortSignal;
  firstTokenTimeoutMs: number;
  maxTokens?: number;
  temperature?: number;
}

function parseRetryAfterMs(headerVal: string | null): number | undefined {
  if (!headerVal) return undefined;
  const secs = Number(headerVal);
  if (Number.isFinite(secs) && secs > 0) return Math.round(secs * 1000);
  const dateMs = Date.parse(headerVal);
  if (!Number.isNaN(dateMs)) {
    const diff = dateMs - Date.now();
    return diff > 0 ? diff : undefined;
  }
  return undefined;
}

function formatOpenAiMessages(systemInstruction: string, history: ChatTurn[]) {
  const msgs: Array<{ role: "system" | "user" | "assistant"; content: string }> = [
    { role: "system", content: systemInstruction },
  ];

  for (const turn of history) {
    const text = (turn.content || "").trim();
    if (!text) continue;
    const role = turn.role === "assistant" ? "assistant" : "user";
    const last = msgs[msgs.length - 1];
    if (last && last.role === role) {
      last.content = `${last.content}\n${text}`;
    } else {
      msgs.push({ role, content: text });
    }
  }

  if (msgs.length === 1) {
    msgs.push({ role: "user", content: "Hello" });
  } else if (msgs[msgs.length - 1]?.role === "assistant") {
    msgs.push({ role: "user", content: "[Caller is listening — continue the conversation naturally]" });
  }

  return msgs;
}

/**
 * Streams a chat completion from any OpenAI-compatible SSE endpoint (Groq, Cerebras).
 * Enforces a strict first-token timeout so slow/stalled upstreams fail over immediately.
 */
export async function streamOpenAiCompatibleReply(
  cfg: OpenAiCompatibleStreamConfig
): Promise<string> {
  if (cfg.signal?.aborted) return "";

  const splitter = new SentenceStreamSplitter(cfg.onSentence);
  const localController = new AbortController();
  const onParentAbort = () => localController.abort();
  cfg.signal?.addEventListener("abort", onParentAbort, { once: true });

  let gotFirstToken = false;
  let timedOut = false;
  const firstTokenTimer = setTimeout(() => {
    if (!gotFirstToken) {
      timedOut = true;
      localController.abort();
    }
  }, cfg.firstTokenTimeoutMs);

  try {
    const res = await fetch(cfg.endpointUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${cfg.apiKey}`,
      },
      body: JSON.stringify({
        model: cfg.model,
        messages: formatOpenAiMessages(cfg.systemInstruction, cfg.history),
        stream: true,
        max_tokens: cfg.maxTokens ?? 320,
        temperature: cfg.temperature ?? 0.45,
        reasoning_effort: "low",
      }),
      signal: localController.signal,
    });

    if (!res.ok) {
      clearTimeout(firstTokenTimer);
      const errText = await res.text().catch(() => "");
      const retryAfterMs = parseRetryAfterMs(res.headers.get("retry-after"));
      const kind =
        res.status === 429
          ? "rate_limit"
          : res.status === 401 || res.status === 403
            ? "auth"
            : res.status >= 500
              ? "server"
              : "bad_request";
      throw new LlmProviderError(
        cfg.provider,
        kind,
        `${cfg.provider} (${cfg.model}) HTTP ${res.status}: ${errText.slice(0, 240)}`,
        res.status,
        retryAfterMs
      );
    }

    if (!res.body) {
      clearTimeout(firstTokenTimer);
      throw new LlmProviderError(cfg.provider, "server", `${cfg.provider} returned empty response body`);
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let sseBuffer = "";

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      if (cfg.signal?.aborted) break;

      sseBuffer += decoder.decode(value, { stream: true });
      const lines = sseBuffer.split(/\r?\n/);
      sseBuffer = lines.pop() ?? "";

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith("data:")) continue;
        const payload = trimmed.slice(5).trim();
        if (!payload || payload === "[DONE]") continue;

        try {
          const parsed = JSON.parse(payload) as {
            choices?: Array<{ delta?: { content?: string } }>;
          };
          const delta = parsed.choices?.[0]?.delta?.content;
          if (delta) {
            if (!gotFirstToken) {
              gotFirstToken = true;
              clearTimeout(firstTokenTimer);
            }
            splitter.push(delta);
          }
        } catch {
          // Ignore malformed SSE keep-alive chunks
        }
      }
    }

    clearTimeout(firstTokenTimer);
    return splitter.flush(Boolean(cfg.signal?.aborted));
  } catch (err: unknown) {
    clearTimeout(firstTokenTimer);

    if (cfg.signal?.aborted) {
      return splitter.flush(true);
    }

    if (timedOut) {
      throw new LlmProviderError(
        cfg.provider,
        "timeout",
        `${cfg.provider} (${cfg.model}) exceeded ${cfg.firstTokenTimeoutMs}ms first-token timeout`
      );
    }

    if (err instanceof LlmProviderError) {
      if (splitter.hasEmitted()) {
        return splitter.flush(false);
      }
      throw err;
    }

    if (splitter.hasEmitted()) {
      return splitter.flush(false);
    }

    const msg = err instanceof Error ? err.message : String(err);
    throw new LlmProviderError(cfg.provider, "server", `${cfg.provider} stream error: ${msg}`);
  } finally {
    cfg.signal?.removeEventListener("abort", onParentAbort);
  }
}
