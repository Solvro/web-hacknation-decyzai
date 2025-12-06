export interface ChunkOptions {
  /** Characters per chunk (default: 1000) */
  chunkSize?: number;
  /** Overlap between chunks (default: 200) */
  overlapSize?: number;
}

export interface Chunk {
  /** 1-based page number (or section index for non-paginated content) */
  pageNumber: number;
  /** 0-based chunk index within the page/section */
  chunkIndex: number;
  /** The chunk text content */
  content: string;
  /** Metadata about the chunk position */
  metadata: {
    startChar: number;
    endChar: number;
    overlap: boolean;
  };
}

export interface ChunkWithSource extends Chunk {
  /** Original source identifier (e.g., document ID, filename) */
  sourceId?: string;
}

const DEFAULT_CHUNK_SIZE = 1000;
const DEFAULT_OVERLAP_SIZE = 200;

/**
 * Chunks a single text segment into overlapping pieces
 */
export function chunkText(
  text: string,
  options: ChunkOptions = {}
): Omit<Chunk, "pageNumber">[] {
  const { chunkSize = DEFAULT_CHUNK_SIZE, overlapSize = DEFAULT_OVERLAP_SIZE } =
    options;
  const chunks: Omit<Chunk, "pageNumber">[] = [];

  const trimmedText = text.trim();
  if (!trimmedText) {
    return chunks;
  }

  let startChar = 0;
  let chunkIndex = 0;

  while (startChar < trimmedText.length) {
    const endChar = Math.min(startChar + chunkSize, trimmedText.length);
    const content = trimmedText.slice(startChar, endChar).trim();

    if (content) {
      chunks.push({
        chunkIndex,
        content,
        metadata: {
          startChar,
          endChar,
          overlap: chunkIndex > 0,
        },
      });
    }

    chunkIndex++;

    // Move forward by chunkSize - overlapSize to create overlap
    const nextStart = startChar + chunkSize - overlapSize;

    // Prevent infinite loop: if we're not making progress, break
    if (nextStart <= startChar || nextStart >= trimmedText.length) {
      break;
    }

    startChar = nextStart;
  }

  return chunks;
}

/**
 * Chunks a single page of text into overlapping segments
 */
export function chunkPage(
  pageText: string,
  pageNumber: number,
  options?: ChunkOptions
): Chunk[] {
  return chunkText(pageText, options).map((chunk) => ({
    ...chunk,
    pageNumber,
  }));
}

/**
 * Chunks a full document (array of page texts) into overlapping segments
 */
export function chunkDocument(
  pages: string[],
  options?: ChunkOptions
): Chunk[] {
  return pages.flatMap((pageText, idx) =>
    chunkPage(pageText, idx + 1, options)
  );
}

/**
 * Chunks multiple documents and tags each chunk with source ID
 */
export function chunkDocuments(
  documents: { id: string; pages: string[] }[],
  options?: ChunkOptions
): ChunkWithSource[] {
  return documents.flatMap((doc) =>
    chunkDocument(doc.pages, options).map((chunk) => ({
      ...chunk,
      sourceId: doc.id,
    }))
  );
}

/**
 * Estimate token count for a text (rough approximation: ~4 chars per token)
 */
export function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}

/**
 * Calculate optimal chunk size based on target token count
 */
export function getChunkSizeForTokens(targetTokens: number): number {
  return targetTokens * 4;
}
