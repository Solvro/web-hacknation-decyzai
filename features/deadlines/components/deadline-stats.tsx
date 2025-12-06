import type { AdministrativeCase } from "@/features/cases/db";

import { getDaysUntilDeadline } from "../utils";

export function DeadlineStats({
    casesWithDeadlines,
    overdueCases,
    upcomingDeadlines,
}: {
    casesWithDeadlines: AdministrativeCase[];
    overdueCases: AdministrativeCase[];
    upcomingDeadlines: AdministrativeCase[];
}) {
    return (
        <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div className="rounded-xl border bg-card p-4 shadow-sm">
                <p className="text-muted-foreground text-sm">Wszystkie terminy</p>
                <p className="mt-1 font-bold text-2xl">{casesWithDeadlines.length}</p>
            </div>
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 shadow-sm dark:border-rose-800 dark:bg-rose-950/30">
                <p className="text-rose-700 text-sm dark:text-rose-300">
                    Przeterminowane
                </p>
                <p className="mt-1 font-bold text-2xl text-rose-600">
                    {overdueCases.length}
                </p>
            </div>
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 shadow-sm dark:border-amber-800 dark:bg-amber-950/30">
                <p className="text-amber-700 text-sm dark:text-amber-300">
                    Pilne (≤3 dni)
                </p>
                <p className="mt-1 font-bold text-2xl text-amber-600">
                    {
                        upcomingDeadlines.filter((c) => {
                            if (!c.deadlineAt) {
                                return false;
                            }
                            const days = getDaysUntilDeadline(new Date(c.deadlineAt));
                            return days >= 0 && days <= 3;
                        }).length
                    }
                </p>
            </div>
            <div className="rounded-xl border border-sky-200 bg-sky-50 p-4 shadow-sm dark:border-sky-800 dark:bg-sky-950/30">
                <p className="text-sky-700 text-sm dark:text-sky-300">Ten tydzień</p>
                <p className="mt-1 font-bold text-2xl text-sky-600">
                    {
                        upcomingDeadlines.filter((c) => {
                            if (!c.deadlineAt) {
                                return false;
                            }
                            const days = getDaysUntilDeadline(new Date(c.deadlineAt));
                            return days >= 0 && days <= 7;
                        }).length
                    }
                </p>
            </div>
        </div>
    );
}
