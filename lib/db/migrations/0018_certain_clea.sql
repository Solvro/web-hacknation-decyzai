ALTER TABLE "AdministrativeCase" ADD COLUMN "embeddedAiSummary" vector(1536);--> statement-breakpoint
ALTER TABLE "CourtRuling" ADD COLUMN "justification" text;