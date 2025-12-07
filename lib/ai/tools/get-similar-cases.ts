import { tool } from "ai";
import {
  and,
  cosineDistance,
  desc,
  eq,
  isNotNull,
  ne,
  or,
  sql,
} from "drizzle-orm";
import { z } from "zod";

import { administrativeCase } from "@/features/cases/db";
import { db } from "@/lib/db/drizzle";
import { embedTexts } from "@/lib/embed";

const SIMILARITY_THRESHOLD = 0.3;
const DEFAULT_LIMIT = 3;

const getSimilarCasesInputSchema = z.object({
  query: z
    .string()
    .describe(
      "Opis sprawy lub pytanie o podobne sprawy (np. 'kategoryzacja hotelu', 'zakaz działalności', 'kontrola podmiotu turystycznego')"
    ),
  excludeCaseId: z
    .string()
    .uuid()
    .optional()
    .describe(
      "Opcjonalne ID sprawy do wykluczenia z wyników (np. aktualna sprawa)"
    ),
  limit: z
    .number()
    .min(1)
    .max(10)
    .default(DEFAULT_LIMIT)
    .describe("Maksymalna liczba wyników (domyślnie: 3)"),
});

interface SimilarCase {
  id: string;
  caseNumber: string;
  title: string;
  type: string;
  status: string;
  priority: string;
  aiSummary: string | null;
  receivedAt: Date;
  deadlineAt: Date | null;
  relevanceScore: number;
}

/**
 * Factory function to create the getSimilarCases tool with user context
 * Znajduje najbardziej podobne sprawy na podstawie vector search po embeddingach AI summary
 * Only returns cases that belong to the specified user (assigned to or created by)
 */
export function createGetSimilarCasesTool(userId: string) {
  return tool({
    description:
      "Znajduje 3 najbardziej podobne sprawy administracyjne na podstawie opisu lub aktualnej sprawy. Używa vector search po embeddingach AI summary spraw. Przydatne do znalezienia precedensów lub podobnych przypadków.",
    inputSchema: getSimilarCasesInputSchema,
    execute: async ({ query, excludeCaseId, limit = DEFAULT_LIMIT }) => {
      try {
        console.log(
          `[getSimilarCases] Searching for similar cases with query: "${query}"${
            excludeCaseId ? `, excluding case: ${excludeCaseId}` : ""
          }`
        );

        // 1. Generate embedding for the query
        const [queryEmbedding] = await embedTexts([query]);

        if (!queryEmbedding) {
          return {
            error: "Nie udało się wygenerować embeddingu dla zapytania",
            results: [],
          };
        }

        // 2. Search for similar cases using cosine distance
        const similarityScore = sql<number>`1 - (${cosineDistance(
          administrativeCase.embeddedAiSummary,
          queryEmbedding
        )})`;

        // Build where conditions: must have embedding AND belong to the user
        const userScopeCondition = or(
          eq(administrativeCase.assignedToId, userId),
          eq(administrativeCase.createdById, userId)
        );

        let whereConditions = and(
          isNotNull(administrativeCase.embeddedAiSummary),
          userScopeCondition
        );

        // Add exclusion filter if provided
        if (excludeCaseId) {
          whereConditions = and(
            whereConditions,
            ne(administrativeCase.id, excludeCaseId)
          );
        }

        const results = await db
          .select({
            id: administrativeCase.id,
            caseNumber: administrativeCase.caseNumber,
            title: administrativeCase.title,
            type: administrativeCase.type,
            status: administrativeCase.status,
            priority: administrativeCase.priority,
            aiSummary: administrativeCase.aiSummary,
            receivedAt: administrativeCase.receivedAt,
            deadlineAt: administrativeCase.deadlineAt,
            relevanceScore: similarityScore,
          })
          .from(administrativeCase)
          .where(whereConditions)
          .orderBy(desc(similarityScore))
          .limit(limit + (excludeCaseId ? 1 : 0));

        // 3. Filter by similarity threshold and format results
        const similarCases: SimilarCase[] = results
          .filter((result) => result.relevanceScore >= SIMILARITY_THRESHOLD)
          .slice(0, limit)
          .map((result) => ({
            id: result.id,
            caseNumber: result.caseNumber,
            title: result.title,
            type: result.type,
            status: result.status,
            priority: result.priority,
            aiSummary: result.aiSummary,
            receivedAt: result.receivedAt,
            deadlineAt: result.deadlineAt,
            relevanceScore: Math.round(result.relevanceScore * 100) / 100,
          }));

        console.log(
          `[getSimilarCases] Found ${similarCases.length} similar cases`
        );

        if (similarCases.length === 0) {
          return {
            message:
              "Nie znaleziono podobnych spraw. To może być nowy typ sprawy lub nie ma jeszcze wystarczająco dużo spraw z wygenerowanymi streszczeniami.",
            results: [],
          };
        }

        return {
          message: `Znaleziono ${similarCases.length} podobnych spraw`,
          results: similarCases.map((case_) => ({
            id: case_.id,
            caseNumber: case_.caseNumber,
            title: case_.title,
            type: case_.type,
            status: case_.status,
            priority: case_.priority,
            summary: case_.aiSummary || "Brak streszczenia",
            receivedAt: case_.receivedAt.toLocaleDateString("pl-PL"),
            deadlineAt: case_.deadlineAt?.toLocaleDateString("pl-PL") || "Brak",
            relevanceScore: `${Math.round(case_.relevanceScore * 100)}%`,
          })),
        };
      } catch (error) {
        console.error("[getSimilarCases] Error:", error);
        return {
          error:
            error instanceof Error
              ? error.message
              : "Wystąpił błąd podczas wyszukiwania podobnych spraw",
          results: [],
        };
      }
    },
  });
}
