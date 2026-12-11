import type { Request, Response } from "express";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "../config/db.js";
import { callQueue, contacts, messageOptOuts, messages } from "@repo/db";
import { triggerCampaignSms, triggerDirectSms } from "../services/postCallMessengerDispatcher.js";

import { normalizeMessageType } from "../utils/messageType.js";

/**
 * GET /api/messages
 * Lists SMS messages for the authenticated workspace with optional filters.
 */
export async function getMessagesRoute(req: Request, res: Response) {
  return listMessages(req, res, "sms");
}

export async function getWhatsAppMessagesRoute(req: Request, res: Response) {
  return listMessages(req, res, "whatsapp");
}

async function listMessages(req: Request, res: Response, channel: "sms" | "whatsapp") {
  try {
    const clientId = req.clientId!;
    const callId = typeof req.query.callId === "string" ? req.query.callId.trim() : undefined;
    const contactId = typeof req.query.contactId === "string" ? req.query.contactId.trim() : undefined;
    const direction = typeof req.query.direction === "string" ? req.query.direction.trim() : undefined;
    const status = typeof req.query.status === "string" ? req.query.status.trim() : undefined;
    const type = typeof req.query.type === "string" ? req.query.type.trim() : undefined;
    const limit = Math.min(100, Math.max(1, parseInt(String(req.query.limit || "50"), 10) || 50));
    const offset = Math.max(0, parseInt(String(req.query.offset || "0"), 10) || 0);

    const conditions = [eq(messages.clientId, clientId), eq(messages.channel, channel)];
    if (callId) conditions.push(eq(messages.callId, callId));
    if (contactId) conditions.push(eq(messages.contactId, contactId));
    if (direction === "outbound" || direction === "inbound") {
      conditions.push(eq(messages.direction, direction));
    }
    if (status) {
      conditions.push(eq(messages.status, status as any));
    }
    if (type) {
      const storedType = normalizeMessageType(type);
      if (!storedType) {
        return res.status(400).json({ ok: false, error: "Unsupported message type" });
      }
      conditions.push(eq(messages.type, storedType));
    }

    const rows = await db
      .select({
        id: messages.id,
        callId: messages.callId,
        contactId: messages.contactId,
        contactName: contacts.fullName,
        channel: messages.channel,
        direction: messages.direction,
        type: messages.type,
        status: messages.status,
        fromNumber: messages.fromNumber,
        toNumber: messages.toNumber,
        body: messages.body,
        numSegments: messages.numSegments,
        providerMessageId: messages.providerMessageId,
        providerStatus: messages.providerStatus,
        errorMessage: messages.errorMessage,
        metadata: messages.metadata,
        sentAt: messages.sentAt,
        deliveredAt: messages.deliveredAt,
        failedAt: messages.failedAt,
        createdAt: messages.createdAt,
      })
      .from(messages)
      .leftJoin(contacts, and(eq(messages.contactId, contacts.id), eq(contacts.clientId, clientId)))
      .where(and(...conditions))
      .orderBy(desc(messages.createdAt))
      .limit(limit)
      .offset(offset);

    const [countRow] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(messages)
      .where(and(...conditions));

    return res.json({
      ok: true,
      messages: rows,
      total: countRow?.count ?? rows.length,
      limit,
      offset,
    });
  } catch (err: unknown) {
    console.error("[messages/list] Error:", err);
    return res.status(500).json({ ok: false, error: "Failed to load messages" });
  }
}

/**
 * GET /api/calls/:id/messages
 * Returns all messages associated with a specific call.
 */
export async function getCallMessagesRoute(req: Request, res: Response) {
  try {
    const callId = req.params.id;
    const rows = await db
      .select()
      .from(messages)
      .where(and(eq(messages.clientId, req.clientId!), eq(messages.callId, callId!)))
      .orderBy(desc(messages.createdAt));

    return res.json({ ok: true, messages: rows });
  } catch (err: unknown) {
    console.error("[messages/by-call] Error:", err);
    return res.status(500).json({ ok: false, error: "Failed to load call messages" });
  }
}

/**
 * POST /api/messages/send
 * Sends a 1:1 SMS via the Messenger service (deducting 1 credit per SMS segment).
 */
export async function sendDirectMessageRoute(req: Request, res: Response) {
  try {
    const clientId = req.clientId!;
    const {
      contactId,
      callId,
      phoneNumber: rawPhone,
      body,
      type = "manual",
      dltEntityId,
      dltTemplateId,
      dltTemplateCategory,
      metadata,
    } = req.body ?? {};

    if (!body || typeof body !== "string" || !body.trim()) {
      return res.status(400).json({ ok: false, error: "Message body is required" });
    }

    if (!normalizeMessageType(type)) {
      return res.status(400).json({ ok: false, error: "Unsupported message type" });
    }

    let phoneNumber = typeof rawPhone === "string" ? rawPhone.trim() : "";
    if (!phoneNumber && contactId) {
      const [contact] = await db
        .select({ phoneNumber: contacts.phoneNumber })
        .from(contacts)
        .where(and(eq(contacts.id, contactId), eq(contacts.clientId, clientId)))
        .limit(1);
      phoneNumber = contact?.phoneNumber ?? "";
    }

    if (!phoneNumber) {
      return res.status(400).json({ ok: false, error: "phoneNumber or valid contactId is required" });
    }

    const result = await triggerDirectSms({
      clientId,
      contactId: contactId ?? null,
      callId: callId ?? null,
      phoneNumber,
      body: body.trim(),
      type,
      dltEntityId,
      dltTemplateId,
      dltTemplateCategory,
      metadata,
    });

    return res.status(result.statusCode).json(result.data);
  } catch (err: unknown) {
    console.error("[messages/send] Error:", err);
    return res.status(500).json({ ok: false, error: "Failed to dispatch SMS" });
  }
}

/**
 * POST /api/messages/campaign
 * Dispatches a bulk/campaign SMS blast to specified contactIds, campaignId queue contacts, or explicit recipients.
 */
export async function sendCampaignMessagesRoute(req: Request, res: Response) {
  try {
    const clientId = req.clientId!;
    const {
      campaignId,
      templateId,
      bodyTemplate,
      contactIds,
      recipients: explicitRecipients,
      type = "campaign",
      dltEntityId,
      dltTemplateId,
      dltTemplateCategory,
    } = req.body ?? {};

    if (!bodyTemplate || typeof bodyTemplate !== "string" || !bodyTemplate.trim()) {
      return res.status(400).json({ ok: false, error: "bodyTemplate is required" });
    }

    if (!normalizeMessageType(type)) {
      return res.status(400).json({ ok: false, error: "Unsupported message type" });
    }

    let resolvedRecipients: Array<{
      contactId?: string | null;
      phoneNumber: string;
      variables?: Record<string, string | null | undefined>;
    }> = [];

    if (Array.isArray(explicitRecipients) && explicitRecipients.length > 0) {
      resolvedRecipients = explicitRecipients
        .filter((r: any) => r && typeof r.phoneNumber === "string" && r.phoneNumber.trim())
        .map((r: any) => ({
          contactId: r.contactId ?? null,
          phoneNumber: r.phoneNumber.trim(),
          variables: r.variables ?? {},
        }));
    } else if (Array.isArray(contactIds) && contactIds.length > 0) {
      const rows = await db
        .select({
          id: contacts.id,
          phoneNumber: contacts.phoneNumber,
          fullName: contacts.fullName,
          companyName: contacts.companyName,
          email: contacts.email,
        })
        .from(contacts)
        .where(and(eq(contacts.clientId, clientId), inArray(contacts.id, contactIds)));

      resolvedRecipients = rows.map((c) => ({
        contactId: c.id,
        phoneNumber: c.phoneNumber,
        variables: {
          fullName: c.fullName,
          firstName: c.fullName ? c.fullName.split(" ")[0] : "",
          companyName: c.companyName,
          email: c.email,
        },
      }));
    } else if (campaignId) {
      const queueRows = await db
        .select({
          contactId: contacts.id,
          phoneNumber: contacts.phoneNumber,
          fullName: contacts.fullName,
          companyName: contacts.companyName,
          email: contacts.email,
        })
        .from(callQueue)
        .innerJoin(contacts, eq(callQueue.contactId, contacts.id))
        .where(and(eq(callQueue.clientId, clientId), eq(callQueue.campaignId, campaignId)));

      const seen = new Set<string>();
      for (const c of queueRows) {
        if (seen.has(c.phoneNumber)) continue;
        seen.add(c.phoneNumber);
        resolvedRecipients.push({
          contactId: c.contactId,
          phoneNumber: c.phoneNumber,
          variables: {
            fullName: c.fullName,
            firstName: c.fullName ? c.fullName.split(" ")[0] : "",
            companyName: c.companyName,
            email: c.email,
          },
        });
      }
    }

    if (resolvedRecipients.length === 0) {
      return res.status(400).json({
        ok: false,
        error: "No valid recipients found (provide recipients, contactIds, or campaignId with queued contacts)",
      });
    }

    const result = await triggerCampaignSms({
      clientId,
      campaignId: campaignId ?? null,
      templateId: templateId ?? null,
      bodyTemplate: bodyTemplate.trim(),
      type,
      dltEntityId,
      dltTemplateId,
      dltTemplateCategory,
      recipients: resolvedRecipients,
    });

    return res.status(result.statusCode).json(result.data);
  } catch (err: unknown) {
    console.error("[messages/campaign] Error:", err);
    return res.status(500).json({ ok: false, error: "Failed to dispatch SMS campaign" });
  }
}

/**
 * GET /api/messages/opt-outs
 */
export async function getMessageOptOutsRoute(req: Request, res: Response) {
  try {
    const rows = await db
      .select()
      .from(messageOptOuts)
      .where(eq(messageOptOuts.clientId, req.clientId!))
      .orderBy(desc(messageOptOuts.createdAt));

    return res.json({ ok: true, optOuts: rows });
  } catch (err: unknown) {
    console.error("[messages/opt-outs/list] Error:", err);
    return res.status(500).json({ ok: false, error: "Failed to load opt-outs" });
  }
}

/**
 * POST /api/messages/opt-outs
 */
export async function addMessageOptOutRoute(req: Request, res: Response) {
  try {
    const { phoneNumber, reason } = req.body ?? {};
    if (!phoneNumber || typeof phoneNumber !== "string" || !phoneNumber.trim()) {
      return res.status(400).json({ ok: false, error: "phoneNumber is required" });
    }

    const [created] = await db
      .insert(messageOptOuts)
      .values({
        clientId: req.clientId!,
        phoneNumber: phoneNumber.trim(),
        channel: "sms",
        reason: typeof reason === "string" && reason.trim() ? reason.trim() : "Manual opt-out",
      })
      .returning();

    return res.status(201).json({ ok: true, optOut: created });
  } catch (err: unknown) {
    console.error("[messages/opt-outs/create] Error:", err);
    return res.status(500).json({ ok: false, error: "Failed to add opt-out" });
  }
}

/**
 * DELETE /api/messages/opt-outs/:id
 */
export async function deleteMessageOptOutRoute(req: Request, res: Response) {
  try {
    const id = req.params.id;
    await db
      .delete(messageOptOuts)
      .where(and(eq(messageOptOuts.id, id!), eq(messageOptOuts.clientId, req.clientId!)));

    return res.json({ ok: true });
  } catch (err: unknown) {
    console.error("[messages/opt-outs/delete] Error:", err);
    return res.status(500).json({ ok: false, error: "Failed to remove opt-out" });
  }
}
