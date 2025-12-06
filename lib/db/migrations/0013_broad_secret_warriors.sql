CREATE TABLE "CourtRuling" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"signature" varchar(100) NOT NULL,
	"type" varchar(200) NOT NULL,
	"rulingDate" timestamp,
	"status" varchar(100),
	"filingDate" timestamp,
	"court" varchar(200),
	"judges" json DEFAULT '[]'::json NOT NULL,
	"symbolDescription" text,
	"appealedBody" varchar(200),
	"resultContent" text,
	"verdict" text,
	"sourceUrl" varchar(500),
	"embeddingContent" text,
	"embedding" vector(1536),
	"processingStatus" varchar DEFAULT 'pending',
	"processingError" text,
	"embeddingsProcessedAt" timestamp,
	"createdAt" timestamp DEFAULT now() NOT NULL,
	"updatedAt" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "court_ruling_embedding_idx" ON "CourtRuling" USING hnsw ("embedding" vector_cosine_ops);
ALTER TABLE "Chat"
ADD COLUMN "caseId" uuid;