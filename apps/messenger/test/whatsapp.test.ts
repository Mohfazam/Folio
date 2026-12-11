import { describe, it } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { mapMessageTypeToDb } from "../src/utils/messageType.js";
import {
  normalizeWhatsAppPhone,
  verifyWhatsAppWebhookSignature,
} from "../src/services/whatsappService.js";

describe("mapMessageTypeToDb", () => {
  it("maps 'manual' to 'manual_direct'", () => {
    assert.equal(mapMessageTypeToDb("manual"), "manual_direct");
  });

  it("maps 'campaign' to 'campaign_outreach'", () => {
    assert.equal(mapMessageTypeToDb("campaign"), "campaign_outreach");
  });

  it("preserves valid DB enum values", () => {
    assert.equal(mapMessageTypeToDb("post_call_followup"), "post_call_followup");
    assert.equal(mapMessageTypeToDb("reminder"), "reminder");
    assert.equal(mapMessageTypeToDb("transactional"), "transactional");
    assert.equal(mapMessageTypeToDb("otp"), "otp");
  });

  it("defaults null/undefined/unknown to 'manual_direct'", () => {
    assert.equal(mapMessageTypeToDb(undefined), "manual_direct");
    assert.equal(mapMessageTypeToDb(null), "manual_direct");
    assert.equal(mapMessageTypeToDb("unknown_type"), "manual_direct");
  });
});

describe("WhatsApp helpers", () => {
  it("normalizes 10-digit Indian numbers to 91-prefixed digits", () => {
    assert.equal(normalizeWhatsAppPhone("+4412345678"), "4412345678");
    assert.equal(normalizeWhatsAppPhone("9876543210"), "919876543210");
    assert.equal(normalizeWhatsAppPhone("+91 98765-43210"), "919876543210");
  });

  it("verifies valid Meta X-Hub-Signature-256 headers", () => {
    const secret = "test-app-secret";
    const body = JSON.stringify({ object: "whatsapp_business_account" });
    const sig =
      "sha256=" + crypto.createHmac("sha256", secret).update(body).digest("hex");

    assert.equal(verifyWhatsAppWebhookSignature(body, sig, secret), true);
    assert.equal(verifyWhatsAppWebhookSignature(body, sig, ""), false);
    assert.equal(verifyWhatsAppWebhookSignature(body + " ", sig, secret), false);
    assert.equal(verifyWhatsAppWebhookSignature(body, "sha256=bad", secret), false);
    assert.equal(verifyWhatsAppWebhookSignature(body, sig + "zz", secret), false);
    assert.equal(verifyWhatsAppWebhookSignature(body, sig + "a", secret), false);
  });
});
