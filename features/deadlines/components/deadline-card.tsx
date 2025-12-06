import { AlertTriangleIcon, ClockIcon, PencilIcon } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { AdministrativeCase } from "@/features/cases/db";
import {
    PRIORITY_LABELS,
    STATUS_LABELS,
} from "@/features/cases/components/labels";
import { cn } from "@/lib/utils";

import { PRIORITY_COLORS } from "../constants";
import { getDaysUntilDeadline, getDeadlineUrgency } from "../utils";

export function DeadlineCard({
    caseItem,
    onEdit,
}: {
    caseItem: AdministrativeCase;
    onEdit: (caseItem: AdministrativeCase) => void;
}) {
    const daysUntil = caseItem.deadlineAt
        ? getDaysUntilDeadline(new Date(caseItem.deadlineAt))
        : null;
    const urgency = daysUntil !== null ? getDeadlineUrgency(daysUntil) : "normal";

    return (
        <div
            className={cn(
                "group rounded-lg border p-3 transition-all hover:shadow-md",
                urgency === "overdue" &&
                "border-rose-300 bg-rose-50 dark:border-rose-800 dark:bg-rose-950/30",
                urgency === "urgent" &&
                "border-amber-300 bg-amber-50 dark:border-amber-800 dark:bg-amber-950/30",
                urgency === "soon" &&
                "border-sky-300 bg-sky-50 dark:border-sky-800 dark:bg-sky-950/30",
                urgency === "normal" && "border-border bg-card"
            )}
        >
            <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                    <h4 className="truncate font-medium text-sm">{caseItem.title}</h4>
                    <p className="truncate text-muted-foreground text-xs">
                        {caseItem.caseNumber}
                    </p>
                </div>
                <div className="flex items-center gap-1">
                    <Button
                        className="h-7 w-7 opacity-0 transition-opacity group-hover:opacity-100"
                        onClick={() => onEdit(caseItem)}
                        size="icon"
                        variant="ghost"
                    >
                        <PencilIcon className="h-3.5 w-3.5" />
                    </Button>
                    <Badge
                        className={cn(
                            "shrink-0 text-xs",
                            PRIORITY_COLORS[caseItem.priority]
                        )}
                        variant="outline"
                    >
                        {PRIORITY_LABELS[caseItem.priority]}
                    </Badge>
                </div>
            </div>
            {caseItem.deadlineAt && (
                <div className="mt-2 flex items-center gap-1.5 text-xs">
                    {urgency === "overdue" ? (
                        <AlertTriangleIcon className="h-3.5 w-3.5 text-rose-600" />
                    ) : (
                        <ClockIcon className="h-3.5 w-3.5 text-muted-foreground" />
                    )}
                    <span
                        className={cn(
                            urgency === "overdue" && "font-medium text-rose-600",
                            urgency === "urgent" && "font-medium text-amber-600",
                            urgency === "soon" && "text-sky-600"
                        )}
                    >
                        {urgency === "overdue"
                            ? `Przeterminowane (${Math.abs(daysUntil ?? 0)} dni temu)`
                            : daysUntil === 0
                                ? "Dzisiaj"
                                : daysUntil === 1
                                    ? "Jutro"
                                    : `Za ${daysUntil} dni`}
                    </span>
                </div>
            )}
            <div className="mt-2">
                <span className="rounded-full bg-muted px-2 py-0.5 text-muted-foreground text-xs">
                    {STATUS_LABELS[caseItem.status] ?? caseItem.status}
                </span>
            </div>
        </div>
    );
}
