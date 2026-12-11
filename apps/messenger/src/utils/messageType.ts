/**
 * Maps application-level message types to PostgreSQL `message_type` enum values.
 * Prevents 22P02 invalid enum errors (e.g., "manual" -> "manual_direct").
 */
export type DbMessageType =
  | "manual_direct"
  | "campaign_outreach"
  | "post_call_followup"
  | "reminder"
  | "transactional"
  | "otp";

const MESSAGE_TYPE_MAP: Record<string, DbMessageType> = {
  manual: "manual_direct",
  manual_direct: "manual_direct",
  campaign: "campaign_outreach",
  campaign_outreach: "campaign_outreach",
  post_call_followup: "post_call_followup",
  reminder: "reminder",
  transactional: "transactional",
  otp: "otp",
};

export function mapMessageTypeToDb(type?: string | null): DbMessageType {
  if (!type) return "manual_direct";
  const normalized = type.trim().toLowerCase();
  return MESSAGE_TYPE_MAP[normalized] ?? "manual_direct";
}
