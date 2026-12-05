import assert from "node:assert/strict";
import { test } from "node:test";
import { isCampaignAudienceContactEligible } from "../src/utils/campaignAudience.js";

const contact = {
  optOut: false,
  isDuplicateOf: null,
  status: "pending",
  customFields: {},
};

test("contacts queued or in progress in another campaign remain eligible", () => {
  assert.equal(isCampaignAudienceContactEligible({ ...contact, status: "queued" }, false), true);
  assert.equal(isCampaignAudienceContactEligible({ ...contact, status: "in_progress" }, false), true);
});

test("a contact already queued in the selected campaign cannot be added twice", () => {
  assert.equal(isCampaignAudienceContactEligible(contact, true), false);
});

test("campaign audience eligibility still excludes opted-out, duplicate, invalid, and system contacts", () => {
  assert.equal(isCampaignAudienceContactEligible({ ...contact, optOut: true }, false), false);
  assert.equal(isCampaignAudienceContactEligible({ ...contact, isDuplicateOf: "duplicate-id" }, false), false);
  assert.equal(isCampaignAudienceContactEligible({ ...contact, status: "invalid" }, false), false);
  assert.equal(
    isCampaignAudienceContactEligible(
      { ...contact, customFields: { _fooliooSystem: "test_call" } },
      false,
    ),
    false,
  );
});
