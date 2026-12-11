import { env } from "./env.js";

interface BackendApiResponse<T = any> {
  ok: boolean;
  error?: string;
  [key: string]: any;
}

function backendHeaders(json = false): Record<string, string> {
  return {
    ...(json ? { "Content-Type": "application/json" } : {}),
    "x-worker-secret": env.backendWorkerSecret,
    Authorization: `Bearer ${env.backendWorkerSecret}`,
  };
}

/**
 * Backend API Client for Messenger.
 * All database and credit operations are forwarded to backend internal endpoints.
 */
export const backendApi = {
  async reserveWhatsApp(record: Record<string, unknown>): Promise<string | null> {
    const res = await fetch(`${env.backendUrl.replace(/\/+$/, "")}/api/internal/messenger/whatsapp/reserve`, { method: "POST", headers: backendHeaders(true), body: JSON.stringify(record), signal: AbortSignal.timeout(6000) });
    if (!res.ok) throw new Error("WhatsApp reservation outcome unknown");
    const data = await res.json();
    if (data.messageId !== null && typeof data.messageId !== "string") throw new Error("Invalid reservation response");
    return data.messageId;
  },
  async settleWhatsApp(record: Record<string, unknown>): Promise<void> {
    const res = await fetch(`${env.backendUrl.replace(/\/+$/, "")}/api/internal/messenger/whatsapp/settle`, { method: "POST", headers: backendHeaders(true), body: JSON.stringify(record), signal: AbortSignal.timeout(6000) });
    if (!res.ok) throw new Error("WhatsApp settlement unconfirmed; do not resend");
  },
  async isWhatsAppWindowOpen(clientId: string, phone: string): Promise<boolean> {
    const query = new URLSearchParams({ clientId, phone });
    const res = await fetch(`${env.backendUrl.replace(/\/+$/, "")}/api/internal/messenger/whatsapp/window?${query}`, { headers: backendHeaders(), signal: AbortSignal.timeout(5000) });
    if (!res.ok) throw new Error("Customer window verification unavailable");
    const data = await res.json();
    if (typeof data.open !== "boolean") throw new Error("Invalid customer window response");
    return data.open;
  },

  async recordWhatsAppEvent(event: Record<string, unknown>): Promise<void> {
    const res = await fetch(`${env.backendUrl.replace(/\/+$/, "")}/api/internal/messenger/whatsapp/event`, {
      method: "POST", headers: backendHeaders(true), body: JSON.stringify(event), signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) throw new Error(`WhatsApp event persistence failed: ${res.status}`);
  },

  async checkOptOut(clientId: string, phoneNumber: string, channel = "sms"): Promise<boolean> {
    const url = `${env.backendUrl.replace(/\/+$/, "")}/api/internal/messenger/opt-out/check?clientId=${encodeURIComponent(clientId)}&phoneNumber=${encodeURIComponent(phoneNumber)}&channel=${encodeURIComponent(channel)}`;
    try {
      const res = await fetch(url, {
        headers: backendHeaders(),
        signal: AbortSignal.timeout(5000),
      });
      if (!res.ok) {
        const errorBody = await res.text().catch(() => "");
        throw new Error(`Backend opt-out check returned ${res.status}: ${errorBody.slice(0, 200)}`);
      }
      const data: BackendApiResponse = await res.json();
      if (typeof data.optedOut !== "boolean") {
        throw new Error("Backend opt-out check returned an invalid response");
      }
      return data.optedOut;
    } catch (err: unknown) {
      console.warn("[backendApi.checkOptOut] Failed:", err instanceof Error ? err.message : err);
      throw err;
    }
  },

  async checkCredits(clientId: string, segments = 1): Promise<{ allowed: boolean; creditsRemaining: number }> {
    const url = `${env.backendUrl.replace(/\/+$/, "")}/api/internal/messenger/credits/check?clientId=${encodeURIComponent(clientId)}&segments=${encodeURIComponent(String(segments))}`;
    try {
      const res = await fetch(url, {
        headers: backendHeaders(),
        signal: AbortSignal.timeout(5000),
      });
      if (!res.ok) {
        const errorBody = await res.text().catch(() => "");
        throw new Error(`Backend credit check returned ${res.status}: ${errorBody.slice(0, 200)}`);
      }
      const data: BackendApiResponse = await res.json();
      if (typeof data.allowed !== "boolean" || typeof data.creditsRemaining !== "number" || !Number.isFinite(data.creditsRemaining)) throw new Error("Invalid credit check response");
      return {
        allowed: data.allowed,
        creditsRemaining: typeof data.creditsRemaining === "number" ? data.creditsRemaining : 0,
      };
    } catch (err: unknown) {
      console.warn("[backendApi.checkCredits] Failed:", err instanceof Error ? err.message : err);
      throw err;
    }
  },

  async checkCallDuplicate(callId: string): Promise<string | null> {
    const url = `${env.backendUrl.replace(/\/+$/, "")}/api/internal/messenger/messages/by-call/${encodeURIComponent(callId)}`;
    try {
      const res = await fetch(url, {
        headers: backendHeaders(),
        signal: AbortSignal.timeout(5000),
      });
      if (!res.ok) return null;
      const data: BackendApiResponse = await res.json();
      return data.exists && data.messageId ? String(data.messageId) : null;
    } catch (err: unknown) {
      console.warn("[backendApi.checkCallDuplicate] Failed:", err instanceof Error ? err.message : err);
      return null;
    }
  },

  async lookupInboundContext(fromNumber: string): Promise<{ clientId: string; contactId: string | null } | null> {
    const url = `${env.backendUrl.replace(/\/+$/, "")}/api/internal/messenger/inbound-context?fromNumber=${encodeURIComponent(fromNumber)}`;
    try {
      const res = await fetch(url, {
        headers: backendHeaders(),
        signal: AbortSignal.timeout(5000),
      });
      if (!res.ok) return null;
      const data: BackendApiResponse = await res.json();
      if (!data.clientId) return null;
      return {
        clientId: String(data.clientId),
        contactId: data.contactId ? String(data.contactId) : null,
      };
    } catch (err: unknown) {
      console.warn("[backendApi.lookupInboundContext] Failed:", err instanceof Error ? err.message : err);
      return null;
    }
  },

  async logMessage(record: {
    clientId: string;
    contactId?: string | null;
    callId?: string | null;
    templateId?: string | null;
    channel?: string;
    direction?: string;
    status: string;
    type?: string;
    fromNumber: string;
    toNumber: string;
    body: string;
    numSegments?: number;
    creditsCharged?: number;
    providerMessageId?: string | null;
    errorMessage?: string | null;
    metadata?: Record<string, any> | null;
  }): Promise<string | null> {
    const url = `${env.backendUrl.replace(/\/+$/, "")}/api/internal/messenger/messages`;
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: backendHeaders(true),
        body: JSON.stringify(record),
        signal: AbortSignal.timeout(6000),
      });
      if (!res.ok) return null;
      const data: BackendApiResponse = await res.json();
      return data.messageId || null;
    } catch (err: unknown) {
      console.warn("[backendApi.logMessage] Failed:", err instanceof Error ? err.message : err);
      return null;
    }
  },

  async recordDeliveryReceipt(providerMessageId: string, status: string, rawPayload: any): Promise<void> {
    const url = `${env.backendUrl.replace(/\/+$/, "")}/api/internal/messenger/delivery-receipt`;
    try {
      await fetch(url, {
        method: "POST",
        headers: backendHeaders(true),
        body: JSON.stringify({ providerMessageId, status, rawPayload }),
        signal: AbortSignal.timeout(5000),
      });
    } catch (err: unknown) {
      console.warn("[backendApi.recordDeliveryReceipt] Failed:", err instanceof Error ? err.message : err);
    }
  },

  async recordInboundOptOut(fromNumber: string, reason?: string): Promise<void> {
    const url = `${env.backendUrl.replace(/\/+$/, "")}/api/internal/messenger/opt-out`;
    try {
      await fetch(url, {
        method: "POST",
        headers: backendHeaders(true),
        body: JSON.stringify({ fromNumber, reason }),
        signal: AbortSignal.timeout(5000),
      });
    } catch (err: unknown) {
      console.warn("[backendApi.recordInboundOptOut] Failed:", err instanceof Error ? err.message : err);
    }
  },
};
