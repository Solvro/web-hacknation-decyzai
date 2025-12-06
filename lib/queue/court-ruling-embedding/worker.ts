import { eq } from "drizzle-orm";
import { Worker } from "pg-bosser";

import { db } from "@/lib/db/drizzle";
import { courtRuling, courtRulingEmbedding } from "@/lib/db/schema";
import { embedTexts } from "@/lib/embed";
import {
  type CourtRulingEmbeddingJobData,
  courtRulingEmbeddingQueue,
} from "./queue";

/**
 * Court Ruling Embedding Worker
 */
export const courtRulingWorker = new Worker<CourtRulingEmbeddingJobData>(
  courtRulingEmbeddingQueue,
  async (job) => {
    const { rulingId } = job.data;

    console.log(
      `[Court Ruling Worker] Starting embedding processing for ruling ${rulingId}`
    );

    try {
      // 1. Update status to processing
      await db
        .update(courtRuling)
        .set({
          processingStatus: "processing",
          updatedAt: new Date(),
        })
        .where(eq(courtRuling.id, rulingId));

      // 2. Fetch the ruling data
      const [ruling] = await db
        .select()
        .from(courtRuling)
        .where(eq(courtRuling.id, rulingId));

      if (!ruling) {
        throw new Error(`Ruling ${rulingId} not found`);
      }

      // 3. Prepare texts for embedding (signature and verdict)
      const textsToEmbed: Array<{
        type: "signature" | "verdict";
        content: string;
      }> = [];

      if (ruling.signature) {
        textsToEmbed.push({
          type: "signature",
          content: `Sygnatura: ${ruling.signature}`,
        });
      }

      if (ruling.verdict) {
        textsToEmbed.push({
          type: "verdict",
          content: ruling.verdict,
        });
      }

      if (textsToEmbed.length === 0) {
        // No content to embed - mark as completed
        await db
          .update(courtRuling)
          .set({
            processingStatus: "completed",
            embeddingsProcessedAt: new Date(),
            updatedAt: new Date(),
          })
          .where(eq(courtRuling.id, rulingId));
        console.log(
          `[Court Ruling Worker] Ruling ${rulingId} has no content, marked as completed`
        );
        return;
      }

      // 4. Generate embeddings
      console.log(
        `[Court Ruling Worker] Generating ${textsToEmbed.length} embeddings for ruling ${rulingId}...`
      );
      const embeddings = await embedTexts(textsToEmbed.map((t) => t.content));

      // 5. Insert embeddings
      await db.insert(courtRulingEmbedding).values(
        textsToEmbed.map((item, idx) => ({
          rulingId,
          type: item.type,
          content: item.content,
          embedding: embeddings[idx],
        }))
      );

      // 6. Update status to completed
      await db
        .update(courtRuling)
        .set({
          processingStatus: "completed",
          embeddingsProcessedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(courtRuling.id, rulingId));

      console.log(
        `[Court Ruling Worker] Successfully processed ruling ${rulingId}`
      );
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : "Unknown error";
      console.error(
        `[Court Ruling Worker] Failed to process ruling ${rulingId}:`,
        error
      );

      // Update status to failed
      await db
        .update(courtRuling)
        .set({
          processingStatus: "failed",
          processingError: errorMessage,
          updatedAt: new Date(),
        })
        .where(eq(courtRuling.id, rulingId));

      // Re-throw to let pg-boss handle retries
      throw error;
    }
  }
);

