# Messaging Service — Frontend Integration Guide

This document specifies how to integrate the **SMS Messaging Service** (`apps/messenger` + `apps/backend`) into `apps/frontend`, alongside the existing Calling & Campaigns experience.

> **Scope:** `apps/messenger` is strictly **SMS-only** (via Plivo). WhatsApp is not implemented.  
> **Billing Model:** **1 credit per SMS segment** (`numSegments`), deducted atomically when an outbound SMS is accepted by Plivo (`0` credits for failed sends or inbound replies).

---

## 1. Architecture & Data Flow

```text
apps/frontend (Browser)
   │
   ▼  (Same-origin Next.js API routes with Supabase Bearer token)
apps/frontend/src/app/api/messages/*  &  /api/calls/[id]/messages
   │
   ▼  (Authenticated workspace requests: requireAuth + requireWorkspace)
apps/backend (/api/messages/*, /api/calls/:id/messages)
   │
   ├──► Reads/writes `messages`, `message_delivery_receipts`, `message_opt_outs` (Postgres)
   └──► Dispatches sends via `postCallMessengerDispatcher` ──► apps/messenger (/api/messenger/send | /campaign | /post-call)
                                                                       │
                                                                       ▼
                                                                 Plivo SMS API
                                                      (DLR & Inbound webhooks -> /api/messenger/webhook/*)
```

---

## 2. Backend API Reference (Ready Now)

All workspace endpoints require `Authorization: Bearer <token>` and resolve `req.clientId` via `requireWorkspace`.

### 2.1 List Messages — `GET /api/messages`
Query parameters:
- `callId` (UUID, optional)
- `contactId` (UUID, optional)
- `direction`: `"outbound" | "inbound"` (optional)
- `status`: `"queued" | "sent" | "delivered" | "undelivered" | "failed" | "received"` (optional)
- `type`: `"post_call_followup" | "manual" | "campaign" | "reminder" | "transactional" | "otp"` (optional)
- `limit` (default `50`, max `100`), `offset` (default `0`)

Response:
```json
{
  "ok": true,
  "messages": [
    {
      "id": "uuid",
      "callId": "uuid | null",
      "contactId": "uuid | null",
      "channel": "sms",
      "direction": "outbound",
      "type": "post_call_followup",
      "status": "delivered",
      "fromNumber": "+912269876259",
      "toNumber": "+919550163004",
      "body": "Hi Rahul, thanks for speaking with Foolioo! Details: https://...",
      "numSegments": 1,
      "providerMessageId": "plivo-uuid",
      "providerStatus": "delivered",
      "errorMessage": null,
      "metadata": { "creditsCharged": 1 },
      "sentAt": "2026-12-07T00:00:00.000Z",
      "deliveredAt": "2026-12-07T00:00:05.000Z",
      "failedAt": null,
      "createdAt": "2026-12-07T00:00:00.000Z"
    }
  ],
  "total": 1,
  "limit": 50,
  "offset": 0
}
```

### 2.2 Messages for a Specific Call — `GET /api/calls/:id/messages`
Returns all SMS messages (post-call AI follow-ups, manual follow-ups, etc.) linked to `callId`.
```json
{
  "ok": true,
  "messages": [ ... ]
}
```

### 2.3 Send 1:1 SMS — `POST /api/messages/send` *(Admin only)*
Request body:
```json
{
  "contactId": "uuid (optional if phoneNumber provided)",
  "callId": "uuid (optional)",
  "phoneNumber": "+919550163004 (optional if contactId provided)",
  "body": "Hi Rahul, your demo is confirmed for Tuesday at 3 PM.",
  "type": "manual | reminder | transactional | otp"
}
```
Response:
- `201 Created`: `{ ok: true, messageId, providerMessageId, status: "queued", numSegments: 1, creditsCharged: 1 }`
- `422 Unprocessable Entity`: `{ ok: false, status: "suppressed", creditsCharged: 0, reason: "Recipient has opted out..." | "Insufficient credits..." }`

### 2.4 Send Campaign / Bulk SMS — `POST /api/messages/campaign` *(Admin only)*
Provide **one** of `recipients`, `contactIds`, or `campaignId` (resolves contacts from `callQueue`):
```json
{
  "campaignId": "uuid (optional)",
  "contactIds": ["uuid-1", "uuid-2"],
  "bodyTemplate": "Hi {{firstName}}, following up from {{companyName}}. Reply STOP to opt out.",
  "type": "campaign"
}
```
Supported template variables when using `contactIds` or `campaignId`: `{{firstName}}`, `{{fullName}}`, `{{companyName}}`, `{{email}}`.

Response (`200 OK`):
```json
{
  "ok": true,
  "total": 25,
  "sentCount": 23,
  "suppressedCount": 2,
  "failedCount": 0,
  "totalCreditsCharged": 23,
  "results": [ ... ]
}
```

### 2.5 Opt-Out Management
- `GET /api/messages/opt-outs` → `{ ok: true, optOuts: [...] }`
- `POST /api/messages/opt-outs` *(Admin)* `{ phoneNumber, reason? }` → `{ ok: true, optOut }`
- `DELETE /api/messages/opt-outs/:id` *(Admin)* → `{ ok: true }`

---

## 3. Frontend Implementation Plan

### Step 1: Add Next.js API Proxy Routes (`apps/frontend/src/app/api/`)
Follow the existing pattern in `apps/frontend/src/app/api/calls/[id]/recording/route.ts` using `getDashboardAuthContext()`:
1. `src/app/api/messages/route.ts` → proxies `GET` to `/api/messages` (forwarding query params).
2. `src/app/api/messages/send/route.ts` → proxies `POST` to `/api/messages/send`.
3. `src/app/api/messages/campaign/route.ts` → proxies `POST` to `/api/messages/campaign`.
4. `src/app/api/messages/opt-outs/route.ts` & `[id]/route.ts` → proxies `GET`, `POST`, `DELETE`.
5. `src/app/api/calls/[id]/messages/route.ts` → proxies `GET` to `/api/calls/:id/messages`.

### Step 2: Integrate into Call Detail (`call-detail.tsx`)
Inside the **Conversation** section (below `CallRecordingPlayer` / alongside `CallTranscript`):
- Add a **`CallMessagesPanel`** component fetching `GET /api/calls/${call.id}/messages`:
  - Show each SMS bubble with direction (`Outbound AI` / `Outbound Manual` / `Inbound Reply`), timestamp, delivery status badge (`queued`, `sent`, `delivered`, `failed`, `received`), and `numSegments` / `creditsCharged`.
  - Include an inline **"Send follow-up SMS"** composer (`textarea` + live segment/credit counter + `Send SMS` button calling `POST /api/messages/send` with `{ callId: call.id, contactId: call.contactId, phoneNumber: call.phoneNumber, body }`).
  - Disable send if `body.trim()` is empty or recipient is opted out; invalidate query on success.

### Step 3: Build Standalone Messages View (`/dashboard/messages`)
- **Navigation**: Add `"Messages"` to the dashboard sidebar.
- **Inbox / Log View**:
  - Filter bar: Direction (`All` / `Outbound` / `Inbound`), Status (`Delivered` / `Failed` / `Queued`), Type (`Post-Call` / `Campaign` / `Manual`).
  - Table/thread list showing contact/phone, message preview, status pill, segments (`1 seg · 1 cr`), and link to the associated Call (`/dashboard/calls/:callId`) if `callId` is present.
- **New SMS / Campaign Blast Modal**:
  - **Single SMS tab**: choose contact or enter E.164 phone number + message body + live segment/credit preview.
  - **Campaign SMS tab**: select campaign or multi-select contacts + template editor with `{{firstName}}` / `{{companyName}}` chips + estimated total credits (`recipients.length × segments`).
- **Opt-Outs Tab**:
  - Lists numbers that replied `STOP` (auto-added by Plivo inbound webhook) or were manually added, with `Add` / `Remove` actions.

### Step 4: Client-Side Segment & Credit Counter Helper
Add a small shared helper in `apps/frontend/src/lib/sms-segments.ts` mirroring `calculateSmsSegments` in `apps/messenger`:
- **GSM-7** (standard English/ASCII): `<= 160` chars = `1` segment (`1 credit`), else `Math.ceil(len / 153)` segments.
- **UCS-2** (emojis, Devanagari, non-GSM chars): `<= 70` chars = `1` segment (`1 credit`), else `Math.ceil(len / 67)` segments.
- Show a warning badge in the UI whenever Unicode characters switch encoding from 160 to 70 chars/segment so users don't accidentally spend 2–3 credits per SMS.
