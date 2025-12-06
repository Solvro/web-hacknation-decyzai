import {
    CardDescription,
    CardHeader,
    CardTitle,
} from "@/components/ui/card";
import type { AdministrativeCase } from "@/features/cases/db";

import { PRIORITY_LABELS, STATUS_LABELS } from "./labels";

interface CaseDetailsHeaderProps {
    caseItem: AdministrativeCase;
}

export function CaseDetailsHeader({ caseItem }: CaseDetailsHeaderProps) {
    return (
        <CardHeader>
            <div className="flex items-start justify-between">
                <div>
                    <CardTitle className="text-3xl">{caseItem.title}</CardTitle>
                    <CardDescription className="mt-2 text-base">
                        Numer sprawy: {caseItem.caseNumber}
                    </CardDescription>
                </div>
                <div className="flex gap-2">
                    <span className="rounded-lg bg-blue-100 px-3 py-1.5 text-blue-800 text-sm">
                        {STATUS_LABELS[caseItem.status] ?? caseItem.status}
                    </span>
                    <span className="rounded-lg bg-yellow-100 px-3 py-1.5 text-yellow-800 text-sm">
                        {PRIORITY_LABELS[caseItem.priority] ?? caseItem.priority}
                    </span>
                </div>
            </div>
        </CardHeader>
    );
}
