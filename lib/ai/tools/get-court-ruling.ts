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
    "Pobierz pełne szczegóły orzeczenia sądowego po jego ID. Użyj tego, gdy potrzebujesz przeczytać pełny wyrok, treść rozstrzygnięcia lub metadane konkretnego orzeczenia. Zwraca wszystkie dostępne informacje, w tym sędziów, daty i pełną treść.",
  inputSchema: z.object({
    rulingId: z.string().uuid().describe("ID orzeczenia sądowego do pobrania"),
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
          error: `Nie znaleziono orzeczenia sądowego o ID "${rulingId}"`,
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
        error: "Nie udało się pobrać orzeczenia sądowego",
      };
    }
  },
});
