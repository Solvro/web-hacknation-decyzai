import { tool } from "ai";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { administrativeCase } from "@/features/cases/db";
import { decision } from "@/features/decisions/db";
import { db } from "@/lib/db/drizzle";
import { caseSummaryQueue } from "@/lib/queue/case-summary/queue";

/**
 * Remove decision tool - removes a finalized decision to allow regeneration
 * This is called by the AI when user wants to change/regenerate a finalized decision
 * Requires caseId - only available in case context
 */
export function createRemoveDecisionTool(userId: string, caseId: string) {
  return tool({
    description:
      "Usuwa sfinalizowaną decyzję administracyjną, aby umożliwić wygenerowanie nowej. Używaj tego narzędzia TYLKO gdy użytkownik wyraźnie chce zmienić/poprawić/wygenerować nową wersję SFINALIZOWANEJ decyzji. Po usunięciu decyzji status sprawy zostanie zmieniony na 'do_rozstrzygniecia', co umożliwi utworzenie nowego draftu i finalizację nowej decyzji. NIE używaj tego narzędzia jeśli użytkownik chce tylko edytować DRAFT decyzji - do tego służy createDecision.",
    inputSchema: z.object({
      decisionId: z.string().describe("ID sfinalizowanej decyzji do usunięcia"),
      reason: z
        .string()
        .optional()
        .describe(
          "Opcjonalny powód usunięcia decyzji (dla celów logowania/audytu)"
        ),
    }),
    execute: async ({ decisionId, reason }) => {
      // Find the decision
      const existingDecision = await db
        .select()
        .from(decision)
        .where(eq(decision.id, decisionId))
        .limit(1);

      if (existingDecision.length === 0) {
        return {
          success: false,
          error:
            "Nie znaleziono decyzji o podanym ID. Upewnij się, że decyzja została wcześniej sfinalizowana.",
        };
      }

      const decisionToRemove = existingDecision[0];
      const decisionZnak = decisionToRemove.znak;
      const decisionCaseId = decisionToRemove.caseId;

      // Verify the decision belongs to the current case context
      if (decisionCaseId !== caseId) {
        return {
          success: false,
          error:
            "Ta decyzja nie należy do aktualnej sprawy. Nie można usunąć decyzji z innej sprawy.",
        };
      }

      // Delete the decision
      await db.delete(decision).where(eq(decision.id, decisionId));

      console.log(
        `[removeDecision] Decision ${decisionId} (${decisionZnak}) removed by user ${userId}. Reason: ${reason || "not specified"}`
      );

      // Update case status back to "do_rozstrzygniecia" (ready for decision)
      await db
        .update(administrativeCase)
        .set({
          status: "do_rozstrzygniecia",
          resolvedAt: null,
          updatedAt: new Date(),
        })
        .where(eq(administrativeCase.id, caseId));

      console.log(
        `[removeDecision] Case ${caseId} status changed to "do_rozstrzygniecia"`
      );

      // Trigger case summary regeneration
      await caseSummaryQueue.send({
        caseId,
        trigger: "case_updated",
      });

      return {
        success: true,
        removedDecisionId: decisionId,
        removedDecisionZnak: decisionZnak,
        caseStatusUpdated: true,
        message: `Decyzja ${decisionZnak} została usunięta. Status sprawy został zmieniony na "do rozstrzygnięcia". Możesz teraz wygenerować nowy draft decyzji używając narzędzia createDecision.`,
      };
    },
  });
}
