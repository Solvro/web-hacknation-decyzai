import { tool, type UIMessageStreamWriter } from "ai";
import { z } from "zod";
import type { ArtifactKind } from "@/components/artifact";
import { saveDocument } from "@/lib/db/queries";
import type { ChatMessage } from "@/lib/types";
import { generateUUID } from "@/lib/utils";

// Schemat danych decyzji administracyjnej
export const DecisionSchema = z.object({
  znak: z.string().describe("Znak sprawy, np. DTT.123.456.2025"),
  dataDecyzji: z.string().describe("Data decyzji, np. 2025-12-06"),
  ministerImieNazwisko: z.string().describe("Imię i nazwisko Ministra"),
  ministerStanowisko: z
    .string()
    .default("Minister Sportu i Turystyki")
    .describe("Nazwa organu wydającego decyzję."),
  strona: z
    .string()
    .describe("Oznaczenie strony, np. nazwa organizatora turystyki."),
  organPierwszejInstancji: z
    .string()
    .describe(
      "Organ, którego decyzję uchyla się, np. 'Marszałka Województwa Mazowieckiego'."
    ),
  dataDecyzjiPierwszejInstancji: z
    .string()
    .describe("Data decyzji organu I instancji."),
  znakDecyzjiPierwszejInstancji: z
    .string()
    .describe("Znak decyzji organu I instancji."),
  opisSprawyKrotki: z
    .string()
    .describe("Jednozdaniowy opis sprawy (w tytule wstępu do sentencji)."),
  podstawaPrawna: z
    .string()
    .describe("Podstawa prawna, np. 'art. 138 § 1 pkt 2 Kpa ...'."),
  sentencja: z
    .string()
    .describe(
      "Treść sentencji, np. 'uchyla się w całości decyzję ... i przekazuje sprawę do ponownego rozpatrzenia'."
    ),
  stanFaktyczny: z.string().describe("Opis stanu faktycznego – dłuższy tekst."),
  dataOdwolania: z.string().describe("Data wniesienia odwołania przez stronę."),
  terminowoscOdwolania: z
    .string()
    .default("Odwołanie zostało wniesione w ustawowym terminie.")
    .describe("Zdanie o terminowości odwołania."),
  zadaniaStronyWOdwolaniu: z
    .string()
    .describe("Czego strona żądała w odwołaniu – wnioski, zarzuty."),
  uzasadnieniePrawne: z
    .string()
    .describe(
      "Właściwe uzasadnienie – rozważania prawne i ocena materiału dowodowego."
    ),
  pouczenie: z
    .string()
    .describe(
      "Pouczenie o środkach zaskarżenia, np. skarga do WSA, termin, tryb."
    ),
  podpisImieNazwisko: z
    .string()
    .describe("Osoba podpisująca decyzję, np. 'Jan Kowalski'."),
  podpisStanowisko: z
    .string()
    .describe(
      "Stanowisko osoby podpisującej, np. 'Dyrektor Departamentu Turystyki'."
    ),
});

/**
 * Input type for decision generation
 */
export type DecisionInput = z.infer<typeof DecisionSchema>;

/**
 * Formats decision data into a readable text preview for the artifact
 */
export function formatDecisionPreview(input: DecisionInput): string {
  return `${input.ministerStanowisko.toUpperCase()}
${input.ministerImieNazwisko}

Znak: ${input.znak}
Warszawa, ${input.dataDecyzji}

Strona: ${input.strona}

DECYZJA

Na podstawie ${input.podstawaPrawna}, po rozpatrzeniu odwołania ${input.strona} od decyzji ${input.organPierwszejInstancji} z dnia ${input.dataDecyzjiPierwszejInstancji}, znak ${input.znakDecyzjiPierwszejInstancji}, w sprawie ${input.opisSprawyKrotki},

${input.sentencja.toUpperCase()}

Powyższa decyzja została wydana w następującym stanie faktycznym:
${input.stanFaktyczny}

Strona w dniu ${input.dataOdwolania} złożyła odwołanie od powyższej decyzji. ${input.terminowoscOdwolania}

W odwołaniu strona wniosła o ${input.zadaniaStronyWOdwolaniu}.

Uzasadniając wydaną decyzję, ${input.ministerStanowisko} ${input.ministerImieNazwisko} zważył, co następuje:
${input.uzasadnieniePrawne}

Z uwagi na powyższe orzeczono jak w sentencji.

Pouczenie:
${input.pouczenie}

z up. Ministra
${input.podpisImieNazwisko}
${input.podpisStanowisko}`;
}

/**
 * Factory function to create the createDecision tool with dataStream context
 * This tool creates a decision artifact that displays in the right panel.
 * It can be called multiple times to update the decision based on user feedback.
 */
export function createCreateDecisionTool(
  dataStream: UIMessageStreamWriter<ChatMessage>,
  userId: string
) {
  return tool({
    description:
      "Tworzy lub aktualizuje projekt decyzji administracyjnej i wyświetla go jako dokument w panelu po prawej stronie. ZAWSZE używaj tego narzędzia zamiast wypisywania treści decyzji jako tekstu. Możesz wywoływać to narzędzie wielokrotnie, aby wprowadzać poprawki użytkownika. Po każdej aktualizacji pytaj użytkownika czy chce coś jeszcze zmienić, czy może finalizować decyzję przyciskiem w panelu.",
    inputSchema: DecisionSchema,
    execute: async (input: DecisionInput) => {
      const documentId = generateUUID();
      const title = `Draft decyzji ${input.znak}`;
      const kind: ArtifactKind = "decision";
      const preview = formatDecisionPreview(input);

      // Emit artifact stream events to open the artifact panel
      dataStream.write({ type: "data-id", data: documentId });
      dataStream.write({ type: "data-title", data: title });
      dataStream.write({ type: "data-kind", data: kind });
      dataStream.write({ type: "data-clear", data: null });

      // Stream the content in chunks for visual effect
      const chunkSize = 100;
      for (let i = 0; i < preview.length; i += chunkSize) {
        const chunk = preview.slice(i, i + chunkSize);
        dataStream.write({ type: "data-textDelta", data: chunk });
      }

      dataStream.write({ type: "data-finish", data: null });

      // Save structured data as JSON in content field for easy retrieval during finalization
      // The preview text is stored separately and can be regenerated from the structured data
      const contentWithMetadata = JSON.stringify({
        _type: "decision_draft",
        _version: 1,
        data: input,
        preview,
      });

      await saveDocument({
        id: documentId,
        title,
        kind,
        content: contentWithMetadata,
        userId,
      });

      return {
        type: "decision" as const,
        documentId,
        title,
        message: `Utworzono projekt decyzji "${title}". Dokument jest widoczny w panelu po prawej stronie. Możesz poprosić o zmiany lub powiedzieć "finalizuj" gdy będziesz gotowy/a do zapisania decyzji.`,
      };
    },
  });
}
