ALTER TABLE "calls" DROP CONSTRAINT "calls_queue_entry_id_call_queue_id_fk";--> statement-breakpoint
ALTER TABLE "calls" ADD CONSTRAINT "calls_queue_entry_id_call_queue_id_fk" FOREIGN KEY ("queue_entry_id") REFERENCES "public"."call_queue"("id") ON DELETE set null ON UPDATE no action;
