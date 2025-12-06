ALTER TYPE "public"."document_type" ADD VALUE 'przedluzka' BEFORE 'inne';--> statement-breakpoint
ALTER TABLE "CaseDocument" DROP COLUMN "status";--> statement-breakpoint
DROP TYPE "public"."document_status";