import type { Request, Response } from "express";
import { and, eq } from "drizzle-orm";
import { contacts } from "@repo/db";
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
  const { contactId, templateName, languageCode, values } = req.body ?? {};
  if (typeof contactId !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(contactId) || typeof templateName !== "string" || typeof languageCode !== "string" || !Array.isArray(values) || values.length > 30 || values.some(v => typeof v !== "string" || !v.trim() || v.length > 1024)) return res.status(400).json({ ok: false, error: "Select a contact and template and fill all required variables." });
  try {
    const [contact] = await db.select({ phoneNumber: contacts.phoneNumber }).from(contacts).where(and(eq(contacts.id, contactId), eq(contacts.clientId, req.clientId!))).limit(1);
    if (!contact) return res.status(404).json({ ok: false, error: "Contact not found." });
    const catalogue = await messenger("templates");
    if (!catalogue.response.ok || !Array.isArray(catalogue.data.templates)) return res.status(503).json({ ok: false, error: "Unable to verify approved templates." });
    const template = catalogue.data.templates.find((t: any) => t.name === templateName && t.language === languageCode);
    if (!template || template.parameterCount !== values.length) return res.status(400).json({ ok: false, error: "Template or variable count is no longer valid." });
    const body = template.body.replace(/\{\{(\d+)\}\}/g, (_: string, n: string) => values[Number(n)-1].trim());
    const result = await messenger("send", { clientId: req.clientId, contactId, phoneNumber: contact.phoneNumber, templateName, languageCode, body, type: "manual", components: values.length ? [{ type: "body", parameters: values.map(v => ({ type: "text", text: v.trim() })) }] : [] });
    return res.status(result.response.status).json(result.data);
  } catch { return res.status(502).json({ ok: false, error: "Send outcome could not be confirmed. Check message history before retrying." }); }
}
