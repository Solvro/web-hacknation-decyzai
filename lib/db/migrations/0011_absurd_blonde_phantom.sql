ALTER TABLE "CourtRulingChunk" RENAME TO "CourtRulingEmbedding";--> statement-breakpoint
ALTER TABLE "CourtRulingEmbedding" DROP CONSTRAINT "CourtRulingChunk_rulingId_CourtRuling_id_fk";
--> statement-breakpoint
DROP INDEX "court_ruling_chunk_embedding_idx";--> statement-breakpoint
DROP INDEX "court_ruling_chunk_ruling_idx";--> statement-breakpoint
ALTER TABLE "CourtRuling" ADD COLUMN "processingStatus" varchar DEFAULT 'pending';--> statement-breakpoint
ALTER TABLE "CourtRuling" ADD COLUMN "processingError" text;--> statement-breakpoint
ALTER TABLE "CourtRuling" ADD COLUMN "embeddingsProcessedAt" timestamp;--> statement-breakpoint
ALTER TABLE "CourtRulingEmbedding" ADD COLUMN "type" varchar NOT NULL;--> statement-breakpoint
ALTER TABLE "CourtRulingEmbedding" ADD CONSTRAINT "CourtRulingEmbedding_rulingId_CourtRuling_id_fk" FOREIGN KEY ("rulingId") REFERENCES "public"."CourtRuling"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "court_ruling_embedding_idx" ON "CourtRulingEmbedding" USING hnsw ("embedding" vector_cosine_ops);--> statement-breakpoint
CREATE INDEX "court_ruling_embedding_ruling_idx" ON "CourtRulingEmbedding" USING btree ("rulingId");--> statement-breakpoint
ALTER TABLE "CourtRulingEmbedding" DROP COLUMN "chunkIndex";--> statement-breakpoint
ALTER TABLE "CourtRulingEmbedding" DROP COLUMN "metadata";