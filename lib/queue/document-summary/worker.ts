import { generateObject, generateText } from "ai";
import { eq } from "drizzle-orm";
import { Worker } from "pg-bosser";
import { z } from "zod";

import { caseDocument, documentChunk } from "@/features/documents/db";
import { DOCUMENT_TYPE_LABELS } from "@/features/documents/labels";
import { chatModel } from "@/lib/ai/providers";
import { db } from "@/lib/db/drizzle";

import { caseSummaryQueue } from "../case-summary/queue";
import { type DocumentSummaryJobData, documentSummaryQueue } from "./queue";

const DOCUMENT_TYPE_VALUES = Object.keys(DOCUMENT_TYPE_LABELS) as [
  string,
  ...string[],
];

const documentTypeSchema = z.object({
  type: z
    .enum(DOCUMENT_TYPE_VALUES)
    .describe("Typ dokumentu administracyjnego"),
  confidence: z
    .number()
    .min(0)
    .max(1)
    .describe("Poziom pewności klasyfikacji (0-1)"),
  reasoning: z.string().describe("Krótkie uzasadnienie wyboru typu dokumentu"),
});

const DOCUMENT_TYPE_DESCRIPTIONS = `
- wniosek: Wniosek strony o wszczęcie postępowania, wydanie decyzji, zaświadczenia itp.
- pismo_procesowe: Pisma procesowe stron, odpowiedzi na wezwania, wyjaśnienia
- dowod: Materiały dowodowe, załączniki, dokumentacja techniczna
- protokol: Protokoły z oględzin, przesłuchań, rozpraw, czynności urzędowych
- opinia: Opinie biegłych, ekspertów, rzeczoznawców
- decyzja_projekt: Projekt decyzji administracyjnej do zatwierdzenia
- decyzja_finalna: Ostateczna decyzja administracyjna
- odwolanie: Odwołanie od decyzji, zażalenie
- postanowienie: Postanowienia procesowe (o zawieszeniu, umorzeniu itp.)
- wezwanie: Wezwania do uzupełnienia braków, stawiennictwa, złożenia wyjaśnień
- zawiadomienie: Zawiadomienia o wszczęciu postępowania, terminach, czynnościach
- przedluzka: Decyzja lub postanowienie o przedłużeniu terminu załatwienia sprawy
- inne: Dokumenty nieprzypisane do powyższych kategorii
`;

const DOCUMENT_LABELING_PROMPT = `Jesteś asystentem prawnym specjalizującym się w klasyfikacji dokumentów administracyjnych.
Na podstawie treści dokumentu określ jego typ. Dostępne typy dokumentów (UWAGA: używaj dokładnie tych wartości, w liczbie pojedynczej):
${DOCUMENT_TYPE_DESCRIPTIONS}

WAŻNE: Zwróć typ DOKŁADNIE tak jak podano (np. "opinia", NIE "opinie"). 
Przeanalizuj dokument i określ najbardziej odpowiedni typ. Jeśli dokument nie pasuje do żadnej kategorii, użyj "inne".`;

const DOCUMENT_SUMMARY_PROMPT = `Jesteś asystentem prawnym specjalizującym się w sprawach administracyjnych.
Przeanalizuj poniższy dokument i wygeneruj zwięzłe streszczenie w języku polskim.

Streszczenie powinno zawierać:
1. Typ i cel dokumentu
2. Kluczowe informacje i fakty
3. Daty i terminy (jeśli występują)
4. Strony postępowania (jeśli wymienione)
5. Główne żądania lub ustalenia

Zachowaj profesjonalny ton i używaj terminologii prawniczej. Używaj formatowania Markdown.
Maksymalna długość streszczenia: 200 słów.`;

/**
 * Document Summary Worker
 * Generates AI summary for documents after PDF processing is complete
 */
export const documentSummaryWorker = new Worker<DocumentSummaryJobData>(
  documentSummaryQueue,
  async (job) => {
    const { documentId } = job.data;

    console.log(
      `[Document Summary Worker] Starting summary generation for document ${documentId}`
    );

    try {
      // 1. Fetch the document
      const [document] = await db
        .select()
        .from(caseDocument)
        .where(eq(caseDocument.id, documentId));

      if (!document) {
        throw new Error(`Document ${documentId} not found`);
      }

      // 2. Get document chunks for context
      const chunks = await db
        .select()
        .from(documentChunk)
        .where(eq(documentChunk.documentId, documentId))
        .orderBy(documentChunk.pageNumber, documentChunk.chunkIndex);

      if (chunks.length === 0) {
        console.log(
          `[Document Summary Worker] Document ${documentId} has no chunks, marking as completed`
        );
        await db
          .update(caseDocument)
          .set({
            processingStatus: "completed",
            aiProcessedAt: new Date(),
            updatedAt: new Date(),
          })
          .where(eq(caseDocument.id, documentId));
        return;
      }

      // 3. Combine chunks into document content (limit to avoid token limits)
      const maxChunks = 20; // Limit chunks to avoid exceeding context window
      const selectedChunks = chunks.slice(0, maxChunks);
      const documentContent = selectedChunks
        .map((chunk) => chunk.content)
        .join("\n\n");

      // 4. Update status to classifying
      await db
        .update(caseDocument)
        .set({
          processingStatus: "classifying",
          updatedAt: new Date(),
        })
        .where(eq(caseDocument.id, documentId));

      // 5. Classify document type using AI
      console.log(
        `[Document Summary Worker] Classifying document type for ${documentId}...`
      );

      const { object: classification } = await generateObject({
        model: chatModel,
        schema: documentTypeSchema,
        system: DOCUMENT_LABELING_PROMPT,
        prompt: `Tytuł dokumentu: ${document.title}\n\nTreść dokumentu:\n${documentContent}`,
      });

      console.log(
        `[Document Summary Worker] Document ${documentId} classified as "${classification.type}" with confidence ${classification.confidence}: ${classification.reasoning}`
      );

      // 6. Update status to summarizing
      await db
        .update(caseDocument)
        .set({
          processingStatus: "summarizing",
          type: classification.type as (typeof caseDocument.type.enumValues)[number],
          updatedAt: new Date(),
        })
        .where(eq(caseDocument.id, documentId));

      // 7. Generate summary using Vercel AI SDK
      console.log(
        `[Document Summary Worker] Generating summary for document ${documentId} from ${selectedChunks.length} chunks...`
      );

      const { text: summary } = await generateText({
        model: chatModel,
        system: DOCUMENT_SUMMARY_PROMPT,
        prompt: `Tytuł dokumentu: ${document.title}\n\nTreść dokumentu:\n${documentContent}`,
      });

      // 8. Update document with AI summary and mark as completed
      await db
        .update(caseDocument)
        .set({
          processingStatus: "completed",
          aiSummary: summary,
          aiProcessedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(caseDocument.id, documentId));

      console.log(
        `[Document Summary Worker] Successfully generated summary for document ${documentId}`
      );

      // 9. Queue case summary regeneration
      await caseSummaryQueue.send({
        caseId: document.caseId,
        trigger: "document_updated",
        documentId,
      });

      console.log(
        `[Document Summary Worker] Queued case summary regeneration for case ${document.caseId}`
      );
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : "Unknown error";
      console.error(
        `[Document Summary Worker] Failed to generate summary for document ${documentId}:`,
        error
      );

      // Mark document as failed
      await db
        .update(caseDocument)
        .set({
          processingStatus: "failed",
          processingError: errorMessage,
          updatedAt: new Date(),
        })
        .where(eq(caseDocument.id, documentId));

      throw error;
    }
  }
);
