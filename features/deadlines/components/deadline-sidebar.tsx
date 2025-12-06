import { format } from "date-fns";
import { pl } from "date-fns/locale";

import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from "@/components/ui/card";
import type { AdministrativeCase } from "@/features/cases/db";

import { DeadlineCard } from "./deadline-card";

export function DeadlineSidebar({
    selectedDate,
    selectedDateCases,
    upcomingDeadlines,
    onEditCase,
}: {
    selectedDate: Date | null;
    selectedDateCases: AdministrativeCase[];
    upcomingDeadlines: AdministrativeCase[];
    onEditCase: (caseItem: AdministrativeCase) => void;
}) {
    return (
        <div className="flex w-80 flex-col gap-4 overflow-hidden">
            {selectedDate ? (
                <Card className="flex flex-1 flex-col overflow-hidden">
                    <CardHeader className="shrink-0 pb-3">
                        <CardTitle className="text-lg">
                            {format(selectedDate, "d MMMM yyyy", { locale: pl })}
                        </CardTitle>
                        <CardDescription>
                            {selectedDateCases.length === 0
                                ? "Brak terminów"
                                : `${selectedDateCases.length} termin${selectedDateCases.length === 1 ? "" : selectedDateCases.length < 5 ? "y" : "ów"}`}
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="flex-1 overflow-auto">
                        {selectedDateCases.length === 0 ? (
                            <p className="py-8 text-center text-muted-foreground text-sm">
                                Brak spraw z terminem na ten dzień
                            </p>
                        ) : (
                            <div className="space-y-3">
                                {selectedDateCases.map((caseItem) => (
                                    <DeadlineCard
                                        caseItem={caseItem}
                                        key={caseItem.id}
                                        onEdit={onEditCase}
                                    />
                                ))}
                            </div>
                        )}
                    </CardContent>
                </Card>
            ) : (
                <Card className="flex flex-1 flex-col overflow-hidden">
                    <CardHeader className="shrink-0 pb-3">
                        <CardTitle className="text-lg">Nadchodzące terminy</CardTitle>
                        <CardDescription>Najbliższe 30 dni</CardDescription>
                    </CardHeader>
                    <CardContent className="flex-1 overflow-auto">
                        {upcomingDeadlines.length === 0 ? (
                            <p className="py-8 text-center text-muted-foreground text-sm">
                                Brak nadchodzących terminów
                            </p>
                        ) : (
                            <div className="space-y-3">
                                {upcomingDeadlines.slice(0, 10).map((caseItem) => (
                                    <DeadlineCard
                                        caseItem={caseItem}
                                        key={caseItem.id}
                                        onEdit={onEditCase}
                                    />
                                ))}
                                {upcomingDeadlines.length > 10 && (
                                    <p className="pt-2 text-center text-muted-foreground text-sm">
                                        +{upcomingDeadlines.length - 10} więcej
                                    </p>
                                )}
                            </div>
                        )}
                    </CardContent>
                </Card>
            )}
        </div>
    );
}
