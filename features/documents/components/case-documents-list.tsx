"use client";

import { FileIcon, FileTextIcon, Loader2Icon, TrashIcon } from "lucide-react";
import { useState, useEffect, type MutableRefObject } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import type { CaseDocument } from "@/features/documents/db";
import { useCaseDocuments } from "@/features/documents/hooks/use-case-documents";
import { DOCUMENT_STATUS_LABELS, DOCUMENT_TYPE_LABELS, PROCESSING_STATUS_LABELS } from "../labels";


interface CaseDocumentsListProps {
    caseId: string;
    onDocumentDeleted?: () => void;
    refetchRef?: MutableRefObject<(() => void) | null>;
}

export function CaseDocumentsList({
    caseId,
    onDocumentDeleted,
    refetchRef,
}: CaseDocumentsListProps) {
    const { documents, isLoading, error, refetch } = useCaseDocuments(caseId);
    const [deletingId, setDeletingId] = useState<string | null>(null);
    const [documentToDelete, setDocumentToDelete] = useState<string | null>(null);

    // Expose refetch function via ref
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

    return (
        <>
            <Card className="flex h-full flex-col">
                <CardHeader className="flex-shrink-0">
                    <CardTitle className="text-lg">
                        Dokumenty ({documents?.length ?? 0})
                    </CardTitle>
                </CardHeader>
                <CardContent className="min-h-0 flex-1 overflow-y-auto">
                    {!documents || documents.length === 0 ? (
                        <div className="py-8 text-center text-muted-foreground">
                            Brak dokumentów
                        </div>
                    ) : (
                        <div className="space-y-3">
                            {documents.map((doc) => (
                                <DocumentItem
                                    key={doc.id}
                                    document={doc}
                                    onDelete={() => setDocumentToDelete(doc.id)}
                                    isDeleting={deletingId === doc.id}
                                />
                            ))}
                        </div>
                    )}
                </CardContent>
            </Card>

            <AlertDialog
                open={documentToDelete !== null}
                onOpenChange={(open) => !open && setDocumentToDelete(null)}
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
                            onClick={() => documentToDelete && handleDelete(documentToDelete)}
                            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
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
        <div className="flex items-start gap-3 rounded-lg border p-3 transition-colors hover:bg-accent/50">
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
                        <h4 className="truncate font-medium">{document.title}</h4>
                        {document.fileName && (
                            <p className="truncate text-muted-foreground text-sm">
                                {document.fileName}
                            </p>
                        )}
                    </div>
                    <Button
                        onClick={onDelete}
                        size="icon"
                        variant="ghost"
                        className="h-8 w-8 text-muted-foreground hover:text-destructive"
                        disabled={isDeleting}
                    >
                        {isDeleting ? (
                            <Loader2Icon className="h-4 w-4 animate-spin" />
                        ) : (
                            <TrashIcon className="h-4 w-4" />
                        )}
                    </Button>
                </div>

                <div className="mt-2 flex flex-wrap gap-2">
                    <Badge variant="outline" className="text-xs">
                        {DOCUMENT_TYPE_LABELS[document.type]}
                    </Badge>
                    <Badge variant="outline" className="text-xs">
                        {DOCUMENT_STATUS_LABELS[document.status]}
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
                    <div className="mt-2 text-muted-foreground text-sm italic">
                        {document.aiSummary}
                    </div>
                )}

                {document.fileUrl && (
                    <div className="mt-2">
                        <Button asChild size="sm" variant="outline">
                            <a
                                href={document.fileUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-xs"
                            >
                                Otwórz plik
                            </a>
                        </Button>
                    </div>
                )}
            </div>
        </div>
    );
}
