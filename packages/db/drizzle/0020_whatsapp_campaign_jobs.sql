CREATE TABLE "whatsapp_campaign_jobs" (
 "id" uuid PRIMARY KEY, "client_id" uuid NOT NULL REFERENCES "clients"("id") ON DELETE CASCADE,
 "template_name" text NOT NULL, "language_code" text NOT NULL, "created_at" timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "whatsapp_campaign_recipients" (
 "campaign_id" uuid NOT NULL REFERENCES "whatsapp_campaign_jobs"("id") ON DELETE CASCADE,
 "contact_id" uuid NOT NULL, "payload" jsonb NOT NULL, "status" text NOT NULL,
 "reason" text, "claimed_at" timestamptz, PRIMARY KEY ("campaign_id","contact_id"),
 CONSTRAINT "whatsapp_campaign_recipients_status_check" CHECK ("status" IN ('queued','dispatching','sent','failed','suppressed','unknown'))
);
--> statement-breakpoint
CREATE INDEX "whatsapp_campaign_recipient_status_idx" ON "whatsapp_campaign_recipients" ("status","campaign_id");
