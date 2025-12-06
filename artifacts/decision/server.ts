import { createDocumentHandler } from "@/lib/artifacts/server";

/**
 * Decision document handler for the artifact system.
 * Decisions are created via the createDecision tool and are readonly,
 * so create/update operations just pass through the content.
 */
export const decisionDocumentHandler = createDocumentHandler<"decision">({
  kind: "decision",
  onCreateDocument: ({ title, dataStream }) => {
    // Decision content is streamed from the createDecision tool
    // This handler is a placeholder for the artifact system
    dataStream.write({
      type: "data-textDelta",
      data: `[Projekt decyzji: ${title}]\n\nTreść decyzji zostanie wygenerowana przez asystenta AI.`,
      transient: true,
    });
    return Promise.resolve("");
  },
  onUpdateDocument: ({ document }) => {
    // Decisions are readonly, return existing content
    return Promise.resolve(document.content ?? "");
  },
});
