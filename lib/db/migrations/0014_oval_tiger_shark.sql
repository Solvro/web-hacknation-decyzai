-- Clear existing decisions before schema change (they have incompatible schema)
DELETE FROM "Decision";--> statement-breakpoint
ALTER TABLE "Decision" DROP CONSTRAINT IF EXISTS "Decision_decisionNumber_unique";--> statement-breakpoint
ALTER TABLE "AdministrativeCase" DROP CONSTRAINT IF EXISTS "AdministrativeCase_chatId_Chat_id_fk";
--> statement-breakpoint
ALTER TABLE "Decision" DROP CONSTRAINT IF EXISTS "Decision_documentId_CaseDocument_id_fk";
--> statement-breakpoint
-- Drop old columns first (before adding new ones)
ALTER TABLE "Decision" DROP COLUMN IF EXISTS "documentId";--> statement-breakpoint
ALTER TABLE "Decision" DROP COLUMN IF EXISTS "decisionNumber";--> statement-breakpoint
ALTER TABLE "Decision" DROP COLUMN IF EXISTS "type";--> statement-breakpoint
ALTER TABLE "Decision" DROP COLUMN IF EXISTS "status";--> statement-breakpoint
ALTER TABLE "Decision" DROP COLUMN IF EXISTS "shortSummary";--> statement-breakpoint
ALTER TABLE "Decision" DROP COLUMN IF EXISTS "reasoning";--> statement-breakpoint
ALTER TABLE "Decision" DROP COLUMN IF EXISTS "aiDraftContent";--> statement-breakpoint
ALTER TABLE "Decision" DROP COLUMN IF EXISTS "aiRecommendation";--> statement-breakpoint
ALTER TABLE "Decision" DROP COLUMN IF EXISTS "aiConfidenceScore";--> statement-breakpoint
ALTER TABLE "Decision" DROP COLUMN IF EXISTS "aiGeneratedAt";--> statement-breakpoint
ALTER TABLE "Decision" DROP COLUMN IF EXISTS "legalBasis";--> statement-breakpoint
ALTER TABLE "Decision" DROP COLUMN IF EXISTS "issuedAt";--> statement-breakpoint
ALTER TABLE "Decision" DROP COLUMN IF EXISTS "deliveredAt";--> statement-breakpoint
ALTER TABLE "Decision" DROP COLUMN IF EXISTS "appealDeadline";--> statement-breakpoint
ALTER TABLE "Decision" DROP COLUMN IF EXISTS "finalAt";--> statement-breakpoint
-- Drop old enums
DROP TYPE IF EXISTS "public"."decision_status";--> statement-breakpoint
DROP TYPE IF EXISTS "public"."decision_type";--> statement-breakpoint
-- Chat table changes
ALTER TABLE "Chat" ADD COLUMN IF NOT EXISTS "caseId" uuid;--> statement-breakpoint
ALTER TABLE "Chat" DROP CONSTRAINT IF EXISTS "Chat_caseId_AdministrativeCase_id_fk";--> statement-breakpoint
ALTER TABLE "Chat" ADD CONSTRAINT "Chat_caseId_AdministrativeCase_id_fk" FOREIGN KEY ("caseId") REFERENCES "public"."AdministrativeCase"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "AdministrativeCase" DROP COLUMN IF EXISTS "chatId";--> statement-breakpoint
-- Add new Decision columns
ALTER TABLE "Decision" ADD COLUMN IF NOT EXISTS "znak" varchar(100) NOT NULL DEFAULT '';--> statement-breakpoint
ALTER TABLE "Decision" ADD COLUMN IF NOT EXISTS "dataDecyzji" varchar(20) NOT NULL DEFAULT '';--> statement-breakpoint
ALTER TABLE "Decision" ADD COLUMN IF NOT EXISTS "ministerImieNazwisko" text NOT NULL DEFAULT '';--> statement-breakpoint
ALTER TABLE "Decision" ADD COLUMN IF NOT EXISTS "ministerStanowisko" text NOT NULL DEFAULT '';--> statement-breakpoint
ALTER TABLE "Decision" ADD COLUMN IF NOT EXISTS "strona" text NOT NULL DEFAULT '';--> statement-breakpoint
ALTER TABLE "Decision" ADD COLUMN IF NOT EXISTS "organPierwszejInstancji" text NOT NULL DEFAULT '';--> statement-breakpoint
ALTER TABLE "Decision" ADD COLUMN IF NOT EXISTS "dataDecyzjiPierwszejInstancji" varchar(20) NOT NULL DEFAULT '';--> statement-breakpoint
ALTER TABLE "Decision" ADD COLUMN IF NOT EXISTS "znakDecyzjiPierwszejInstancji" varchar(100) NOT NULL DEFAULT '';--> statement-breakpoint
ALTER TABLE "Decision" ADD COLUMN IF NOT EXISTS "opisSprawyKrotki" text NOT NULL DEFAULT '';--> statement-breakpoint
ALTER TABLE "Decision" ADD COLUMN IF NOT EXISTS "podstawaPrawna" text NOT NULL DEFAULT '';--> statement-breakpoint
ALTER TABLE "Decision" ADD COLUMN IF NOT EXISTS "sentencja" text NOT NULL DEFAULT '';--> statement-breakpoint
ALTER TABLE "Decision" ADD COLUMN IF NOT EXISTS "stanFaktyczny" text NOT NULL DEFAULT '';--> statement-breakpoint
ALTER TABLE "Decision" ADD COLUMN IF NOT EXISTS "dataOdwolania" varchar(20) NOT NULL DEFAULT '';--> statement-breakpoint
ALTER TABLE "Decision" ADD COLUMN IF NOT EXISTS "terminowoscOdwolania" text NOT NULL DEFAULT '';--> statement-breakpoint
ALTER TABLE "Decision" ADD COLUMN IF NOT EXISTS "zadaniaStronyWOdwolaniu" text NOT NULL DEFAULT '';--> statement-breakpoint
ALTER TABLE "Decision" ADD COLUMN IF NOT EXISTS "uzasadnieniePrawne" text NOT NULL DEFAULT '';--> statement-breakpoint
ALTER TABLE "Decision" ADD COLUMN IF NOT EXISTS "pouczenie" text NOT NULL DEFAULT '';--> statement-breakpoint
ALTER TABLE "Decision" ADD COLUMN IF NOT EXISTS "podpisImieNazwisko" text NOT NULL DEFAULT '';--> statement-breakpoint
ALTER TABLE "Decision" ADD COLUMN IF NOT EXISTS "podpisStanowisko" text NOT NULL DEFAULT '';--> statement-breakpoint
ALTER TABLE "Decision" ADD COLUMN IF NOT EXISTS "s3Key" varchar(500);--> statement-breakpoint
ALTER TABLE "Decision" ADD COLUMN IF NOT EXISTS "s3Url" text;--> statement-breakpoint
ALTER TABLE "Decision" ADD COLUMN IF NOT EXISTS "fileName" varchar(255);--> statement-breakpoint
-- Remove defaults from NOT NULL columns (they were only needed for migration)
ALTER TABLE "Decision" ALTER COLUMN "znak" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "Decision" ALTER COLUMN "dataDecyzji" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "Decision" ALTER COLUMN "ministerImieNazwisko" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "Decision" ALTER COLUMN "ministerStanowisko" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "Decision" ALTER COLUMN "strona" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "Decision" ALTER COLUMN "organPierwszejInstancji" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "Decision" ALTER COLUMN "dataDecyzjiPierwszejInstancji" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "Decision" ALTER COLUMN "znakDecyzjiPierwszejInstancji" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "Decision" ALTER COLUMN "opisSprawyKrotki" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "Decision" ALTER COLUMN "podstawaPrawna" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "Decision" ALTER COLUMN "sentencja" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "Decision" ALTER COLUMN "stanFaktyczny" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "Decision" ALTER COLUMN "dataOdwolania" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "Decision" ALTER COLUMN "terminowoscOdwolania" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "Decision" ALTER COLUMN "zadaniaStronyWOdwolaniu" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "Decision" ALTER COLUMN "uzasadnieniePrawne" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "Decision" ALTER COLUMN "pouczenie" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "Decision" ALTER COLUMN "podpisImieNazwisko" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "Decision" ALTER COLUMN "podpisStanowisko" DROP DEFAULT;