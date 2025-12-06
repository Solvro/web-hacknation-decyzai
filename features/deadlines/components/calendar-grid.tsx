import { format } from "date-fns";

import type { AdministrativeCase } from "@/features/cases/db";

import { WEEKDAYS } from "../constants";
import { CalendarDay } from "./calendar-day";

export function CalendarGrid({
    calendarDays,
    currentMonth,
    casesByDate,
    selectedDate,
    onSelectDate,
}: {
    calendarDays: Date[];
    currentMonth: Date;
    casesByDate: Map<string, AdministrativeCase[]>;
    selectedDate: Date | null;
    onSelectDate: (date: Date) => void;
}) {
    return (
        <>
            {/* Weekday headers */}
            <div className="mb-2 grid grid-cols-7 gap-1">
                {WEEKDAYS.map((day) => (
                    <div
                        className="py-2 text-center font-medium text-muted-foreground text-xs"
                        key={day}
                    >
                        {day}
                    </div>
                ))}
            </div>
            {/* Calendar grid */}
            <div className="grid grid-cols-7 gap-1">
                {calendarDays.map((date) => {
                    const dateKey = format(date, "yyyy-MM-dd");
                    const dayCases = casesByDate.get(dateKey) || [];
                    return (
                        <CalendarDay
                            cases={dayCases}
                            currentMonth={currentMonth}
                            date={date}
                            isSelected={
                                selectedDate
                                    ? date.toDateString() === selectedDate.toDateString()
                                    : false
                            }
                            key={dateKey}
                            onSelect={onSelectDate}
                        />
                    );
                })}
            </div>

            {/* Legend */}
            <div className="mt-6 flex flex-wrap items-center gap-4 border-t pt-4 text-xs">
                <div className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-rose-500" />
                    <span className="text-muted-foreground">Przeterminowane</span>
                </div>
                <div className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
                    <span className="text-muted-foreground">Pilne (≤3 dni)</span>
                </div>
                <div className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-sky-500" />
                    <span className="text-muted-foreground">Planowane</span>
                </div>
            </div>
        </>
    );
}
