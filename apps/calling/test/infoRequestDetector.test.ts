import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { detectInfoRequest } from "../src/pipeline/infoRequestDetector.js";
import type { TranscriptTurn } from "../src/types/callTypes.js";

function turn(speaker: TranscriptTurn["speaker"], text: string): TranscriptTurn {
  return {
    speaker,
    text,
    timestamp: "2026-01-01T00:00:00.000Z",
    isComplete: true,
  };
}

describe("post-call info request detection", () => {
  it("detects direct requests to send an SMS", () => {
    for (const text of ["Send me an SMS", "Send the SMS"]) {
      assert.deepEqual(detectInfoRequest([turn("user", text)]), {
        requested: true,
        infoDetail: text,
      });
    }
  });

  it("does not treat the agent's promise to send an SMS as a caller request", () => {
    assert.deepEqual(detectInfoRequest([turn("assistant", "I'll send you an SMS")]), {
      requested: false,
    });
  });
});
