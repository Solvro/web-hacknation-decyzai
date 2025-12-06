import { eq } from "drizzle-orm";
import { Worker } from "pg-bosser";

import { db } from "@/lib/db/drizzle";
import { embedTexts } from "@/lib/embed";

import { courtRuling } from "../db";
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

      // 3. Combine signature and verdict into a single text for embedding
      const contentParts: string[] = [];

      if (ruling.signature) {
        contentParts.push(`Sygnatura: ${ruling.signature}`);
      }

      if (ruling.verdict) {
        contentParts.push(ruling.verdict);
      }

      if (contentParts.length === 0) {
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

      const embeddingContent = contentParts.join("\n\n");

      // 4. Generate embedding
      console.log(
        `[Court Ruling Worker] Generating embedding for ruling ${rulingId}...`
      );
      const [embedding] = await embedTexts([embeddingContent]);

      // 5. Update ruling with embedding
      await db
        .update(courtRuling)
        .set({
          embeddingContent,
          embedding,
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
