ALTER TABLE "Decision" DROP CONSTRAINT "Decision_decisionNumber_unique";--> statement-breakpoint
ALTER TABLE "AdministrativeCase" DROP CONSTRAINT "AdministrativeCase_chatId_Chat_id_fk";
--> statement-breakpoint
ALTER TABLE "Decision" DROP CONSTRAINT "Decision_documentId_CaseDocument_id_fk";
--> statement-breakpoint
ALTER TABLE "Chat" ADD COLUMN "caseId" uuid;--> statement-breakpoint
ALTER TABLE "Decision" ADD COLUMN "znak" varchar(100) NOT NULL;--> statement-breakpoint
ALTER TABLE "Decision" ADD COLUMN "dataDecyzji" varchar(20) NOT NULL;--> statement-breakpoint
ALTER TABLE "Decision" ADD COLUMN "ministerImieNazwisko" text NOT NULL;--> statement-breakpoint
ALTER TABLE "Decision" ADD COLUMN "ministerStanowisko" text NOT NULL;--> statement-breakpoint
ALTER TABLE "Decision" ADD COLUMN "strona" text NOT NULL;--> statement-breakpoint
ALTER TABLE "Decision" ADD COLUMN "organPierwszejInstancji" text NOT NULL;--> statement-breakpoint
ALTER TABLE "Decision" ADD COLUMN "dataDecyzjiPierwszejInstancji" varchar(20) NOT NULL;--> statement-breakpoint
ALTER TABLE "Decision" ADD COLUMN "znakDecyzjiPierwszejInstancji" varchar(100) NOT NULL;--> statement-breakpoint
ALTER TABLE "Decision" ADD COLUMN "opisSprawyKrotki" text NOT NULL;--> statement-breakpoint
ALTER TABLE "Decision" ADD COLUMN "podstawaPrawna" text NOT NULL;--> statement-breakpoint
ALTER TABLE "Decision" ADD COLUMN "sentencja" text NOT NULL;--> statement-breakpoint
ALTER TABLE "Decision" ADD COLUMN "stanFaktyczny" text NOT NULL;--> statement-breakpoint
ALTER TABLE "Decision" ADD COLUMN "dataOdwolania" varchar(20) NOT NULL;--> statement-breakpoint
ALTER TABLE "Decision" ADD COLUMN "terminowoscOdwolania" text NOT NULL;--> statement-breakpoint
ALTER TABLE "Decision" ADD COLUMN "zadaniaStronyWOdwolaniu" text NOT NULL;--> statement-breakpoint
ALTER TABLE "Decision" ADD COLUMN "uzasadnieniePrawne" text NOT NULL;--> statement-breakpoint
ALTER TABLE "Decision" ADD COLUMN "pouczenie" text NOT NULL;--> statement-breakpoint
ALTER TABLE "Decision" ADD COLUMN "podpisImieNazwisko" text NOT NULL;--> statement-breakpoint
ALTER TABLE "Decision" ADD COLUMN "podpisStanowisko" text NOT NULL;--> statement-breakpoint
ALTER TABLE "Decision" ADD COLUMN "s3Key" varchar(500);--> statement-breakpoint
ALTER TABLE "Decision" ADD COLUMN "s3Url" text;--> statement-breakpoint
ALTER TABLE "Decision" ADD COLUMN "fileName" varchar(255);--> statement-breakpoint
ALTER TABLE "Chat" ADD CONSTRAINT "Chat_caseId_AdministrativeCase_id_fk" FOREIGN KEY ("caseId") REFERENCES "public"."AdministrativeCase"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "AdministrativeCase" DROP COLUMN "chatId";--> statement-breakpoint
ALTER TABLE "Decision" DROP COLUMN "documentId";--> statement-breakpoint
ALTER TABLE "Decision" DROP COLUMN "decisionNumber";--> statement-breakpoint
ALTER TABLE "Decision" DROP COLUMN "type";--> statement-breakpoint
ALTER TABLE "Decision" DROP COLUMN "status";--> statement-breakpoint
ALTER TABLE "Decision" DROP COLUMN "shortSummary";--> statement-breakpoint
ALTER TABLE "Decision" DROP COLUMN "reasoning";--> statement-breakpoint
ALTER TABLE "Decision" DROP COLUMN "aiDraftContent";--> statement-breakpoint
ALTER TABLE "Decision" DROP COLUMN "aiRecommendation";--> statement-breakpoint
ALTER TABLE "Decision" DROP COLUMN "aiConfidenceScore";--> statement-breakpoint
ALTER TABLE "Decision" DROP COLUMN "aiGeneratedAt";--> statement-breakpoint
ALTER TABLE "Decision" DROP COLUMN "legalBasis";--> statement-breakpoint
ALTER TABLE "Decision" DROP COLUMN "issuedAt";--> statement-breakpoint
ALTER TABLE "Decision" DROP COLUMN "deliveredAt";--> statement-breakpoint
ALTER TABLE "Decision" DROP COLUMN "appealDeadline";--> statement-breakpoint
ALTER TABLE "Decision" DROP COLUMN "finalAt";--> statement-breakpoint
DROP TYPE "public"."decision_status";--> statement-breakpoint
DROP TYPE "public"."decision_type";