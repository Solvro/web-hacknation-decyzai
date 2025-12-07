"use server";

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
import { getDecisionById } from "./api";
import type { Decision } from "./db";

const FONT_FAMILY = "Times New Roman";
const FONT_SIZE_NORMAL = 24;
const FONT_SIZE_TITLE = 28;
const FONT_SIZE_HEADER = 22;
const LINE_SPACING = 276;

function createParagraph(
  text: string | TextRun[],
  options: {
    alignment?: (typeof AlignmentType)[keyof typeof AlignmentType];
    bold?: boolean;
    italic?: boolean;
    size?: number;
    spacingAfter?: number;
    spacingBefore?: number;
  } = {}
) {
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
}

function emptyLine() {
  return new Paragraph({
    spacing: { after: 120 },
    children: [],
  });
}

/**
 * Generate DOCX document from Decision data
 */
async function generateDecisionDocxFromData(input: Decision): Promise<{
  fileName: string;
  base64: string;
}> {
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

  return {
    fileName,
    base64,
  };
}

export type DownloadDecisionResult =
  | {
      success: true;
      fileName: string;
      base64: string;
    }
  | {
      success: false;
      error: string;
    };

/**
 * Server action to download decision as DOCX - generates from Decision data
 */
export async function downloadDecisionAction(
  decisionId: string
): Promise<DownloadDecisionResult> {
  if (!decisionId) {
    return {
      success: false,
      error: "Invalid decision ID",
    };
  }

  const session = await auth();

  if (!session?.user) {
    return {
      success: false,
      error: "Unauthorized",
    };
  }

  const decisionData = await getDecisionById(decisionId);

  if (!decisionData) {
    return {
      success: false,
      error: "Decision not found",
    };
  }

  try {
    const result = await generateDecisionDocxFromData(decisionData);

    return {
      success: true,
      fileName: result.fileName,
      base64: result.base64,
    };
  } catch (error) {
    console.error("Failed to generate decision DOCX:", error);
    return {
      success: false,
      error: "Failed to generate document",
    };
  }
}
