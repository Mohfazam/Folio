export interface PostCallMessagingEligibility {
  connected: boolean;
  isTestCall: boolean;
  contactOptedOut: boolean;
  phoneNumber?: string | null;
  messagingEnabled: boolean;
  infoRequested?: boolean;
  interestLevel?: "high" | "medium" | "low" | "unknown";
}

export function shouldTriggerPostCallMessage(
  eligibility: PostCallMessagingEligibility
): boolean {
  if (!eligibility.connected || eligibility.contactOptedOut || !eligibility.phoneNumber) {
    return false;
  }

  if (eligibility.isTestCall) {
    return eligibility.infoRequested === true;
  }

  return (
    eligibility.messagingEnabled ||
    eligibility.infoRequested === true ||
    eligibility.interestLevel === "high"
  );
}
