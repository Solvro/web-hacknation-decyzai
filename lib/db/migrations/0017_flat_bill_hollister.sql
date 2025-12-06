ALTER TABLE "CaseDocument" ALTER COLUMN "processingStatus" SET DATA TYPE text;--> statement-breakpoint
ALTER TABLE "CaseDocument" ALTER COLUMN "processingStatus" SET DEFAULT 'pending'::text;--> statement-breakpoint
DROP TYPE "public"."processing_status";--> statement-breakpoint
CREATE TYPE "public"."processing_status" AS ENUM('pending', 'extracting', 'embedding', 'classifying', 'summarizing', 'completed', 'failed');--> statement-breakpoint
ALTER TABLE "CaseDocument" ALTER COLUMN "processingStatus" SET DEFAULT 'pending'::"public"."processing_status";--> statement-breakpoint
ALTER TABLE "CaseDocument" ALTER COLUMN "processingStatus" SET DATA TYPE "public"."processing_status" USING "processingStatus"::"public"."processing_status";