import type { InferUITool, UIMessage } from "ai";
import { z } from "zod";
import type { getDocument } from "./ai/tools/get-document";
import type { searchDocuments } from "./ai/tools/search-documents";
import type { AppUsage } from "./usage";

export type DataPart = { type: "append-message"; message: string };

export const messageMetadataSchema = z.object({
  createdAt: z.string(),
});

export type MessageMetadata = z.infer<typeof messageMetadataSchema>;

type searchDocumentsTool = InferUITool<typeof searchDocuments>;
type getDocumentTool = InferUITool<typeof getDocument>;

export type ChatTools = {
  searchDocuments: searchDocumentsTool;
  getDocument: getDocumentTool;
};

export type CustomUIDataTypes = {
  usage: AppUsage;
  appendMessage: string;
};

export type ChatMessage = UIMessage<
  MessageMetadata,
  CustomUIDataTypes,
  ChatTools
>;

export type Attachment = {
  name: string;
  url: string;
  contentType: string;
  documentId?: string;
};
