import { generateObject, generateText } from "ai";
import { eq } from "drizzle-orm";
import { Worker } from "pg-bosser";
import { z } from "zod";

import { administrativeCase } from "@/features/cases/db";
import { caseDocument } from "@/features/documents/db";
import { chatModel } from "@/lib/ai/providers";
import { db } from "@/lib/db/drizzle";
import { embedTexts } from "@/lib/embed";

import { type CaseSummaryJobData, caseSummaryQueue } from "./queue";

const CASE_SUMMARY_PROMPT = `Jesteś asystentem prawnym specjalizującym się w sprawach administracyjnych.
Na podstawie informacji o sprawie i powiązanych dokumentach wygeneruj zwięzłe streszczenie sprawy w języku polskim.

Streszczenie powinno zawierać:
1. Przedmiot sprawy i jej charakter
2. Aktualny stan sprawy
3. Kluczowe fakty wynikające z dokumentów
4. Strony postępowania
5. Ważne terminy i daty
6. Potencjalne ryzyka lub kwestie wymagające uwagi

Zachowaj profesjonalny ton i używaj terminologii prawniczej. Używaj formatowania Markdown.
Maksymalna długość streszczenia: 300 słów.`;

const CASE_TYPE_LABELS: Record<string, string> = {
  kategoryzacja_hotelu: "Kategoryzacja hotelu",
  zakaz_dzialalnosci: "Zakaz prowadzenia działalności",
  kwalifikacje_zawodowe: "Kwalifikacje zawodowe w turystyce",
  program_wsparcia: "Realizacja programów wsparcia",
  kontrola_podmiotu: "Kontrola podmiotów turystycznych",
  inne: "Inne sprawy",
};

const CASE_STATUS_LABELS: Record<string, string> = {
  nowa: "Nowo zarejestrowana",
  w_toku: "W trakcie rozpatrywania",
  oczekuje_na_dokumenty: "Oczekiwanie na dodatkowe dokumenty",
  do_rozstrzygniecia: "Gotowa do wydania decyzji",
  zakonczona: "Zakończona",
  zawieszona: "Zawieszona",
  umorzona: "Umorzona",
};

const CASE_PRIORITY_LABELS: Record<string, string> = {
  niski: "Niski",
  normalny: "Normalny",
  wysoki: "Wysoki",
  pilny: "Pilny",
};

const CASE_ANALYSIS_PROMPT = `Jesteś asystentem prawnym analizującym sprawy administracyjne.

Na podstawie streszczenia sprawy i dokumentów, przeanalizuj sprawę i zasugeruj:
1. Czy status sprawy powinien zostać zmieniony
2. Jaki powinien być termin załatwienia sprawy (deadline)
3. Oceń ryzyko sprawy w skali 0-100 (gdzie 0 = brak ryzyka, 100 = bardzo wysokie ryzyko)

## Wszystkie statusy w systemie:
- "nowa" - Nowo zarejestrowana sprawa
- "w_toku" - Sprawa w trakcie rozpatrywania
- "oczekuje_na_dokumenty" - Oczekiwanie na dodatkowe dokumenty
- "do_rozstrzygniecia" - Gotowa do wydania decyzji
- "zakonczona" - Sprawa zakończona (decyzja została wydana)
- "zawieszona" - Sprawa zawieszona (np. z powodu oczekiwania na rozstrzygnięcie innej sprawy)
- "umorzona" - Sprawa umorzona (postępowanie zostało zakończone bez rozstrzygnięcia merytorycznego)

## Zasady zmiany statusu:
- "nowa" -> "w_toku": gdy rozpoczęto prace nad sprawą (np. przesłano dokumenty, rozpoczęto analizę)
- "nowa"/"w_toku" -> "oczekuje_na_dokumenty": gdy brakuje wymaganych dokumentów lub informacji
- "w_toku" -> "do_rozstrzygniecia": gdy sprawa jest kompletna i gotowa do wydania decyzji
- "do_rozstrzygniecia" -> "zakonczona": gdy decyzja została wydana i sprawa jest zakończona
- -> "zawieszona": gdy postępowanie musi być czasowo wstrzymane
- -> "umorzona": gdy postępowanie zostało zakończone bez wydania decyzji merytorycznej

## Zasady ustalania deadline:
- NIE ZMIENIAJ automatycznie terminu załatwienia sprawy, chyba że nowe dokumenty wprost podają inny termin lub jasno wskazują na potrzebę zmiany (np. wniosek o przedłużenie, pilność sprawy)
- Jeśli nie ma nowych dokumentów lub dokumenty nie wspominają o terminie, zachowaj istniejący deadline lub zostaw nieokreślony
- Tylko jeśli dokumenty zawierają wyraźne informacje o terminie (np. "termin 14 dni", "przedłużyć do ..."), zaproponuj zmianę
- Standardowy termin załatwienia sprawy administracyjnej to 30 dni od daty wpływu, ale nie ustawiaj go automatycznie bez podstawy w dokumentach

## Zasady oceny ryzyka (0-100):
Oceń ryzyko na podstawie następujących czynników:

**Ryzyko wysokie (70-100):**
- Sprawa dotyczy zakazu prowadzenia działalności lub cofnięcia uprawnień
- Strona jest reprezentowana przez pełnomocnika profesjonalnego
- Istnieją rozbieżności w orzecznictwie sądowym
- Sprawa ma precedensowy charakter
- Duże znaczenie finansowe dla strony
- Ryzyko skargi do WSA/NSA
- Brak kompletnej dokumentacji przy zbliżającym się terminie
- Przekroczony termin załatwienia sprawy

**Ryzyko średnie (40-69):**
- Standardowa sprawa odwoławcza
- Wymaga interpretacji przepisów
- Częściowo niekompletna dokumentacja
- Średnie znaczenie dla strony

**Ryzyko niskie (0-39):**
- Sprawa rutynowa z jasnym stanem faktycznym
- Kompletna dokumentacja
- Jednoznaczna podstawa prawna
- Brak kontrowersji

Przeanalizuj sprawę i podaj rekomendacje.`;

const caseAnalysisSchema = z.object({
  shouldChangeStatus: z
    .boolean()
    .describe("Czy status powinien zostać zmieniony"),
  newStatus: z
    .string()
    .optional()
    .transform((val) => {
      if (!val || val === "") {
        return null;
      }
      const validStatuses = [
        "nowa",
        "w_toku",
        "oczekuje_na_dokumenty",
        "do_rozstrzygniecia",
        "zakonczona",
        "zawieszona",
        "umorzona",
      ];
      return validStatuses.includes(val) ? val : null;
    })
    .describe("Nowy sugerowany status (jeśli shouldChangeStatus=true)"),
  statusChangeReason: z
    .string()
    .optional()
    .describe("Uzasadnienie zmiany statusu"),
  shouldChangeDeadline: z
    .boolean()
    .describe("Czy deadline powinien zostać zmieniony/ustawiony"),
  newDeadline: z
    .string()
    .optional()
    .transform((val) => (val === "" ? null : val))
    .describe("Nowy sugerowany deadline w formacie YYYY-MM-DD"),
  deadlineChangeReason: z
    .string()
    .optional()
    .describe("Uzasadnienie zmiany deadline"),
  riskScore: z
    .number()
    .min(0)
    .max(100)
    .describe(
      "Ocena ryzyka sprawy w skali 0-100 (0=brak ryzyka, 100=bardzo wysokie)"
    ),
  riskAssessment: z
    .string()
    .describe(
      "Krótkie uzasadnienie oceny ryzyka (max 2-3 zdania) ze wskazaniem głównych czynników ryzyka"
    ),
});

/**
 * Case Summary Worker
 * Generates AI summary for cases based on case data and related documents
 */
export const caseSummaryWorker = new Worker<CaseSummaryJobData>(
  caseSummaryQueue,
  async (job) => {
    const { caseId, trigger, documentId } = job.data;

    console.log(
      `[Case Summary Worker] Starting summary generation for case ${caseId} (trigger: ${trigger}${documentId ? `, document: ${documentId}` : ""})`
    );

    try {
      // 1. Fetch the case
      const [caseRecord] = await db
        .select()
        .from(administrativeCase)
        .where(eq(administrativeCase.id, caseId));

      if (!caseRecord) {
        throw new Error(`Case ${caseId} not found`);
      }

      // 2. Fetch related documents with their summaries
      const documents = await db
        .select({
          id: caseDocument.id,
          title: caseDocument.title,
          type: caseDocument.type,
          aiSummary: caseDocument.aiSummary,
          documentDate: caseDocument.documentDate,
          receivedAt: caseDocument.receivedAt,
          createdAt: caseDocument.createdAt,
        })
        .from(caseDocument)
        .where(eq(caseDocument.caseId, caseId))
        .orderBy(caseDocument.createdAt);

      // 3. Build case context
      const caseContext = `
DANE SPRAWY:
- Sygnatura: ${caseRecord.caseNumber}
- Tytuł: ${caseRecord.title}
- Typ: ${CASE_TYPE_LABELS[caseRecord.type] || caseRecord.type}
- Status: ${CASE_STATUS_LABELS[caseRecord.status] || caseRecord.status}
- Priorytet: ${CASE_PRIORITY_LABELS[caseRecord.priority] || caseRecord.priority}
- Data wpływu: ${caseRecord.receivedAt?.toLocaleDateString("pl-PL") || "Brak danych"}
- Termin załatwienia: ${caseRecord.deadlineAt?.toLocaleDateString("pl-PL") || "Nie określono"}
${caseRecord.description ? `- Opis: ${caseRecord.description}` : ""}
      `.trim();

      // 4. Build documents context
      let documentsContext = "";
      if (documents.length > 0) {
        const documentsSummaries = documents
          .map((doc, index) => {
            const docSummary = doc.aiSummary || "Brak streszczenia";
            return `
${index + 1}. ${doc.title}
   - Typ: ${doc.type}
   - Data wpływu: ${doc.receivedAt?.toLocaleDateString("pl-PL") || doc.createdAt?.toLocaleDateString("pl-PL") || "Brak danych"}
   - Streszczenie: ${docSummary}
            `.trim();
          })
          .join("\n\n");

        documentsContext = `
DOKUMENTY W SPRAWIE (${documents.length}):
${documentsSummaries}
        `.trim();
      } else {
        documentsContext = "DOKUMENTY W SPRAWIE: Brak dokumentów";
      }

      // 5. Generate summary using Vercel AI SDK
      console.log(
        `[Case Summary Worker] Generating summary for case ${caseId} with ${documents.length} documents...`
      );

      const { text: summary } = await generateText({
        model: chatModel,
        system: CASE_SUMMARY_PROMPT,
        prompt: `${caseContext}\n\n${documentsContext}`,
      });

      // 6. Update case with AI summary
      await db
        .update(administrativeCase)
        .set({
          aiSummary: summary,
          aiSummaryUpdatedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(administrativeCase.id, caseId));

      // 7. Generate embedding for the summary
      console.log(
        `[Case Summary Worker] Generating embedding for case ${caseId} summary...`
      );

      const [embedding] = await embedTexts([summary]);

      // 8. Update case with embedding
      await db
        .update(administrativeCase)
        .set({
          embeddedAiSummary: embedding,
        })
        .where(eq(administrativeCase.id, caseId));

      console.log(
        `[Case Summary Worker] Successfully generated summary and embedding for case ${caseId}`
      );

      // 9. Analyze case for status and deadline changes
      console.log(
        `[Case Summary Worker] Analyzing case ${caseId} for status and deadline updates...`
      );

      const analysisContext = `
AKTUALNA DATA: ${new Date().toLocaleDateString("pl-PL")}

${caseContext}

STRESZCZENIE SPRAWY:
${summary}

${documentsContext}
      `.trim();

      const { object: analysis } = await generateObject({
        model: chatModel,
        schema: caseAnalysisSchema,
        system: CASE_ANALYSIS_PROMPT,
        prompt: analysisContext,
      });

      // 10. Apply status, deadline, and risk changes
      const updates: Record<string, unknown> = {};

      if (
        analysis.shouldChangeStatus &&
        analysis.newStatus &&
        analysis.newStatus !== caseRecord.status
      ) {
        updates.status = analysis.newStatus;
        console.log(
          `[Case Summary Worker] Changing status from "${caseRecord.status}" to "${analysis.newStatus}". Reason: ${analysis.statusChangeReason}`
        );
      }

      if (analysis.shouldChangeDeadline && analysis.newDeadline) {
        // Only change deadline if a new document was processed and it provides evidence
        if (documentId) {
          const newDeadlineDate = new Date(analysis.newDeadline);
          if (!Number.isNaN(newDeadlineDate.getTime())) {
            updates.deadlineAt = newDeadlineDate;
            console.log(
              `[Case Summary Worker] Setting deadline to ${analysis.newDeadline} based on new document ${documentId}. Reason: ${analysis.deadlineChangeReason}`
            );
          }
        } else {
          console.log(
            `[Case Summary Worker] Skipping deadline change for case ${caseId} - no new document processed`
          );
        }
      }

      // Always update risk score and assessment
      if (analysis.riskScore !== undefined) {
        updates.aiRiskScore = analysis.riskScore;
        updates.aiRiskAssessment = analysis.riskAssessment;
        const riskLevel =
          analysis.riskScore >= 70
            ? "WYSOKIE"
            : analysis.riskScore >= 40
              ? "ŚREDNIE"
              : "NISKIE";
        console.log(
          `[Case Summary Worker] Setting risk score to ${analysis.riskScore}/100 (${riskLevel}). Assessment: ${analysis.riskAssessment}`
        );
      }

      if (Object.keys(updates).length > 0) {
        updates.updatedAt = new Date();
        await db
          .update(administrativeCase)
          .set(updates)
          .where(eq(administrativeCase.id, caseId));
        console.log(
          `[Case Summary Worker] Applied updates to case ${caseId}:`,
          updates
        );
      } else {
        console.log(
          `[Case Summary Worker] No status, deadline, or risk changes needed for case ${caseId}`
        );
      }
    } catch (error) {
      const _errorMessage =
        error instanceof Error ? error.message : "Unknown error";
      console.error(
        `[Case Summary Worker] Failed to generate summary for case ${caseId}:`,
        error
      );

      // Re-throw to let pg-boss handle retries
      throw error;
    }
  }
);
