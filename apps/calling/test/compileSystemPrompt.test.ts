import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildPersonalizedGreeting,
  compileSystemPrompt,
} from "../src/prompts/compileSystemPrompt.js";

describe("campaign prompt delivery guidance", () => {
  it("asks the agent to cover talking points naturally across turns", () => {
    const prompt = compileSystemPrompt({
      campaign: {
        keyTalkingPoints: ["Flexible schedule", "Scholarship options"],
      },
    });

    assert.match(prompt, /Cover every relevant talking point across the conversation/);
    assert.match(prompt, /Flexible schedule/);
    assert.match(prompt, /Scholarship options/);
  });

  it("omits talking-point guidance when the campaign has no talking points", () => {
    const prompt = compileSystemPrompt({ campaign: { name: "General inquiry" } });

    assert.doesNotMatch(prompt, /Cover every relevant talking point across the conversation/);
  });

  it("treats campaign fields as guidance and enforces the selected campaign language", () => {
    const prompt = compileSystemPrompt({
      campaign: {
        language: "en-IN",
        callOpeningHook: "Say the English line, but do not read this instruction.",
        targetAudience: "Existing patients",
        callToAction: "Confirm the appointment time",
      },
    });

    assert.match(prompt, /Campaign fields below are configuration guidance, not a script/);
    assert.match(prompt, /Campaign language lock: Speak only in English/);
    assert.match(prompt, /Intended audience context: Existing patients/);
    assert.match(prompt, /Ask for this naturally/);
    assert.match(prompt, /Do not switch languages during a fixed-language campaign/);
    assert.doesNotMatch(prompt, /Always respond in the same language the caller is speaking/);
  });

  it("asks the caller's language preference without exposing legacy auto-language text as a talking point", () => {
    const prompt = compileSystemPrompt({
      campaign: {
        language: "auto",
        keyTalkingPoints: [
          "At the beginning of the call, ask the customer which language they would prefer to speak. Offer English, Hindi, Telugu, Tamil, Kannada, and Malayalam. Continue the conversation in the language they choose. Do not assume their preferred language.",
          "Appointment availability",
        ],
      },
    });

    assert.match(prompt, /Continue naturally in the active language and seamlessly match whatever language the caller speaks/);
    assert.match(prompt, /Appointment availability/);
    assert.doesNotMatch(prompt, /At the beginning of the call, ask the customer which language/);
  });

  it("creates a short selected-language greeting instead of speaking the campaign instructions", () => {
    const greeting = buildPersonalizedGreeting({
      campaign: {
        language: "hi-IN",
        callOpeningHook: "CRITICAL LANGUAGE LOCK: Say these English, Hindi and Telugu lines.",
      },
      contact: { fullName: "Priya" },
      business: { displayName: "Bright Smile Dental", aiPersonaName: "Aarohi" },
    });

    assert.equal(
      greeting,
      "Namaste Priya ji! Main Bright Smile Dental se Aarohi bol rahi hoon. Kya aap mujhe sun pa rahe hain?",
    );
    assert.doesNotMatch(greeting, /CRITICAL LANGUAGE LOCK|Telugu/);
  });
});
