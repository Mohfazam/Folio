import { Router, type Request, type Response, type Router as RouterType } from "express";
import { requireWorkerSecret } from "../middleware/auth.js";
import { db } from "../config/db.js";
import { clients, contacts, messageDeliveryReceipts, messageOptOuts, messages } from "@repo/db";
import { and, desc, eq, sql } from "drizzle-orm";

import { normalizeStoredMessageType } from "../utils/messageType.js";

export const messengerInternalRouter: RouterType = Router();

// Secure all endpoints with worker/internal secret
messengerInternalRouter.use(requireWorkerSecret);

/**
 * GET /api/internal/messenger/opt-out/check
 * Query parameter: ?clientId=...&phoneNumber=...&channel=sms
 */
messengerInternalRouter.get("/opt-out/check", async (req: Request, res: Response) => {
  try {
    const { clientId, phoneNumber, channel = "sms" } = req.query as {
      clientId?: string;
      phoneNumber?: string;
      channel?: "sms" | "whatsapp";
    };

    if (!clientId || !phoneNumber) {
      return res.status(400).json({ ok: false, error: "Missing clientId or phoneNumber" });
    }

    const [optedOut] = await db
      .select({ id: messageOptOuts.id })
      .from(messageOptOuts)
      .where(
        and(
          eq(messageOptOuts.clientId, clientId),
          eq(messageOptOuts.phoneNumber, phoneNumber),
          eq(messageOptOuts.channel, channel)
        )
      )
      .limit(1);

    return res.json({ ok: true, optedOut: Boolean(optedOut) });
  } catch (err: unknown) {
    console.error("[messenger-internal] opt-out check error:", err);
    return res.status(500).json({ ok: false, error: "Internal database error" });
  }
});

/**
 * GET /api/internal/messenger/credits/check
 * Query parameter: ?clientId=...&segments=1
 */
messengerInternalRouter.get("/credits/check", async (req: Request, res: Response) => {
  try {
    const { clientId, segments = "1" } = req.query as {
      clientId?: string;
      segments?: string;
    };

    if (!clientId) {
      return res.status(400).json({ ok: false, error: "Missing clientId" });
    }

    const requiredCredits = Math.max(1, parseInt(segments, 10) || 1);
    const [client] = await db
      .select({
        allowance: clients.monthlyCreditsAllowance,
        used: clients.creditsUsedThisCycle,
        reserved: clients.creditsReservedThisCycle,
      })
      .from(clients)
      .where(eq(clients.id, clientId))
      .limit(1);

    if (!client) {
      return res.status(404).json({ ok: false, error: "Client not found" });
    }

    const creditsRemaining = Math.max(0, client.allowance - client.used - client.reserved);
    return res.json({
      ok: true,
      allowed: creditsRemaining >= requiredCredits,
      creditsRemaining,
      requiredCredits,
    });
  } catch (err: unknown) {
    console.error("[messenger-internal] credit check error:", err);
    return res.status(500).json({ ok: false, error: "Failed to check credits" });
  }
});

/**
 * GET /api/internal/messenger/messages/by-call/:callId
 * Idempotency lookup for post-call follow-up SMS.
 */
messengerInternalRouter.get("/messages/by-call/:callId", async (req: Request, res: Response) => {
  try {
    const callId = req.params.callId;
    if (!callId) {
      return res.status(400).json({ ok: false, error: "Missing callId" });
    }

    const [existing] = await db
      .select({ id: messages.id })
      .from(messages)
      .where(and(eq(messages.callId, callId), eq(messages.type, "post_call_followup")))
      .limit(1);

    return res.json({
      ok: true,
      exists: Boolean(existing),
      messageId: existing?.id ?? null,
    });
  } catch (err: unknown) {
    console.error("[messenger-internal] by-call lookup error:", err);
    return res.status(500).json({ ok: false, error: "Failed to lookup call message" });
  }
});

/**
 * GET /api/internal/messenger/inbound-context
 * Resolves workspace and contact for an inbound SMS by sender phone number.
 */
messengerInternalRouter.get("/inbound-context", async (req: Request, res: Response) => {
  try {
    const fromNumber = String(req.query.fromNumber || "").trim();
    if (!fromNumber) {
      return res.status(400).json({ ok: false, error: "Missing fromNumber" });
    }

    const [recentMsg] = await db
      .select({ clientId: messages.clientId, contactId: messages.contactId })
      .from(messages)
      .where(eq(messages.toNumber, fromNumber))
      .orderBy(desc(messages.createdAt))
      .limit(1);

    if (recentMsg) {
      return res.json({ ok: true, clientId: recentMsg.clientId, contactId: recentMsg.contactId });
    }

    const [matchedContact] = await db
      .select({ id: contacts.id, clientId: contacts.clientId })
      .from(contacts)
      .where(eq(contacts.phoneNumber, fromNumber))
      .orderBy(desc(contacts.updatedAt))
      .limit(1);

    if (matchedContact) {
      return res.json({ ok: true, clientId: matchedContact.clientId, contactId: matchedContact.id });
    }

    return res.json({ ok: true, clientId: null, contactId: null });
  } catch (err: unknown) {
    console.error("[messenger-internal] inbound-context error:", err);
    return res.status(500).json({ ok: false, error: "Failed to resolve inbound context" });
  }
});

/**
 * POST /api/internal/messenger/messages
 * Logs a message record and atomically deducts SMS segment credits for outbound sends.
 */
messengerInternalRouter.post("/messages", async (req: Request, res: Response) => {
  try {
    const {
      clientId,
      contactId,
      callId,
      templateId,
      channel = "sms",
      direction = "outbound",
      status = "queued",
      type = "post_call_followup",
      fromNumber,
      toNumber,
      body,
      numSegments = 1,
      creditsCharged,
      providerMessageId,
      errorMessage,
      metadata,
    } = req.body;

    if (!clientId || !fromNumber || !toNumber || !body) {
      return res.status(400).json({ ok: false, error: "Missing required message parameters" });
    }

    const storedType = normalizeStoredMessageType(type, direction);
    if (!storedType) {
      return res.status(400).json({ ok: false, error: "Unsupported message type" });
    }

    const segments = Math.max(1, Number(numSegments) || 1);
    const shouldCharge = direction === "outbound" && status !== "failed";
    const creditsToDeduct = shouldCharge
      ? Math.max(0, typeof creditsCharged === "number" ? creditsCharged : segments)
      : 0;

    const now = new Date();
    const result = await db.transaction(async (tx) => {
      const [inserted] = await tx
        .insert(messages)
        .values({
          clientId,
          contactId: contactId || null,
          callId: callId || null,
          templateId: templateId || null,
          channel,
          direction,
          status,
          type: storedType,
          fromNumber,
          toNumber,
          body,
          numSegments: segments,
          providerMessageId: providerMessageId || null,
          errorMessage: errorMessage || null,
          sentAt: shouldCharge ? now : null,
          failedAt: status === "failed" ? now : null,
          metadata: {
            ...(metadata && typeof metadata === "object" ? metadata : {}),
            creditsCharged: creditsToDeduct,
          },
        })
        .returning({ id: messages.id });

      if (creditsToDeduct > 0) {
        await tx
          .update(clients)
          .set({
            creditsUsedThisCycle: sql`${clients.creditsUsedThisCycle} + ${creditsToDeduct}`,
            updatedAt: now,
          })
          .where(eq(clients.id, clientId));
      }

      return inserted;
    });

    return res.status(201).json({ ok: true, messageId: result?.id, creditsCharged: creditsToDeduct });
  } catch (err: unknown) {
    console.error("[messenger-internal] create message error:", err);
    return res.status(500).json({ ok: false, error: "Failed to persist message record" });
  }
});

/**
 * POST /api/internal/messenger/delivery-receipt
 * Records provider delivery status callbacks into database.
 */
messengerInternalRouter.post("/delivery-receipt", async (req: Request, res: Response) => {
  try {
    const { providerMessageId, status, rawPayload } = req.body;
    if (!providerMessageId) {
      return res.status(400).json({ ok: false, error: "Missing providerMessageId" });
    }

    const [found] = await db
      .select({ id: messages.id })
      .from(messages)
      .where(eq(messages.providerMessageId, providerMessageId))
      .limit(1);

    if (found) {
      const now = new Date();
      const statusMap: Record<string, "delivered" | "failed" | "sent" | "undelivered"> = {
        delivered: "delivered",
        undelivered: "undelivered",
        failed: "failed",
        sent: "sent",
      };
      const dbStatus = statusMap[status?.toLowerCase()] || "sent";

      await db
        .update(messages)
        .set({
          status: dbStatus,
          providerStatus: status,
          ...(dbStatus === "delivered" ? { deliveredAt: now } : {}),
          ...(dbStatus === "failed" || dbStatus === "undelivered" ? { failedAt: now } : {}),
        })
        .where(eq(messages.id, found.id));

      await db.insert(messageDeliveryReceipts).values({
        messageId: found.id,
        provider: "plivo",
        rawStatus: status || "unknown",
        payload: rawPayload || {},
      });
    }

    return res.json({ ok: true, matched: Boolean(found) });
  } catch (err: unknown) {
    console.error("[messenger-internal] delivery receipt error:", err);
    return res.status(500).json({ ok: false, error: "Failed to record delivery receipt" });
  }
});

/**
 * POST /api/internal/messenger/opt-out
 * Records an inbound opt-out (e.g. STOP) into database.
 */
messengerInternalRouter.post("/opt-out", async (req: Request, res: Response) => {
  try {
    const { fromNumber, reason } = req.body;
    if (!fromNumber) {
      return res.status(400).json({ ok: false, error: "Missing fromNumber" });
    }

    // Match client from most recent message sent to this number
    const [recent] = await db
      .select({ clientId: messages.clientId })
      .from(messages)
      .where(eq(messages.toNumber, fromNumber))
      .orderBy(desc(messages.createdAt))
      .limit(1);

    if (recent) {
      await db
        .insert(messageOptOuts)
        .values({
          clientId: recent.clientId,
          phoneNumber: fromNumber,
          channel: "sms",
          reason: reason || "STOP request",
        })
        .onConflictDoNothing();
      return res.json({ ok: true, optedOut: true });
    }

    return res.json({ ok: true, optedOut: false, reason: "No matching workspace found for recipient number" });
  } catch (err: unknown) {
    console.error("[messenger-internal] opt-out recording error:", err);
    return res.status(500).json({ ok: false, error: "Failed to record opt-out" });
  }
});
