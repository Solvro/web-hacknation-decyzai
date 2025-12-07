import { tool } from "ai";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { administrativeCase } from "@/features/cases/db";
import { decision } from "@/features/decisions/db";
import { db } from "@/lib/db/drizzle";
import { getDocumentById } from "@/lib/db/queries";
import { caseSummaryQueue } from "@/lib/queue/case-summary/queue";
import type { DecisionInput } from "./create-decision";

/**
 * Parse document content - handles JSON format from createDecision
 */
function parseDocumentContent(content: string): DecisionInput | null {
  try {
    const parsed = JSON.parse(content);
    if (parsed._type === "decision_draft" && parsed.data) {
      return parsed.data as DecisionInput;
    }
    return null;
  } catch {
    // Not JSON
    return null;
  }
}

/**
 * Finalize decision tool - saves the decision to the database
 * This is called by the AI when user confirms they want to finalize the decision
 * Requires caseId - only available in case context
 */
export function createFinalizeDecisionTool(userId: string, caseId: string) {
  return tool({
    description:
      "Finalizuje decyzję administracyjną - zapisuje ją do bazy danych jako oficjalną decyzję. Używaj tego narzędzia TYLKO gdy użytkownik wyraźnie potwierdzi, że chce sfinalizować decyzję (np. 'tak, finalizuj', 'zapisz decyzję', 'zatwierdź'). Po finalizacji decyzja zostaje zapisana i nie można jej już edytować. WAŻNE: Przed finalizacją upewnij się, że strona miała możliwość wypowiedzenia się co do zebranych dowodów (art. 10 KPA).",
    inputSchema: z.object({
      documentId: z
        .string()
        .describe(
          "ID dokumentu decyzji do finalizacji (z poprzedniego wywołania createDecision)"
        ),
      confirmationMessage: z
        .string()
        .optional()
        .describe("Opcjonalna wiadomość potwierdzająca finalizację"),
      art10KpaConfirmed: z
        .boolean()
        .optional()
        .describe(
          "Potwierdzenie, że strona miała możliwość wypowiedzenia się co do zebranych dowodów zgodnie z art. 10 KPA. Jeśli nie potwierdzono, narzędzie zwróci ostrzeżenie."
        ),
    }),
    execute: async ({ documentId, art10KpaConfirmed }) => {
      // Art. 10 KPA compliance check
      if (!art10KpaConfirmed) {
        return {
          success: false,
          warning: true,
          error:
            "OSTRZEŻENIE: Zgodnie z art. 10 § 1 KPA, organy administracji publicznej obowiązane są zapewnić stronom czynny udział w każdym stadium postępowania, a przed wydaniem decyzji umożliwić im wypowiedzenie się co do zebranych dowodów i materiałów oraz zgłoszonych żądań. Czy strona miała taką możliwość? Potwierdź, ustawiając art10KpaConfirmed na true.",
          suggestion:
            "Zapytaj użytkownika, czy strona postępowania została poinformowana o możliwości zapoznania się z aktami sprawy i złożenia dodatkowych wyjaśnień przed wydaniem decyzji.",
        };
      }

      // Get the document content
      const doc = await getDocumentById({ id: documentId });

      if (!doc) {
        return {
          success: false,
          error: "Nie znaleziono dokumentu decyzji",
        };
      }

      if (doc.userId !== userId) {
        return {
          success: false,
          error: "Brak uprawnień do finalizacji tej decyzji",
        };
      }

      if (!doc.content) {
        return {
          success: false,
          error: "Dokument nie ma treści",
        };
      }

      // Check if decision already exists for this document
      const existingDecision = await db
        .select()
        .from(decision)
        .where(eq(decision.id, documentId))
        .limit(1);

      if (existingDecision.length > 0) {
        return {
          success: false,
          error: "Ta decyzja została już sfinalizowana",
          decisionId: existingDecision[0].id,
        };
      }

      // Parse the decision content from JSON
      const decisionData = parseDocumentContent(doc.content);

      if (!decisionData) {
        return {
          success: false,
          error:
            "Nie można odczytać danych decyzji. Dokument może być w nieobsługiwanym formacie. Proszę wygenerować nowy draft decyzji.",
        };
      }

      // Save to the decision table
      const [savedDecision] = await db
        .insert(decision)
        .values({
          id: documentId,
          caseId,
          znak: decisionData.znak,
          dataDecyzji: decisionData.dataDecyzji,
          ministerImieNazwisko: decisionData.ministerImieNazwisko,
          ministerStanowisko: decisionData.ministerStanowisko.toLowerCase(),
          strona: decisionData.strona,
          organPierwszejInstancji: decisionData.organPierwszejInstancji,
          dataDecyzjiPierwszejInstancji:
            decisionData.dataDecyzjiPierwszejInstancji,
          znakDecyzjiPierwszejInstancji:
            decisionData.znakDecyzjiPierwszejInstancji,
          opisSprawyKrotki: decisionData.opisSprawyKrotki,
          podstawaPrawna: decisionData.podstawaPrawna,
          sentencja: decisionData.sentencja,
          stanFaktyczny: decisionData.stanFaktyczny,
          dataOdwolania: decisionData.dataOdwolania,
          terminowoscOdwolania: decisionData.terminowoscOdwolania,
          zadaniaStronyWOdwolaniu: decisionData.zadaniaStronyWOdwolaniu,
          uzasadnieniePrawne: decisionData.uzasadnieniePrawne,
          pouczenie: decisionData.pouczenie,
          podpisImieNazwisko: decisionData.podpisImieNazwisko,
          podpisStanowisko: decisionData.podpisStanowisko,
        })
        .returning();

      // Update case status to "zakonczona" (completed) after finalizing decision
      await db
        .update(administrativeCase)
        .set({
          status: "zakonczona",
          resolvedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(administrativeCase.id, caseId));

      console.log(
        `[finalizeDecision] Case ${caseId} status changed to "zakonczona"`
      );

      // Trigger case summary regeneration
      await caseSummaryQueue.send({
        caseId,
        trigger: "case_updated",
      });

      return {
        success: true,
        decisionId: savedDecision.id,
        znak: savedDecision.znak,
        dataDecyzji: savedDecision.dataDecyzji,
        caseCompleted: true,
        message: `Decyzja ${savedDecision.znak} została sfinalizowana i zapisana w systemie. Sprawa została zakończona.`,
      };
    },
  });
}
