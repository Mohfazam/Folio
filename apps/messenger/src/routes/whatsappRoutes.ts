import { Router, type Request, type Response } from "express";
import { backendApi } from "../config/backendClient.js";
import { env } from "../config/env.js";
import {
  sendCampaignWhatsAppBatch,
  sendDirectWhatsApp,
} from "../services/whatsappMessengerService.js";
import { verifyWhatsAppWebhookSignature } from "../services/whatsappService.js";

import { listApprovedTemplates } from "../services/approvedTemplates.js";

export const whatsappRouter: Router = Router();

function requireInternalSecret(req: Request, res: Response, next: () => void) {
  const secret = req.headers["x-internal-secret"] as string | undefined;
  if (!secret || secret !== env.internalSecret) {
    res.status(401).json({ error: "Unauthorized internal request" });
    return;
  }
  next();
}

/**
 * GET /api/messenger/whatsapp/webhook
 * Meta WhatsApp Cloud API webhook verification challenge.
 */
whatsappRouter.get("/webhook", (req: Request, res: Response) => {
  const mode = req.query["hub.mode"];
  const token = req.query["hub.verify_token"];
  const challenge = req.query["hub.challenge"];

  if (mode === "subscribe" && Boolean(env.whatsappVerifyToken) && token === env.whatsappVerifyToken) {
    res.status(200).send(challenge);
    return;
  }
  res.sendStatus(403);
});

/**
 * POST /api/messenger/whatsapp/webhook
 * Receives inbound WhatsApp messages and outbound delivery status updates from Meta.
 */
whatsappRouter.post("/webhook", async (req: Request, res: Response) => {
  const signature = req.headers["x-hub-signature-256"] as string | undefined;
  const rawBody = (req as Request & { rawBody?: Buffer }).rawBody;

  if (!rawBody || !verifyWhatsAppWebhookSignature(rawBody, signature)) {
    res.status(401).json({ error: "Invalid Meta webhook signature" });
    return;
  }

  try {
    const entries = req.body?.entry ?? [];
    for (const entry of entries) {
      const changes = entry?.changes ?? [];
      for (const change of changes) {
        const value = change?.value;
        const clientId = process.env.WHATSAPP_PREVIEW_CLIENT_ID;
        if (!value || !clientId || !env.whatsappEnabled || !env.whatsappPhoneNumberId || value.metadata?.phone_number_id !== env.whatsappPhoneNumberId) continue;
        for (const event of Array.isArray(value.statuses) ? value.statuses : []) {
          if (!["sent", "delivered", "read", "failed"].includes(event.status)) continue;
          await backendApi.recordWhatsAppEvent({ clientId, kind: "status", id: event.id, status: event.status, timestamp: event.timestamp, callbackId: event.biz_opaque_callback_data });
        }
        for (const msg of Array.isArray(value.messages) ? value.messages : []) {
          if (typeof msg.from !== "string" || !/^[1-9]\d{7,14}$/.test(msg.from)) continue;
          const body = msg.type === "text" && typeof msg.text?.body === "string" ? msg.text.body : `[Unsupported WhatsApp message: ${String(msg.type)}]`;
          await backendApi.recordWhatsAppEvent({ clientId, kind: "inbound", id: msg.id, phone: `+${msg.from}`, body, timestamp: msg.timestamp });
        }
      }
    }

    res.sendStatus(200);
  } catch (err) {
    console.error("[whatsapp/webhook] Processing error:", err);
    res.sendStatus(503); // Retry events whose persistence could not be confirmed
  }
});

/**
 * POST /api/messenger/whatsapp/send
 * Internal endpoint for 1:1 direct WhatsApp messaging.
 */
whatsappRouter.get("/templates", requireInternalSecret, async (_req, res) => {
  try { res.json({ ok: true, templates: await listApprovedTemplates() }); }
  catch { res.status(503).json({ ok: false, error: "Approved WhatsApp templates are unavailable. Check the business account configuration." }); }
});

whatsappRouter.post("/send", requireInternalSecret, async (req: Request, res: Response) => {
  try {
    const { clientId, phoneNumber, body, templateName } = req.body ?? {};
    if (!clientId || !phoneNumber || (!body && !templateName)) {
      res.status(400).json({
        error: "clientId, phoneNumber, and either body or templateName are required.",
      });
      return;
    }

    const result = await sendDirectWhatsApp(req.body);
    res.status(result.ok ? 200 : 422).json(result);
  } catch (err) {
    console.error("[whatsapp/route] Error in /send:", err);
    res.status(500).json({ error: "Failed to send WhatsApp message" });
  }
});

/**
 * POST /api/messenger/whatsapp/campaign
 * Internal endpoint for campaign / bulk WhatsApp template dispatch.
 */
whatsappRouter.post("/campaign", requireInternalSecret, async (req: Request, res: Response) => {
  try {
    const { clientId, templateName, recipients } = req.body ?? {};
    if (!clientId || !templateName || !Array.isArray(recipients)) {
      res.status(400).json({
        error: "clientId, templateName, and recipients[] are required.",
      });
      return;
    }

    const result = await sendCampaignWhatsAppBatch(req.body);
    res.json(result);
  } catch (err) {
    console.error("[whatsapp/route] Error in /campaign:", err);
    res.status(500).json({ error: "Failed to process WhatsApp campaign batch" });
  }
});
