import { PDFParse } from "pdf-parse";

export interface PdfPage {
  pageNumber: number;
  text: string;
}

export interface PdfExtractionResult {
  pages: PdfPage[];
  pageCount: number;
  metadata?: {
    title?: string;
    author?: string;
    subject?: string;
    keywords?: string;
    creator?: string;
    producer?: string;
    creationDate?: Date;
    modificationDate?: Date;
  };
}

export interface PdfExtractionOptions {
  /** Whether to include metadata in the result */
  includeMetadata?: boolean;
  /** Whether to skip empty pages */
  skipEmptyPages?: boolean;
}

/**
 * Sanitize text for PostgreSQL storage
 * Removes null bytes and other problematic characters
 */
function sanitizeText(text: string): string {
  // Remove null bytes (\u0000) which PostgreSQL cannot store
  // Also remove other control characters except common whitespace (tab, newline, carriage return)
  // biome-ignore lint/suspicious/noControlCharactersInRegex: Required to sanitize PDF content for PostgreSQL
  const nullByteRegex = /\u0000/g;
  // biome-ignore lint/suspicious/noControlCharactersInRegex: Required to sanitize PDF content for PostgreSQL
  const controlCharsRegex = /[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g;

  return text.replace(nullByteRegex, "").replace(controlCharsRegex, "");
}

/**
 * Extract text content from a PDF buffer
 */
export async function extractPdfFromBuffer(
  buffer: Buffer,
  options: PdfExtractionOptions = {}
): Promise<PdfExtractionResult> {
  const { includeMetadata = false, skipEmptyPages = true } = options;
  const parser = new PDFParse({ data: buffer });

  try {
    const textResult = await parser.getText();
    const infoResult = await parser.getInfo();

    let pages: PdfPage[] = textResult.pages.map((p, idx) => ({
      pageNumber: idx + 1,
      text: sanitizeText(p.text),
    }));

    if (skipEmptyPages) {
      pages = pages.filter((p) => p.text.trim());
    }

    const result: PdfExtractionResult = {
      pages,
      pageCount: infoResult.total,
    };

    if (includeMetadata && infoResult.info) {
      result.metadata = {
        title: infoResult.info.Title,
        author: infoResult.info.Author,
        subject: infoResult.info.Subject,
        keywords: infoResult.info.Keywords,
        creator: infoResult.info.Creator,
        producer: infoResult.info.Producer,
      };
    }

    return result;
  } finally {
    await parser.destroy();
  }
}

/**
 * Fetch PDF from URL and extract text
 */
export async function extractPdfFromUrl(
  url: string,
  options?: PdfExtractionOptions
): Promise<PdfExtractionResult> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(
      `Failed to fetch PDF: ${response.status} ${response.statusText}`
    );
  }

  const buffer = Buffer.from(await response.arrayBuffer());
  return extractPdfFromBuffer(buffer, options);
}

/**
 * Extract plain text array from PDF (convenience helper)
 */
export async function extractPdfText(
  source: Buffer | string,
  options?: PdfExtractionOptions
): Promise<string[]> {
  const result =
    typeof source === "string"
      ? await extractPdfFromUrl(source, options)
      : await extractPdfFromBuffer(source, options);

  return result.pages.map((p) => p.text);
}
