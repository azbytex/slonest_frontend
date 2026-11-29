CREATE TABLE IF NOT EXISTS "memories" (
	"id" text PRIMARY KEY NOT NULL,
	"room_code" text DEFAULT '' NOT NULL,
	"object_name" text NOT NULL,
	"photo_data_url" text NOT NULL,
	"story_text" text NOT NULL,
	"chat_question" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_memories_created_at" ON "memories" USING btree ("created_at" DESC NULLS LAST);