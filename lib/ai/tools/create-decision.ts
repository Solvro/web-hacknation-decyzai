import { tool, type UIMessageStreamWriter } from "ai";
import type { ArtifactKind } from "@/components/artifact";
import { saveDocument } from "@/lib/db/queries";
import type { ChatMessage } from "@/lib/types";
import { generateUUID } from "@/lib/utils";
import { type DecisionInput, DecisionSchema } from "./finalize-decision";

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
 * This tool creates a decision artifact that displays in the right panel
 */
export function createCreateDecisionTool(
  dataStream: UIMessageStreamWriter<ChatMessage>,
  userId: string
) {
  return tool({
    description:
      "Tworzy projekt decyzji administracyjnej i wyświetla go jako dokument DOCX w panelu po prawej stronie. ZAWSZE używaj tego narzędzia zamiast wypisywania treści decyzji jako tekstu. Decyzja wyświetli się w formacie dokumentu DOCX. Po zatwierdzeniu projektu przez użytkownika, użyj narzędzia finalizeDecision, aby zapisać i umożliwić pobranie.",
    inputSchema: DecisionSchema,
    execute: async (input: DecisionInput) => {
      const documentId = generateUUID();
      const title = `Decyzja ${input.znak}`;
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

      // Save to database
      await saveDocument({
        id: documentId,
        title,
        kind,
        content: preview,
        userId,
      });

      return {
        type: "decision" as const,
        documentId,
        title,
        message: `Utworzono projekt decyzji "${title}". Dokument jest widoczny w panelu po prawej stronie.`,
      };
    },
  });
}
