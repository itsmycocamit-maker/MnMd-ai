CREATE TABLE "password_reset_tokens" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"token_hash" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"used_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "brands" ADD COLUMN "location" text;--> statement-breakpoint
ALTER TABLE "brands" ADD COLUMN "contact_email" text;--> statement-breakpoint
ALTER TABLE "brands" ADD COLUMN "contact_phone" text;--> statement-breakpoint
ALTER TABLE "campaigns" ADD COLUMN "description" text;--> statement-breakpoint
ALTER TABLE "campaigns" ADD COLUMN "target_audience" text;--> statement-breakpoint
ALTER TABLE "campaigns" ADD COLUMN "creator_niches" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "campaigns" ADD COLUMN "start_date" text;--> statement-breakpoint
ALTER TABLE "campaigns" ADD COLUMN "end_date" text;--> statement-breakpoint
ALTER TABLE "creator_profiles" ADD COLUMN "content_categories" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "creator_profiles" ADD COLUMN "audience_size_self_reported" integer;--> statement-breakpoint
ALTER TABLE "creator_profiles" ADD COLUMN "audience_region_self_reported" text;--> statement-breakpoint
ALTER TABLE "creator_profiles" ADD COLUMN "audience_provenance" "data_provenance" DEFAULT 'self_reported' NOT NULL;--> statement-breakpoint
ALTER TABLE "creator_profiles" ADD COLUMN "contact_phone" text;--> statement-breakpoint
ALTER TABLE "sessions" ADD COLUMN "csrf_token_hash" text;--> statement-breakpoint
ALTER TABLE "sessions" ADD COLUMN "user_agent" text;--> statement-breakpoint
ALTER TABLE "sessions" ADD COLUMN "last_seen_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "password_reset_tokens" ADD CONSTRAINT "password_reset_tokens_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "password_reset_tokens_hash_idx" ON "password_reset_tokens" USING btree ("token_hash");--> statement-breakpoint
CREATE INDEX "password_reset_tokens_user_idx" ON "password_reset_tokens" USING btree ("user_id");