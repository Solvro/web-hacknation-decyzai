import { format } from "date-fns";
import { pl } from "date-fns/locale";
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { CardHeader, CardTitle } from "@/components/ui/card";

export function CalendarHeader({
    currentMonth,
    onNavigateMonth,
    onGoToToday,
}: {
    currentMonth: Date;
    onNavigateMonth: (direction: "prev" | "next") => void;
    onGoToToday: () => void;
}) {
    return (
        <CardHeader className="pb-4">
            <div className="flex items-center justify-between">
                <CardTitle className="text-xl capitalize">
                    {format(currentMonth, "LLLL yyyy", { locale: pl })}
                </CardTitle>
                <div className="flex items-center gap-2">
                    <Button onClick={onGoToToday} size="sm" variant="outline">
                        Dzisiaj
                    </Button>
                    <Button
                        onClick={() => onNavigateMonth("prev")}
                        size="icon"
                        variant="ghost"
                    >
                        <ChevronLeftIcon className="h-4 w-4" />
                    </Button>
                    <Button
                        onClick={() => onNavigateMonth("next")}
                        size="icon"
                        variant="ghost"
                    >
                        <ChevronRightIcon className="h-4 w-4" />
                    </Button>
                </div>
            </div>
        </CardHeader>
    );
}
