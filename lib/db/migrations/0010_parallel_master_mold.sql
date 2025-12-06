CREATE TABLE "CourtRulingChunk" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"rulingId" uuid NOT NULL,
	"chunkIndex" integer NOT NULL,
	"content" text NOT NULL,
	"embedding" vector(1536),
	"metadata" jsonb,
	"createdAt" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "CourtRulingChunk" ADD CONSTRAINT "CourtRulingChunk_rulingId_CourtRuling_id_fk" FOREIGN KEY ("rulingId") REFERENCES "public"."CourtRuling"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "court_ruling_chunk_embedding_idx" ON "CourtRulingChunk" USING hnsw ("embedding" vector_cosine_ops);--> statement-breakpoint
CREATE INDEX "court_ruling_chunk_ruling_idx" ON "CourtRulingChunk" USING btree ("rulingId");