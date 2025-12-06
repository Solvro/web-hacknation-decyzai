import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import { Worker } from "pg-bosser";
import postgres from "postgres";
import { caseDocument, documentChunk } from "@/features/documents/db";
import { chunkDocument } from "@/lib/chunk";
import { embedTexts } from "@/lib/embed";
import { env } from "@/lib/env";
import { extractPdfFromUrl } from "@/lib/pdf";
import { type PdfProcessingJobData, pdfProcessingQueue } from "./boss";

// Create db connection for workers (can't use server-only queries.ts)
const client = postgres(env.POSTGRES_URL);
const db = drizzle(client);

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
 * Start all queue workers
 */
export async function startWorkers(): Promise<void> {
  console.log("[Queue] Starting workers...");

  await pdfWorker.work();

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
