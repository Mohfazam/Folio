import { Router, type Request, type Response, type Router as RouterType } from "express";
import { requireWorkerSecret } from "../middleware/auth.js";
import { db } from "../config/db.js";
import { clients, contacts, messageDeliveryReceipts, messageOptOuts, messages } from "@repo/db";
import { and, desc, eq, sql, gt, lte } from "drizzle-orm";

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

// Reserve before contacting Meta. A sending row is a durable record of an
// ambiguous attempt; never automatically resend or release it on a timeout.
messengerInternalRouter.post("/whatsapp/reserve", async (req: Request, res: Response) => {
  const { clientId, contactId, callId, templateId, fromNumber, toNumber, body, type, metadata } = req.body ?? {};
  const storedType = normalizeStoredMessageType(type, "outbound");
  if (!clientId || clientId !== process.env.WHATSAPP_PREVIEW_CLIENT_ID || !fromNumber || !toNumber || !body || !storedType) return res.sendStatus(400);
  try {
    const id = await db.transaction(async tx => {
      if (metadata?.automatedCallFollowup === true) {
        if (!callId || !contactId || storedType !== "post_call_followup") throw new Error("Invalid automated follow-up");
        await tx.select({ id: clients.id }).from(clients).where(eq(clients.id, clientId)).for("update");
        const [existing] = await tx.select({ id: messages.id }).from(messages).where(and(eq(messages.clientId, clientId), eq(messages.callId, callId), eq(messages.channel, "whatsapp"), sql`${messages.metadata}->>'automatedCallFollowup' = 'true'`)).limit(1);
        if (existing) return null;
      }
      const [reserved] = await tx.update(clients).set({ creditsReservedThisCycle: sql`${clients.creditsReservedThisCycle} + 1` }).where(and(eq(clients.id, clientId), sql`${clients.creditsUsedThisCycle} + ${clients.creditsReservedThisCycle} < ${clients.monthlyCreditsAllowance}`)).returning({ id: clients.id });
      if (!reserved) return null;
      const [row] = await tx.insert(messages).values({ clientId, contactId: contactId || null, callId: callId || null, templateId: templateId || null, channel: "whatsapp", direction: "outbound", status: "sending", type: storedType, fromNumber, toNumber, body, metadata: { ...metadata, whatsappReservation: true, creditsCharged: 0 } }).returning({ id: messages.id });
      if (!row) throw new Error("WhatsApp reservation insert returned no message");
      return row.id;
    });
    return res.json({ ok: true, messageId: id });
  } catch (err) { console.error("[whatsapp] reservation failed", err); return res.sendStatus(500); }
});

messengerInternalRouter.post("/whatsapp/settle", async (req: Request, res: Response) => {
  const { clientId, messageId, status, providerMessageId, errorMessage } = req.body ?? {};
  if (!clientId || clientId !== process.env.WHATSAPP_PREVIEW_CLIENT_ID || !messageId || !["sent", "failed"].includes(status) || (status === "sent" && !providerMessageId)) return res.sendStatus(400);
  try {
    const settled = await db.transaction(async tx => {
      // Lock the client first, matching the reservation lock order.
      await tx.select({ id: clients.id }).from(clients).where(eq(clients.id, clientId)).for("update");
      const [row] = await tx.update(messages).set({ status, providerMessageId: providerMessageId || null, errorMessage: errorMessage || null, sentAt: status === "sent" ? new Date() : null, failedAt: status === "failed" ? new Date() : null, updatedAt: new Date(), metadata: sql`coalesce(${messages.metadata}, '{}'::jsonb) || jsonb_build_object('whatsappReservation', false, 'creditsCharged', ${status === "sent" ? 1 : 0}::int)` }).where(and(eq(messages.id, messageId), eq(messages.clientId, clientId), eq(messages.channel, "whatsapp"), eq(messages.status, "sending"), sql`${messages.metadata}->>'whatsappReservation' = 'true'`)).returning({ id: messages.id });
      if (!row) {
        const [existing] = await tx.select().from(messages).where(and(eq(messages.id, messageId), eq(messages.clientId, clientId), eq(messages.channel, "whatsapp"))).limit(1);
        return Boolean(existing && (status === "sent" ? existing.providerMessageId === providerMessageId && ["sent", "delivered", "failed"].includes(existing.status) : existing.status === "failed" && !existing.providerMessageId));
      }
      await tx.update(clients).set({ creditsReservedThisCycle: sql`greatest(0, ${clients.creditsReservedThisCycle} - 1)`, creditsUsedThisCycle: sql`${clients.creditsUsedThisCycle} + ${status === "sent" ? 1 : 0}` }).where(eq(clients.id, clientId));
      return true;
    });
    return res.status(settled ? 200 : 409).json({ ok: settled });
  } catch (err) { console.error("[whatsapp] settlement failed", err); return res.sendStatus(500); }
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
      .where(and(eq(messages.callId, callId), eq(messages.channel, "sms"), eq(messages.type, "post_call_followup")))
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

// WhatsApp events are scoped to the single configured Meta workspace.
messengerInternalRouter.post("/whatsapp/event", async (req: Request, res: Response) => {
  const clientId = process.env.WHATSAPP_PREVIEW_CLIENT_ID;
  const { id, kind, phone, body, status, timestamp, callbackId } = req.body ?? {};
  if (!clientId || req.body?.clientId !== clientId) return res.sendStatus(403);
  if (typeof id !== "string" || !id.startsWith("wamid.") || id.length > 512 || !["inbound", "status"].includes(kind)) return res.sendStatus(400);
  const eventTime = new Date(Number(timestamp) * 1000);
  if (!Number.isFinite(eventTime.getTime()) || eventTime.getTime() > Date.now() + 60000) return res.sendStatus(400);
  try {
    const matched = await db.transaction(async tx => {
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${clientId + ':' + id}))`);
      // Match the reservation lock order before reconciling provider callbacks.
      if (kind === "status") await tx.select({ id: clients.id }).from(clients).where(eq(clients.id, clientId)).for("update");
      let [existing] = await tx.select().from(messages).where(and(eq(messages.clientId, clientId), eq(messages.channel, "whatsapp"), eq(messages.providerMessageId, id))).limit(1);
      if (!existing && kind === "status" && typeof callbackId === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(callbackId)) {
        [existing] = await tx.select().from(messages).where(and(eq(messages.id, callbackId), eq(messages.clientId, clientId), eq(messages.channel, "whatsapp"), eq(messages.direction, "outbound"), eq(messages.status, "sending"))).limit(1);
      }
      if (kind === "inbound") {
        if (existing) return true;
        if (typeof phone !== "string" || !/^\+[1-9]\d{7,14}$/.test(phone) || typeof body !== "string" || !body.trim()) return false;
        const digits = phone.slice(1);
        const [contact] = await tx.select({ id: contacts.id }).from(contacts).where(and(eq(contacts.clientId, clientId), sql`regexp_replace(${contacts.phoneNumber}, '[^0-9]', '', 'g') in (${digits}, ${digits.startsWith('91') && digits.length === 12 ? digits.slice(2) : digits})`)).limit(1);
        await tx.insert(messages).values({ clientId, contactId: contact?.id ?? null, channel: "whatsapp", direction: "inbound", type: "inbound_reply", status: "received", fromNumber: phone, toNumber: "whatsapp-cloud", body, providerMessageId: id, createdAt: eventTime, metadata: { creditsCharged: 0 } });
        if (/^(stop|unsubscribe|opt out)$/i.test(body.trim())) {
          const [opt] = await tx.select({ id: messageOptOuts.id }).from(messageOptOuts).where(and(eq(messageOptOuts.clientId, clientId), eq(messageOptOuts.channel, "whatsapp"), eq(messageOptOuts.phoneNumber, phone))).limit(1);
          if (!opt) await tx.insert(messageOptOuts).values({ clientId, channel: "whatsapp", phoneNumber: phone, reason: "Inbound STOP request" });
        }
        return true;
      }
      if (!existing || existing.direction !== "outbound") return false;
      if (!["sent", "delivered", "read", "failed"].includes(status)) return true;
      if (existing.status === "sending" && (existing.metadata as { whatsappReservation?: boolean } | null)?.whatsappReservation === true) {
        // A signed status callback proves Meta accepted the request, even if the HTTP response was lost.
        await tx.update(clients).set({ creditsReservedThisCycle: sql`greatest(0, ${clients.creditsReservedThisCycle} - 1)`, creditsUsedThisCycle: sql`${clients.creditsUsedThisCycle} + ${status === "failed" ? 0 : 1}` }).where(eq(clients.id, clientId));
        await tx.update(messages).set({ providerMessageId: id, sentAt: status === "failed" ? null : eventTime, metadata: sql`coalesce(${messages.metadata}, '{}'::jsonb) || jsonb_build_object('whatsappReservation', false, 'creditsCharged', ${status === "failed" ? 0 : 1}::int)` }).where(eq(messages.id, existing.id));
      }
      const rank: Record<string, number> = { sent: 1, failed: 2, delivered: 3, read: 4 };
      if (rank[status]! <= (rank[existing.providerStatus ?? existing.status] ?? 0)) return true;
      await tx.update(messages).set({ status: status === "read" ? "delivered" : status, providerStatus: status, updatedAt: new Date(), ...(status === "read" || status === "delivered" ? { deliveredAt: existing.deliveredAt ?? eventTime } : {}), ...(status === "failed" ? { failedAt: eventTime } : {}) }).where(eq(messages.id, existing.id));
      await tx.insert(messageDeliveryReceipts).values({ messageId: existing.id, provider: "meta", rawStatus: status, payload: { timestamp } });
      const campaignId = (existing.metadata as { campaignId?: string } | null)?.campaignId;
      if (campaignId && existing.contactId) {
        await tx.execute(sql`UPDATE whatsapp_campaign_recipients r SET status=${status === "failed" ? "failed" : "sent"}, reason=NULL FROM whatsapp_campaign_jobs j WHERE r.campaign_id=j.id AND j.client_id=${clientId} AND j.id::text=${campaignId} AND r.contact_id=${existing.contactId} AND r.status IN ('dispatching','unknown','sent','failed')`);
      }
      return true;
    });
    return res.status(matched ? 200 : 409).json({ ok: matched });
  } catch { return res.status(503).json({ ok: false }); }
});

// Only authenticated messenger workers may query a persisted customer window.
messengerInternalRouter.get("/whatsapp/window", async (req, res) => {
  const { clientId, phone } = req.query;
  if (!clientId || clientId !== process.env.WHATSAPP_PREVIEW_CLIENT_ID) return res.sendStatus(403);
  if (typeof phone !== "string" || !/^\+[1-9]\d{7,14}$/.test(phone)) return res.sendStatus(400);
  try {
    const now = new Date();
    const [last] = await db.select({ createdAt: messages.createdAt }).from(messages).where(and(eq(messages.clientId, clientId as string), eq(messages.channel, "whatsapp"), eq(messages.direction, "inbound"), eq(messages.status, "received"), eq(messages.fromNumber, phone), gt(messages.createdAt, new Date(now.getTime() - 86400000)), lte(messages.createdAt, now))).orderBy(desc(messages.createdAt)).limit(1);
    return res.json({ open: Boolean(last) });
  } catch { return res.sendStatus(503); }
});
