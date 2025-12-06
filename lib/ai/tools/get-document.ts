import { tool } from "ai";
import { asc, eq } from "drizzle-orm";
import { z } from "zod";

import { caseDocument, documentChunk } from "@/features/documents/db";
import { db } from "@/lib/db/drizzle";

export const getDocument = tool({
  description:
    "Get the full content of a document by its ID. Use this when you need to read the complete text of a specific document rather than searching for specific information. Returns document metadata and all text content organized by page.",
  inputSchema: z.object({
    documentId: z
      .string()
      .uuid()
      .describe("The ID of the document to retrieve"),
  }),
  execute: async ({ documentId }) => {
    console.log(
      "[getDocument] Starting execution with documentId:",
      documentId
    );
    try {
      // Get document metadata
      console.log("[getDocument] Fetching document metadata from database...");
      const [document] = await db
        .select({
          id: caseDocument.id,
          title: caseDocument.title,
          fileName: caseDocument.fileName,
          type: caseDocument.type,
          status: caseDocument.status,
          processingStatus: caseDocument.processingStatus,
          pageCount: caseDocument.pageCount,
          aiSummary: caseDocument.aiSummary,
          createdAt: caseDocument.createdAt,
        })
        .from(caseDocument)
        .where(eq(caseDocument.id, documentId));

      console.log(
        "[getDocument] Document query result:",
        document ? "found" : "not found"
      );

      if (!document) {
        return {
          error: `Document with ID "${documentId}" not found`,
        };
      }

      // Check if document is still being processed
      console.log(
        "[getDocument] Document processingStatus:",
        document.processingStatus
      );
      if (document.processingStatus === "pending") {
        return {
          error: "Document is still being processed. Please try again later.",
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
            "Document processing failed. The content could not be extracted.",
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
        .orderBy(asc(documentChunk.pageNumber), asc(documentChunk.chunkIndex));

      console.log("[getDocument] Chunks retrieved:", chunks.length);

      if (chunks.length === 0) {
        return {
          error:
            "No content found for this document. It may still be processing.",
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
          status: document.status,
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
        error: "Failed to retrieve document",
      };
    }
  },
});
