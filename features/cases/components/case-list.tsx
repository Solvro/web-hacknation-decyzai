"use client";

import { PencilIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from "@/components/ui/card";
import type { AdministrativeCase } from "@/features/cases/db";
import { useDeleteCase } from "@/features/cases/hooks/use-delete-case";

import { PRIORITY_LABELS, STATUS_LABELS, TYPE_LABELS } from "./labels";

interface CaseListProps {
    cases: AdministrativeCase[];
    onEditCase: (caseItem: AdministrativeCase) => void;
    onRefetch: () => void;
}

export function CaseList({ cases, onEditCase, onRefetch }: CaseListProps) {
    const deleteCase = useDeleteCase();

    const handleDeleteCase = async (id: string) => {
        await deleteCase.mutateAsync(id);
        onRefetch();
    };

    if (cases.length === 0) {
        return (
            <div className="py-8 text-center text-muted-foreground">
                Brak spraw. Utwórz pierwszą sprawę powyżej.
            </div>
        );
    }

    return (
        <div className="grid gap-4">
            {cases.map((caseItem) => (
                <Card key={caseItem.id}>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <div>
                            <CardTitle className="text-xl">{caseItem.title}</CardTitle>
                            <CardDescription>
                                Nr: {caseItem.caseNumber} | Utworzono:{" "}
                                {new Date(caseItem.createdAt).toLocaleDateString("pl-PL")}
                                {caseItem.deadlineAt && (
                                    <>
                                        {" "}
                                        | Termin:{" "}
                                        {new Date(caseItem.deadlineAt).toLocaleDateString("pl-PL")}
                                    </>
                                )}
                            </CardDescription>
                        </div>
                        <div className="flex gap-2">
                            <Button
                                onClick={() => onEditCase(caseItem)}
                                size="sm"
                                variant="outline"
                            >
                                <PencilIcon className="mr-1 h-4 w-4" />
                                Edytuj
                            </Button>
                            <Button
                                disabled={deleteCase.isPending}
                                onClick={() => handleDeleteCase(caseItem.id)}
                                size="sm"
                                variant="destructive"
                            >
                                Usuń
                            </Button>
                        </div>
                    </CardHeader>
                    <CardContent>
                        <div className="flex gap-4 text-sm">
                            <span className="rounded bg-blue-100 px-2 py-1 text-blue-800">
                                {STATUS_LABELS[caseItem.status] ?? caseItem.status}
                            </span>
                            <span className="rounded bg-gray-100 px-2 py-1 text-gray-800">
                                {TYPE_LABELS[caseItem.type] ?? caseItem.type}
                            </span>
                            <span className="rounded bg-yellow-100 px-2 py-1 text-yellow-800">
                                {PRIORITY_LABELS[caseItem.priority] ?? caseItem.priority}
                            </span>
                        </div>
                        {caseItem.description ? (
                            <p className="mt-2 text-muted-foreground">
                                {caseItem.description}
                            </p>
                        ) : null}
                    </CardContent>
                </Card>
            ))}
        </div>
    );
}
