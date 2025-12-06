"use client";

import { PlusIcon } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { CaseFilters } from "@/features/cases/components/case-filters";
import { CaseList } from "@/features/cases/components/case-list";
import { EditCaseSheet } from "@/features/cases/components/edit-case-sheet";
import type { AdministrativeCase } from "@/features/cases/db";
import { useCases } from "@/features/cases/hooks/use-cases";

export default function CasesPage() {
  const [statusFilter, setStatusFilter] = useState<string | undefined>();
  const [editingCase, setEditingCase] = useState<AdministrativeCase | null>(
    null
  );
  const [isSheetOpen, setIsSheetOpen] = useState(false);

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

  const handleEditCase = (caseItem: AdministrativeCase) => {
    setEditingCase(caseItem);
    setIsSheetOpen(true);
  };

  const handleCreateCase = () => {
    setEditingCase(null);
    setIsSheetOpen(true);
  };

  const handleSheetChange = (open: boolean) => {
    setIsSheetOpen(open);
    if (!open) {
      setEditingCase(null);
    }
  };

  return (
    <div className="container mx-auto p-6">
      <div className="mb-8 flex items-start justify-between">
        <div>
          <h1 className="mb-2 font-bold text-3xl">Sprawy Administracyjne</h1>
          <p className="text-muted-foreground">
            Zarządzaj sprawami administracyjnymi w systemie
          </p>
        </div>
        <Button onClick={handleCreateCase}>
          <PlusIcon className="mr-2 h-4 w-4" />
          Utwórz sprawę
        </Button>
      </div>

      <CaseFilters
        onRefetch={refetch}
        onStatusFilterChange={setStatusFilter}
        statusFilter={statusFilter}
      />

      {isLoading ? (
        <div className="py-8 text-center">Ładowanie...</div>
      ) : error ? (
        <div className="py-8 text-center text-red-500">
          Błąd: {error.message}
        </div>
      ) : (
        <>
          <CaseList
            cases={data?.cases ?? []}
            onEditCase={handleEditCase}
            onRefetch={refetch}
          />

          {data && (
            <div className="mt-6 text-muted-foreground text-sm">
              Wyświetlono {data.cases.length} z {data.count} spraw
            </div>
          )}
        </>
      )}

      <EditCaseSheet
        caseItem={editingCase}
        onOpenChange={handleSheetChange}
        onSuccess={refetch}
        open={isSheetOpen}
      />
    </div>
  );
}
