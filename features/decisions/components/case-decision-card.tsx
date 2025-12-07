"use client";

import {
  CheckCircle2Icon,
  DownloadIcon,
  FileTextIcon,
  Loader2Icon,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { downloadDecisionAction } from "@/features/decisions/actions";
import type { Decision } from "@/features/decisions/db";
import { useCaseDecision } from "@/features/decisions/hooks/use-case-decision";

interface CaseDecisionCardProps {
  caseId: string;
}

export function CaseDecisionCard({ caseId }: CaseDecisionCardProps) {
  const { data: decision, isLoading } = useCaseDecision(caseId);

  if (isLoading) {
    return null;
  }

  if (!decision) {
    return null;
  }

  return <DecisionCardContent decision={decision} />;
}

interface DecisionCardContentProps {
  decision: Decision;
}

function DecisionCardContent({ decision }: DecisionCardContentProps) {
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);

  const formatDate = (dateString: string) => {
    try {
      const date = new Date(dateString);
      return date.toLocaleDateString("pl-PL", {
        year: "numeric",
        month: "long",
        day: "numeric",
      });
    } catch {
      return dateString;
    }
  };

  const handleDownload = async () => {
    setIsDownloading(true);
    try {
      const result = await downloadDecisionAction(decision.id);

      if (!result.success) {
        toast.error(result.error);
        return;
      }

      // Convert base64 to blob and download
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
    } catch (error) {
      console.error("Failed to download decision:", error);
      toast.error("Nie udało się pobrać dokumentu");
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <>
      <Card
        className="cursor-pointer border-green-200 bg-green-50/50 transition-colors hover:bg-green-100/50 dark:border-green-900 dark:bg-green-950/20 dark:hover:bg-green-950/40"
        onClick={() => setIsPreviewOpen(true)}
      >
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CheckCircle2Icon className="h-5 w-5 text-green-600 dark:text-green-400" />
              <CardTitle className="text-lg">Decyzja</CardTitle>
            </div>
            <Badge
              className="bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300"
              variant="secondary"
            >
              Sfinalizowana
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-2">
          <div className="grid gap-2 text-sm">
            <div className="flex items-start gap-2">
              <span className="min-w-20 font-medium text-muted-foreground">
                Znak:
              </span>
              <span className="font-mono text-xs">{decision.znak}</span>
            </div>
            <div className="flex items-start gap-2">
              <span className="min-w-20 font-medium text-muted-foreground">
                Data:
              </span>
              <span>{formatDate(decision.dataDecyzji)}</span>
            </div>
          </div>
          <p className="pt-1 text-muted-foreground text-xs">
            Kliknij, aby zobaczyć podgląd
          </p>
        </CardContent>
      </Card>

      <Sheet onOpenChange={setIsPreviewOpen} open={isPreviewOpen}>
        <SheetContent
          className="flex w-full flex-col overflow-hidden p-0 sm:max-w-3xl"
          side="right"
        >
          <SheetHeader className="flex-shrink-0 border-b px-6 py-4 pr-14">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <FileTextIcon className="h-5 w-5 text-green-600" />
                <SheetTitle>Podgląd decyzji</SheetTitle>
              </div>
              <Button
                className="gap-2"
                disabled={isDownloading}
                onClick={(e) => {
                  e.stopPropagation();
                  handleDownload();
                }}
                size="sm"
                variant="default"
              >
                {isDownloading ? (
                  <Loader2Icon className="h-4 w-4 animate-spin" />
                ) : (
                  <DownloadIcon className="h-4 w-4" />
                )}
                Pobierz DOCX
              </Button>
            </div>
          </SheetHeader>

          <div className="flex-1 overflow-y-auto bg-zinc-100 p-4 md:p-8 dark:bg-zinc-800">
            <DecisionDocumentView decision={decision} />
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}

interface DecisionDocumentViewProps {
  decision: Decision;
}

/**
 * Reconstructs and renders decision content from database fields
 * to look like a DOCX document
 */
function DecisionDocumentView({ decision }: DecisionDocumentViewProps) {
  return (
    <div className="mx-auto flex min-h-full w-full max-w-[800px] flex-col bg-white shadow-lg dark:bg-zinc-900">
      {/* Document header bar */}
      <div className="flex items-center gap-2 border-zinc-200 border-b bg-zinc-50 px-4 py-2 dark:border-zinc-700 dark:bg-zinc-800">
        <FileTextIcon className="h-4 w-4" />
        <span className="font-medium text-sm text-zinc-600 dark:text-zinc-400">
          Decyzja sfinalizowana
        </span>
      </div>

      {/* Document content - A4 paper style */}
      <div className="flex-1 px-12 py-12 md:px-20 md:py-16">
        <div className="font-serif text-[13px] text-zinc-900 leading-[1.8] dark:text-zinc-100">
          {/* Minister header */}
          <p className="mb-1 text-center font-bold text-sm uppercase tracking-wide">
            {decision.ministerStanowisko}
          </p>
          <p className="mb-4 text-center text-sm">
            {decision.ministerImieNazwisko}
          </p>

          {/* Sign and date */}
          <p className="text-right text-sm">Znak: {decision.znak}</p>
          <p className="text-right text-sm">Warszawa, {decision.dataDecyzji}</p>

          {/* Party */}
          <p className="mt-4 mb-4 text-sm">
            <span className="font-semibold">Strona:</span> {decision.strona}
          </p>

          {/* Title */}
          <p className="my-6 text-center font-bold text-xl tracking-widest">
            DECYZJA
          </p>

          {/* Legal basis */}
          <p className="mb-2 text-justify text-sm">
            Na podstawie {decision.podstawaPrawna}, po rozpatrzeniu odwołania od
            decyzji {decision.organPierwszejInstancji} z dnia{" "}
            {decision.dataDecyzjiPierwszejInstancji}, znak{" "}
            {decision.znakDecyzjiPierwszejInstancji}, w sprawie{" "}
            {decision.opisSprawyKrotki},
          </p>

          {/* Sentence */}
          <p className="my-4 text-center font-bold text-sm uppercase tracking-wide">
            {decision.sentencja}
          </p>

          {/* Factual state section */}
          <p className="mt-4 mb-2 text-justify font-semibold">
            Powyższa decyzja została wydana w następującym stanie faktycznym:
          </p>
          <p className="mb-2 text-justify text-sm">{decision.stanFaktyczny}</p>

          {/* Appeal info */}
          <p className="mb-2 text-justify text-sm">
            Strona w dniu {decision.dataOdwolania} złożyła odwołanie od
            powyższej decyzji. {decision.terminowoscOdwolania}
          </p>
          <p className="mb-2 text-justify text-sm">
            W odwołaniu strona wniosła o {decision.zadaniaStronyWOdwolaniu}.
          </p>

          {/* Legal justification */}
          <p className="mt-4 mb-2 text-justify font-semibold">
            Uzasadniając wydaną decyzję, {decision.ministerStanowisko} zważył,
            co następuje:
          </p>
          <p className="mb-2 text-justify text-sm">
            {decision.uzasadnieniePrawne}
          </p>

          {/* Conclusion */}
          <p className="mt-4 mb-4 text-justify text-sm">
            Z uwagi na powyższe orzeczono jak w sentencji.
          </p>

          {/* Pouczenie */}
          <p className="mt-4 mb-2 text-justify font-semibold">Pouczenie:</p>
          <p className="mb-2 text-justify text-sm">{decision.pouczenie}</p>

          {/* Signature */}
          <div className="mt-8 text-right">
            <p className="text-sm">z up. Ministra</p>
            <p className="font-semibold text-sm">
              {decision.podpisImieNazwisko}
            </p>
            <p className="text-sm">{decision.podpisStanowisko}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
