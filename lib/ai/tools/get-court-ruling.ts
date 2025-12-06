import { tool } from "ai";
import { eq } from "drizzle-orm";
import { z } from "zod";

import { courtRuling } from "@/features/court-rulings/db";
import { db } from "@/lib/db/drizzle";

/**
 * Tool to retrieve full court ruling details by ID
 */
export const getCourtRuling = tool({
  description:
    "Get the full details of a court ruling by its ID. Use this when you need to read the complete verdict, result content, or metadata of a specific court ruling. Returns all available information including judges, dates, and full text content.",
  inputSchema: z.object({
    rulingId: z
      .string()
      .uuid()
      .describe("The ID of the court ruling to retrieve"),
  }),
  execute: async ({ rulingId }) => {
    try {
      const [ruling] = await db
        .select({
          id: courtRuling.id,
          signature: courtRuling.signature,
          type: courtRuling.type,
          rulingDate: courtRuling.rulingDate,
          status: courtRuling.status,
          filingDate: courtRuling.filingDate,
          court: courtRuling.court,
          judges: courtRuling.judges,
          symbolDescription: courtRuling.symbolDescription,
          appealedBody: courtRuling.appealedBody,
          resultContent: courtRuling.resultContent,
          verdict: courtRuling.verdict,
          sourceUrl: courtRuling.sourceUrl,
          createdAt: courtRuling.createdAt,
        })
        .from(courtRuling)
        .where(eq(courtRuling.id, rulingId));

      if (!ruling) {
        return {
          error: `Court ruling with ID "${rulingId}" not found`,
        };
      }

      return {
        ruling: {
          id: ruling.id,
          signature: ruling.signature,
          type: ruling.type,
          rulingDate: ruling.rulingDate,
          status: ruling.status,
          filingDate: ruling.filingDate,
          court: ruling.court,
          judges: ruling.judges,
          symbolDescription: ruling.symbolDescription,
          appealedBody: ruling.appealedBody,
          resultContent: ruling.resultContent,
          verdict: ruling.verdict,
          sourceUrl: ruling.sourceUrl,
          createdAt: ruling.createdAt,
        },
      };
    } catch (error) {
      console.error("[getCourtRuling] Failed with error:", error);
      return {
        error: "Failed to retrieve court ruling",
      };
    }
  },
});
