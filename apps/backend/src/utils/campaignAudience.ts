type CampaignAudienceContact = {
  optOut: boolean;
  isDuplicateOf: string | null;
  status: string;
  customFields: unknown;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function isCampaignAudienceContactEligible(
  contact: CampaignAudienceContact,
  alreadyQueuedInCampaign: boolean,
): boolean {
  const customFields = isRecord(contact.customFields) ? contact.customFields : {};
  return (
    !alreadyQueuedInCampaign &&
    !contact.optOut &&
    !contact.isDuplicateOf &&
    contact.status !== "invalid" &&
    contact.status !== "do_not_call" &&
    customFields._fooliooSystem !== "test_call"
  );
}
