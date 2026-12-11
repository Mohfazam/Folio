import type { MessageInsert } from "@repo/db";

type MessageType = NonNullable<MessageInsert["type"]>;

/** Translate public/worker message types to the existing PostgreSQL enum. */
export function normalizeMessageType(value: unknown): MessageType | undefined {
  switch (value) {
    case "manual":
    case "manual_direct": return "manual_direct";
    case "campaign":
    case "campaign_outreach": return "campaign_outreach";
    case "reminder":
    case "transactional":
    case "otp":
    case "system_alert": return "system_alert";
    case "post_call_followup": return "post_call_followup";
    case "inbound_reply": return "inbound_reply";
    default: return undefined;
  }
}

export function normalizeStoredMessageType(value: unknown, direction: unknown): MessageType | undefined {
  // Older inbound workers label replies as manual messages.
  return direction === "inbound" ? "inbound_reply" : normalizeMessageType(value);
}
