import { format, isSameDay, isSameMonth, isToday } from "date-fns";

import type { AdministrativeCase } from "@/features/cases/db";
import { cn } from "@/lib/utils";

import { getDaysUntilDeadline } from "../utils";

export function CalendarDay({
    date,
    currentMonth,
    cases,
    isSelected,
    onSelect,
}: {
    date: Date;
    currentMonth: Date;
    cases: AdministrativeCase[];
    isSelected: boolean;
    onSelect: (date: Date) => void;
}) {
    const isCurrentMonth = isSameMonth(date, currentMonth);
    const today = isToday(date);
    const hasDeadlines = cases.length > 0;
    const hasOverdue = cases.some((c) => {
        if (!c.deadlineAt) {
            return false;
        }
        const daysUntil = getDaysUntilDeadline(new Date(c.deadlineAt));
        return daysUntil < 0;
    });
    const hasUrgent = cases.some((c) => {
        if (!c.deadlineAt) {
            return false;
        }
        const daysUntil = getDaysUntilDeadline(new Date(c.deadlineAt));
        return daysUntil >= 0 && daysUntil <= 3;
    });

    return (
        <button
            className={cn(
                "relative flex aspect-square w-full flex-col items-center justify-center rounded-lg p-1 text-sm transition-all hover:bg-accent",
                !isCurrentMonth && "text-muted-foreground/40",
                today && "ring-2 ring-primary ring-offset-2",
                isSelected && "bg-primary text-primary-foreground hover:bg-primary/90"
            )}
            onClick={() => onSelect(date)}
            type="button"
        >
            <span
                className={cn("font-medium", today && !isSelected && "text-primary")}
            >
                {format(date, "d")}
            </span>
            {hasDeadlines && (
                <div className="absolute bottom-1 flex gap-0.5">
                    {hasOverdue && (
                        <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
                    )}
                    {hasUrgent && !hasOverdue && (
                        <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                    )}
                    {!hasOverdue && !hasUrgent && (
                        <span className="h-1.5 w-1.5 rounded-full bg-sky-500" />
                    )}
                    {cases.length > 1 && (
                        <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground/50" />
                    )}
                </div>
            )}
        </button>
    );
}
