import { openai } from "@ai-sdk/openai";
import { embedMany } from "ai";

export type EmbeddingModel =
  | "text-embedding-3-small"
  | "text-embedding-3-large";

export interface EmbedOptions {
  /** The embedding model to use (default: text-embedding-3-small) */
  model?: EmbeddingModel;
  /** Batch size for bulk embeddings (default: 100) */
  batchSize?: number;
}

const DEFAULT_MODEL: EmbeddingModel = "text-embedding-3-small";
const DEFAULT_BATCH_SIZE = 100;

function getEmbeddingModel(model: EmbeddingModel) {
  return openai.embedding(model);
}

/**
 * Generate embeddings for multiple texts
 * Automatically batches requests to respect rate limits
 */
export async function embedTexts(
  texts: string[],
  options: EmbedOptions = {}
): Promise<number[][]> {
  if (texts.length === 0) {
    return [];
  }

  const { model = DEFAULT_MODEL, batchSize = DEFAULT_BATCH_SIZE } = options;
  const embeddingModel = getEmbeddingModel(model);
  const allEmbeddings: number[][] = [];

  for (let i = 0; i < texts.length; i += batchSize) {
    const batch = texts.slice(i, i + batchSize);

    const { embeddings } = await embedMany({
      model: embeddingModel,
      values: batch,
    });

    allEmbeddings.push(...embeddings);
  }

  return allEmbeddings;
}
