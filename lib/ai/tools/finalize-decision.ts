import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { tool } from "ai";
import {
  AlignmentType,
  convertInchesToTwip,
  Document,
  Footer,
  Header,
  Packer,
  PageNumber,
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

  // Font settings for consistent styling
  const FONT_FAMILY = "Times New Roman";
  const FONT_SIZE_NORMAL = 24; // 12pt in half-points
  const FONT_SIZE_TITLE = 28; // 14pt in half-points
  const FONT_SIZE_HEADER = 22; // 11pt in half-points
  const LINE_SPACING = 276; // 1.15 line spacing (240 = single)

  // Helper to create a styled paragraph
  const createParagraph = (
    text: string | TextRun[],
    options: {
      alignment?: (typeof AlignmentType)[keyof typeof AlignmentType];
      bold?: boolean;
      italic?: boolean;
      size?: number;
      spacingAfter?: number;
      spacingBefore?: number;
    } = {}
  ) => {
    const {
      alignment = AlignmentType.LEFT,
      bold = false,
      italic = false,
      size = FONT_SIZE_NORMAL,
      spacingAfter = 120,
      spacingBefore = 0,
    } = options;

    const children = Array.isArray(text)
      ? text
      : [
          new TextRun({
            text,
            bold,
            italics: italic,
            size,
            font: FONT_FAMILY,
          }),
        ];

    return new Paragraph({
      alignment,
      spacing: {
        after: spacingAfter,
        before: spacingBefore,
        line: LINE_SPACING,
      },
      children,
    });
  };

  // Helper for empty line
  const emptyLine = () =>
    new Paragraph({
      spacing: { after: 120 },
      children: [],
    });

  const doc = new Document({
    styles: {
      default: {
        document: {
          run: {
            font: FONT_FAMILY,
            size: FONT_SIZE_NORMAL,
          },
          paragraph: {
            spacing: {
              line: LINE_SPACING,
            },
          },
        },
      },
    },
    sections: [
      {
        properties: {
          page: {
            margin: {
              top: convertInchesToTwip(1),
              bottom: convertInchesToTwip(1),
              left: convertInchesToTwip(1.25),
              right: convertInchesToTwip(1),
            },
          },
        },
        headers: {
          default: new Header({
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [
                  new TextRun({
                    text: znak,
                    size: FONT_SIZE_HEADER,
                    font: FONT_FAMILY,
                    color: "666666",
                  }),
                ],
              }),
            ],
          }),
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [
                  new TextRun({
                    children: [
                      "Strona ",
                      PageNumber.CURRENT,
                      " z ",
                      PageNumber.TOTAL_PAGES,
                    ],
                    size: FONT_SIZE_HEADER,
                    font: FONT_FAMILY,
                    color: "666666",
                  }),
                ],
              }),
            ],
          }),
        },
        children: [
          // 1. Minister header (centered, bold, uppercase)
          createParagraph(ministerStanowisko.toUpperCase(), {
            alignment: AlignmentType.CENTER,
            bold: true,
            size: FONT_SIZE_NORMAL,
            spacingAfter: 0,
          }),

          // 2. Minister name (centered)
          createParagraph(ministerImieNazwisko, {
            alignment: AlignmentType.CENTER,
            spacingAfter: 240,
          }),

          // 3. Sign and date (right-aligned)
          createParagraph(`Znak: ${znak}`, {
            alignment: AlignmentType.RIGHT,
            spacingAfter: 0,
          }),
          createParagraph(`Warszawa, ${dataDecyzji}`, {
            alignment: AlignmentType.RIGHT,
            spacingAfter: 240,
          }),

          // 4. Party
          createParagraph(
            [
              new TextRun({
                text: "Strona: ",
                bold: true,
                size: FONT_SIZE_NORMAL,
                font: FONT_FAMILY,
              }),
              new TextRun({
                text: strona,
                size: FONT_SIZE_NORMAL,
                font: FONT_FAMILY,
              }),
            ],
            { spacingAfter: 360 }
          ),

          // 5. Title: DECYZJA (large, centered, bold)
          createParagraph("DECYZJA", {
            alignment: AlignmentType.CENTER,
            bold: true,
            size: FONT_SIZE_TITLE,
            spacingBefore: 240,
            spacingAfter: 360,
          }),

          // 6. Legal basis introduction
          createParagraph(
            [
              new TextRun({
                text: "Na podstawie ",
                size: FONT_SIZE_NORMAL,
                font: FONT_FAMILY,
              }),
              new TextRun({
                text: podstawaPrawna,
                italics: true,
                size: FONT_SIZE_NORMAL,
                font: FONT_FAMILY,
              }),
              new TextRun({
                text: `, po rozpatrzeniu odwołania ${strona} od decyzji ${organPierwszejInstancji} z dnia ${dataDecyzjiPierwszejInstancji}, znak ${znakDecyzjiPierwszejInstancji}, w sprawie ${opisSprawyKrotki},`,
                size: FONT_SIZE_NORMAL,
                font: FONT_FAMILY,
              }),
            ],
            { alignment: AlignmentType.JUSTIFIED, spacingAfter: 360 }
          ),

          // 7. Sentence (centered, bold, uppercase)
          createParagraph(sentencja.toUpperCase(), {
            alignment: AlignmentType.CENTER,
            bold: true,
            spacingBefore: 120,
            spacingAfter: 360,
          }),

          // 8. Factual state header
          createParagraph(
            "Powyższa decyzja została wydana w następującym stanie faktycznym:",
            {
              alignment: AlignmentType.JUSTIFIED,
              bold: true,
              spacingAfter: 120,
            }
          ),

          // 9. Factual state content
          createParagraph(stanFaktyczny, {
            alignment: AlignmentType.JUSTIFIED,
            spacingAfter: 240,
          }),

          // 10. Appeal information
          createParagraph(
            [
              new TextRun({
                text: `Strona w dniu ${dataOdwolania} złożyła odwołanie od powyższej decyzji. `,
                size: FONT_SIZE_NORMAL,
                font: FONT_FAMILY,
              }),
              new TextRun({
                text: terminowoscOdwolania,
                size: FONT_SIZE_NORMAL,
                font: FONT_FAMILY,
              }),
            ],
            { alignment: AlignmentType.JUSTIFIED, spacingAfter: 240 }
          ),

          // 11. Party's requests
          createParagraph(
            [
              new TextRun({
                text: "W odwołaniu strona wniosła o ",
                size: FONT_SIZE_NORMAL,
                font: FONT_FAMILY,
              }),
              new TextRun({
                text: zadaniaStronyWOdwolaniu,
                italics: true,
                size: FONT_SIZE_NORMAL,
                font: FONT_FAMILY,
              }),
              new TextRun({
                text: ".",
                size: FONT_SIZE_NORMAL,
                font: FONT_FAMILY,
              }),
            ],
            { alignment: AlignmentType.JUSTIFIED, spacingAfter: 240 }
          ),

          // 12. Legal reasoning header
          createParagraph(
            `Uzasadniając wydaną decyzję, ${ministerStanowisko} zważył, co następuje:`,
            {
              alignment: AlignmentType.JUSTIFIED,
              bold: true,
              spacingAfter: 120,
            }
          ),

          // 13. Legal reasoning content
          createParagraph(uzasadnieniePrawne, {
            alignment: AlignmentType.JUSTIFIED,
            spacingAfter: 240,
          }),

          // 14. Conclusion
          createParagraph("Z uwagi na powyższe orzeczono jak w sentencji.", {
            alignment: AlignmentType.JUSTIFIED,
            spacingAfter: 360,
          }),

          // 15. Instruction header
          createParagraph("Pouczenie:", {
            bold: true,
            spacingAfter: 120,
          }),

          // 16. Instruction content
          createParagraph(pouczenie, {
            alignment: AlignmentType.JUSTIFIED,
            spacingAfter: 480,
          }),

          // 17. Signature block
          emptyLine(),
          createParagraph("z up. Ministra", {
            alignment: AlignmentType.RIGHT,
            spacingAfter: 60,
          }),
          createParagraph(podpisImieNazwisko, {
            alignment: AlignmentType.RIGHT,
            bold: true,
            spacingAfter: 0,
          }),
          createParagraph(podpisStanowisko, {
            alignment: AlignmentType.RIGHT,
            italic: true,
            spacingAfter: 0,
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
