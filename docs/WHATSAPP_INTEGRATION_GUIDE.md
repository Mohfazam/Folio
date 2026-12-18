# WhatsApp Integration Guide (Frontend & Backend)

This document explains how the **Meta WhatsApp Cloud API** integration works in `apps/messenger`, how it replaces paused Plivo SMS for India (`+91`), and what the frontend team needs to send and handle.

---

## 1. Overview & Status

- **SMS (`Plivo`)**: **Paused** (`SMS_ENABLED=false` by default) due to Plivo India-region org restrictions and TRAI DLT requirements.
- **WhatsApp (`Meta Cloud API`)**: **Enabled** (`WHATSAPP_ENABLED=true`).
- **Database Enum Fix**: Application types `"manual"` and `"campaign"` are automatically mapped to PostgreSQL `message_type` enum values `"manual_direct"` and `"campaign_outreach"`. Failed sends are logged with `status: "failed"` and `creditsCharged: 0`.

---

## 2. Environment Variables (`apps/messenger/.env`)

```env
SMS_ENABLED=false
WHATSAPP_ENABLED=true
WHATSAPP_PHONE_NUMBER_ID=your_meta_phone_number_id
WHATSAPP_ACCESS_TOKEN=your_meta_permanent_or_temp_token
WHATSAPP_API_VERSION=v21.0
WHATSAPP_VERIFY_TOKEN=folio-whatsapp-verify-token
WHATSAPP_APP_SECRET=your_meta_app_secret
```

---

## 3. API Endpoints

All internal endpoints require header:
`x-internal-secret: <MESSENGER_INTERNAL_SECRET>`

### A. Send 1:1 WhatsApp Message
`POST /api/messenger/whatsapp/send`

**Option 1 — Template Message (Required for business-initiated / cold outbound):**
```json
{
  "clientId": "client-uuid",
  "contactId": "contact-uuid",
  "callId": "call-uuid",
  "phoneNumber": "+919876543210",
  "templateName": "demo_followup",
  "languageCode": "en",
  "type": "manual",
  "components": [
    {
      "type": "body",
      "parameters": [
        { "type": "text", "text": "Azam" },
        { "type": "text", "text": "Tomorrow at 11 AM" }
      ]
    }
  ]
}
```

**Option 2 — Free-Form Text (Only valid within 24h of a customer's reply):**
```json
{
  "clientId": "client-uuid",
  "phoneNumber": "+919876543210",
  "body": "Hi Azam, here is your Foolioo demo link: https://cal.com/foolioo/demo",
  "type": "post_call_followup"
}
```

**Response (`200 OK`):**
```json
{
  "ok": true,
  "messageId": "db-uuid",
  "providerMessageId": "wamid.HBgM...",
  "status": "sent",
  "creditsCharged": 1
}
```

**Suppressed / Failed (`422 Unprocessable Entity`):**
- `status: "suppressed"` if recipient opted out of WhatsApp or client has insufficient credits (`creditsCharged: 0`).
- `status: "failed"` if Meta Graph API returned an error (`creditsCharged: 0`, error recorded in DB).

---

### B. Send Campaign / Bulk WhatsApp
`POST /api/messenger/whatsapp/campaign`

```json
{
  "clientId": "client-uuid",
  "campaignId": "campaign-uuid",
  "templateName": "product_launch_v1",
  "languageCode": "en",
  "type": "campaign",
  "recipients": [
    {
      "contactId": "contact-1",
      "phoneNumber": "+919876543210",
      "variables": { "name": "Azam", "slot": "11 AM" }
    }
  ]
}
```

**Response (`200 OK`):**
```json
{
  "total": 1,
  "sent": 1,
  "failed": 0,
  "suppressed": 0
}
```

---

## 4. Meta Webhook Setup

Configure in **Meta App Dashboard → WhatsApp → Configuration**:
- **Callback URL:** `https://<your-messenger-domain>/api/messenger/whatsapp/webhook`
- **Verify Token:** Value of `WHATSAPP_VERIFY_TOKEN`
- **Subscribed Fields:** `messages` (covers both inbound replies and `sent`/`delivered`/`read`/`failed` status updates).

---

## 5. Frontend UI Checklist

1. **Channel Selector:** Default outbound messaging UI to **WhatsApp** (hide or mark **SMS** as *"Paused — DLT/Region pending"*).
2. **Template Picker:** For outbound/campaign WhatsApp, require selecting an approved Meta `templateName` and mapping `variables` to template body parameters.
3. **Message History:** Filter/display `channel === "whatsapp"` alongside `status` (`sent`, `delivered`, `read`, `failed`, `suppressed`).
