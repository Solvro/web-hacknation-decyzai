import { eq } from "drizzle-orm";
import { Worker } from "pg-bosser";
import { caseDocument, documentChunk } from "@/features/documents/db";
import { chunkDocument } from "@/lib/chunk";
import { client, db } from "@/lib/db/drizzle";
import { courtRuling, courtRulingEmbedding } from "@/lib/db/schema";
import { embedTexts } from "@/lib/embed";
import { extractPdfFromUrl } from "@/lib/pdf";
import {
  type CourtRulingEmbeddingJobData,
  courtRulingEmbeddingQueue,
  type PdfProcessingJobData,
  pdfProcessingQueue,
} from "./boss";

/**
 * PDF Processing Worker
 */
const pdfWorker = new Worker<PdfProcessingJobData>(
  pdfProcessingQueue,
  async (job) => {
    const { documentId, fileUrl } = job.data;

    console.log(`[PDF Worker] Starting processing for document ${documentId}`);

    try {
      // 1. Update status to processing
      await db
        .update(caseDocument)
        .set({
          processingStatus: "processing",
          updatedAt: new Date(),
        })
        .where(eq(caseDocument.id, documentId));

      // 2. Fetch and parse PDF
      const { pages, pageCount } = await extractPdfFromUrl(fileUrl);

      console.log(
        `[PDF Worker] Extracted ${pages.length} pages from document ${documentId}`
      );

      // 3. Update page count
      await db
        .update(caseDocument)
        .set({
          pageCount,
          updatedAt: new Date(),
        })
        .where(eq(caseDocument.id, documentId));

      // 4. Chunk all pages with overlap
      const pageTexts = pages.map((p) => p.text);
      const chunks = chunkDocument(pageTexts);

      console.log(
        `[PDF Worker] Created ${chunks.length} chunks from document ${documentId}`
      );

      if (chunks.length === 0) {
        // No content to embed - mark as completed
        await db
          .update(caseDocument)
          .set({
            processingStatus: "completed",
            aiProcessedAt: new Date(),
            updatedAt: new Date(),
          })
          .where(eq(caseDocument.id, documentId));
        console.log(
          `[PDF Worker] Document ${documentId} has no content, marked as completed`
        );
        return;
      }

      // 5. Generate embeddings
      const texts = chunks.map((c) => c.content);
      console.log(
        `[PDF Worker] Generating embeddings for ${texts.length} chunks...`
      );
      const embeddings = await embedTexts(texts);

      // 6. Insert chunks with embeddings in batches
      const BATCH_SIZE = 100;
      for (let i = 0; i < chunks.length; i += BATCH_SIZE) {
        const batchChunks = chunks.slice(i, i + BATCH_SIZE);
        const batchEmbeddings = embeddings.slice(i, i + BATCH_SIZE);

        await db.insert(documentChunk).values(
          batchChunks.map((chunk, idx) => ({
            documentId,
            pageNumber: chunk.pageNumber,
            chunkIndex: chunk.chunkIndex,
            content: chunk.content,
            embedding: batchEmbeddings[idx],
            metadata: chunk.metadata,
          }))
        );
      }

      // 7. Update status to completed
      await db
        .update(caseDocument)
        .set({
          processingStatus: "completed",
          aiProcessedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(caseDocument.id, documentId));

      console.log(`[PDF Worker] Successfully processed document ${documentId}`);
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : "Unknown error";
      console.error(
        `[PDF Worker] Failed to process document ${documentId}:`,
        error
      );

      // Update status to failed
      await db
        .update(caseDocument)
        .set({
          processingStatus: "failed",
          processingError: errorMessage,
          updatedAt: new Date(),
        })
        .where(eq(caseDocument.id, documentId));

      // Re-throw to let pg-boss handle retries
      throw error;
    }
  }
);

/**
 * Court Ruling Embedding Worker
 */
const courtRulingWorker = new Worker<CourtRulingEmbeddingJobData>(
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

/**
 * Start all queue workers
 */
export async function startWorkers(): Promise<void> {
  console.log("[Queue] Starting workers...");

  await pdfWorker.work();
  await courtRulingWorker.work();

  console.log("[Queue] Workers started successfully. Waiting for jobs...");

  // Handle graceful shutdown
  const shutdown = async () => {
    console.log("\n[Queue] Shutting down...");
    await client.end();
    process.exit(0);
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}
