import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { calculateSmsSegments, composePostCallMessage } from "../src/services/aiComposer.js";
import { renderSmsTemplate } from "../src/services/directMessengerService.js";

describe("Messenger Service", () => {
  it("generates a fallback message when options lack specifics", async () => {
    const text = await composePostCallMessage({
      contactName: "Alex",
      businessName: "Folio AI",
      fallbackLink: "https://folioo.app/demo",
    });

    assert.ok(text.includes("Alex"));
    assert.ok(text.includes("Folio AI"));
    assert.ok(text.includes("https://folioo.app/demo"));
  });

  it("handles empty options gracefully", async () => {
    const text = await composePostCallMessage({});
    assert.ok(typeof text === "string");
    assert.ok(text.length > 10);
  });

  it("calculates GSM-7 and UCS-2 SMS segments accurately", () => {
    assert.equal(calculateSmsSegments("Hello world"), 1);
    assert.equal(calculateSmsSegments("a".repeat(160)), 1);
    assert.equal(calculateSmsSegments("a".repeat(161)), 2);
    assert.equal(calculateSmsSegments("नमस्ते"), 1);
    assert.equal(calculateSmsSegments("नमस्ते ".repeat(12)), 2);
  });

  it("renders SMS templates with contact variables", () => {
    const rendered = renderSmsTemplate("Hi {{firstName}}, your slot at {{company}} is confirmed.", {
      firstName: "Priya",
      company: "Folioo",
    });
    assert.equal(rendered, "Hi Priya, your slot at Folioo is confirmed.");
  });
});
