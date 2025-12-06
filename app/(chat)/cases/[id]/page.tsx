"use client";

import { ArrowLeftIcon, PencilIcon } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState, useRef } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { CaseDetailsHeader } from "@/features/cases/components/case-details-header";
import { CaseDetailsInfo } from "@/features/cases/components/case-details-info";
import { CaseFileUpload } from "@/features/cases/components/case-file-upload";
import { EditCaseSheet } from "@/features/cases/components/edit-case-sheet";
import { useCase } from "@/features/cases/hooks/use-case";
import { CaseDocumentsList } from "@/features/documents/components/case-documents-list";

export default function CaseDetailsPage() {
    const params = useParams();
    const caseId = params.id as string;
    const [isEditSheetOpen, setIsEditSheetOpen] = useState(false);
    const documentsRefetchRef = useRef<(() => void) | null>(null);

    const { data: caseItem, isLoading, error, refetch } = useCase(caseId);

    const handleEditCase = () => {
        setIsEditSheetOpen(true);
    };

    const handleFileUploaded = () => {
        documentsRefetchRef.current?.();
    };

    if (isLoading) {
        return (
            <div className="container mx-auto p-6">
                <div className="py-8 text-center">Ładowanie...</div>
            </div>
        );
    }

    if (error || !caseItem) {
        return (
            <div className="container mx-auto p-6">
                <div className="py-8 text-center text-red-500">
                    Błąd: {error?.message ?? "Nie znaleziono sprawy"}
                </div>
            </div>
        );
    }

    return (
        <div className="container mx-auto flex h-screen flex-col overflow-hidden p-6">
            <div className="mb-6 flex flex-shrink-0 items-center justify-between">
                <Link href="/cases">
                    <Button size="sm" variant="ghost">
                        <ArrowLeftIcon className="mr-2 h-4 w-4" />
                        Powrót do listy
                    </Button>
                </Link>
                <Button onClick={handleEditCase} size="sm">
                    <PencilIcon className="mr-2 h-4 w-4" />
                    Edytuj sprawę
                </Button>
            </div>

            <div className="grid min-h-0 flex-1 grid-cols-1 gap-6 lg:grid-cols-3">
                <div className="space-y-6 overflow-y-auto lg:col-span-2">
                    <Card>
                        <CaseDetailsHeader caseItem={caseItem} />
                        <CardContent className="space-y-6">
                            <CaseDetailsInfo caseItem={caseItem} />

                            {caseItem.description && (
                                <div>
                                    <h3 className="mb-2 font-semibold text-muted-foreground text-sm">
                                        Opis sprawy
                                    </h3>
                                    <p className="whitespace-pre-wrap text-base leading-relaxed">
                                        {caseItem.description}
                                    </p>
                                </div>
                            )}
                        </CardContent>
                    </Card>

                    <CaseFileUpload caseId={caseId} onFileUploaded={handleFileUploaded} />
                </div>

                <div className="flex min-h-0 flex-col lg:col-span-1">
                    <CaseDocumentsList
                        caseId={caseId}
                        refetchRef={documentsRefetchRef}
                    />
                </div>
            </div>

            <EditCaseSheet
                caseItem={caseItem}
                onOpenChange={setIsEditSheetOpen}
                onSuccess={refetch}
                open={isEditSheetOpen}
            />
        </div>
    );
}
