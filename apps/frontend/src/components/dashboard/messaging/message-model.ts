export type Message = {
  id: string; channel: string; direction: string; status: string; providerStatus?: string | null;
  metadata?: { automatedCallFollowup?: boolean; campaignId?: string } | null;
  contactName?: string | null;
  contactId: string | null; callId: string | null;
  fromNumber: string | null; toNumber: string | null; body: string | null;
  createdAt: string; errorMessage: string | null;
};
export type Conversation = { key: string; phone: string; messages: Message[] };
export function groupMessages(rows: Message[]): Conversation[] {
  const groups = new Map<string, Conversation>();
  for (const row of rows) {
    if (row.channel !== "whatsapp") continue;
    const phone = (row.direction === "inbound" ? row.fromNumber : row.toNumber) || "Unknown number";
    const key = row.contactId || (phone === "Unknown number" ? row.id : phone);
    const group = groups.get(key) ?? { key, phone, messages: [] };
    group.messages.push(row);
    groups.set(key, group);
  }
  return [...groups.values()].map(group => ({ ...group, messages: group.messages.sort((a,b) => a.createdAt.localeCompare(b.createdAt)) })).sort((a,b) => b.messages.at(-1)!.createdAt.localeCompare(a.messages.at(-1)!.createdAt));
}
