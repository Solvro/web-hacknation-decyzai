"use client";

import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isBefore,
  startOfMonth,
  startOfWeek,
  subMonths,
} from "date-fns";
import { AlertTriangleIcon, CalendarIcon } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EditCaseSheet } from "@/features/cases/components/edit-case-sheet";
import type { AdministrativeCase } from "@/features/cases/db";
import { useCases } from "@/features/cases/hooks/use-cases";
import { CalendarGrid } from "@/features/deadlines/components/calendar-grid";
import { CalendarHeader } from "@/features/deadlines/components/calendar-header";
import { DeadlineSidebar } from "@/features/deadlines/components/deadline-sidebar";
import { DeadlineStats } from "@/features/deadlines/components/deadline-stats";

export default function DeadlinesPage() {
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [editingCase, setEditingCase] = useState<AdministrativeCase | null>(
    null
  );
  const [isEditSheetOpen, setIsEditSheetOpen] = useState(false);

  const { data, isLoading, error } = useCases();

  const handleEditCase = (caseItem: AdministrativeCase) => {
    setEditingCase(caseItem);
    setIsEditSheetOpen(true);
  };

  const handleEditSheetChange = (open: boolean) => {
    setIsEditSheetOpen(open);
    if (!open) {
      setEditingCase(null);
    }
  };

  // Filter cases with deadlines
  const casesWithDeadlines = useMemo(() => {
    if (!data?.cases) {
      return [];
    }
    return data.cases.filter(
      (c) =>
        c.deadlineAt && c.status !== "zakonczona" && c.status !== "umorzona"
    );
  }, [data?.cases]);

  // Group cases by deadline date
  const casesByDate = useMemo(() => {
    const map = new Map<string, AdministrativeCase[]>();
    for (const caseItem of casesWithDeadlines) {
      if (caseItem.deadlineAt) {
        const dateKey = format(new Date(caseItem.deadlineAt), "yyyy-MM-dd");
        const existing = map.get(dateKey) || [];
        map.set(dateKey, [...existing, caseItem]);
      }
    }
    return map;
  }, [casesWithDeadlines]);

  // Get upcoming deadlines (next 30 days)
  const upcomingDeadlines = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const thirtyDaysFromNow = addMonths(today, 1);

    return casesWithDeadlines
      .filter((c) => {
        if (!c.deadlineAt) {
          return false;
        }
        const deadline = new Date(c.deadlineAt);
        return isBefore(deadline, thirtyDaysFromNow);
      })
      .sort((a, b) => {
        const dateA = a.deadlineAt ? new Date(a.deadlineAt) : new Date(0);
        const dateB = b.deadlineAt ? new Date(b.deadlineAt) : new Date(0);
        return dateA.getTime() - dateB.getTime();
      });
  }, [casesWithDeadlines]);

  // Get overdue cases
  const overdueCases = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return casesWithDeadlines.filter((c) => {
      if (!c.deadlineAt) {
        return false;
      }
      const deadline = new Date(c.deadlineAt);
      return isBefore(deadline, today);
    });
  }, [casesWithDeadlines]);

  // Calendar days
  const calendarDays = useMemo(() => {
    const start = startOfWeek(startOfMonth(currentMonth), { weekStartsOn: 1 });
    const end = endOfWeek(endOfMonth(currentMonth), { weekStartsOn: 1 });
    return eachDayOfInterval({ start, end });
  }, [currentMonth]);

  // Cases for selected date
  const selectedDateCases = useMemo(() => {
    if (!selectedDate) {
      return [];
    }
    const dateKey = format(selectedDate, "yyyy-MM-dd");
    return casesByDate.get(dateKey) || [];
  }, [selectedDate, casesByDate]);

  const navigateMonth = (direction: "prev" | "next") => {
    setCurrentMonth((prev) =>
      direction === "prev" ? subMonths(prev, 1) : addMonths(prev, 1)
    );
  };

  const goToToday = () => {
    setCurrentMonth(new Date());
    setSelectedDate(new Date());
  };

  return (
    <div className="flex h-full flex-col overflow-hidden">
      {/* Header */}
      <div className="border-b bg-gradient-to-r from-indigo-500/10 via-purple-500/10 to-pink-500/10 px-6 py-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="flex items-center gap-3 font-bold text-3xl tracking-tight">
              <CalendarIcon className="h-8 w-8 text-indigo-600 dark:text-indigo-400" />
              Kalendarz Terminów
            </h1>
            <p className="mt-1 text-muted-foreground">
              Przeglądaj nadchodzące terminy spraw administracyjnych
            </p>
          </div>
          <Link href="/cases">
            <Button variant="outline">Wróć do spraw</Button>
          </Link>
        </div>

        <DeadlineStats
          casesWithDeadlines={casesWithDeadlines}
          overdueCases={overdueCases}
          upcomingDeadlines={upcomingDeadlines}
        />
      </div>

      {/* Main Content */}
      <div className="flex flex-1 overflow-hidden">
        {isLoading ? (
          <div className="flex flex-1 items-center justify-center">
            <div className="text-center">
              <div className="mx-auto h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
              <p className="mt-4 text-muted-foreground">
                Ładowanie terminów...
              </p>
            </div>
          </div>
        ) : error ? (
          <div className="flex flex-1 items-center justify-center">
            <div className="text-center text-rose-500">
              <AlertTriangleIcon className="mx-auto h-12 w-12" />
              <p className="mt-4">Błąd: {error.message}</p>
            </div>
          </div>
        ) : (
          <div className="flex flex-1 gap-6 overflow-hidden p-6">
            {/* Calendar */}
            <Card className="flex min-w-0 flex-1 flex-col overflow-hidden lg:flex-[2]">
              <CalendarHeader
                currentMonth={currentMonth}
                onGoToToday={goToToday}
                onNavigateMonth={navigateMonth}
              />
              <CardContent className="flex-1 overflow-y-auto">
                <CalendarGrid
                  calendarDays={calendarDays}
                  casesByDate={casesByDate}
                  currentMonth={currentMonth}
                  onSelectDate={setSelectedDate}
                  selectedDate={selectedDate}
                />
              </CardContent>
            </Card>

            <DeadlineSidebar
              onEditCase={handleEditCase}
              selectedDate={selectedDate}
              selectedDateCases={selectedDateCases}
              upcomingDeadlines={upcomingDeadlines}
            />
          </div>
        )}
      </div>

      <EditCaseSheet
        caseItem={editingCase}
        onOpenChange={handleEditSheetChange}
        open={isEditSheetOpen}
      />
    </div>
  );
}
