import { env } from "../../config/env.js";
import { reportCallingError } from "../../monitoring/errorReporter.js";
import { buildSystemInstruction, generateReplyStream } from "../gemini/generateReply.js";
import { streamOpenAiCompatibleReply } from "./openaiCompatibleStream.js";
import { LlmProviderError, type LlmProviderId, type StreamReplyOptions } from "./types.js";

const GROQ_ENDPOINT = "https://api.groq.com/openai/v1/chat/completions";
const CEREBRAS_ENDPOINT = "https://api.cerebras.ai/v1/chat/completions";

// In-memory per-provider circuit breaker cooldown timestamps
const cooldownUntil = new Map<LlmProviderId, number>();

export function isProviderInCooldown(provider: LlmProviderId, now = Date.now()): boolean {
  const until = cooldownUntil.get(provider);
  if (!until) return false;
  if (now >= until) {
    cooldownUntil.delete(provider);
    return false;
  }
  return true;
}

export function markProviderCooldown(provider: LlmProviderId, durationMs?: number, now = Date.now()): void {
  const ms = durationMs && durationMs > 0 ? Math.min(durationMs, 180_000) : env.llmCooldownMs;
  cooldownUntil.set(provider, now + ms);
}

export function clearProviderCooldowns(): void {
  cooldownUntil.clear();
}

export function isProviderConfigured(provider: LlmProviderId): boolean {
  if (provider === "groq") return Boolean(env.groqApiKey);
  if (provider === "cerebras") return Boolean(env.cerebrasApiKey);
  return Boolean(env.geminiApiKey);
}

/**
 * Builds the ordered provider list for a turn:
 * 1. `preferredProvider` (if set for call stickiness) or `env.llmPrimaryProvider`
 * 2. Remaining configured providers in `groq -> cerebras -> gemini` order
 * Providers currently in cooldown are pushed to the end as a last-resort fallback.
 */
export function resolveProviderChain(preferredProvider?: LlmProviderId): LlmProviderId[] {
  const baseOrder: LlmProviderId[] = ["groq", "cerebras", "gemini"];
  const primary = preferredProvider || env.llmPrimaryProvider || "groq";

  const ordered = [primary, ...baseOrder.filter((p) => p !== primary)].filter(isProviderConfigured);
  const healthy = ordered.filter((p) => !isProviderInCooldown(p));
  const cooling = ordered.filter((p) => isProviderInCooldown(p));

  return [...healthy, ...cooling];
}

export function getLlmOrchestratorStatus() {
  const now = Date.now();
  return {
    primaryProvider: env.llmPrimaryProvider,
    providers: {
      groq: {
        configured: isProviderConfigured("groq"),
        model: env.groqModel,
        inCooldown: isProviderInCooldown("groq", now),
      },
      cerebras: {
        configured: isProviderConfigured("cerebras"),
        model: env.cerebrasModel,
        inCooldown: isProviderInCooldown("cerebras", now),
      },
      gemini: {
        configured: isProviderConfigured("gemini"),
        inCooldown: isProviderInCooldown("gemini", now),
      },
    },
  };
}

async function runSingleProvider(
  provider: LlmProviderId,
  options: StreamReplyOptions,
  systemInstruction: string
): Promise<string> {
  if (provider === "groq") {
    try {
      return await streamOpenAiCompatibleReply({
        provider: "groq",
        endpointUrl: GROQ_ENDPOINT,
        apiKey: env.groqApiKey,
        model: env.groqModel,
        systemInstruction,
        history: options.history,
        onSentence: options.onSentence,
        signal: options.signal,
        firstTokenTimeoutMs: env.llmFirstTokenTimeoutMs,
        maxTokens: 320,
        temperature: 0.45,
      });
    } catch (err) {
      // Intra-Groq fallback: if primary Groq model is rate-limited/unavailable, try fast 8B instant
      if (
        err instanceof LlmProviderError &&
        (err.kind === "rate_limit" || err.kind === "bad_request") &&
        env.groqFallbackModel &&
        env.groqFallbackModel !== env.groqModel
      ) {
        console.warn(`[llm/orchestrator] Groq ${env.groqModel} failed (${err.kind}), trying ${env.groqFallbackModel}...`);
        return await streamOpenAiCompatibleReply({
          provider: "groq",
          endpointUrl: GROQ_ENDPOINT,
          apiKey: env.groqApiKey,
          model: env.groqFallbackModel,
          systemInstruction,
          history: options.history,
          onSentence: options.onSentence,
          signal: options.signal,
          firstTokenTimeoutMs: env.llmFirstTokenTimeoutMs,
          maxTokens: 320,
          temperature: 0.45,
        });
      }
      throw err;
    }
  }

  if (provider === "cerebras") {
    return await streamOpenAiCompatibleReply({
      provider: "cerebras",
      endpointUrl: CEREBRAS_ENDPOINT,
      apiKey: env.cerebrasApiKey,
      model: env.cerebrasModel,
      systemInstruction,
      history: options.history,
      onSentence: options.onSentence,
      signal: options.signal,
      firstTokenTimeoutMs: env.llmFirstTokenTimeoutMs,
      maxTokens: 320,
      temperature: 0.45,
    });
  }

  return await generateReplyStream(
    options.history,
    options.onSentence,
    options.signal,
    false,
    options.customInstructions,
    options.modelProfile,
    options.lockedLanguage
  );
}

/**
 * Streams a voice reply through the multi-LLM orchestrator (`Groq -> Cerebras -> Gemini`)
 * with strict first-token timeout, per-provider cooldown circuit breakers, and call-level stickiness.
 */
export async function streamOrchestratedReply(options: StreamReplyOptions): Promise<string> {
  if (options.signal?.aborted) return "";

  const baseInstruction = buildSystemInstruction(options.lockedLanguage);
  const fullSystemInstruction = [
    baseInstruction,
    options.customInstructions ? `Additional call context: ${options.customInstructions}` : null,
  ]
    .filter(Boolean)
    .join("\n");

  const chain = resolveProviderChain(options.preferredProvider);
  let emitted = false;
  const wrappedOnSentence = (sentence: string) => {
    emitted = true;
    options.onSentence(sentence);
  };

  for (let i = 0; i < chain.length; i++) {
    if (options.signal?.aborted) return "";
    const provider = chain[i]!;

    try {
      const reply = await runSingleProvider(
        provider,
        { ...options, onSentence: wrappedOnSentence },
        fullSystemInstruction
      );

      if (reply || emitted) {
        options.onProviderSelected?.(provider);
        return reply;
      }

      // Empty response without throwing -> treat as provider failure if another provider exists
      if (i < chain.length - 1) {
        console.warn(`[llm/orchestrator] ${provider} returned empty reply, failing over...`);
      }
    } catch (err: unknown) {
      if (options.signal?.aborted || emitted) {
        return "";
      }

      const retryAfterMs = err instanceof LlmProviderError ? err.retryAfterMs : undefined;
      markProviderCooldown(provider, retryAfterMs);

      const errMsg = err instanceof Error ? err.message : String(err);
      console.warn(`[llm/orchestrator] ${provider} failed (${errMsg}); failing over to next provider`);

      void reportCallingError({
        severity: i === chain.length - 1 ? "critical" : "warning",
        category: "provider",
        fingerprint: `llm-failover:${provider}`,
        message: `LLM provider ${provider} failed: ${errMsg}`,
        details: { provider, nextProvider: chain[i + 1] ?? null },
      });
    }
  }

  return "";
}
