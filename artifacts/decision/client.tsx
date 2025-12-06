import { Artifact } from "@/components/create-artifact";
import { DocumentSkeleton } from "@/components/document-skeleton";
import { FileIcon } from "@/components/icons";

type DecisionArtifactMetadata = Record<string, never>;

/**
 * Parses decision content and renders it with proper formatting
 * to look like a DOCX document - matching the actual DOCX structure
 */
function DecisionDocumentView({ content }: { content: string }) {
  const lines = content.split("\n");

  return (
    <div className="mx-auto flex min-h-full w-full max-w-[800px] flex-col bg-white shadow-lg dark:bg-zinc-900">
      {/* Document header bar */}
      <div className="flex items-center gap-2 border-zinc-200 border-b bg-zinc-50 px-4 py-2 dark:border-zinc-700 dark:bg-zinc-800">
        <FileIcon />
        <span className="font-medium text-sm text-zinc-600 dark:text-zinc-400">
          Podgląd decyzji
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
