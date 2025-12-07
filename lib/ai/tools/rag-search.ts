import { generateObject, tool } from "ai";
import {
  and,
  cosineDistance,
  desc,
  eq,
  gt,
  inArray,
  isNotNull,
  or,
  sql,
} from "drizzle-orm";
import { z } from "zod";

import { administrativeCase } from "@/features/cases/db";
import { courtRuling } from "@/features/court-rulings/db";
import { caseDocument, documentChunk } from "@/features/documents/db";
import { chatModel } from "@/lib/ai/providers";
import { db } from "@/lib/db/drizzle";
import { embedTexts } from "@/lib/embed";

// Constants for search configuration
const SIMILARITY_THRESHOLD = 0.3;
const RERANK_CANDIDATE_MULTIPLIER = 3;
const CONTENT_PREVIEW_LENGTH = 500;
const MAX_RESULTS_LIMIT = 20;
const DEFAULT_RESULTS_LIMIT = 5;
const SCORE_PRECISION = 100;

/**
 * Search source types
 */
const searchSourceSchema = z.enum(["case_documents", "court_rulings", "all"]);

/**
 * Result from case document search
 */
interface CaseDocumentResult {
  type: "case_document";
  documentId: string;
  documentTitle: string;
  fileName: string | null;
  content: string;
  pageNumber: number;
  relevanceScore: number;
}

/**
 * Result from court ruling search
 */
interface CourtRulingResult {
  type: "court_ruling";
  rulingId: string;
  signature: string;
  court: string | null;
  rulingDate: Date | null;
  verdict: string | null;
  sourceUrl: string | null;
  relevanceScore: number;
}

type SearchResult = CaseDocumentResult | CourtRulingResult;

/**
 * Schema for LLM reranking response
 */
const rerankResultSchema = z.object({
  rankings: z.array(
    z.object({
      index: z.number().describe("Indeks wyniku w tablicy wejściowej"),
      score: z
        .number()
        .min(0)
        .max(10)
        .describe("Wynik trafności od 0 (nietrafny) do 10 (bardzo trafny)"),
      reason: z
        .string()
        .describe(
          "Krótkie wyjaśnienie dlaczego ten wynik jest lub nie jest trafny"
        ),
    })
  ),
});

/**
 * Use LLM to rerank search results based on query relevance
 */
async function rerankWithLLM(
  query: string,
  results: SearchResult[]
): Promise<SearchResult[]> {
  if (results.length === 0) {
    return results;
  }

  // Prepare documents for reranking
  const documentsForReranking = results.map((result, index) => {
    if (result.type === "case_document") {
      return {
        index,
        type: "case_document",
        title: result.documentTitle,
        content: result.content.slice(0, CONTENT_PREVIEW_LENGTH), // Limit content length
      };
    }
    return {
      index,
      type: "court_ruling",
      signature: result.signature,
      court: result.court,
      verdict: result.verdict?.slice(0, CONTENT_PREVIEW_LENGTH) ?? "", // Limit content length
    };
  });

  try {
    const { object } = await generateObject({
      model: chatModel,
      schema: rerankResultSchema,
      prompt: `Jesteś oceniającym trafność dokumentów prawnych. Mając zapytanie wyszukiwania i listę dokumentów, oceń trafność każdego dokumentu względem zapytania.

Zapytanie wyszukiwania: "${query}"

Dokumenty do oceny:
${JSON.stringify(documentsForReranking, null, 2)}

Dla każdego dokumentu podaj:
1. Jego indeks (z tablicy wejściowej)
2. Wynik trafności od 0-10 (10 oznacza najbardziej trafny)
3. Krótkie uzasadnienie wyniku

Weź pod uwagę:
- Jak bezpośrednio dokument odpowiada na zapytanie
- Trafność prawną i możliwość zastosowania
- Szczegółowość dopasowania
- Dla orzeczeń sądowych: trafność wyroku/decyzji względem zapytania
- Dla dokumentów sprawy: trafność treści względem zapytania

Zwróć rankingi dla WSZYSTKICH dokumentów.`,
    });

    // Create a map of index to new score
    const scoreMap = new Map<number, number>();
    for (const ranking of object.rankings) {
      scoreMap.set(ranking.index, ranking.score / 10); // Normalize to 0-1
    }

    // Update relevance scores and sort by new scores
    const rerankedResults = results.map((result, index) => ({
      ...result,
      relevanceScore: scoreMap.get(index) ?? result.relevanceScore,
    }));

    rerankedResults.sort((a, b) => b.relevanceScore - a.relevanceScore);

    return rerankedResults;
  } catch (error) {
    console.error(
      "LLM reranking failed, falling back to vector scores:",
      error
    );
    // Fall back to original vector similarity scores
    return results;
  }
}

/**
 * Factory function to create the RAG search tool with user context
 * Unified RAG search tool that can search both case documents and court rulings
 * Case documents are user-scoped, court rulings are global
 */
export function createRagSearchTool(userId: string) {
  return tool({
    description: `Przeszukuj bazy wiedzy używając wyszukiwania semantycznego z rerankingiem LLM. Może przeszukiwać:
- Dokumenty sprawy: pliki PDF i dokumenty przesłane do bieżącej sprawy/przestrzeni roboczej
- Orzeczenia sądowe: baza orzeczeń i wyroków sądów administracyjnych

Użyj tego narzędzia do znajdowania istotnych informacji do badań prawnych, analizy spraw lub odpowiadania na pytania dotyczące prawa administracyjnego.`,
    inputSchema: z.object({
      query: z
        .string()
        .describe("Zapytanie wyszukiwania do znalezienia istotnej treści"),
      source: searchSourceSchema
        .default("all")
        .describe(
          "Gdzie szukać: 'case_documents' dla przesłanych PDF-ów, 'court_rulings' dla orzeczeń sądowych, 'all' dla obu"
        ),
      caseId: z
        .string()
        .uuid()
        .optional()
        .describe(
          "ID sprawy do przeszukania. Możesz użyć ID z wyników getSimilarCases aby przeszukać dokumenty podobnej sprawy. Jeśli nie podano, przeszukuje wszystkie dostępne dokumenty użytkownika."
        ),
      limit: z
        .number()
        .min(1)
        .max(MAX_RESULTS_LIMIT)
        .default(DEFAULT_RESULTS_LIMIT)
        .describe("Maksymalna liczba wyników na źródło (domyślnie: 5)"),
    }),
    execute: async ({
      query,
      source = "all",
      caseId,
      limit = DEFAULT_RESULTS_LIMIT,
    }) => {
      try {
        // Generate embedding for the query
        const [queryEmbedding] = await embedTexts([query]);

        if (!queryEmbedding) {
          return {
            error: "Nie udało się wygenerować embeddingu dla zapytania",
            results: [],
          };
        }

        // Fetch more candidates for reranking
        const candidateLimit = limit * RERANK_CANDIDATE_MULTIPLIER;
        const candidates: SearchResult[] = [];

        // Search case documents if requested
        if (source === "case_documents" || source === "all") {
          const caseDocResults = await searchCaseDocuments(
            queryEmbedding,
            caseId,
            candidateLimit,
            userId
          );
          candidates.push(...caseDocResults);
        }

        // Search court rulings if requested (global, not user-scoped)
        if (source === "court_rulings" || source === "all") {
          const rulingResults = await searchCourtRulings(
            queryEmbedding,
            candidateLimit
          );
          candidates.push(...rulingResults);
        }

        if (candidates.length === 0) {
          return {
            message: "Nie znaleziono istotnej treści dla tego zapytania",
            results: [],
          };
        }

        // Sort candidates by initial vector similarity
        candidates.sort((a, b) => b.relevanceScore - a.relevanceScore);

        // Take top candidates for reranking (limit total to avoid too long prompts)
        const candidatesForReranking = candidates.slice(
          0,
          Math.min(candidates.length, candidateLimit)
        );

        // Rerank using LLM
        const rerankedResults = await rerankWithLLM(
          query,
          candidatesForReranking
        );

        // Take the final top results after reranking
        const finalLimit = source === "all" ? limit * 2 : limit;
        const finalResults = rerankedResults.slice(0, finalLimit);

        return {
          message: `Znaleziono ${finalResults.length} trafny(ch) wynik(ów)`,
          results: finalResults,
        };
      } catch (error) {
        console.error("RAG search failed:", error);
        return {
          error: "Nie udało się wykonać wyszukiwania",
          results: [],
        };
      }
    },
  });
}

/**
 * Search case documents using vector similarity
 * User-scoped: only searches cases belonging to the user (assigned to or created by)
 */
async function searchCaseDocuments(
  queryEmbedding: number[],
  caseId: string | undefined,
  limit: number,
  userId: string
): Promise<CaseDocumentResult[]> {
  // Build the similarity expression
  const similarity = sql<number>`1 - (${cosineDistance(documentChunk.embedding, queryEmbedding)})`;

  // Build where conditions
  const conditions = [gt(similarity, SIMILARITY_THRESHOLD)];

  if (caseId) {
    // If specific caseId provided, verify user has access to it
    const [caseRecord] = await db
      .select({ id: administrativeCase.id })
      .from(administrativeCase)
      .where(
        and(
          eq(administrativeCase.id, caseId),
          or(
            eq(administrativeCase.assignedToId, userId),
            eq(administrativeCase.createdById, userId)
          )
        )
      );

    if (!caseRecord) {
      // User doesn't have access to this case - return empty results silently
      return [];
    }

    // Get document IDs for this specific case
    const caseDocuments = await db
      .select({ id: caseDocument.id })
      .from(caseDocument)
      .where(eq(caseDocument.caseId, caseId));

    const documentIds = caseDocuments.map((d) => d.id);
    if (documentIds.length > 0) {
      conditions.push(inArray(documentChunk.documentId, documentIds));
    } else {
      // No documents in this case
      return [];
    }
  } else {
    // No specific case - search all documents from user's cases
    const userCases = await db
      .select({ id: administrativeCase.id })
      .from(administrativeCase)
      .where(
        or(
          eq(administrativeCase.assignedToId, userId),
          eq(administrativeCase.createdById, userId)
        )
      );

    if (userCases.length === 0) {
      return [];
    }

    const userCaseIds = userCases.map((c) => c.id);

    // Get document IDs for all user's cases
    const userDocuments = await db
      .select({ id: caseDocument.id })
      .from(caseDocument)
      .where(inArray(caseDocument.caseId, userCaseIds));

    const documentIds = userDocuments.map((d) => d.id);
    if (documentIds.length > 0) {
      conditions.push(inArray(documentChunk.documentId, documentIds));
    } else {
      return [];
    }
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

  return results.map((r) => ({
    type: "case_document" as const,
    documentId: r.documentId,
    documentTitle: r.documentTitle,
    fileName: r.fileName,
    content: r.chunkContent,
    pageNumber: r.pageNumber,
    relevanceScore:
      Math.round(r.similarity * SCORE_PRECISION) / SCORE_PRECISION,
  }));
}

/**
 * Search court rulings using vector similarity
 */
async function searchCourtRulings(
  queryEmbedding: number[],
  limit: number
): Promise<CourtRulingResult[]> {
  // Build the similarity expression using embedding on the main table
  const similarity = sql<number>`1 - (${cosineDistance(courtRuling.embedding, queryEmbedding)})`;

  // Build where conditions - only include rulings that have embeddings
  const conditions = [
    gt(similarity, SIMILARITY_THRESHOLD),
    isNotNull(courtRuling.embedding),
  ];

  const results = await db
    .select({
      rulingId: courtRuling.id,
      signature: courtRuling.signature,
      court: courtRuling.court,
      rulingDate: courtRuling.rulingDate,
      verdict: courtRuling.verdict,
      sourceUrl: courtRuling.sourceUrl,
      similarity,
    })
    .from(courtRuling)
    .where(and(...conditions))
    .orderBy(desc(similarity))
    .limit(limit);

  return results.map((r) => ({
    type: "court_ruling" as const,
    rulingId: r.rulingId,
    signature: r.signature,
    court: r.court,
    rulingDate: r.rulingDate,
    verdict: r.verdict,
    sourceUrl: r.sourceUrl,
    relevanceScore:
      Math.round(r.similarity * SCORE_PRECISION) / SCORE_PRECISION,
  }));
}
