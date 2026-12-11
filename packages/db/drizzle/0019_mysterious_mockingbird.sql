CREATE TABLE IF NOT EXISTS "backend_uptime_checks" (
	"checked_at" timestamp PRIMARY KEY NOT NULL,
	"healthy" boolean NOT NULL,
	"latency_ms" integer,
	"status_code" integer,
	"error" text
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "service_errors" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"service" text NOT NULL,
	"severity" text DEFAULT 'error' NOT NULL,
	"category" text DEFAULT 'runtime' NOT NULL,
	"fingerprint" text NOT NULL,
	"message" text NOT NULL,
	"details" jsonb DEFAULT '{}'::jsonb,
	"occurrence_count" integer DEFAULT 1 NOT NULL,
	"resolved" boolean DEFAULT false NOT NULL,
	"resolved_at" timestamp,
	"resolved_by" text,
	"first_seen_at" timestamp DEFAULT now() NOT NULL,
	"last_seen_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_service_errors_service" ON "service_errors" USING btree ("service");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_service_errors_resolved" ON "service_errors" USING btree ("resolved");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_service_errors_fingerprint" ON "service_errors" USING btree ("fingerprint");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_service_errors_last_seen" ON "service_errors" USING btree ("last_seen_at");