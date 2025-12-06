import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { tool } from "ai";
import {
  AlignmentType,
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  TextRun,
} from "docx";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { decision } from "@/features/decisions/db";
import { db } from "@/lib/db/drizzle";
import { chat } from "@/lib/db/schema";
import { env } from "@/lib/env";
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
 * Return type for document generation
 */
type DocumentResult = {
  fileName: string;
  base64: string;
  s3Url: string;
  s3Key: string;
};

/**
 * Generate and upload a DOCX decision document to S3 storage
 */
export async function generateDecisionDocx(
  input: DecisionInput
): Promise<DocumentResult> {
  const {
    znak,
    dataDecyzji,
    ministerImieNazwisko,
    ministerStanowisko,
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
  } = input;

  const s3Client = new S3Client({
    endpoint: env.S3_ENDPOINT,
    region: env.S3_REGION,
    credentials: {
      accessKeyId: env.S3_ACCESS_KEY,
      secretAccessKey: env.S3_SECRET_KEY,
    },
    forcePathStyle: true, // Required for MinIO
  });

  const doc = new Document({
    sections: [
      {
        properties: {},
        children: [
          // 1. Nagłówek – Minister
          new Paragraph({
            alignment: AlignmentType.CENTER,
            children: [
              new TextRun({
                text: ministerStanowisko.toUpperCase(),
                bold: true,
              }),
            ],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            children: [
              new TextRun({
                text: ministerImieNazwisko,
              }),
            ],
          }),
          new Paragraph({ text: "" }),
          // 2. Znak i data (prawa strona)
          new Paragraph({
            alignment: AlignmentType.RIGHT,
            children: [
              new TextRun(`Znak: ${znak}`),
              new TextRun({ text: "\n" }),
              new TextRun(`Warszawa, ${dataDecyzji}`),
            ],
          }),
          new Paragraph({ text: "" }),
          // 3. Strona
          new Paragraph({
            children: [
              new TextRun({
                text: "Strona:",
                bold: true,
              }),
              new TextRun({ text: ` ${strona}` }),
            ],
          }),
          new Paragraph({ text: "" }),
          // 4. Tytuł: DECYZJA
          new Paragraph({
            text: "DECYZJA",
            heading: HeadingLevel.HEADING_1,
            alignment: AlignmentType.CENTER,
          }),
          new Paragraph({ text: "" }),
          // 5. Podstawa prawna + wstęp
          new Paragraph({
            alignment: AlignmentType.JUSTIFIED,
            children: [
              new TextRun({
                text: "Na podstawie ",
              }),
              new TextRun({
                text: podstawaPrawna,
                italics: true,
              }),
              new TextRun({
                text:
                  `, po rozpatrzeniu odwołania ${strona} od decyzji ` +
                  `${organPierwszejInstancji} z dnia ${dataDecyzjiPierwszejInstancji}, ` +
                  `znak ${znakDecyzjiPierwszejInstancji}, w sprawie ${opisSprawyKrotki},`,
              }),
            ],
          }),
          new Paragraph({ text: "" }),
          // 6. Sentencja – „UCHYLAM DECYZJĘ W CAŁOŚCI"
          new Paragraph({
            alignment: AlignmentType.CENTER,
            children: [
              new TextRun({
                text: sentencja.toUpperCase(),
                bold: true,
              }),
            ],
          }),
          new Paragraph({ text: "" }),
          // 8. Stan faktyczny – wstęp
          new Paragraph({
            alignment: AlignmentType.JUSTIFIED,
            children: [
              new TextRun({
                text: "Powyższa decyzja została wydana w następującym stanie faktycznym:",
                bold: true,
              }),
            ],
          }),
          new Paragraph({
            alignment: AlignmentType.JUSTIFIED,
            children: [new TextRun(stanFaktyczny)],
          }),
          new Paragraph({ text: "" }),
          // 10. Odwołanie – wniesienie i terminowość
          new Paragraph({
            alignment: AlignmentType.JUSTIFIED,
            children: [
              new TextRun(
                `Strona w dniu ${dataOdwolania} złożyła odwołanie od powyższej decyzji. `
              ),
              new TextRun(terminowoscOdwolania),
            ],
          }),
          new Paragraph({ text: "" }),
          // 11. Wnioski strony
          new Paragraph({
            alignment: AlignmentType.JUSTIFIED,
            children: [
              new TextRun({
                text: "W odwołaniu strona wniosła o ",
              }),
              new TextRun({
                text: zadaniaStronyWOdwolaniu,
                italics: true,
              }),
              new TextRun("."),
            ],
          }),
          new Paragraph({ text: "" }),
          // 12. Uzasadnienie – „zważył, co następuje"
          new Paragraph({
            alignment: AlignmentType.JUSTIFIED,
            children: [
              new TextRun({
                text: `Uzasadniając wydaną decyzję, ${ministerStanowisko} ${ministerImieNazwisko} zważył, co następuje:`,
                bold: true,
              }),
            ],
          }),
          new Paragraph({
            alignment: AlignmentType.JUSTIFIED,
            children: [new TextRun(uzasadnieniePrawne)],
          }),
          new Paragraph({ text: "" }),
          // 13. Konkluzja
          new Paragraph({
            alignment: AlignmentType.JUSTIFIED,
            children: [
              new TextRun({
                text: "Z uwagi na powyższe orzeczono jak w sentencji.",
              }),
            ],
          }),
          new Paragraph({ text: "" }),
          // 14. Pouczenie
          new Paragraph({
            alignment: AlignmentType.LEFT,
            children: [
              new TextRun({
                text: "Pouczenie:",
                bold: true,
              }),
            ],
          }),
          new Paragraph({
            alignment: AlignmentType.JUSTIFIED,
            children: [new TextRun(pouczenie)],
          }),
          new Paragraph({ text: "" }),
          new Paragraph({ text: "" }),
          // 15. Podpis (z up. Ministra)
          new Paragraph({
            alignment: AlignmentType.RIGHT,
            children: [
              new TextRun({
                text: "z up. Ministra",
              }),
            ],
          }),
          new Paragraph({
            alignment: AlignmentType.RIGHT,
            children: [
              new TextRun({
                text: podpisImieNazwisko,
                bold: true,
              }),
              new TextRun({ text: "\n" }),
              new TextRun(podpisStanowisko),
            ],
          }),
        ],
      },
    ],
  });

  // Generate buffer
  const buffer = await Packer.toBuffer(doc);
  const base64 = buffer.toString("base64");
  const fileName = `decyzja-${znak}.docx`;

  // Upload to S3
  const s3Key = `decisions/${generateUUID()}-${fileName}`;

  try {
    await s3Client.send(
      new PutObjectCommand({
        Bucket: env.S3_BUCKET,
        Key: s3Key,
        Body: buffer,
        ContentType:
          "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      })
    );
  } catch (error) {
    console.error("Failed to upload to S3:", error);
    throw new Error("Failed to upload decision document to storage");
  }

  return {
    fileName,
    base64,
    s3Url: `${env.S3_PUBLIC_URL}/${env.S3_BUCKET}/${s3Key}`,
    s3Key,
  };
}

/**
 * Factory function to create finalizeDecision tool with chatId context
 * This tool saves the decision to database and uploads to S3 for download
 */
export function createFinalizeDecisionTool(chatId: string) {
  return tool({
    description:
      "Finalizuje i zapisuje decyzję administracyjną. Generuje plik DOCX, zapisuje go w systemie i umożliwia pobranie. Używaj tego narzędzia PO zatwierdzeniu projektu decyzji przez użytkownika. Wymaga powiązania czatu ze sprawą administracyjną.",
    inputSchema: DecisionSchema,
    execute: async (input) => {
      // Get caseId from chat
      const [chatRecord] = await db
        .select({ caseId: chat.caseId })
        .from(chat)
        .where(eq(chat.id, chatId));

      if (!chatRecord?.caseId) {
        return {
          error:
            "Nie można wygenerować decyzji - czat nie jest powiązany ze sprawą administracyjną. Proszę najpierw wybrać sprawę.",
        };
      }

      const caseId = chatRecord.caseId;

      // Generate and upload document
      const documentResult = await generateDecisionDocx(input);

      // Save to database
      try {
        const [savedDecision] = await db
          .insert(decision)
          .values({
            caseId,
            znak: input.znak,
            dataDecyzji: input.dataDecyzji,
            ministerImieNazwisko: input.ministerImieNazwisko,
            ministerStanowisko: input.ministerStanowisko,
            strona: input.strona,
            organPierwszejInstancji: input.organPierwszejInstancji,
            dataDecyzjiPierwszejInstancji: input.dataDecyzjiPierwszejInstancji,
            znakDecyzjiPierwszejInstancji: input.znakDecyzjiPierwszejInstancji,
            opisSprawyKrotki: input.opisSprawyKrotki,
            podstawaPrawna: input.podstawaPrawna,
            sentencja: input.sentencja,
            stanFaktyczny: input.stanFaktyczny,
            dataOdwolania: input.dataOdwolania,
            terminowoscOdwolania: input.terminowoscOdwolania,
            zadaniaStronyWOdwolaniu: input.zadaniaStronyWOdwolaniu,
            uzasadnieniePrawne: input.uzasadnieniePrawne,
            pouczenie: input.pouczenie,
            podpisImieNazwisko: input.podpisImieNazwisko,
            podpisStanowisko: input.podpisStanowisko,
            s3Key: documentResult.s3Key,
            s3Url: documentResult.s3Url,
            fileName: documentResult.fileName,
          })
          .returning();

        if (!savedDecision) {
          throw new Error("Failed to save decision to database");
        }

        return {
          fileName: documentResult.fileName,
          contentType:
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
          base64: documentResult.base64,
          s3Url: documentResult.s3Url,
          decisionId: savedDecision.id,
        };
      } catch (error) {
        console.error("Failed to save decision to database:", error);
        // Return the document even if DB save fails
        return {
          fileName: documentResult.fileName,
          contentType:
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
          base64: documentResult.base64,
          s3Url: documentResult.s3Url,
          error:
            "Document generated and uploaded but failed to save to database",
        };
      }
    },
  });
}
