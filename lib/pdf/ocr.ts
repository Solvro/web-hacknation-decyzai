import { createCanvas } from "@napi-rs/canvas";
import { generateText } from "ai";
import {
  GlobalWorkerOptions,
  getDocument,
} from "pdfjs-dist/legacy/build/pdf.mjs";

import { chatModel } from "@/lib/ai/providers";

import type { PdfExtractionResult, PdfPage } from "./index";

// Disable worker for Node.js environment
GlobalWorkerOptions.workerSrc = "";

const OCR_PROMPT = `Jesteś ekspertem OCR (Optical Character Recognition). Twoim zadaniem jest wyekstrahowanie CAŁEGO tekstu z tego obrazu strony dokumentu.

Zasady:
1. Wyekstrahuj CAŁY widoczny tekst, zachowując oryginalną strukturę i formatowanie
2. Zachowaj akapity i wcięcia
3. Zachowaj podział na wiersze tam, gdzie jest istotny (np. adresy, daty)
4. Jeśli tekst jest nieczytelny, oznacz to jako [nieczytelne]
5. Nie dodawaj żadnych własnych komentarzy ani wyjaśnień
6. Zwróć TYLKO wyekstrahowany tekst, bez żadnych znaczników ani metadanych

Wyekstrahuj tekst:`;

export interface OcrOptions {
  /** DPI for PDF to image conversion (default: 150) */
  dpi?: number;
  /** Maximum pages to process (default: all) */
  maxPages?: number;
}

/**
 * Custom canvas factory for pdfjs-dist using @napi-rs/canvas
 */
class NodeCanvasFactory {
  create(width: number, height: number) {
    const canvas = createCanvas(width, height);
    const context = canvas.getContext("2d");
    return { canvas, context };
  }

  reset(
    canvasAndContext: { canvas: ReturnType<typeof createCanvas> },
    width: number,
    height: number
  ) {
    canvasAndContext.canvas.width = width;
    canvasAndContext.canvas.height = height;
  }

  destroy(canvasAndContext: { canvas: ReturnType<typeof createCanvas> }) {
    canvasAndContext.canvas.width = 0;
    canvasAndContext.canvas.height = 0;
  }
}

/**
 * Extract text from a PDF using OCR via vision model
 * Used when standard PDF text extraction returns no text (scanned PDFs)
 */
export async function extractPdfWithOcr(
  pdfBuffer: Buffer,
  options: OcrOptions = {}
): Promise<PdfExtractionResult> {
  const { dpi = 150, maxPages } = options;
  const scale = dpi / 72; // Convert DPI to scale (72 is the base DPI)

  console.log("[OCR] Loading PDF document...");

  // Load PDF document
  const pdfDoc = await getDocument({
    data: new Uint8Array(pdfBuffer),
    useSystemFonts: true,
    disableFontFace: true,
  }).promise;

  const totalPages = pdfDoc.numPages;
  const pagesToProcess = maxPages ? Math.min(maxPages, totalPages) : totalPages;

  console.log(
    `[OCR] PDF has ${totalPages} pages, processing ${pagesToProcess} pages`
  );

  const pages: PdfPage[] = [];
  const canvasFactory = new NodeCanvasFactory();

  // Process each page
  for (let pageNum = 1; pageNum <= pagesToProcess; pageNum++) {
    console.log(`[OCR] Processing page ${pageNum}/${pagesToProcess}...`);

    try {
      const page = await pdfDoc.getPage(pageNum);
      const viewport = page.getViewport({ scale });

      // Create canvas for rendering
      const { canvas, context } = canvasFactory.create(
        Math.floor(viewport.width),
        Math.floor(viewport.height)
      );

      // Render page to canvas
      const renderContext = {
        canvasContext: context,
        viewport,
        canvas: canvas as any,
      } as any;
      await page.render(renderContext).promise;

      // Convert canvas to PNG buffer
      const pngBuffer = canvas.toBuffer("image/png");
      const base64Image = pngBuffer.toString("base64");
      const imageUrl = `data:image/png;base64,${base64Image}`;

      // Use vision model to extract text
      const { text } = await generateText({
        model: chatModel,
        messages: [
          {
            role: "user",
            content: [
              {
                type: "image",
                image: imageUrl,
              },
              {
                type: "text",
                text: OCR_PROMPT,
              },
            ],
          },
        ],
      });

      const extractedText = text.trim();
      if (extractedText) {
        pages.push({
          pageNumber: pageNum,
          text: extractedText,
        });
      }

      console.log(
        `[OCR] Page ${pageNum}: extracted ${extractedText.length} characters`
      );

      // Cleanup - set canvas size to 0 to free memory
      canvas.width = 0;
      canvas.height = 0;
    } catch (error) {
      console.error(`[OCR] Failed to process page ${pageNum}:`, error);
      // Continue with other pages
    }
  }

  console.log(
    `[OCR] Completed OCR extraction: ${pages.length} pages with text`
  );

  return {
    pages,
    pageCount: totalPages,
  };
}

/**
 * Fetch PDF from URL and extract text using OCR
 */
export async function extractPdfWithOcrFromUrl(
  url: string,
  options?: OcrOptions
): Promise<PdfExtractionResult> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(
      `Failed to fetch PDF: ${response.status} ${response.statusText}`
    );
  }

  const buffer = Buffer.from(await response.arrayBuffer());
  return extractPdfWithOcr(buffer, options);
}
