import { tool } from "ai";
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
 * Creates a decision artifact tool that displays a DOCX preview in the artifact panel
 * Uses the same schema as finalizeDecision for consistency
 */
export const createDecision = tool({
  description:
    "Tworzy projekt decyzji administracyjnej i wyświetla go jako dokument DOCX w panelu po prawej stronie. ZAWSZE używaj tego narzędzia zamiast wypisywania treści decyzji jako tekstu. Decyzja wyświetli się w formacie dokumentu DOCX. Po zatwierdzeniu projektu przez użytkownika, użyj narzędzia finalizeDecision, aby zapisać i umożliwić pobranie.",
  inputSchema: DecisionSchema,
  execute: (input: DecisionInput) => {
    const preview = formatDecisionPreview(input);

    return {
      type: "decision" as const,
      title: `Decyzja ${input.znak}`,
      content: preview,
      decisionData: input,
    };
  },
});
