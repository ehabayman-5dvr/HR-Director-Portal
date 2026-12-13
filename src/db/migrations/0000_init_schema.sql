CREATE EXTENSION IF NOT EXISTS vector;
--> statement-breakpoint
CREATE TABLE "allowed_users" (
	"email" text PRIMARY KEY NOT NULL,
	"role" text DEFAULT 'hr_user' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "documents" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"uploaded_by_email" text NOT NULL,
	"source" text DEFAULT 'hr_dashboard' NOT NULL,
	"file_name" text NOT NULL,
	"file_type" text NOT NULL,
	"file_size_bytes" bigint NOT NULL,
	"storage_key" text NOT NULL,
	"processing_status" text DEFAULT 'processing' NOT NULL,
	"error_message" text,
	"candidate_name" text,
	"current_title" text,
	"candidate_email" text,
	"candidate_phone" text,
	"education" text,
	"location" text,
	"job_categories" text[] DEFAULT '{}' NOT NULL,
	"seniority_level" text,
	"experience_years" integer,
	"skills" text[] DEFAULT '{}' NOT NULL,
	"languages" text[] DEFAULT '{}' NOT NULL,
	"summary" text,
	"confidence" real,
	"needs_review" boolean DEFAULT false NOT NULL,
	"review_reasons" text[] DEFAULT '{}' NOT NULL,
	"edited_fields" text[] DEFAULT '{}' NOT NULL,
	"raw_extraction" jsonb,
	"summary_embedding" vector(1536),
	"uploaded_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "public_upload_rate_limits" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"ip_hash" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "idx_documents_job_categories" ON "documents" USING gin ("job_categories");--> statement-breakpoint
CREATE INDEX "idx_documents_skills" ON "documents" USING gin ("skills");--> statement-breakpoint
CREATE INDEX "idx_documents_seniority" ON "documents" USING btree ("seniority_level");--> statement-breakpoint
CREATE INDEX "idx_documents_experience" ON "documents" USING btree ("experience_years");--> statement-breakpoint
CREATE INDEX "idx_documents_status" ON "documents" USING btree ("processing_status");--> statement-breakpoint
CREATE INDEX "idx_documents_uploaded_at" ON "documents" USING btree ("uploaded_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "idx_documents_embedding" ON "documents" USING hnsw ("summary_embedding" vector_cosine_ops);--> statement-breakpoint
CREATE INDEX "idx_rate_limits_ip_created" ON "public_upload_rate_limits" USING btree ("ip_hash","created_at" DESC NULLS LAST);