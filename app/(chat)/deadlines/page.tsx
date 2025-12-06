"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isBefore,
  isSameDay,
  isSameMonth,
  isToday,
  startOfMonth,
  startOfWeek,
  subMonths,
} from "date-fns";
import { pl } from "date-fns/locale";
import {
  AlertTriangleIcon,
  CalendarIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ClockIcon,
  PencilIcon,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import {
  casePrioritySchema,
  caseStatusSchema,
  caseTypeSchema,
} from "@/app/(chat)/api/cases/schema";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import type { AdministrativeCase } from "@/features/cases/db";
import { useCases } from "@/features/cases/hooks/use-cases";
import { useUpdateCase } from "@/features/cases/hooks/use-update-case";
import { cn } from "@/lib/utils";

const STATUS_LABELS: Record<string, string> = {
  nowa: "Nowa",
  w_toku: "W toku",
  oczekuje_na_dokumenty: "Oczekuje na dokumenty",
  do_rozstrzygniecia: "Do rozstrzygnięcia",
  zakonczona: "Zakończona",
  zawieszona: "Zawieszona",
  umorzona: "Umorzona",
};

const TYPE_LABELS: Record<string, string> = {
  kategoryzacja_hotelu: "Kategoryzacja hotelu",
  zakaz_dzialalnosci: "Zakaz działalności",
  kwalifikacje_zawodowe: "Kwalifikacje zawodowe",
  program_wsparcia: "Program wsparcia",
  kontrola_podmiotu: "Kontrola podmiotu",
  inne: "Inne",
};

const PRIORITY_COLORS: Record<string, string> = {
  niski: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300",
  normalny: "bg-sky-100 text-sky-700 dark:bg-sky-900 dark:text-sky-300",
  wysoki:
    "bg-amber-100 text-amber-700 dark:bg-amber-900/50 dark:text-amber-300",
  pilny: "bg-rose-100 text-rose-700 dark:bg-rose-900/50 dark:text-rose-300",
};

const PRIORITY_LABELS: Record<string, string> = {
  niski: "Niski",
  normalny: "Normalny",
  wysoki: "Wysoki",
  pilny: "Pilny",
};

const WEEKDAYS = ["Pon", "Wt", "Śr", "Czw", "Pt", "Sob", "Nd"];

// Edit case form schema
const editCaseFormSchema = z.object({
  title: z
    .string()
    .min(1, "Tytuł jest wymagany")
    .max(500, "Tytuł może mieć maksymalnie 500 znaków"),
  description: z
    .string()
    .max(5000, "Opis może mieć maksymalnie 5000 znaków")
    .optional()
    .or(z.literal("")),
  type: caseTypeSchema,
  status: caseStatusSchema,
  priority: casePrioritySchema,
  deadlineAt: z.string().optional().or(z.literal("")),
});

type EditCaseFormData = z.infer<typeof editCaseFormSchema>;

function getDaysUntilDeadline(deadlineAt: Date): number {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const deadline = new Date(deadlineAt);
  deadline.setHours(0, 0, 0, 0);
  return Math.ceil(
    (deadline.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)
  );
}

function getDeadlineUrgency(
  daysUntil: number
): "overdue" | "urgent" | "soon" | "normal" {
  if (daysUntil < 0) {
    return "overdue";
  }
  if (daysUntil <= 3) {
    return "urgent";
  }
  if (daysUntil <= 7) {
    return "soon";
  }
  return "normal";
}

function DeadlineCard({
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

function EditCaseSheet({
  caseItem,
  open,
  onOpenChange,
}: {
  caseItem: AdministrativeCase | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const updateCase = useUpdateCase();

  const form = useForm<EditCaseFormData>({
    resolver: zodResolver(editCaseFormSchema),
    defaultValues: {
      title: "",
      description: "",
      type: "inne",
      status: "nowa",
      priority: "normalny",
      deadlineAt: "",
    },
  });

  // Reset form when case changes
  useEffect(() => {
    if (caseItem) {
      form.reset({
        title: caseItem.title,
        description: caseItem.description ?? "",
        type: caseItem.type,
        status: caseItem.status,
        priority: caseItem.priority,
        deadlineAt: caseItem.deadlineAt
          ? format(new Date(caseItem.deadlineAt), "yyyy-MM-dd")
          : "",
      });
    }
  }, [caseItem, form]);

  const onSubmit = async (data: EditCaseFormData) => {
    if (!caseItem) {
      return;
    }

    try {
      await updateCase.mutateAsync({
        id: caseItem.id,
        data: {
          title: data.title,
          description: data.description || null,
          type: data.type,
          status: data.status,
          priority: data.priority,
          deadlineAt: data.deadlineAt ? new Date(data.deadlineAt) : null,
        },
      });
      toast.success("Sprawa została zaktualizowana");
      onOpenChange(false);
    } catch {
      toast.error("Nie udało się zaktualizować sprawy");
    }
  };

  return (
    <Sheet onOpenChange={onOpenChange} open={open}>
      <SheetContent className="flex flex-col overflow-hidden sm:max-w-lg">
        <SheetHeader>
          <SheetTitle>Edytuj sprawę</SheetTitle>
          <SheetDescription>
            {caseItem?.caseNumber ?? "Ładowanie..."}
          </SheetDescription>
        </SheetHeader>

        <Form {...form}>
          <form
            className="flex flex-1 flex-col gap-4 overflow-auto py-4"
            onSubmit={form.handleSubmit(onSubmit)}
          >
            {/* Title */}
            <FormField
              control={form.control}
              name="title"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Tytuł sprawy *</FormLabel>
                  <FormControl>
                    <Input placeholder="Wpisz tytuł sprawy..." {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Description */}
            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Opis</FormLabel>
                  <FormControl>
                    <Textarea
                      placeholder="Szczegółowy opis sprawy..."
                      rows={3}
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Type and Status row */}
            <div className="grid grid-cols-2 gap-4">
              {/* Type */}
              <FormField
                control={form.control}
                name="type"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Typ sprawy</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Wybierz typ" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {Object.entries(TYPE_LABELS).map(([value, label]) => (
                          <SelectItem key={value} value={value}>
                            {label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Status */}
              <FormField
                control={form.control}
                name="status"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Status</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Wybierz status" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {Object.entries(STATUS_LABELS).map(([value, label]) => (
                          <SelectItem key={value} value={value}>
                            {label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            {/* Priority and Deadline row */}
            <div className="grid grid-cols-2 gap-4">
              {/* Priority */}
              <FormField
                control={form.control}
                name="priority"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Priorytet</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Wybierz priorytet" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {Object.entries(PRIORITY_LABELS).map(
                          ([value, label]) => (
                            <SelectItem key={value} value={value}>
                              {label}
                            </SelectItem>
                          )
                        )}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Deadline */}
              <FormField
                control={form.control}
                name="deadlineAt"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Termin realizacji</FormLabel>
                    <FormControl>
                      <Input type="date" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <SheetFooter className="mt-auto pt-4">
              <Button
                onClick={() => onOpenChange(false)}
                type="button"
                variant="outline"
              >
                Anuluj
              </Button>
              <Button disabled={updateCase.isPending} type="submit">
                {updateCase.isPending ? "Zapisywanie..." : "Zapisz zmiany"}
              </Button>
            </SheetFooter>
          </form>
        </Form>
      </SheetContent>
    </Sheet>
  );
}

function CalendarDay({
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

        {/* Stats */}
        <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
          <div className="rounded-xl border bg-card p-4 shadow-sm">
            <p className="text-muted-foreground text-sm">Wszystkie terminy</p>
            <p className="mt-1 font-bold text-2xl">
              {casesWithDeadlines.length}
            </p>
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
            <p className="text-sky-700 text-sm dark:text-sky-300">
              Ten tydzień
            </p>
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
            <Card className="flex-1">
              <CardHeader className="pb-4">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-xl capitalize">
                    {format(currentMonth, "LLLL yyyy", { locale: pl })}
                  </CardTitle>
                  <div className="flex items-center gap-2">
                    <Button onClick={goToToday} size="sm" variant="outline">
                      Dzisiaj
                    </Button>
                    <Button
                      onClick={() => navigateMonth("prev")}
                      size="icon"
                      variant="ghost"
                    >
                      <ChevronLeftIcon className="h-4 w-4" />
                    </Button>
                    <Button
                      onClick={() => navigateMonth("next")}
                      size="icon"
                      variant="ghost"
                    >
                      <ChevronRightIcon className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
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
                          selectedDate ? isSameDay(date, selectedDate) : false
                        }
                        key={dateKey}
                        onSelect={setSelectedDate}
                      />
                    );
                  })}
                </div>

                {/* Legend */}
                <div className="mt-6 flex flex-wrap items-center gap-4 border-t pt-4 text-xs">
                  <div className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-rose-500" />
                    <span className="text-muted-foreground">
                      Przeterminowane
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
                    <span className="text-muted-foreground">
                      Pilne (≤3 dni)
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-sky-500" />
                    <span className="text-muted-foreground">Planowane</span>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Sidebar - Selected date or upcoming */}
            <div className="flex w-80 flex-col gap-4 overflow-hidden">
              {/* Selected date details */}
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
                            onEdit={handleEditCase}
                          />
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              ) : (
                <Card className="flex flex-1 flex-col overflow-hidden">
                  <CardHeader className="shrink-0 pb-3">
                    <CardTitle className="text-lg">
                      Nadchodzące terminy
                    </CardTitle>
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
                            onEdit={handleEditCase}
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
          </div>
        )}
      </div>

      {/* Edit Case Sheet */}
      <EditCaseSheet
        caseItem={editingCase}
        onOpenChange={handleEditSheetChange}
        open={isEditSheetOpen}
      />
    </div>
  );
}
