import { tool } from "ai";
import { z } from "zod";
import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { generateUUID } from "@/lib/utils";
import { db } from "@/lib/db/drizzle";
import { decision } from "@/features/decisions/db";
import { env } from "@/lib/env";
import {
  AlignmentType,
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  TextRun,
} from "docx";

// Schemat danych przekazywanych do toola
export const GenerateDecisionDocxSchema = z.object({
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
  dataOdwołania: z.string().describe("Data wniesienia odwołania przez stronę."),
  terminowoscOdwołania: z
    .string()
    .default("Odwołanie zostało wniesione w ustawowym terminie.")
    .describe("Zdanie o terminowości odwołania."),
  zadaniaStronyWOdwołaniu: z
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
  // Additional fields for database
  caseId: z.string().uuid().optional().describe("ID sprawy administracyjnej"),
});

/**
 * Input type for DOCX generation (excluding caseId)
 */
type DocxInput = {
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
  dataOdwołania: string;
  terminowoscOdwołania: string;
  zadaniaStronyWOdwołaniu: string;
  uzasadnieniePrawne: string;
  pouczenie: string;
  podpisImieNazwisko: string;
  podpisStanowisko: string;
};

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
async function generateAndUploadDecisionDocx(
  input: DocxInput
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
    dataOdwołania,
    terminowoscOdwołania,
    zadaniaStronyWOdwołaniu,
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
                `Strona w dniu ${dataOdwołania} złożyła odwołanie od powyższej decyzji. `
              ),
              new TextRun(terminowoscOdwołania),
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
                text: zadaniaStronyWOdwołaniu,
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

// TOOL – do podpięcia w mapie tools w AI SDK
export const generateDecisionDocx = tool({
  description: "Generuje decyzję Ministra w formacie DOCX według szablonu.",
  inputSchema: GenerateDecisionDocxSchema,
  execute: async (input) => {
    const { caseId, ...docxInput } = input;

    // Generate and upload document (no DB operations)
    const documentResult = await generateAndUploadDecisionDocx(docxInput);

    // Mock data for database fields that aren't provided
    const mockCaseId = caseId || "00000000-0000-0000-0000-000000000000"; // Use provided caseId or mock
    const mockLegalBasis = [
      {
        article: "138",
        act: "Kpa",
        description: input.podstawaPrawna,
      },
    ];
    const mockReasoning = input.uzasadnieniePrawne;
    const mockShortSummary = input.sentencja;

    // Save to database
    try {
      const [savedDecision] = await db
        .insert(decision)
        .values({
          caseId: mockCaseId,
          decisionNumber: input.znak,
          type: "decyzja_pozytywna", // Default type, could be parameterized
          status: "zaakceptowana", // Generated and accepted
          shortSummary: mockShortSummary,
          reasoning: mockReasoning,
          legalBasis: mockLegalBasis,
          issuedAt: new Date(input.dataDecyzji),
          aiDraftContent: `Generated decision document for case ${input.znak}`,
          aiGeneratedAt: new Date(),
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
        error: "Document generated and uploaded but failed to save to database",
      };
    }
  },
});
