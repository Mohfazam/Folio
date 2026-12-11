import assert from "node:assert/strict";
import { test } from "node:test";
import { normalizeMessageType, normalizeStoredMessageType } from "../src/utils/messageType.js";

test("maps public SMS aliases to database enum values", () => {
  for (const [input, expected] of Object.entries({ manual: "manual_direct", campaign: "campaign_outreach", reminder: "system_alert", transactional: "system_alert", otp: "system_alert" })) {
    assert.equal(normalizeMessageType(input), expected);
  }
});
test("preserves all canonical database enum values", () => {
  for (const type of ["manual_direct", "campaign_outreach", "system_alert", "post_call_followup", "inbound_reply"]) {
    assert.equal(normalizeMessageType(type), type);
  }
});
test("rejects unsupported values", () => {
  for (const type of ["manual_ref", "unknown", "constructor", null, undefined, {}]) assert.equal(normalizeMessageType(type), undefined);
});
test("stores inbound replies separately from manual outbound messages", () => {
  assert.equal(normalizeStoredMessageType("manual", "inbound"), "inbound_reply");
  assert.equal(normalizeStoredMessageType("manual", "outbound"), "manual_direct");
  assert.equal(normalizeStoredMessageType("campaign", "outbound"), "campaign_outreach");
});
