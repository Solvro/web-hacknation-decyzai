"use client";

import { useParams } from "next/navigation";

import { Badge } from "@/components/ui/badge";
import { useCase } from "@/features/cases/hooks/use-case";
import { CaseDocumentsSheet } from "@/features/documents/components/case-documents-sheet";
import { cn } from "@/lib/utils";

import { EditCaseButton } from "./edit-case-button";
import { STATUS_LABELS } from "./labels";

const STATUS_COLORS: Record<string, string> = {
  nowa: "bg-blue-100 text-blue-800",
  w_toku: "bg-yellow-100 text-yellow-800",
  oczekuje_na_dokumenty: "bg-orange-100 text-orange-800",
  do_rozstrzygniecia: "bg-purple-100 text-purple-800",
  zakonczona: "bg-green-100 text-green-800",
  zawieszona: "bg-gray-100 text-gray-800",
  umorzona: "bg-red-100 text-red-800",
};

export function CaseTopBar() {
  const params = useParams();
  const caseId = params.id as string;
  const chatId = params.chatId as string | undefined;
  const { data: caseItem, refetch } = useCase(caseId);

  const isInChatView = !!chatId;

  if (!caseItem) {
    return (
      <header className="flex h-20 shrink-0 items-center gap-4 border-b px-6 pt-4">
        <div className="h-5 w-32 animate-pulse rounded bg-muted" />
        <div className="h-5 w-48 animate-pulse rounded bg-muted" />
      </header>
    );
  }

  const statusColor =
    STATUS_COLORS[caseItem.status] ?? "bg-gray-100 text-gray-800";

  return (
    <header className="flex h-20 shrink-0 items-center gap-4 border-b px-6 pt-4">
      <div className="flex flex-1 items-center gap-4 overflow-hidden">
        <span className="shrink-0 font-medium text-muted-foreground">
          {caseItem.caseNumber}
        </span>
        <span className="truncate font-semibold text-lg">{caseItem.title}</span>
        <Badge className={cn(statusColor)} variant="static">
          {STATUS_LABELS[caseItem.status] ?? caseItem.status}
        </Badge>
      </div>
      {!isInChatView && (
        <EditCaseButton caseItem={caseItem} onSuccess={refetch} />
      )}
      {isInChatView && <CaseDocumentsSheet caseId={caseId} />}
    </header>
  );
}
