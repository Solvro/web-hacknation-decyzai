CREATE EXTENSION IF NOT EXISTS vector;
--> statement-breakpoint
DO $$ BEGIN
 CREATE TYPE "public"."case_priority" AS ENUM('niski', 'normalny', 'wysoki', 'pilny');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 CREATE TYPE "public"."case_status" AS ENUM('nowa', 'w_toku', 'oczekuje_na_dokumenty', 'do_rozstrzygniecia', 'zakonczona', 'zawieszona', 'umorzona');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 CREATE TYPE "public"."case_type" AS ENUM('kategoryzacja_hotelu', 'zakaz_dzialalnosci', 'kwalifikacje_zawodowe', 'program_wsparcia', 'kontrola_podmiotu', 'inne');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 CREATE TYPE "public"."document_status" AS ENUM('wersja_robocza', 'do_weryfikacji', 'zaakceptowany', 'wyslany', 'archiwalny');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 CREATE TYPE "public"."document_type" AS ENUM('wniosek', 'pismo_procesowe', 'dowod', 'protokol', 'opinia', 'decyzja_projekt', 'decyzja_finalna', 'odwolanie', 'postanowienie', 'wezwanie', 'zawiadomienie', 'inne');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 CREATE TYPE "public"."processing_status" AS ENUM('pending', 'processing', 'completed', 'failed');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 CREATE TYPE "public"."decision_status" AS ENUM('projekt', 'do_akceptacji', 'zaakceptowana', 'podpisana', 'doreczana', 'doreczona', 'prawomocna', 'zaskarzona');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 CREATE TYPE "public"."decision_type" AS ENUM('decyzja_pozytywna', 'decyzja_odmowna', 'decyzja_czesciowa', 'umorzenie', 'przekazanie');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "AdministrativeCase" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"caseNumber" varchar(50) NOT NULL,
	"title" text NOT NULL,
	"description" text,
	"type" "case_type" DEFAULT 'inne' NOT NULL,
	"status" "case_status" DEFAULT 'nowa' NOT NULL,
	"priority" "case_priority" DEFAULT 'normalny' NOT NULL,
	"assignedToId" uuid,
	"createdById" uuid NOT NULL,
	"chatId" uuid,
	"receivedAt" timestamp NOT NULL,
	"deadlineAt" timestamp,
	"resolvedAt" timestamp,
	"aiSummary" text,
	"aiSummaryUpdatedAt" timestamp,
	"aiRiskScore" integer,
	"aiRiskAssessment" text,
	"metadata" jsonb,
	"createdAt" timestamp DEFAULT now() NOT NULL,
	"updatedAt" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "AdministrativeCase_caseNumber_unique" UNIQUE("caseNumber")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "CaseDocument" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"caseId" uuid NOT NULL,
	"title" text NOT NULL,
	"type" "document_type" DEFAULT 'inne' NOT NULL,
	"status" "document_status" DEFAULT 'wersja_robocza' NOT NULL,
	"content" text,
	"fileUrl" varchar(500),
	"fileName" varchar(255),
	"processingStatus" "processing_status" DEFAULT 'pending',
	"processingError" text,
	"aiSummary" text,
	"aiProcessedAt" timestamp,
	"documentDate" timestamp,
	"receivedAt" timestamp,
	"pageCount" integer,
	"createdAt" timestamp DEFAULT now() NOT NULL,
	"updatedAt" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "DocumentChunk" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"documentId" uuid NOT NULL,
	"pageNumber" integer NOT NULL,
	"chunkIndex" integer NOT NULL,
	"content" text NOT NULL,
	"embedding" vector(1536),
	"metadata" jsonb,
	"createdAt" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "Decision" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"caseId" uuid NOT NULL,
	"documentId" uuid,
	"decisionNumber" varchar(50),
	"type" "decision_type" NOT NULL,
	"status" "decision_status" DEFAULT 'projekt' NOT NULL,
	"shortSummary" text,
	"reasoning" text,
	"aiDraftContent" text,
	"aiRecommendation" text,
	"aiConfidenceScore" integer,
	"aiGeneratedAt" timestamp,
	"legalBasis" jsonb,
	"issuedAt" timestamp,
	"deliveredAt" timestamp,
	"appealDeadline" timestamp,
	"finalAt" timestamp,
	"createdAt" timestamp DEFAULT now() NOT NULL,
	"updatedAt" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "Decision_decisionNumber_unique" UNIQUE("decisionNumber")
);
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "AdministrativeCase" ADD CONSTRAINT "AdministrativeCase_assignedToId_User_id_fk" FOREIGN KEY ("assignedToId") REFERENCES "public"."User"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "AdministrativeCase" ADD CONSTRAINT "AdministrativeCase_createdById_User_id_fk" FOREIGN KEY ("createdById") REFERENCES "public"."User"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "AdministrativeCase" ADD CONSTRAINT "AdministrativeCase_chatId_Chat_id_fk" FOREIGN KEY ("chatId") REFERENCES "public"."Chat"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "CaseDocument" ADD CONSTRAINT "CaseDocument_caseId_AdministrativeCase_id_fk" FOREIGN KEY ("caseId") REFERENCES "public"."AdministrativeCase"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "DocumentChunk" ADD CONSTRAINT "DocumentChunk_documentId_CaseDocument_id_fk" FOREIGN KEY ("documentId") REFERENCES "public"."CaseDocument"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "Decision" ADD CONSTRAINT "Decision_caseId_AdministrativeCase_id_fk" FOREIGN KEY ("caseId") REFERENCES "public"."AdministrativeCase"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "Decision" ADD CONSTRAINT "Decision_documentId_CaseDocument_id_fk" FOREIGN KEY ("documentId") REFERENCES "public"."CaseDocument"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "document_chunk_embedding_idx" ON "DocumentChunk" USING hnsw ("embedding" vector_cosine_ops);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "document_chunk_document_idx" ON "DocumentChunk" USING btree ("documentId");