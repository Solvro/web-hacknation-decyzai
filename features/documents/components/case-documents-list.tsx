"use client";

import {
  FileIcon,
  FileTextIcon,
  InfoIcon,
  Loader2Icon,
  TrashIcon,
} from "lucide-react";
import { type MutableRefObject, useEffect, useState } from "react";
import { Response } from "@/components/elements/response";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { CaseDocument } from "@/features/documents/db";
import { useCaseDocuments } from "@/features/documents/hooks/use-case-documents";
import { DOCUMENT_TYPE_LABELS, PROCESSING_STATUS_LABELS } from "../labels";

interface CaseDocumentsListProps {
  caseId: string;
  onDocumentDeleted?: () => void;
  refetchRef?: MutableRefObject<(() => void) | null>;
  compact?: boolean;
}

export function CaseDocumentsList({
  caseId,
  onDocumentDeleted,
  refetchRef,
  compact = false,
}: CaseDocumentsListProps) {
  const { documents, isLoading, error, refetch } = useCaseDocuments(caseId);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [documentToDelete, setDocumentToDelete] = useState<string | null>(null);

  useEffect(() => {
    if (refetchRef) {
      refetchRef.current = refetch;
    }
  }, [refetch, refetchRef]);

  const handleDelete = async (documentId: string) => {
    setDeletingId(documentId);
    try {
      const response = await fetch(`/api/documents/${documentId}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        throw new Error("Failed to delete document");
      }

      await refetch();
      onDocumentDeleted?.();
    } catch (deleteError) {
      console.error("Error deleting document:", deleteError);
    } finally {
      setDeletingId(null);
      setDocumentToDelete(null);
    }
  };

  if (isLoading) {
    if (compact) {
      return (
        <div className="flex items-center justify-center py-8 text-muted-foreground">
          <Loader2Icon className="mr-2 h-4 w-4 animate-spin" />
          Ładowanie dokumentów...
        </div>
      );
    }
    return (
      <Card className="flex h-full flex-col">
        <CardHeader className="flex-shrink-0">
          <CardTitle className="text-lg">Dokumenty</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-1 items-center justify-center">
          <div className="flex items-center justify-center text-muted-foreground">
            <Loader2Icon className="mr-2 h-4 w-4 animate-spin" />
            Ładowanie dokumentów...
          </div>
        </CardContent>
      </Card>
    );
  }

  if (error) {
    if (compact) {
      return (
        <div className="py-8 text-center text-red-500">
          Błąd podczas ładowania dokumentów
        </div>
      );
    }
    return (
      <Card className="flex h-full flex-col">
        <CardHeader className="flex-shrink-0">
          <CardTitle className="text-lg">Dokumenty</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-1 items-center justify-center">
          <div className="text-center text-red-500">
            Błąd podczas ładowania dokumentów
          </div>
        </CardContent>
      </Card>
    );
  }

  const content = (
    <>
      {!documents || documents.length === 0 ? (
        <div className="py-8 text-center text-muted-foreground">
          Brak dokumentów
        </div>
      ) : (
        <div className="space-y-3">
          {documents.map((doc) => (
            <DocumentItem
              document={doc}
              isDeleting={deletingId === doc.id}
              key={doc.id}
              onDelete={() => setDocumentToDelete(doc.id)}
            />
          ))}
        </div>
      )}
    </>
  );

  return (
    <>
      {compact ? (
        <div className="space-y-4">
          <div className="text-muted-foreground text-sm">
            {documents?.length ?? 0}{" "}
            {documents?.length === 1 ? "dokument" : "dokumentów"}
          </div>
          {content}
        </div>
      ) : (
        <Card className="flex h-full flex-col">
          <CardHeader className="flex-shrink-0">
            <CardTitle className="text-lg">
              Dokumenty ({documents?.length ?? 0})
            </CardTitle>
          </CardHeader>
          <CardContent className="min-h-0 flex-1 overflow-y-auto">
            {content}
          </CardContent>
        </Card>
      )}

      <AlertDialog
        onOpenChange={(open) => !open && setDocumentToDelete(null)}
        open={documentToDelete !== null}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Usunąć dokument?</AlertDialogTitle>
            <AlertDialogDescription>
              Tej operacji nie można cofnąć. Dokument zostanie trwale usunięty.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Anuluj</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => documentToDelete && handleDelete(documentToDelete)}
            >
              Usuń
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

interface DocumentItemProps {
  document: CaseDocument;
  onDelete: () => void;
  isDeleting: boolean;
}

function DocumentItem({ document, onDelete, isDeleting }: DocumentItemProps) {
  const [showAiSummary, setShowAiSummary] = useState(false);

  const formatDate = (date: Date | null | undefined) => {
    if (!date) {
      return "—";
    }
    return new Date(date).toLocaleDateString("pl-PL", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const getProcessingStatusColor = (status: string | null) => {
    switch (status) {
      case "completed":
        return "bg-green-500/10 text-green-700 dark:text-green-400";
      case "processing":
        return "bg-blue-500/10 text-blue-700 dark:text-blue-400";
      case "failed":
        return "bg-red-500/10 text-red-700 dark:text-red-400";
      default:
        return "bg-yellow-500/10 text-yellow-700 dark:text-yellow-400";
    }
  };

  return (
    <div
      className="flex cursor-pointer items-start gap-3 rounded-lg border p-3"
      onClick={() => {
        if (document.fileUrl) {
          window.open(document.fileUrl, "_blank", "noopener,noreferrer");
        }
      }}
    >
      <div className="mt-1">
        {document.fileName?.endsWith(".pdf") ? (
          <FileTextIcon className="h-5 w-5 text-red-500" />
        ) : (
          <FileIcon className="h-5 w-5 text-muted-foreground" />
        )}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <h4 className="truncate font-normal">{document.title}</h4>
            {document.fileName && (
              <p className="truncate text-muted-foreground text-sm">
                {document.fileName}
              </p>
            )}
          </div>
          <Button
            className="h-8 w-8 text-muted-foreground"
            disabled={isDeleting}
            onClick={(e) => {
              e.stopPropagation();
              onDelete();
            }}
            size="icon"
            variant="ghost"
          >
            {isDeleting ? (
              <Loader2Icon className="h-4 w-4 animate-spin" />
            ) : (
              <TrashIcon className="h-4 w-4" />
            )}
          </Button>
        </div>

        <div className="mt-2 flex flex-wrap gap-2">
          <Badge className="text-xs" variant="outline">
            {DOCUMENT_TYPE_LABELS[document.type]}
          </Badge>
          {document.processingStatus && (
            <Badge
              className={`text-xs ${getProcessingStatusColor(document.processingStatus)}`}
            >
              {PROCESSING_STATUS_LABELS[document.processingStatus]}
            </Badge>
          )}
        </div>

        <div className="mt-2 text-muted-foreground text-xs">
          <div>Dodano: {formatDate(document.createdAt)}</div>
          {document.pageCount && <div>Strony: {document.pageCount}</div>}
        </div>

        {document.aiSummary && (
          <>
            <button
              className="mt-2 flex w-full items-center gap-1 text-muted-foreground text-sm hover:text-foreground"
              onClick={(e) => {
                e.stopPropagation();
                setShowAiSummary(true);
              }}
              type="button"
            >
              <InfoIcon className="h-4 w-4" />
              <span>Analiza AI</span>
            </button>

            <Dialog onOpenChange={setShowAiSummary} open={showAiSummary}>
              <DialogContent
                className="flex max-h-[80vh] max-w-2xl flex-col p-0"
                onClick={(e) => e.stopPropagation()}
              >
                <DialogHeader className="sticky top-0 border-b bg-background p-6">
                  <DialogTitle>Analiza AI dokumentu</DialogTitle>
                  <DialogDescription>{document.fileName}</DialogDescription>
                </DialogHeader>
                <div className="overflow-y-auto px-6 pb-6">
                  <div className="prose prose-sm max-w-none">
                    <Response>{document.aiSummary}</Response>
                  </div>
                </div>
              </DialogContent>
            </Dialog>
          </>
        )}
      </div>
    </div>
  );
}
