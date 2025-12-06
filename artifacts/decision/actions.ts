"use server";

import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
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
import { auth } from "@/app/(auth)/auth";
import { getDocumentById } from "@/lib/db/queries";
import { env } from "@/lib/env";
import { generateUUID } from "@/lib/utils";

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
 * Generate DOCX document from decision content
 */
async function generateDecisionDocx(content: string): Promise<{
  fileName: string;
  base64: string;
  s3Url: string;
  s3Key: string;
}> {
  const input = parseDecisionPreview(content);

  const s3Client = new S3Client({
    endpoint: env.S3_ENDPOINT,
    region: env.S3_REGION,
    credentials: {
      accessKeyId: env.S3_ACCESS_KEY,
      secretAccessKey: env.S3_SECRET_KEY,
    },
    forcePathStyle: true,
  });

  const FONT_FAMILY = "Times New Roman";
  const FONT_SIZE_NORMAL = 24;
  const FONT_SIZE_TITLE = 28;
  const FONT_SIZE_HEADER = 22;
  const LINE_SPACING = 276;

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
                    text: input.znak,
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
          createParagraph(input.ministerStanowisko.toUpperCase(), {
            alignment: AlignmentType.CENTER,
            bold: true,
            size: FONT_SIZE_NORMAL,
            spacingAfter: 0,
          }),
          createParagraph(input.ministerImieNazwisko, {
            alignment: AlignmentType.CENTER,
            spacingAfter: 240,
          }),
          createParagraph(`Znak: ${input.znak}`, {
            alignment: AlignmentType.RIGHT,
            spacingAfter: 0,
          }),
          createParagraph(`Warszawa, ${input.dataDecyzji}`, {
            alignment: AlignmentType.RIGHT,
            spacingAfter: 240,
          }),
          createParagraph(
            [
              new TextRun({
                text: "Strona: ",
                bold: true,
                size: FONT_SIZE_NORMAL,
                font: FONT_FAMILY,
              }),
              new TextRun({
                text: input.strona,
                size: FONT_SIZE_NORMAL,
                font: FONT_FAMILY,
              }),
            ],
            { spacingAfter: 360 }
          ),
          createParagraph("DECYZJA", {
            alignment: AlignmentType.CENTER,
            bold: true,
            size: FONT_SIZE_TITLE,
            spacingBefore: 240,
            spacingAfter: 360,
          }),
          createParagraph(
            [
              new TextRun({
                text: "Na podstawie ",
                size: FONT_SIZE_NORMAL,
                font: FONT_FAMILY,
              }),
              new TextRun({
                text: input.podstawaPrawna,
                italics: true,
                size: FONT_SIZE_NORMAL,
                font: FONT_FAMILY,
              }),
              new TextRun({
                text: `, po rozpatrzeniu odwołania ${input.strona} od decyzji ${input.organPierwszejInstancji} z dnia ${input.dataDecyzjiPierwszejInstancji}, znak ${input.znakDecyzjiPierwszejInstancji}, w sprawie ${input.opisSprawyKrotki},`,
                size: FONT_SIZE_NORMAL,
                font: FONT_FAMILY,
              }),
            ],
            { alignment: AlignmentType.JUSTIFIED, spacingAfter: 360 }
          ),
          createParagraph(input.sentencja.toUpperCase(), {
            alignment: AlignmentType.CENTER,
            bold: true,
            spacingBefore: 120,
            spacingAfter: 360,
          }),
          createParagraph(
            "Powyższa decyzja została wydana w następującym stanie faktycznym:",
            {
              alignment: AlignmentType.JUSTIFIED,
              bold: true,
              spacingAfter: 120,
            }
          ),
          createParagraph(input.stanFaktyczny, {
            alignment: AlignmentType.JUSTIFIED,
            spacingAfter: 240,
          }),
          createParagraph(
            [
              new TextRun({
                text: `Strona w dniu ${input.dataOdwolania} złożyła odwołanie od powyższej decyzji. `,
                size: FONT_SIZE_NORMAL,
                font: FONT_FAMILY,
              }),
              new TextRun({
                text: input.terminowoscOdwolania,
                size: FONT_SIZE_NORMAL,
                font: FONT_FAMILY,
              }),
            ],
            { alignment: AlignmentType.JUSTIFIED, spacingAfter: 240 }
          ),
          createParagraph(
            [
              new TextRun({
                text: "W odwołaniu strona wniosła o ",
                size: FONT_SIZE_NORMAL,
                font: FONT_FAMILY,
              }),
              new TextRun({
                text: input.zadaniaStronyWOdwolaniu,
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
          createParagraph(
            `Uzasadniając wydaną decyzję, ${input.ministerStanowisko} zważył, co następuje:`,
            {
              alignment: AlignmentType.JUSTIFIED,
              bold: true,
              spacingAfter: 120,
            }
          ),
          createParagraph(input.uzasadnieniePrawne, {
            alignment: AlignmentType.JUSTIFIED,
            spacingAfter: 240,
          }),
          createParagraph("Z uwagi na powyższe orzeczono jak w sentencji.", {
            alignment: AlignmentType.JUSTIFIED,
            spacingAfter: 360,
          }),
          createParagraph("Pouczenie:", {
            bold: true,
            spacingAfter: 120,
          }),
          createParagraph(input.pouczenie, {
            alignment: AlignmentType.JUSTIFIED,
            spacingAfter: 480,
          }),
          emptyLine(),
          createParagraph("z up. Ministra", {
            alignment: AlignmentType.RIGHT,
            spacingAfter: 60,
          }),
          createParagraph(input.podpisImieNazwisko, {
            alignment: AlignmentType.RIGHT,
            bold: true,
            spacingAfter: 0,
          }),
          createParagraph(input.podpisStanowisko, {
            alignment: AlignmentType.RIGHT,
            italic: true,
            spacingAfter: 0,
          }),
        ],
      },
    ],
  });

  const buffer = await Packer.toBuffer(doc);
  const base64 = buffer.toString("base64");
  const fileName = `decyzja-${input.znak.replace(/[/\\]/g, "-")}.docx`;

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

export type FinalizeDecisionResult =
  | {
      success: true;
      fileName: string;
      base64: string;
      s3Url: string;
    }
  | {
      success: false;
      error: string;
    };

/**
 * Server action to finalize decision - generates DOCX and returns download data
 */
export async function finalizeDecisionAction(
  documentId: string
): Promise<FinalizeDecisionResult> {
  console.log("finalizeDecisionAction called with documentId:", documentId);

  if (!documentId || documentId === "init") {
    console.log("Invalid documentId:", documentId);
    return {
      success: false,
      error: "Invalid document ID",
    };
  }

  const session = await auth();

  if (!session?.user) {
    return {
      success: false,
      error: "Unauthorized",
    };
  }

  // Get the document content
  const document = await getDocumentById({ id: documentId });

  if (!document) {
    return {
      success: false,
      error: "Document not found",
    };
  }

  if (document.userId !== session.user.id) {
    return {
      success: false,
      error: "Forbidden",
    };
  }

  if (!document.content) {
    return {
      success: false,
      error: "Document has no content",
    };
  }

  try {
    const result = await generateDecisionDocx(document.content);

    return {
      success: true,
      fileName: result.fileName,
      base64: result.base64,
      s3Url: result.s3Url,
    };
  } catch (error) {
    console.error("Failed to generate decision DOCX:", error);
    return {
      success: false,
      error: "Failed to generate document",
    };
  }
}
