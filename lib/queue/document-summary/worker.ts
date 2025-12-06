import { generateText } from "ai";
import { eq } from "drizzle-orm";
import { Worker } from "pg-bosser";

import { caseDocument, documentChunk } from "@/features/documents/db";
import { chatModel } from "@/lib/ai/providers";
import { db } from "@/lib/db/drizzle";

import { caseSummaryQueue } from "../case-summary/queue";
import { type DocumentSummaryJobData, documentSummaryQueue } from "./queue";

const DOCUMENT_SUMMARY_PROMPT = `Jesteś asystentem prawnym specjalizującym się w sprawach administracyjnych.
Przeanalizuj poniższy dokument i wygeneruj zwięzłe streszczenie w języku polskim.

Streszczenie powinno zawierać:
1. Typ i cel dokumentu
2. Kluczowe informacje i fakty
3. Daty i terminy (jeśli występują)
4. Strony postępowania (jeśli wymienione)
5. Główne żądania lub ustalenia

Zachowaj profesjonalny ton i używaj terminologii prawniczej. Używaj formatowania Markdown.
Maksymalna długość streszczenia: 200 słów.`;

/**
 * Document Summary Worker
 * Generates AI summary for documents after PDF processing is complete
 */
export const documentSummaryWorker = new Worker<DocumentSummaryJobData>(
  documentSummaryQueue,
  async (job) => {
    const { documentId } = job.data;

    console.log(
      `[Document Summary Worker] Starting summary generation for document ${documentId}`
    );

    try {
      // 1. Fetch the document
      const [document] = await db
        .select()
        .from(caseDocument)
        .where(eq(caseDocument.id, documentId));

      if (!document) {
        throw new Error(`Document ${documentId} not found`);
      }

      // 2. Get document chunks for context
      const chunks = await db
        .select()
        .from(documentChunk)
        .where(eq(documentChunk.documentId, documentId))
        .orderBy(documentChunk.pageNumber, documentChunk.chunkIndex);

      if (chunks.length === 0) {
        console.log(
          `[Document Summary Worker] Document ${documentId} has no chunks, skipping summary`
        );
        return;
      }

      // 3. Combine chunks into document content (limit to avoid token limits)
      const maxChunks = 20; // Limit chunks to avoid exceeding context window
      const selectedChunks = chunks.slice(0, maxChunks);
      const documentContent = selectedChunks
        .map((chunk) => chunk.content)
        .join("\n\n");

      // 4. Generate summary using Vercel AI SDK
      console.log(
        `[Document Summary Worker] Generating summary for document ${documentId} from ${selectedChunks.length} chunks...`
      );

      const { text: summary } = await generateText({
        model: chatModel,
        system: DOCUMENT_SUMMARY_PROMPT,
        prompt: `Tytuł dokumentu: ${document.title}\n\nTreść dokumentu:\n${documentContent}`,
      });

      // 5. Update document with AI summary
      await db
        .update(caseDocument)
        .set({
          aiSummary: summary,
          aiProcessedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(caseDocument.id, documentId));

      console.log(
        `[Document Summary Worker] Successfully generated summary for document ${documentId}`
      );

      // 6. Queue case summary regeneration
      await caseSummaryQueue.send({
        caseId: document.caseId,
        trigger: "document_updated",
        documentId,
      });

      console.log(
        `[Document Summary Worker] Queued case summary regeneration for case ${document.caseId}`
      );
    } catch (error) {
      const _errorMessage =
        error instanceof Error ? error.message : "Unknown error";
      console.error(
        `[Document Summary Worker] Failed to generate summary for document ${documentId}:`,
        error
      );

      // Don't mark as failed - summary is a nice-to-have, not critical
      // Just log the error and continue
      throw error;
    }
  }
);
