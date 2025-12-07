import type { InferUITool, UIMessage } from "ai";
import { z } from "zod";
import type { ArtifactKind } from "@/components/artifact";
import type { getCourtRuling } from "./ai/tools/get-court-ruling";
import type { createGetDocumentTool } from "./ai/tools/get-document";
import type { createGetSimilarCasesTool } from "./ai/tools/get-similar-cases";
import type { createRagSearchTool } from "./ai/tools/rag-search";
import type { Suggestion } from "./db/schema";
import type { AppUsage } from "./usage";

export type DataPart = { type: "append-message"; message: string };

export const messageMetadataSchema = z.object({
  createdAt: z.string(),
});

export type MessageMetadata = z.infer<typeof messageMetadataSchema>;

type ragSearchTool = InferUITool<ReturnType<typeof createRagSearchTool>>;
type getDocumentTool = InferUITool<ReturnType<typeof createGetDocumentTool>>;
type getCourtRulingTool = InferUITool<typeof getCourtRuling>;
type getSimilarCasesTool = InferUITool<
  ReturnType<typeof createGetSimilarCasesTool>
>;

export type ChatTools = {
  ragSearch: ragSearchTool;
  getDocument: getDocumentTool;
  getCourtRuling: getCourtRulingTool;
  getSimilarCases: getSimilarCasesTool;
};

export type CustomUIDataTypes = {
  textDelta: string;
  imageDelta: string;
  sheetDelta: string;
  codeDelta: string;
  suggestion: Suggestion;
  appendMessage: string;
  id: string;
  title: string;
  kind: ArtifactKind;
  clear: null;
  finish: null;
  usage: AppUsage;
};

export type ChatMessage = UIMessage<
  MessageMetadata,
  CustomUIDataTypes,
  ChatTools
>;

export type ProcessingStatus =
  | "pending"
  | "extracting"
  | "embedding"
  | "classifying"
  | "summarizing"
  | "completed"
  | "failed";

export type Attachment = {
  name: string;
  url: string;
  contentType: string;
  documentId?: string;
  processingStatus?: ProcessingStatus;
};
