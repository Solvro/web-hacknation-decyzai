"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";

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
  FormDescription,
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
import { Textarea } from "@/components/ui/textarea";
import { useCases } from "@/features/cases/hooks/use-cases";
import { useCreateCase } from "@/features/cases/hooks/use-create-case";
import { useDeleteCase } from "@/features/cases/hooks/use-delete-case";

import {
  type CreateCaseFormData,
  createCaseFormDefaults,
  createCaseFormSchema,
} from "./schema";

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

const PRIORITY_LABELS: Record<string, string> = {
  niski: "Niski",
  normalny: "Normalny",
  wysoki: "Wysoki",
  pilny: "Pilny",
};

export default function CasesPage() {
  const [statusFilter, setStatusFilter] = useState<string | undefined>();
  const [isFormExpanded, setIsFormExpanded] = useState(false);

  const form = useForm<CreateCaseFormData>({
    resolver: zodResolver(createCaseFormSchema),
    defaultValues: createCaseFormDefaults,
  });

  const { data, isLoading, error, refetch } = useCases({
    status: statusFilter as
      | "nowa"
      | "w_toku"
      | "oczekuje_na_dokumenty"
      | "do_rozstrzygniecia"
      | "zakonczona"
      | "zawieszona"
      | "umorzona"
      | undefined,
  });

  const createCase = useCreateCase();
  const deleteCase = useDeleteCase();

  const onSubmit = async (formData: CreateCaseFormData) => {
    await createCase.mutateAsync({
      title: formData.title,
      description: formData.description || undefined,
      type: formData.type,
      priority: formData.priority,
      caseNumber: formData.caseNumber || undefined,
      deadlineAt: formData.deadlineAt,
    });

    form.reset(createCaseFormDefaults);
    setIsFormExpanded(false);
    refetch();
  };

  const handleDeleteCase = async (id: string) => {
    await deleteCase.mutateAsync(id);
    refetch();
  };

  return (
    <div className="container mx-auto p-6">
      <div className="mb-8">
        <h1 className="mb-2 font-bold text-3xl">Sprawy Administracyjne</h1>
        <p className="text-muted-foreground">
          Zarządzaj sprawami administracyjnymi w systemie
        </p>
      </div>

      {/* Create new case */}
      <Card className="mb-6">
        <CardHeader>
          <CardTitle>Nowa sprawa</CardTitle>
          <CardDescription>Utwórz nową sprawę administracyjną</CardDescription>
        </CardHeader>
        <CardContent>
          <Form {...form}>
            <form className="space-y-4" onSubmit={form.handleSubmit(onSubmit)}>
              {/* Title - always visible */}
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

              {/* Toggle for more fields */}
              {!isFormExpanded && (
                <Button
                  onClick={() => setIsFormExpanded(true)}
                  type="button"
                  variant="ghost"
                >
                  + Pokaż więcej opcji
                </Button>
              )}

              {/* Expanded form fields */}
              {isFormExpanded && (
                <>
                  {/* Case Number */}
                  <FormField
                    control={form.control}
                    name="caseNumber"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Numer sprawy</FormLabel>
                        <FormControl>
                          <Input placeholder="np. MSIT/2025/00001" {...field} />
                        </FormControl>
                        <FormDescription>
                          Opcjonalnie - zostanie wygenerowany automatycznie
                        </FormDescription>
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
                            rows={4}
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  {/* Type and Priority row */}
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    {/* Type */}
                    <FormField
                      control={form.control}
                      name="type"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Typ sprawy</FormLabel>
                          <Select
                            defaultValue={field.value}
                            onValueChange={field.onChange}
                          >
                            <FormControl>
                              <SelectTrigger>
                                <SelectValue placeholder="Wybierz typ" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              {Object.entries(TYPE_LABELS).map(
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

                    {/* Priority */}
                    <FormField
                      control={form.control}
                      name="priority"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Priorytet</FormLabel>
                          <Select
                            defaultValue={field.value}
                            onValueChange={field.onChange}
                          >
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
                  </div>

                  {/* Deadline */}
                  <FormField
                    control={form.control}
                    name="deadlineAt"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Termin realizacji</FormLabel>
                        <FormControl>
                          <Input
                            type="date"
                            {...field}
                            value={
                              field.value instanceof Date
                                ? field.value.toISOString().split("T")[0]
                                : (field.value ?? "")
                            }
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  {/* Collapse button */}
                  <Button
                    onClick={() => setIsFormExpanded(false)}
                    type="button"
                    variant="ghost"
                  >
                    − Ukryj opcje
                  </Button>
                </>
              )}

              {/* Submit buttons */}
              <div className="flex gap-2 pt-4">
                <Button disabled={createCase.isPending} type="submit">
                  {createCase.isPending ? "Tworzenie..." : "Utwórz sprawę"}
                </Button>
                {(form.formState.isDirty || isFormExpanded) && (
                  <Button
                    onClick={() => {
                      form.reset(createCaseFormDefaults);
                      setIsFormExpanded(false);
                    }}
                    type="button"
                    variant="outline"
                  >
                    Wyczyść
                  </Button>
                )}
              </div>
            </form>
          </Form>
        </CardContent>
      </Card>

      {/* Filters */}
      <div className="mb-6 flex gap-4">
        <Select
          onValueChange={(v) => setStatusFilter(v === "all" ? undefined : v)}
          value={statusFilter ?? "all"}
        >
          <SelectTrigger className="w-48">
            <SelectValue placeholder="Filtruj po statusie" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Wszystkie statusy</SelectItem>
            <SelectItem value="nowa">Nowe</SelectItem>
            <SelectItem value="w_toku">W toku</SelectItem>
            <SelectItem value="oczekuje_na_dokumenty">
              Oczekuje na dokumenty
            </SelectItem>
            <SelectItem value="do_rozstrzygniecia">
              Do rozstrzygnięcia
            </SelectItem>
            <SelectItem value="zakonczona">Zakończone</SelectItem>
            <SelectItem value="zawieszona">Zawieszone</SelectItem>
            <SelectItem value="umorzona">Umorzone</SelectItem>
          </SelectContent>
        </Select>

        <Button onClick={() => refetch()} variant="outline">
          Odśwież
        </Button>
      </div>

      {/* Cases list */}
      {isLoading ? (
        <div className="py-8 text-center">Ładowanie...</div>
      ) : error ? (
        <div className="py-8 text-center text-red-500">
          Błąd: {error.message}
        </div>
      ) : data?.cases.length === 0 ? (
        <div className="py-8 text-center text-muted-foreground">
          Brak spraw. Utwórz pierwszą sprawę powyżej.
        </div>
      ) : (
        <div className="grid gap-4">
          {data?.cases.map((caseItem) => (
            <Card key={caseItem.id}>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <div>
                  <CardTitle className="text-xl">{caseItem.title}</CardTitle>
                  <CardDescription>
                    Nr: {caseItem.caseNumber} | Utworzono:{" "}
                    {new Date(caseItem.createdAt).toLocaleDateString("pl-PL")}
                  </CardDescription>
                </div>
                <Button
                  disabled={deleteCase.isPending}
                  onClick={() => handleDeleteCase(caseItem.id)}
                  size="sm"
                  variant="destructive"
                >
                  Usuń
                </Button>
              </CardHeader>
              <CardContent>
                <div className="flex gap-4 text-sm">
                  <span className="rounded bg-blue-100 px-2 py-1 text-blue-800">
                    {STATUS_LABELS[caseItem.status] ?? caseItem.status}
                  </span>
                  <span className="rounded bg-gray-100 px-2 py-1 text-gray-800">
                    {TYPE_LABELS[caseItem.type] ?? caseItem.type}
                  </span>
                  <span className="rounded bg-yellow-100 px-2 py-1 text-yellow-800">
                    {PRIORITY_LABELS[caseItem.priority] ?? caseItem.priority}
                  </span>
                </div>
                {caseItem.description ? (
                  <p className="mt-2 text-muted-foreground">
                    {caseItem.description}
                  </p>
                ) : null}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Summary */}
      {data ? (
        <div className="mt-6 text-muted-foreground text-sm">
          Wyświetlono {data.cases.length} z {data.count} spraw
        </div>
      ) : null}
    </div>
  );
}
