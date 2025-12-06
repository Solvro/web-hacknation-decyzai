import { Artifact } from "@/components/create-artifact";
import { DocumentSkeleton } from "@/components/document-skeleton";
import { FileIcon } from "@/components/icons";

type DecisionArtifactMetadata = Record<string, never>;

/**
 * Parses decision content and renders it with proper formatting
 * to look like a DOCX document
 */
function DecisionDocumentView({ content }: { content: string }) {
  // Split content into lines for rendering
  const lines = content.split("\n");

  return (
    <div className="mx-auto flex min-h-full w-full max-w-[800px] flex-col bg-white shadow-lg dark:bg-zinc-900">
      {/* Document header bar */}
      <div className="flex items-center gap-2 border-zinc-200 border-b bg-zinc-50 px-4 py-2 dark:border-zinc-700 dark:bg-zinc-800">
        <FileIcon />
        <span className="font-medium text-sm text-zinc-600 dark:text-zinc-400">
          Dokument DOCX
        </span>
      </div>

      {/* Document content - A4 paper style */}
      <div className="flex-1 px-8 py-10 md:px-16 md:py-12">
        <div className="font-serif text-[14px] text-zinc-900 leading-[1.6] dark:text-zinc-100">
          {lines.map((line, index) => {
            // Detect centered uppercase lines (headers like "DECYZJA")
            const isCenteredHeader =
              line.trim() === line.trim().toUpperCase() &&
              line.trim().length > 0 &&
              line.trim().length < 50 &&
              !line.includes(":");

            // Detect section headers (lines ending with ":")
            const isSectionHeader =
              line.trim().endsWith(":") && line.trim().length < 80;

            // Detect signature lines (right-aligned like "z up. Ministra")
            const isSignatureLine =
              line.startsWith("z up.") ||
              line.startsWith("Znak:") ||
              line.startsWith("Warszawa,");

            // Generate a stable key from line content and index
            const key = `line-${index}-${line.slice(0, 20).replace(/\s/g, "_")}`;

            if (isCenteredHeader) {
              return (
                <p
                  className="my-4 text-center font-bold text-lg tracking-wide"
                  key={key}
                >
                  {line}
                </p>
              );
            }

            if (isSectionHeader) {
              return (
                <p className="mt-6 mb-2 font-semibold" key={key}>
                  {line}
                </p>
              );
            }

            if (isSignatureLine) {
              return (
                <p className="text-right" key={key}>
                  {line}
                </p>
              );
            }

            if (line.trim() === "") {
              return <div className="h-4" key={key} />;
            }

            return (
              <p className="mb-2 text-justify" key={key}>
                {line}
              </p>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export const decisionArtifact = new Artifact<
  "decision",
  DecisionArtifactMetadata
>({
  kind: "decision",
  description: "Podgląd decyzji administracyjnej w formacie DOCX.",
  initialize: () => {
    // No initialization needed for readonly decision preview
  },
  onStreamPart: ({ streamPart, setArtifact }) => {
    if (streamPart.type === "data-textDelta") {
      setArtifact((draftArtifact) => {
        return {
          ...draftArtifact,
          content: draftArtifact.content + streamPart.data,
          isVisible:
            draftArtifact.status === "streaming" &&
            draftArtifact.content.length > 400 &&
            draftArtifact.content.length < 450
              ? true
              : draftArtifact.isVisible,
          status: "streaming",
        };
      });
    }
  },
  content: ({ content, isLoading }) => {
    if (isLoading) {
      return <DocumentSkeleton artifactKind="decision" />;
    }

    return (
      <div className="flex min-h-full w-full flex-col bg-zinc-100 p-4 md:p-8 dark:bg-zinc-800">
        <DecisionDocumentView content={content} />
      </div>
    );
  },
  // No actions - readonly artifact
  actions: [],
  // No toolbar - readonly artifact
  toolbar: [],
});
