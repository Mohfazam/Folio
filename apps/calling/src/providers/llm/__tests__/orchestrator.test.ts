import { describe, it, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { SentenceStreamSplitter } from "../sentenceSplitter.js";
import {
  clearProviderCooldowns,
  isProviderInCooldown,
  markProviderCooldown,
  resolveProviderChain,
} from "../orchestrator.js";

describe("SentenceStreamSplitter", () => {
  it("dispatches complete sentences and strips [HANGUP] tokens", () => {
    const sentences: string[] = [];
    const splitter = new SentenceStreamSplitter((s) => sentences.push(s));

    splitter.push("Hello Rahul, thanks for");
    assert.equal(sentences.length, 0);

    splitter.push(" taking my call. How are you doing today? [HANGUP]");
    assert.deepEqual(sentences, [
      "Hello Rahul, thanks for taking my call.",
      "How are you doing today?",
    ]);

    const full = splitter.flush();
    assert.ok(full.includes("[HANGUP]"));
  });
});

describe("Multi-LLM Orchestrator Cooldowns", () => {
  beforeEach(() => {
    clearProviderCooldowns();
  });

  it("tracks per-provider cooldowns and restores after expiry", () => {
    const now = 1_000_000;
    assert.equal(isProviderInCooldown("groq", now), false);

    markProviderCooldown("groq", 30_000, now);
    assert.equal(isProviderInCooldown("groq", now + 10_000), true);
    assert.equal(isProviderInCooldown("groq", now + 31_000), false);
  });

  it("always includes gemini when configured", () => {
    const chain = resolveProviderChain();
    assert.ok(chain.includes("gemini"));
  });
});
