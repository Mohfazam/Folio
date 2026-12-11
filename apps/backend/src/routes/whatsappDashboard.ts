import type { Request, Response } from "express";
import { and, eq } from "drizzle-orm";
import { calls, contacts } from "@repo/db";
import { db } from "../config/db.js";
import { env } from "../config/env.js";

// The current messenger uses one global Meta account. Explicitly restrict the
// preview to a single workspace until per-workspace credentials are implemented.
export function requireWhatsAppWorkspace(req: Request, res: Response): boolean {
  if (process.env.FEATURE_WHATSAPP_PREVIEW_ENABLED !== "true" || !process.env.WHATSAPP_PREVIEW_CLIENT_ID || req.clientId !== process.env.WHATSAPP_PREVIEW_CLIENT_ID) {
    res.status(404).json({ ok: false, error: "WhatsApp sending is unavailable for this workspace." }); return false;
  }
  return true;
}
async function messenger(path: string, body?: object) {
  if (!env.messenger.internalSecret) throw new Error("Messenger authentication unavailable");
  const response = await fetch(`${env.messenger.serviceUrl.replace(/\/+$/, "")}/api/messenger/whatsapp/${path}`, {
    method: body ? "POST" : "GET", headers: { "x-internal-secret": env.messenger.internalSecret, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(30000),
  });
  const data = await response.json();
  return { response, data };
}
export async function getApprovedTemplatesRoute(req: Request, res: Response) {
  if (!requireWhatsAppWorkspace(req, res)) return;
  try { const { response, data } = await messenger("templates"); return res.status(response.status).json(data); }
  catch { return res.status(503).json({ ok: false, error: "Unable to load approved templates." }); }
}
export async function sendWhatsAppTemplateRoute(req: Request, res: Response) {
  if (!requireWhatsAppWorkspace(req, res)) return;
  const { contactId, callId, templateName, languageCode, values, consentConfirmed } = req.body ?? {};
  if (typeof contactId !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(contactId) || typeof templateName !== "string" || typeof languageCode !== "string" || !Array.isArray(values) || values.length > 30 || values.some(v => typeof v !== "string" || !v.trim() || v.length > 1024)) return res.status(400).json({ ok: false, error: "Select a contact and template and fill all required variables." });
  if (consentConfirmed !== true) return res.status(400).json({ ok: false, error: "Confirm the recipient has agreed to WhatsApp messages." });
  if (callId !== undefined && (typeof callId !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(callId))) return res.status(400).json({ ok: false, error: "Invalid call ID." });
  try {
    const [contact] = await db.select({ phoneNumber: contacts.phoneNumber, optOut: contacts.optOut }).from(contacts).where(and(eq(contacts.id, contactId), eq(contacts.clientId, req.clientId!))).limit(1);
    if (!contact) return res.status(404).json({ ok: false, error: "Contact not found." });
    if (contact.optOut) return res.status(422).json({ ok: false, status: "suppressed", creditsCharged: 0, reason: "Recipient has opted out." });
    const phone = contact.phoneNumber.trim().replace(/[ ()-]/g, "");
    if (!/^\+[1-9]\d{7,14}$/.test(phone) && !/^[6-9]\d{9}$/.test(phone) && !/^91[6-9]\d{9}$/.test(phone)) return res.status(400).json({ ok: false, error: "Contact has an invalid phone number. Update the contact first." });
    if (callId) {
      const [call] = await db.select({ id: calls.id }).from(calls).where(and(eq(calls.id, callId), eq(calls.clientId, req.clientId!), eq(calls.contactId, contactId))).limit(1);
      if (!call) return res.status(404).json({ ok: false, error: "Call does not belong to this contact." });
    }
    const catalogue = await messenger("templates");
    if (!catalogue.response.ok || !Array.isArray(catalogue.data.templates)) return res.status(503).json({ ok: false, error: "Unable to verify approved templates." });
    const template = catalogue.data.templates.find((t: any) => t.name === templateName && t.language === languageCode);
    if (!template || template.parameterCount !== values.length) return res.status(400).json({ ok: false, error: "Template or variable count is no longer valid." });
    const body = template.body.replace(/\{\{(\d+)\}\}/g, (_: string, n: string) => values[Number(n)-1].trim());
    const result = await messenger("send", { clientId: req.clientId, contactId, callId, phoneNumber: contact.phoneNumber, templateName, languageCode, body, type: callId ? "post_call_followup" : "manual", metadata: { consentConfirmed: true }, components: values.length ? [{ type: "body", parameters: values.map(v => ({ type: "text", text: v.trim() })) }] : [] });
    return res.status(result.response.status).json(result.data);
  } catch { return res.status(502).json({ ok: false, error: "Send outcome could not be confirmed. Check message history before retrying." }); }
}

// Keep synchronous batches bounded. Larger campaigns need a durable queue.
export async function sendWhatsAppCampaignRoute(req: Request, res: Response) {
  if (!requireWhatsAppWorkspace(req, res)) return;
  const { templateName, languageCode, recipients, consentConfirmed } = req.body ?? {};
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (consentConfirmed !== true || typeof templateName !== "string" || typeof languageCode !== "string" || !Array.isArray(recipients) || !recipients.length || recipients.length > 10 || recipients.some(r => !r || typeof r.contactId !== "string" || !uuid.test(r.contactId) || !Array.isArray(r.values) || r.values.length > 30 || r.values.some((v: unknown) => typeof v !== "string" || !v.trim() || v.length > 1024))) return res.status(400).json({ ok: false, error: "Select 1–10 contacts, confirm consent and complete template variables." });
  try {
    const catalogue = await messenger("templates");
    if (!catalogue.response.ok || !Array.isArray(catalogue.data.templates)) return res.status(503).json({ ok: false, error: "Unable to verify templates." });
    const template = catalogue.data.templates.find((t: any) => t.name === templateName && t.language === languageCode);
    if (!template || recipients.some(r => r.values.length !== template.parameterCount)) return res.status(400).json({ ok: false, error: "Invalid template or variables." });
    const seen = new Set<string>();
    const batch = [];
    const excluded = [];
    for (const r of recipients) {
      const [contact] = await db.select({ phoneNumber: contacts.phoneNumber, optOut: contacts.optOut }).from(contacts).where(and(eq(contacts.id, r.contactId), eq(contacts.clientId, req.clientId!))).limit(1);
      if (!contact) return res.status(404).json({ ok: false, error: "A selected contact was not found." });
      let phone = contact.phoneNumber.trim().replace(/[ ()-]/g, "");
      if (/^[6-9]\d{9}$/.test(phone)) phone = "+91" + phone;
      else if (/^91[6-9]\d{9}$/.test(phone)) phone = "+" + phone;
      if (!/^\+[1-9]\d{7,14}$/.test(phone)) return res.status(400).json({ ok: false, error: "A contact has an invalid phone number." });
      if (seen.has(phone) || contact.optOut) { excluded.push({ contactId: r.contactId, status: "suppressed", reason: contact.optOut ? "Opted out" : "Duplicate number" }); continue; }
      seen.add(phone);
      batch.push({ contactId: r.contactId, phoneNumber: phone, variables: Object.fromEntries(r.values.map((v: string, i: number) => [String(i+1), v.trim()])), body: template.body.replace(/\{\{(\d+)\}\}/g, (_: string, n: string) => r.values[Number(n)-1].trim()) });
    }
    if (!batch.length) return res.json({ total: recipients.length, sent: 0, failed: 0, suppressed: excluded.length, unknown: 0, results: excluded });
    const result = await messenger("campaign", { clientId: req.clientId, templateName, languageCode, type: "campaign", recipients: batch });
    if (!result.response.ok || !Array.isArray(result.data.results)) return res.status(502).json({ ok: false, error: "Campaign outcome unknown. Check history before retrying." });
    return res.json({ ...result.data, total: recipients.length, suppressed: result.data.suppressed + excluded.length, results: [...result.data.results, ...excluded] });
  } catch { return res.status(502).json({ ok: false, error: "Campaign outcome unknown. Check history before retrying." }); }
}

export async function sendWhatsAppReplyRoute(req: Request, res: Response) {
  if (!requireWhatsAppWorkspace(req, res)) return;
  const { contactId, body } = req.body ?? {};
  if (typeof contactId !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(contactId) || typeof body !== "string" || !body.trim() || body.length > 4096) return res.status(400).json({ ok: false, error: "Select a contact and enter a valid reply." });
  try {
    const [contact] = await db.select({ phoneNumber: contacts.phoneNumber, optOut: contacts.optOut }).from(contacts).where(and(eq(contacts.id, contactId), eq(contacts.clientId, req.clientId!))).limit(1);
    if (!contact) return res.sendStatus(404);
    if (contact.optOut) return res.status(422).json({ ok: false, reason: "Recipient opted out." });
    const result = await messenger("send", { clientId: req.clientId, contactId, phoneNumber: contact.phoneNumber, body: body.trim(), type: "manual" });
    return res.status(result.response.status).json(result.data);
  } catch { return res.status(502).json({ ok: false, error: "Reply outcome could not be confirmed. Check history before retrying." }); }
}
