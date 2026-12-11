import { env } from "../config/env.js";

export type ApprovedTemplate = { name: string; language: string; body: string; parameterCount: number; status: "APPROVED"; category?: string };

// Phase 2 supports positional text-only body templates. Other component types
// require their own composer and must not be silently dropped.
export function parseApprovedTemplate(value: any): ApprovedTemplate | null {
  if (value?.status !== "APPROVED" || typeof value.name !== "string" || typeof value.language !== "string" || !Array.isArray(value.components) || value.parameter_format === "NAMED") return null;
  if (value.components.some((c: any) => c?.type !== "BODY")) return null;
  if (value.components.length !== 1 || typeof value.components[0].text !== "string") return null;
  const body = value.components[0].text as string;
  const indexes = [...body.matchAll(/\{\{(\d+)\}\}/g)].map(m => Number(m[1]));
  const parameterCount = Math.max(0, ...indexes);
  if (parameterCount > 30 || indexes.some(i => i < 1) || new Set(indexes).size !== parameterCount || /\{\{|\}\}/.test(body.replace(/\{\{\d+\}\}/g, ""))) return null;
  return { name: value.name, language: value.language, body, parameterCount, status: "APPROVED", ...(typeof value.category === "string" ? { category: value.category } : {}) };
}

export async function listApprovedTemplates(): Promise<ApprovedTemplate[]> {
  const account = process.env.WHATSAPP_BUSINESS_ACCOUNT_ID?.trim();
  if (!env.whatsappEnabled || !account || !/^\d+$/.test(account) || !env.whatsappAccessToken) throw new Error("WhatsApp template configuration unavailable");
  const templates: ApprovedTemplate[] = [];
  let after: string | undefined;
  for (let page = 0; page < 20; page++) {
    const url = new URL(`https://graph.facebook.com/${env.whatsappApiVersion}/${account}/message_templates`);
    url.searchParams.set("fields", "name,language,status,category,components,parameter_format");
    url.searchParams.set("limit", "100");
    if (after) url.searchParams.set("after", after);
    const response = await fetch(url, { headers: { Authorization: `Bearer ${env.whatsappAccessToken}` }, signal: AbortSignal.timeout(8000) });
    const data = await response.json();
    if (!response.ok || !Array.isArray(data.data)) throw new Error("Unable to retrieve approved WhatsApp templates");
    for (const item of data.data) { const template = parseApprovedTemplate(item); if (template) templates.push(template); }
    if (!data.paging?.next) return templates;
    after = data.paging?.cursors?.after;
    if (!after) throw new Error("Invalid template pagination");
  }
  throw new Error("Template catalogue exceeds supported pagination limit");
}
