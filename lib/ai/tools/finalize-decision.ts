import { tool } from "ai";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { administrativeCase } from "@/features/cases/db";
import { decision } from "@/features/decisions/db";
import { db } from "@/lib/db/drizzle";
import { getDocumentById } from "@/lib/db/queries";
import { caseSummaryQueue } from "@/lib/queue/case-summary/queue";

// Top-level regex patterns for parsing decision content
const PODSTAWA_PRAWNA_REGEX = /Na podstawie (.+?), po rozpatrzeniu/;
const ORGAN_REGEX = /od decyzji (.+?) z dnia/;
const DATA_DECYZJI_REGEX = /z dnia (.+?), znak/;
const ZNAK_DECYZJI_REGEX = /znak (.+?), w sprawie/;
const OPIS_SPRAWY_REGEX = /w sprawie (.+?),$/;
const DATA_ODWOLANIA_REGEX = /Strona w dniu (.+?) złożyła/;
const TERMINOWOSC_REGEX = /odwołanie od powyższej decyzji\. (.+)$/;
const ZADANIA_REGEX = /W odwołaniu strona wniosła o (.+)/;
const TRAILING_DOT_REGEX = /\.$/;

/**
 * Parse decision preview text back into structured data
 */
function parseDecisionPreview(content: string): {
  znak: string;
  dataDecyzji: string;
  ministerImieNazwisko: string;
  ministerStanowisko: string;
  strona: string;
  organPierwszejInstancji: string;
  dataDecyzjiPierwszejInstancji: string;
  znakDecyzjiPierwszejInstancji: string;
  opisSprawyKrotki: string;
  podstawaPrawna: string;
  sentencja: string;
  stanFaktyczny: string;
  dataOdwolania: string;
  terminowoscOdwolania: string;
  zadaniaStronyWOdwolaniu: string;
  uzasadnieniePrawne: string;
  pouczenie: string;
  podpisImieNazwisko: string;
  podpisStanowisko: string;
} {
  const lines = content.split("\n");

  // Parse first two lines - minister info
  const ministerStanowisko = lines[0]?.trim() ?? "";
  const ministerImieNazwisko = lines[1]?.trim() ?? "";

  // Find znak and date
  const znakLine = lines.find((l) => l.trim().startsWith("Znak:"));
  const znak = znakLine?.replace("Znak:", "").trim() ?? "";

  const dataLine = lines.find((l) => l.trim().startsWith("Warszawa,"));
  const dataDecyzji = dataLine?.replace("Warszawa,", "").trim() ?? "";

  // Find strona
  const stronaLine = lines.find((l) => l.trim().startsWith("Strona:"));
  const strona = stronaLine?.replace("Strona:", "").trim() ?? "";

  // Find "Na podstawie" paragraph for legal basis parsing
  const naPodstawieIdx = lines.findIndex((l) =>
    l.trim().startsWith("Na podstawie")
  );
  const naPodstawieLine = lines[naPodstawieIdx] ?? "";

  // Extract podstawaPrawna - between "Na podstawie" and ", po rozpatrzeniu"
  const podstawaPrawnaMatch = naPodstawieLine.match(PODSTAWA_PRAWNA_REGEX);
  const podstawaPrawna = podstawaPrawnaMatch?.[1] ?? "";

  // Extract organ pierwszej instancji
  const organMatch = naPodstawieLine.match(ORGAN_REGEX);
  const organPierwszejInstancji = organMatch?.[1] ?? "";

  // Extract data decyzji pierwszej instancji
  const dataDecyzjiMatch = naPodstawieLine.match(DATA_DECYZJI_REGEX);
  const dataDecyzjiPierwszejInstancji = dataDecyzjiMatch?.[1] ?? "";

  // Extract znak decyzji pierwszej instancji
  const znakDecyzjiMatch = naPodstawieLine.match(ZNAK_DECYZJI_REGEX);
  const znakDecyzjiPierwszejInstancji = znakDecyzjiMatch?.[1] ?? "";

  // Extract opis sprawy
  const opisMatch = naPodstawieLine.match(OPIS_SPRAWY_REGEX);
  const opisSprawyKrotki = opisMatch?.[1] ?? "";

  // Find sentencja (uppercase line after "Na podstawie" paragraph)
  const sentencjaIdx = naPodstawieIdx + 2;
  const sentencja = lines[sentencjaIdx]?.trim().toLowerCase() ?? "";

  // Find stan faktyczny section
  const stanFaktycznyIdx = lines.findIndex((l) =>
    l.includes("Powyższa decyzja została wydana w następującym stanie")
  );
  const stanFaktyczny = lines[stanFaktycznyIdx + 1]?.trim() ?? "";

  // Find odwolanie info
  const odwolanieIdx = lines.findIndex((l) =>
    l.trim().startsWith("Strona w dniu")
  );
  const odwolanieLine = lines[odwolanieIdx] ?? "";
  const dataOdwolaniaMatch = odwolanieLine.match(DATA_ODWOLANIA_REGEX);
  const dataOdwolania = dataOdwolaniaMatch?.[1] ?? "";

  const terminowoscMatch = odwolanieLine.match(TERMINOWOSC_REGEX);
  const terminowoscOdwolania = terminowoscMatch?.[1] ?? "";

  // Find zadania strony
  const zadaniaIdx = lines.findIndex((l) =>
    l.trim().startsWith("W odwołaniu strona wniosła o")
  );
  const zadaniaLine = lines[zadaniaIdx] ?? "";
  const zadaniaMatch = zadaniaLine.match(ZADANIA_REGEX);
  const zadaniaStronyWOdwolaniu =
    zadaniaMatch?.[1]?.replace(TRAILING_DOT_REGEX, "") ?? "";

  // Find uzasadnienie section
  const uzasadnienieIdx = lines.findIndex((l) =>
    l.includes("zważył, co następuje:")
  );
  const uzasadnieniePrawne = lines[uzasadnienieIdx + 1]?.trim() ?? "";

  // Find pouczenie section
  const pouczenieIdx = lines.findIndex((l) => l.trim() === "Pouczenie:");
  const pouczenie = lines[pouczenieIdx + 1]?.trim() ?? "";

  // Find signature (last lines)
  const zUpIdx = lines.findIndex((l) => l.trim() === "z up. Ministra");
  const podpisImieNazwisko = lines[zUpIdx + 1]?.trim() ?? "";
  const podpisStanowisko = lines[zUpIdx + 2]?.trim() ?? "";

  return {
    znak,
    dataDecyzji,
    ministerImieNazwisko,
    ministerStanowisko: ministerStanowisko.toLowerCase(),
    strona,
    organPierwszejInstancji,
    dataDecyzjiPierwszejInstancji,
    znakDecyzjiPierwszejInstancji,
    opisSprawyKrotki,
    podstawaPrawna,
    sentencja,
    stanFaktyczny,
    dataOdwolania,
    terminowoscOdwolania,
    zadaniaStronyWOdwolaniu,
    uzasadnieniePrawne,
    pouczenie,
    podpisImieNazwisko,
    podpisStanowisko,
  };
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

      // Parse the decision content
      const parsed = parseDecisionPreview(doc.content);

      // Save to the decision table
      const [savedDecision] = await db
        .insert(decision)
        .values({
          id: documentId, // Use same ID as document for easy reference
          caseId,
          znak: parsed.znak,
          dataDecyzji: parsed.dataDecyzji,
          ministerImieNazwisko: parsed.ministerImieNazwisko,
          ministerStanowisko: parsed.ministerStanowisko,
          strona: parsed.strona,
          organPierwszejInstancji: parsed.organPierwszejInstancji,
          dataDecyzjiPierwszejInstancji: parsed.dataDecyzjiPierwszejInstancji,
          znakDecyzjiPierwszejInstancji: parsed.znakDecyzjiPierwszejInstancji,
          opisSprawyKrotki: parsed.opisSprawyKrotki,
          podstawaPrawna: parsed.podstawaPrawna,
          sentencja: parsed.sentencja,
          stanFaktyczny: parsed.stanFaktyczny,
          dataOdwolania: parsed.dataOdwolania,
          terminowoscOdwolania: parsed.terminowoscOdwolania,
          zadaniaStronyWOdwolaniu: parsed.zadaniaStronyWOdwolaniu,
          uzasadnieniePrawne: parsed.uzasadnieniePrawne,
          pouczenie: parsed.pouczenie,
          podpisImieNazwisko: parsed.podpisImieNazwisko,
          podpisStanowisko: parsed.podpisStanowisko,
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
