import assert from "node:assert/strict";
import { test } from "node:test";
import { shouldTriggerPostCallMessage } from "../src/services/postCallMessagingPolicy.js";

test("a test call sends SMS only when the caller explicitly requested information", () => {
  assert.equal(
    shouldTriggerPostCallMessage({
      connected: true,
      isTestCall: true,
      contactOptedOut: false,
      phoneNumber: "+15551234567",
      messagingEnabled: false,
      infoRequested: true,
    }),
    true,
  );

  assert.equal(
    shouldTriggerPostCallMessage({
      connected: true,
      isTestCall: true,
      contactOptedOut: false,
      phoneNumber: "+15551234567",
      messagingEnabled: true,
      interestLevel: "high",
    }),
    false,
  );
});

test("SMS eligibility still respects connection, opt-out, and contact number", () => {
  const base = {
    connected: true,
    isTestCall: true,
    contactOptedOut: false,
    phoneNumber: "+15551234567",
    messagingEnabled: false,
    infoRequested: true,
  };

  assert.equal(shouldTriggerPostCallMessage({ ...base, connected: false }), false);
  assert.equal(shouldTriggerPostCallMessage({ ...base, contactOptedOut: true }), false);
  assert.equal(shouldTriggerPostCallMessage({ ...base, phoneNumber: null }), false);
});

test("regular calls retain configured and high-interest post-call messaging", () => {
  const base = {
    connected: true,
    isTestCall: false,
    contactOptedOut: false,
    phoneNumber: "+15551234567",
    messagingEnabled: false,
  };

  assert.equal(shouldTriggerPostCallMessage({ ...base, messagingEnabled: true }), true);
  assert.equal(shouldTriggerPostCallMessage({ ...base, interestLevel: "high" }), true);
  assert.equal(shouldTriggerPostCallMessage({ ...base, interestLevel: "low" }), false);
});
