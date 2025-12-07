"use client";

import { CheckCircleIcon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Artifact } from "@/components/create-artifact";
import { DocumentSkeleton } from "@/components/document-skeleton";
import {
  ChevronDownIcon,
  DownloadIcon,
  FileIcon,
  LoaderIcon,
} from "@/components/icons";
import { Button } from "@/components/ui/button";
import { useArtifact } from "@/hooks/use-artifact";
import { finalizeDecisionAction } from "./actions";

type DecisionArtifactMetadata = Record<string, never>;

/**
 * Extracts preview text from content - handles both JSON format and plain text
 */
function extractPreviewFromContent(content: string): string {
  try {
    const parsed = JSON.parse(content);
    if (parsed._type === "decision_draft" && parsed.preview) {
      return parsed.preview;
    }
    return content;
  } catch {
    // Not JSON, assume it's already preview text
    return content;
  }
}

/**
 * Parses decision content and renders it with proper formatting
 * to look like a DOCX document - matching the actual DOCX structure
 */
function DecisionDocumentView({ content }: { content: string }) {
  const previewText = extractPreviewFromContent(content);
  const lines = previewText.split("\n");

  return (
    <div className="mx-auto flex min-h-full w-full max-w-[800px] flex-col bg-white shadow-lg dark:bg-zinc-900">
      {/* Document header bar */}
      <div className="flex items-center gap-2 border-zinc-200 border-b bg-zinc-50 px-4 py-2 dark:border-zinc-700 dark:bg-zinc-800">
        <FileIcon />
        <span className="font-medium text-sm text-zinc-600 dark:text-zinc-400">
          Podgląd draftu decyzji
        </span>
      </div>

      {/* Document content - A4 paper style */}
      <div className="flex-1 px-12 py-12 md:px-20 md:py-16">
        <div className="font-serif text-[13px] text-zinc-900 leading-[1.8] dark:text-zinc-100">
          {lines.map((line, index) => {
            const trimmedLine = line.trim();
            const key = `line-${index}`;

            // Empty lines
            if (trimmedLine === "") {
              return <div className="h-3" key={key} />;
            }

            // Minister header (first line, uppercase)
            if (index === 0 && trimmedLine === trimmedLine.toUpperCase()) {
              return (
                <p
                  className="mb-1 text-center font-bold text-sm tracking-wide"
                  key={key}
                >
                  {trimmedLine}
                </p>
              );
            }

            // Minister name (second line, after uppercase header)
            if (
              index === 1 &&
              lines[0]?.trim() === lines[0]?.trim().toUpperCase()
            ) {
              return (
                <p className="mb-4 text-center text-sm" key={key}>
                  {trimmedLine}
                </p>
              );
            }

            // Sign and date (right-aligned)
            if (
              trimmedLine.startsWith("Znak:") ||
              trimmedLine.startsWith("Warszawa,")
            ) {
              return (
                <p className="text-right text-sm" key={key}>
                  {trimmedLine}
                </p>
              );
            }

            // Party line
            if (trimmedLine.startsWith("Strona:")) {
              return (
                <p className="mt-4 mb-4 text-sm" key={key}>
                  <span className="font-semibold">Strona:</span>
                  {trimmedLine.slice(7)}
                </p>
              );
            }

            // Main title "DECYZJA"
            if (trimmedLine === "DECYZJA") {
              return (
                <p
                  className="my-6 text-center font-bold text-xl tracking-widest"
                  key={key}
                >
                  {trimmedLine}
                </p>
              );
            }

            // Sentence (uppercase, centered - like "UCHYLA SIĘ...")
            if (
              trimmedLine === trimmedLine.toUpperCase() &&
              trimmedLine.length > 10 &&
              !trimmedLine.includes(":")
            ) {
              return (
                <p
                  className="my-4 text-center font-bold text-sm tracking-wide"
                  key={key}
                >
                  {trimmedLine}
                </p>
              );
            }

            // Section headers (specific patterns)
            if (
              trimmedLine.startsWith(
                "Powyższa decyzja została wydana w następującym stanie faktycznym:"
              ) ||
              trimmedLine.startsWith("Uzasadniając wydaną decyzję,") ||
              trimmedLine === "Pouczenie:"
            ) {
              return (
                <p className="mt-4 mb-2 text-justify font-semibold" key={key}>
                  {trimmedLine}
                </p>
              );
            }

            // Legal basis (starts with "Na podstawie")
            if (trimmedLine.startsWith("Na podstawie")) {
              return (
                <p className="mb-2 text-justify text-sm" key={key}>
                  {trimmedLine}
                </p>
              );
            }

            // Appeal info (starts with "Strona w dniu" or "W odwołaniu")
            if (
              trimmedLine.startsWith("Strona w dniu") ||
              trimmedLine.startsWith("W odwołaniu strona")
            ) {
              return (
                <p className="mb-2 text-justify text-sm" key={key}>
                  {trimmedLine}
                </p>
              );
            }

            // Conclusion
            if (
              trimmedLine === "Z uwagi na powyższe orzeczono jak w sentencji."
            ) {
              return (
                <p className="mt-4 mb-4 text-justify text-sm" key={key}>
                  {trimmedLine}
                </p>
              );
            }

            // Signature lines (right-aligned)
            if (
              trimmedLine.startsWith("z up. Ministra") ||
              trimmedLine.startsWith("z up.") ||
              (index > lines.length - 5 &&
                !trimmedLine.includes(".") &&
                trimmedLine.length < 60)
            ) {
              return (
                <p className="mt-1 text-right text-sm" key={key}>
                  {trimmedLine.startsWith("z up.") ? (
                    trimmedLine
                  ) : (
                    <span className="font-semibold">{trimmedLine}</span>
                  )}
                </p>
              );
            }

            // Default paragraph (justified)
            return (
              <p className="mb-2 text-justify text-sm" key={key}>
                {trimmedLine}
              </p>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/**
 * Version navigation component for viewing historical previews
 */
export function VersionNavigation({
  currentVersionIndex,
  totalVersions,
  onVersionChange,
  isCurrentVersion,
}: {
  currentVersionIndex: number;
  totalVersions: number;
  onVersionChange: (type: "next" | "prev" | "latest") => void;
  isCurrentVersion: boolean;
}) {
  if (totalVersions <= 1) {
    return null;
  }

  return (
    <div className="flex items-center gap-2 rounded-lg border bg-background p-1">
      <Button
        disabled={currentVersionIndex <= 0}
        onClick={() => onVersionChange("prev")}
        size="sm"
        variant="ghost"
      >
        <ChevronDownIcon size={14} />
        <span className="sr-only">Poprzednia wersja</span>
      </Button>
      <span className="min-w-[60px] text-center text-muted-foreground text-xs">
        {currentVersionIndex + 1} / {totalVersions}
      </span>
      <Button
        disabled={isCurrentVersion}
        onClick={() => onVersionChange("next")}
        size="sm"
        variant="ghost"
      >
        <ChevronDownIcon size={14} />
        <span className="sr-only">Następna wersja</span>
      </Button>
      {!isCurrentVersion && (
        <Button
          className="text-xs"
          onClick={() => onVersionChange("latest")}
          size="sm"
          variant="outline"
        >
          Najnowsza
        </Button>
      )}
    </div>
  );
}

/**
 * Finalize button component that triggers the server action
 */
export function FinalizeButton({ documentId }: { documentId: string }) {
  const [isLoading, setIsLoading] = useState(false);
  const { setArtifact } = useArtifact();

  const handleFinalize = async () => {
    setIsLoading(true);
    try {
      const result = await finalizeDecisionAction(documentId);

      if (!result.success) {
        toast.error(result.error);
        return;
      }

      // Download the DOCX file
      const byteCharacters = atob(result.base64);
      const byteNumbers = new Array(byteCharacters.length);
      for (let i = 0; i < byteCharacters.length; i++) {
        byteNumbers[i] = byteCharacters.charCodeAt(i);
      }
      const byteArray = new Uint8Array(byteNumbers);
      const blob = new Blob([byteArray], {
        type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      });

      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = result.fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      toast.success("Decyzja została pobrana!");

      // Close the artifact view
      setArtifact((prev) => ({
        ...prev,
        isVisible: false,
      }));
    } catch (error) {
      console.error("Failed to finalize decision:", error);
      toast.error("Nie udało się wygenerować dokumentu");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Button
      className="gap-2"
      disabled={isLoading}
      onClick={handleFinalize}
      variant="default"
    >
      {isLoading ? (
        <div className="animate-spin">
          <LoaderIcon size={14} />
        </div>
      ) : (
        <DownloadIcon size={14} />
      )}
      Pobierz DOCX
    </Button>
  );
}

export const decisionArtifact = new Artifact<
  "decision",
  DecisionArtifactMetadata
>({
  kind: "decision",
  description: "Podgląd draftu decyzji administracyjnej w formacie DOCX.",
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
  content: ({
    content,
    isLoading,
    currentVersionIndex,
    isCurrentVersion,
    getDocumentContentById,
  }) => {
    // Get content based on version
    const displayContent = isCurrentVersion
      ? content
      : getDocumentContentById(currentVersionIndex);

    if (isLoading) {
      return <DocumentSkeleton artifactKind="decision" />;
    }

    return (
      <div className="flex min-h-full w-full flex-col bg-zinc-100 p-4 md:p-8 dark:bg-zinc-800">
        <DecisionDocumentView content={displayContent} />
      </div>
    );
  },
  actions: [
    {
      icon: <CheckCircleIcon size={16} />,
      label: "Finalizuj",
      description: "Finalizuj decyzję i zapisz w systemie",
      onClick: (context) => {
        const { documentId, sendMessage, setArtifact } = context;

        if (!documentId || documentId === "init") {
          toast.error("Brak dokumentu do finalizacji");
          return;
        }

        if (!sendMessage) {
          toast.error("Nie można wysłać wiadomości");
          return;
        }

        // Close the artifact sidebar
        if (setArtifact) {
          setArtifact((prev) => ({
            ...prev,
            isVisible: false,
          }));
        }

        // Send message to finalize
        sendMessage({
          role: "user",
          parts: [
            {
              type: "text",
              text: `Finalizuj decyzję (documentId: ${documentId})`,
            },
          ],
        });
      },
      isDisabled: (context) =>
        !context.isCurrentVersion ||
        !context.documentId ||
        context.documentId === "init",
    },
    {
      icon: <DownloadIcon size={16} />,
      label: "Pobierz DOCX",
      description: "Pobierz decyzję jako dokument DOCX",
      onClick: async (context) => {
        const { documentId } = context;

        if (!documentId || documentId === "init") {
          toast.error("Brak dokumentu do finalizacji");
          return;
        }

        try {
          const result = await finalizeDecisionAction(documentId);

          if (!result.success) {
            toast.error(result.error);
            return;
          }

          // Download the DOCX file
          const byteCharacters = atob(result.base64);
          const byteNumbers = new Array(byteCharacters.length);
          for (let i = 0; i < byteCharacters.length; i++) {
            byteNumbers[i] = byteCharacters.charCodeAt(i);
          }
          const byteArray = new Uint8Array(byteNumbers);
          const blob = new Blob([byteArray], {
            type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
          });

          const url = URL.createObjectURL(blob);
          const a = globalThis.document.createElement("a");
          a.href = url;
          a.download = result.fileName;
          globalThis.document.body.appendChild(a);
          a.click();
          globalThis.document.body.removeChild(a);
          URL.revokeObjectURL(url);

          toast.success("Decyzja została pobrana!");
        } catch (error) {
          console.error("Failed to finalize decision:", error);
          toast.error("Nie udało się wygenerować dokumentu");
        }
      },
      isDisabled: (context) =>
        !context.isCurrentVersion ||
        !context.documentId ||
        context.documentId === "init",
    },
  ],
  toolbar: [],
});
