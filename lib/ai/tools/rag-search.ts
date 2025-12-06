import { generateObject, tool } from "ai";
import {
  and,
  cosineDistance,
  desc,
  eq,
  gt,
  inArray,
  isNotNull,
  sql,
} from "drizzle-orm";
import { z } from "zod";

import { administrativeCase } from "@/features/cases/db";
import { courtRuling } from "@/features/court-rulings/db";
import { caseDocument, documentChunk } from "@/features/documents/db";
import { chatModel } from "@/lib/ai/providers";
import { db } from "@/lib/db/drizzle";
import { embedTexts } from "@/lib/embed";

// TODO: Remove this constant once proper case selection is implemented
const DEFAULT_CASE_NUMBER = "DEFAULT-UPLOAD-CASE";

// Constants for search configuration
const SIMILARITY_THRESHOLD = 0.3;
const RERANK_CANDIDATE_MULTIPLIER = 3;
const CONTENT_PREVIEW_LENGTH = 500;
const MAX_RESULTS_LIMIT = 20;
const DEFAULT_RESULTS_LIMIT = 5;
const SCORE_PRECISION = 100;

/**
 * Gets the default case ID for the current user
 */
async function getDefaultCaseId(): Promise<string | null> {
  const [existingCase] = await db
    .select({ id: administrativeCase.id })
    .from(administrativeCase)
    .where(eq(administrativeCase.caseNumber, DEFAULT_CASE_NUMBER));

  return existingCase?.id ?? null;
}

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
  relevanceScore: number;
}

type SearchResult = CaseDocumentResult | CourtRulingResult;

/**
 * Schema for LLM reranking response
 */
const rerankResultSchema = z.object({
  rankings: z.array(
    z.object({
      index: z.number().describe("The index of the result in the input array"),
      score: z
        .number()
        .min(0)
        .max(10)
        .describe(
          "Relevance score from 0 (not relevant) to 10 (highly relevant)"
        ),
      reason: z
        .string()
        .describe("Brief explanation of why this result is or is not relevant"),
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
      prompt: `You are a legal document relevance assessor. Given a search query and a list of documents, score each document's relevance to the query.

Search Query: "${query}"

Documents to evaluate:
${JSON.stringify(documentsForReranking, null, 2)}

For each document, provide:
1. Its index (from the input array)
2. A relevance score from 0-10 (10 being most relevant)
3. A brief reason for the score

Consider:
- How directly the document addresses the query
- Legal relevance and applicability
- Specificity of the match
- For court rulings: relevance of the verdict/decision to the query
- For case documents: relevance of the content to the query

Return rankings for ALL documents.`,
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
 * Unified RAG search tool that can search both case documents and court rulings
 */
export const ragSearch = tool({
  description: `Search through knowledge bases using semantic search with LLM reranking. Can search:
- Case documents: PDFs and documents uploaded to the current case/workspace
- Court rulings: Database of court decisions and verdicts from administrative courts

Use this to find relevant information for legal research, case analysis, or answering questions about administrative law.`,
  inputSchema: z.object({
    query: z.string().describe("The search query to find relevant content"),
    source: searchSourceSchema
      .default("all")
      .describe(
        "Where to search: 'case_documents' for uploaded PDFs, 'court_rulings' for court decisions, 'all' for both"
      ),
    caseId: z
      .string()
      .uuid()
      .optional()
      .describe(
        "Optional case ID to search within. If not provided, uses the default case."
      ),
    limit: z
      .number()
      .min(1)
      .max(MAX_RESULTS_LIMIT)
      .default(DEFAULT_RESULTS_LIMIT)
      .describe("Maximum number of results per source (default: 5)"),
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
          error: "Failed to generate embedding for query",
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
          candidateLimit
        );
        candidates.push(...caseDocResults);
      }

      // Search court rulings if requested
      if (source === "court_rulings" || source === "all") {
        const rulingResults = await searchCourtRulings(
          queryEmbedding,
          candidateLimit
        );
        candidates.push(...rulingResults);
      }

      if (candidates.length === 0) {
        return {
          message: "No relevant content found for your query",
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
        message: `Found ${finalResults.length} relevant result(s)`,
        results: finalResults,
      };
    } catch (error) {
      console.error("RAG search failed:", error);
      return {
        error: "Failed to perform search",
        results: [],
      };
    }
  },
});

/**
 * Search case documents using vector similarity
 */
async function searchCaseDocuments(
  queryEmbedding: number[],
  caseId: string | undefined,
  limit: number
): Promise<CaseDocumentResult[]> {
  // Build the similarity expression
  const similarity = sql<number>`1 - (${cosineDistance(documentChunk.embedding, queryEmbedding)})`;

  // Build where conditions
  const conditions = [gt(similarity, SIMILARITY_THRESHOLD)];

  // Filter by case if provided, otherwise use default case
  const resolvedCaseId = caseId ?? (await getDefaultCaseId());
  if (resolvedCaseId) {
    // Get document IDs for this case
    const caseDocuments = await db
      .select({ id: caseDocument.id })
      .from(caseDocument)
      .where(eq(caseDocument.caseId, resolvedCaseId));

    const documentIds = caseDocuments.map((d) => d.id);
    if (documentIds.length > 0) {
      conditions.push(inArray(documentChunk.documentId, documentIds));
    } else {
      // No documents in this case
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
    relevanceScore:
      Math.round(r.similarity * SCORE_PRECISION) / SCORE_PRECISION,
  }));
}
