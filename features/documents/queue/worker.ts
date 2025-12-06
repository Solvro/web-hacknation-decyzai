import { eq } from "drizzle-orm";
import { Worker } from "pg-bosser";

import { caseDocument, documentChunk } from "@/features/documents/db";
import { chunkDocument } from "@/lib/chunk";
import { db } from "@/lib/db/drizzle";
import { embedTexts } from "@/lib/embed";
import { extractPdfFromUrl } from "@/lib/pdf";
import { extractPdfWithOcrFromUrl } from "@/lib/pdf/ocr";
import { documentSummaryQueue } from "@/lib/queue/document-summary/queue";
import { type PdfProcessingJobData, pdfProcessingQueue } from "./queue";

/**
 * PDF Processing Worker
 */
export const pdfWorker = new Worker<PdfProcessingJobData>(
  pdfProcessingQueue,
  async (job) => {
    const { documentId, fileUrl } = job.data;

    console.log(`[PDF Worker] Starting processing for document ${documentId}`);

    try {
      // 1. Update status to extracting
      await db
        .update(caseDocument)
        .set({
          processingStatus: "extracting",
          updatedAt: new Date(),
        })
        .where(eq(caseDocument.id, documentId));

      // 2. Fetch and parse PDF
      let { pages, pageCount } = await extractPdfFromUrl(fileUrl);

      console.log(
        `[PDF Worker] Extracted ${pages.length} pages from document ${documentId} (pageCount: ${pageCount})`
      );

      // 2b. If no text was extracted, use OCR (scanned PDF)
      // This triggers when:
      // - pages array is empty (no text could be extracted)
      // - OR pages exist but all have empty text content
      const hasTextContent = pages.some((p) => p.text.trim().length > 0);
      if (!hasTextContent) {
        console.log(
          `[PDF Worker] No text content found in document ${documentId}, attempting OCR...`
        );

        // Update status to indicate OCR processing
        await db
          .update(caseDocument)
          .set({
            processingStatus: "extracting",
            processingError: "Przetwarzanie OCR - dokument jest skanem",
            updatedAt: new Date(),
          })
          .where(eq(caseDocument.id, documentId));

        const ocrResult = await extractPdfWithOcrFromUrl(fileUrl);
        pages = ocrResult.pages;
        pageCount = ocrResult.pageCount;

        console.log(
          `[PDF Worker] OCR extracted ${pages.length} pages with text from document ${documentId}`
        );

        // Clear the processing error after successful OCR
        await db
          .update(caseDocument)
          .set({
            processingError: null,
            updatedAt: new Date(),
          })
          .where(eq(caseDocument.id, documentId));
      }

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
        // No content to embed - queue summary generation anyway (will skip)
        await documentSummaryQueue.send({
          documentId,
        });
        console.log(
          `[PDF Worker] Document ${documentId} has no content, queued for summary check`
        );
        return;
      }

      // 5. Update status to embedding
      await db
        .update(caseDocument)
        .set({
          processingStatus: "embedding",
          updatedAt: new Date(),
        })
        .where(eq(caseDocument.id, documentId));

      // 6. Generate embeddings
      const texts = chunks.map((c) => c.content);
      console.log(
        `[PDF Worker] Generating embeddings for ${texts.length} chunks...`
      );
      const embeddings = await embedTexts(texts);

      // 7. Insert chunks with embeddings in batches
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

      console.log(`[PDF Worker] Successfully processed document ${documentId}`);

      // 8. Queue document summary generation (will set status to classifying/summarizing/completed)
      await documentSummaryQueue.send({
        documentId,
      });

      console.log(
        `[PDF Worker] Queued summary generation for document ${documentId}`
      );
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
