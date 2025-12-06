import type { AdministrativeCase } from "@/features/cases/db";

import { PRIORITY_LABELS, STATUS_LABELS, TYPE_LABELS } from "./labels";

interface CaseDetailsInfoProps {
    caseItem: AdministrativeCase;
}

export function CaseDetailsInfo({ caseItem }: CaseDetailsInfoProps) {
    return (
        <div className="grid gap-6 md:grid-cols-2">
            <div>
                <h3 className="mb-2 font-semibold text-muted-foreground text-sm">
                    Typ sprawy
                </h3>
                <p className="text-base">
                    {TYPE_LABELS[caseItem.type] ?? caseItem.type}
                </p>
            </div>
            <div>
                <h3 className="mb-2 font-semibold text-muted-foreground text-sm">
                    Status
                </h3>
                <p className="text-base">
                    {STATUS_LABELS[caseItem.status] ?? caseItem.status}
                </p>
            </div>
            <div>
                <h3 className="mb-2 font-semibold text-muted-foreground text-sm">
                    Priorytet
                </h3>
                <p className="text-base">
                    {PRIORITY_LABELS[caseItem.priority] ?? caseItem.priority}
                </p>
            </div>
            <div>
                <h3 className="mb-2 font-semibold text-muted-foreground text-sm">
                    Data utworzenia
                </h3>
                <p className="text-base">
                    {new Date(caseItem.createdAt).toLocaleDateString("pl-PL", {
                        year: "numeric",
                        month: "long",
                        day: "numeric",
                    })}
                </p>
            </div>
            {caseItem.deadlineAt && (
                <div>
                    <h3 className="mb-2 font-semibold text-muted-foreground text-sm">
                        Termin realizacji
                    </h3>
                    <p className="text-base">
                        {new Date(caseItem.deadlineAt).toLocaleDateString("pl-PL", {
                            year: "numeric",
                            month: "long",
                            day: "numeric",
                        })}
                    </p>
                </div>
            )}
            <div>
                <h3 className="mb-2 font-semibold text-muted-foreground text-sm">
                    Ostatnia aktualizacja
                </h3>
                <p className="text-base">
                    {new Date(caseItem.updatedAt).toLocaleDateString("pl-PL", {
                        year: "numeric",
                        month: "long",
                        day: "numeric",
                    })}
                </p>
            </div>
        </div>
    );
}
