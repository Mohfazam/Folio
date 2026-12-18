import assert from "node:assert/strict";
import test from "node:test";
import { calculateSmsSegments, isUnicodeSms } from "../src/lib/sms-segments.ts";

test("matches messenger segment boundaries", () => {
  for (const [body, expected] of [["a".repeat(160), 1], ["a".repeat(161), 2], ["a".repeat(306), 2], ["a".repeat(307), 3], ["अ".repeat(70), 1], ["अ".repeat(71), 2], ["😀".repeat(36), 2]] as const) assert.equal(calculateSmsSegments(body), expected);
  assert.equal(isUnicodeSms("Hello"), false);
  assert.equal(isUnicodeSms("नमस्ते"), true);
});
