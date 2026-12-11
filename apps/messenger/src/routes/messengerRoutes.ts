import { Router, type Request, type Response, type Router as RouterType } from "express";
import { env } from "../config/env.js";
import { backendApi } from "../config/backendClient.js";
import { requirePlivoWebhookAuth } from "../middleware/plivoAuth.js";
import { processPostCallMessage } from "../services/postCallMessengerService.js";
import { sendCampaignSmsBatch, sendDirectSms } from "../services/directMessengerService.js";

export const messengerRouter: RouterType = Router();

// Keep callbacks active while blocking new outbound SMS jobs.
function requireSmsEnabled(_req: Request, res: Response, next: () => void) {
  if (process.env.FEATURE_SMS_ENABLED !== "true") {
    res.status(503).json({ ok: false, error: "SMS is currently disabled" });
    return;
  }
  next();
}

// Internal authentication middleware
function requireInternalSecret(req: Request, res: Response, next: () => void) {
  const secret = req.headers["x-internal-secret"];
  if (!secret || secret !== env.internalSecret) {
    return res.status(401).json({ ok: false, error: "Unauthorized: Invalid internal secret" });
  }
  next();
}

/**
 * POST /api/messenger/post-call
 * Internal endpoint triggered by the backend when a call concludes with interest
 * or requested information.
 */
messengerRouter.post("/post-call", requireInternalSecret, requireSmsEnabled, async (req: Request, res: Response) => {
  try {
    const { callId, clientId, contactId, phoneNumber } = req.body;
    if (!callId || !clientId || !contactId || !phoneNumber) {
      return res.status(400).json({ ok: false, error: "Missing required call/contact identification" });
    }

    // Process asynchronously so we acknowledge backend immediately
    res.status(202).json({ ok: true, message: "Post-call message job accepted" });

    void processPostCallMessage(req.body).catch((err) => {
      console.error("[messenger/route] Error processing post-call message:", err);
    });
  } catch (err: unknown) {
    console.error("[messenger/route] Unexpected error in /post-call:", err);
    res.status(500).json({ ok: false, error: "Internal server error" });
  }
});

/**
 * POST /api/messenger/send
 * Internal endpoint for 1:1 direct SMS (manual follow-ups, reminders, transactional, OTP).
 */
messengerRouter.post("/send", requireInternalSecret, requireSmsEnabled, async (req: Request, res: Response) => {
  try {
    const { clientId, phoneNumber, body } = req.body ?? {};
    if (!clientId || !phoneNumber || !body || typeof body !== "string" || !body.trim()) {
      return res.status(400).json({ ok: false, error: "Missing required fields: clientId, phoneNumber, body" });
    }

    const result = await sendDirectSms(req.body);
    const statusCode = result.status === "suppressed" ? 422 : result.ok ? 201 : 502;
    return res.status(statusCode).json(result);
  } catch (err: unknown) {
    console.error("[messenger/route] Error in /send:", err);
    return res.status(500).json({ ok: false, error: "Internal server error" });
  }
});

/**
 * POST /api/messenger/campaign
 * Internal endpoint for campaign / bulk SMS dispatch.
 */
messengerRouter.post("/campaign", requireInternalSecret, requireSmsEnabled, async (req: Request, res: Response) => {
  try {
    const { clientId, bodyTemplate, recipients } = req.body ?? {};
    if (!clientId || !bodyTemplate || !Array.isArray(recipients) || recipients.length === 0) {
      return res.status(400).json({
        ok: false,
        error: "Missing required fields: clientId, bodyTemplate, and non-empty recipients array",
      });
    }

    const result = await sendCampaignSmsBatch(req.body);
    return res.status(200).json(result);
  } catch (err: unknown) {
    console.error("[messenger/route] Error in /campaign:", err);
    return res.status(500).json({ ok: false, error: "Internal server error" });
  }
});

/**
 * POST /api/messenger/webhook/status
 * Plivo DLR (Delivery Receipt) status callback webhook.
 */
messengerRouter.post("/webhook/status", requirePlivoWebhookAuth, async (req: Request, res: Response) => {
  try {
    const payload = req.body || {};
    const messageUuid = payload.MessageUUID || payload.message_uuid;
    const status = payload.Status || payload.status;

    if (!messageUuid) {
      return res.status(400).json({ ok: false, error: "Missing MessageUUID in webhook" });
    }

    // Forward receipt persistence to backend internal API
    void backendApi.recordDeliveryReceipt(messageUuid, status, payload);

    return res.status(200).json({ ok: true });
  } catch (err: unknown) {
    console.error("[messenger/webhook] Status callback error:", err);
    return res.status(500).json({ ok: false, error: "Webhook processing error" });
  }
});

/**
 * POST /api/messenger/webhook/inbound
 * Plivo inbound SMS callback webhook (for replies & STOP compliance).
 */
messengerRouter.post("/webhook/inbound", requirePlivoWebhookAuth, async (req: Request, res: Response) => {
  try {
    const payload = req.body || {};
    const fromNumber = String(payload.From || payload.from || "").trim();
    const toNumber = String(payload.To || payload.to || env.plivoPhoneNumber).trim();
    const text = String(payload.Text || payload.text || "").trim();
    const messageUuid = payload.MessageUUID || payload.message_uuid || null;

    if (fromNumber && text) {
      const isStop = /^(stop|unsubscribe|cancel|end|quit)$/i.test(text);

      // Persist inbound SMS in the matching workspace's message history when resolvable
      const ctx = await backendApi.lookupInboundContext(fromNumber);
      if (ctx) {
        void backendApi.logMessage({
          clientId: ctx.clientId,
          contactId: ctx.contactId,
          channel: "sms",
          direction: "inbound",
          status: "received",
          type: "manual",
          fromNumber,
          toNumber,
          body: text,
          numSegments: 1,
          creditsCharged: 0,
          providerMessageId: messageUuid,
          metadata: { isStop },
        });
      }

      if (isStop) {
        // Forward opt-out recording to backend internal API
        void backendApi.recordInboundOptOut(fromNumber, `Inbound text: ${text}`);
        console.log(`[messenger] Forwarded STOP opt-out for ${fromNumber} to backend`);
      }
    }

    return res.status(200).json({ ok: true });
  } catch (err: unknown) {
    console.error("[messenger/webhook] Inbound callback error:", err);
    return res.status(500).json({ ok: false, error: "Webhook processing error" });
  }
});
