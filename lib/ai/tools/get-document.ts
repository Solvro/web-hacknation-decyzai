import { tool } from "ai";
import { and, asc, eq, or } from "drizzle-orm";
import { z } from "zod";

import { administrativeCase } from "@/features/cases/db";
import { caseDocument, documentChunk } from "@/features/documents/db";
import { db } from "@/lib/db/drizzle";

/**
 * Factory function to create the getDocument tool with user context
 * User-scoped: only allows access to documents from cases belonging to the user
 */
export function createGetDocumentTool(userId: string) {
  return tool({
    description:
      "Pobierz pełną treść dokumentu po jego ID. Użyj tego, gdy potrzebujesz przeczytać pełny tekst konkretnego dokumentu, a nie szukać konkretnych informacji. Zwraca metadane dokumentu i całą treść tekstową uporządkowaną według stron.",
    inputSchema: z.object({
      documentId: z.string().uuid().describe("ID dokumentu do pobrania"),
    }),
    execute: async ({ documentId }) => {
      console.log(
        "[getDocument] Starting execution with documentId:",
        documentId
      );
      try {
        // Get document metadata with user access verification
        console.log(
          "[getDocument] Fetching document metadata from database..."
        );
        const [document] = await db
          .select({
            id: caseDocument.id,
            title: caseDocument.title,
            fileName: caseDocument.fileName,
            type: caseDocument.type,
            processingStatus: caseDocument.processingStatus,
            pageCount: caseDocument.pageCount,
            aiSummary: caseDocument.aiSummary,
            createdAt: caseDocument.createdAt,
          })
          .from(caseDocument)
          .innerJoin(
            administrativeCase,
            eq(caseDocument.caseId, administrativeCase.id)
          )
          .where(
            and(
              eq(caseDocument.id, documentId),
              or(
                eq(administrativeCase.assignedToId, userId),
                eq(administrativeCase.createdById, userId)
              )
            )
          );

        console.log(
          "[getDocument] Document query result:",
          document ? "found" : "not found"
        );

        if (!document) {
          return {
            error: `Nie znaleziono dokumentu o ID "${documentId}" lub brak dostępu`,
          };
        }

        // Check if document is still being processed
        console.log(
          "[getDocument] Document processingStatus:",
          document.processingStatus
        );
        if (document.processingStatus === "pending") {
          return {
            error:
              "Dokument jest nadal przetwarzany. Spróbuj ponownie później.",
            document: {
              id: document.id,
              title: document.title,
              fileName: document.fileName,
              processingStatus: document.processingStatus,
            },
          };
        }

        if (document.processingStatus === "failed") {
          return {
            error:
              "Przetwarzanie dokumentu nie powiodło się. Nie udało się wyodrębnić treści.",
            document: {
              id: document.id,
              title: document.title,
              fileName: document.fileName,
              processingStatus: document.processingStatus,
            },
          };
        }

        // Get all chunks for this document, ordered by page and chunk index
        console.log("[getDocument] Fetching document chunks...");
        const chunks = await db
          .select({
            pageNumber: documentChunk.pageNumber,
            chunkIndex: documentChunk.chunkIndex,
            content: documentChunk.content,
          })
          .from(documentChunk)
          .where(eq(documentChunk.documentId, documentId))
          .orderBy(
            asc(documentChunk.pageNumber),
            asc(documentChunk.chunkIndex)
          );

        console.log("[getDocument] Chunks retrieved:", chunks.length);

        if (chunks.length === 0) {
          return {
            error:
              "Nie znaleziono treści dla tego dokumentu. Może nadal być przetwarzany.",
            document: {
              id: document.id,
              title: document.title,
              fileName: document.fileName,
              processingStatus: document.processingStatus,
            },
          };
        }

        // Group chunks by page
        console.log("[getDocument] Grouping chunks by page...");
        const pageMap = new Map<number, string[]>();
        for (const chunk of chunks) {
          const pageChunks = pageMap.get(chunk.pageNumber) || [];
          pageChunks.push(chunk.content);
          pageMap.set(chunk.pageNumber, pageChunks);
        }

        // Combine chunks into pages
        console.log(
          "[getDocument] Combining chunks into pages, pageMap size:",
          pageMap.size
        );
        const pages = Array.from(pageMap.entries())
          .sort(([a], [b]) => a - b)
          .map(([pageNumber, pageChunks]) => ({
            pageNumber,
            content: pageChunks.join(" "),
          }));

        console.log(
          "[getDocument] Successfully processed document, total pages:",
          pages.length
        );

        return {
          document: {
            id: document.id,
            title: document.title,
            fileName: document.fileName,
            type: document.type,
            processingStatus: document.processingStatus,
            pageCount: document.pageCount || pages.length,
            aiSummary: document.aiSummary,
            createdAt: document.createdAt,
          },
          pages,
          totalPages: pages.length,
        };
      } catch (error) {
        console.error("[getDocument] Failed with error:", error);
        console.error(
          "[getDocument] Error stack:",
          error instanceof Error ? error.stack : "N/A"
        );
        return {
          error: "Nie udało się pobrać dokumentu",
        };
      }
    },
  });
}
