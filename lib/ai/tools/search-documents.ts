import { tool } from "ai";
import { and, cosineDistance, desc, eq, gt, inArray, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { z } from "zod";

import { caseDocument, documentChunk } from "@/features/documents/db";
import { embedTexts } from "@/lib/embed";
import { env } from "@/lib/env";

const client = postgres(env.POSTGRES_URL);
const db = drizzle(client);

export const searchDocuments = tool({
  description:
    "Search through case documents using semantic search. Use this to find relevant information in uploaded PDF documents. Returns the most relevant text chunks from documents along with their context.",
  inputSchema: z.object({
    query: z
      .string()
      .describe("The search query to find relevant document content"),
    documentIds: z
      .array(z.string().uuid())
      .optional()
      .describe(
        "Optional list of specific document IDs to search within. If not provided, searches all documents."
      ),
    limit: z
      .number()
      .min(1)
      .max(20)
      .default(5)
      .describe("Maximum number of results to return (default: 5)"),
  }),
  execute: async ({ query, documentIds, limit = 5 }) => {
    try {
      // Generate embedding for the query
      const [queryEmbedding] = await embedTexts([query]);

      if (!queryEmbedding) {
        return {
          error: "Failed to generate embedding for query",
          results: [],
        };
      }

      // Build the similarity expression
      const similarity = sql<number>`1 - (${cosineDistance(documentChunk.embedding, queryEmbedding)})`;

      // Build where conditions
      const conditions = [gt(similarity, 0.3)];

      if (documentIds && documentIds.length > 0) {
        conditions.push(inArray(documentChunk.documentId, documentIds));
      }

      const results = await db
        .select({
          documentId: documentChunk.documentId,
          documentTitle: caseDocument.title,
          fileName: caseDocument.fileName,
          chunkContent: documentChunk.content,
          pageNumber: documentChunk.pageNumber,
          similarity,
        })
        .from(documentChunk)
        .innerJoin(caseDocument, eq(documentChunk.documentId, caseDocument.id))
        .where(and(...conditions))
        .orderBy(desc(similarity))
        .limit(limit);

      if (results.length === 0) {
        return {
          message: "No relevant content found for your query",
          results: [],
        };
      }

      return {
        message: `Found ${results.length} relevant passage(s)`,
        results: results.map((r) => ({
          documentId: r.documentId,
          documentTitle: r.documentTitle,
          fileName: r.fileName,
          content: r.chunkContent,
          pageNumber: r.pageNumber,
          relevanceScore: Math.round(r.similarity * 100) / 100,
        })),
      };
    } catch (error) {
      console.error("Document search failed:", error);
      return {
        error: "Failed to search documents",
        results: [],
      };
    }
  },
});
