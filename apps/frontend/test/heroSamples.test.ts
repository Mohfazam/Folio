import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";

test("demo waveform data matches all three versioned recordings", () => {
  const samples = JSON.parse(readFileSync("src/components/hero-samples.json", "utf8"));
  for (const [lang, suffix] of Object.entries({ en: "eng", hi: "hin", te: "tel" })) {
    const { src, peaks } = samples[lang];
    const path = "/samples/hero-sample-call-" + suffix + ".mp3";
    const hash = createHash("sha256").update(readFileSync("public" + path)).digest("hex");
    assert.equal(src, path + "?v=" + hash.slice(0, 16), "Run python generate-hero-peaks.py");
    assert.equal(peaks.length, 96);
    assert.ok(peaks.every((p: number) => p >= 0.035 && p <= 1));
    assert.equal(Math.max(...peaks), 1);
  }
});
