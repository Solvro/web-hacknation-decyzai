"use client";

import { PencilIcon, TrashIcon } from "lucide-react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import type { AdministrativeCase } from "@/features/cases/db";
import { useDeleteCase } from "@/features/cases/hooks/use-delete-case";

import { PRIORITY_LABELS, STATUS_LABELS, TYPE_LABELS } from "./labels";

interface CaseListProps {
  cases: AdministrativeCase[];
  onEditCase: (caseItem: AdministrativeCase) => void;
  onRefetch: () => void;
}

const getPriorityColor = (priority: string) => {
  switch (priority) {
    case "pilny":
      return "text-destructive";
    case "wysoki":
      return "text-amber-700";
    default:
      return "text-muted-foreground";
  }
};

const getStatusColor = (status: string) => {
  switch (status) {
    case "nowa":
      return "text-blue-700";
    case "w_trakcie":
      return "text-amber-600";
    case "zakonczona":
      return "text-green-700";
    default:
      return "text-muted-foreground";
  }
};

export function CaseList({ cases, onEditCase, onRefetch }: CaseListProps) {
  const router = useRouter();
  const deleteCase = useDeleteCase();

  const handleDeleteCase = async (id: string) => {
    await deleteCase.mutateAsync(id);
    onRefetch();
  };

  if (cases.length === 0) {
    return (
      <div className="py-12 text-center text-muted-foreground">
        Brak spraw do wyświetlenia
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-sm border border-border bg-card shadow-sm">
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr className="border-border border-b bg-muted/50">
              <th className="border-border border-r bg-muted/30 px-3 py-2 text-left font-semibold text-muted-foreground text-xs uppercase tracking-wider">
                Nr sprawy
              </th>
              <th className="border-border border-r px-3 py-2 text-left font-semibold text-muted-foreground text-xs uppercase tracking-wider">
                Typ
              </th>
              <th className="border-border border-r bg-muted/30 px-3 py-2 text-left font-semibold text-muted-foreground text-xs uppercase tracking-wider">
                Status
              </th>
              <th className="border-border border-r px-3 py-2 text-left font-semibold text-muted-foreground text-xs uppercase tracking-wider">
                Priorytet
              </th>
              <th className="border-border border-r bg-muted/30 px-3 py-2 text-left font-semibold text-muted-foreground text-xs uppercase tracking-wider">
                Termin
              </th>
              <th className="px-3 py-2 text-right font-semibold text-muted-foreground text-xs uppercase tracking-wider">
                Akcje
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {cases.map((caseItem, index) => (
              <tr
                className={`group cursor-pointer transition-colors hover:bg-accent/10 ${
                  index % 2 === 1 ? "bg-amber-50/30" : ""
                }`}
                key={caseItem.id}
                onClick={() => router.push(`/cases/${caseItem.id}`)}
              >
                <td className="border-border border-r bg-amber-50/20 px-3 py-2.5">
                  <span className="font-medium font-mono text-foreground text-sm">
                    {caseItem.caseNumber}
                  </span>
                </td>
                <td className="border-border border-r px-3 py-2.5">
                  <span className="text-foreground text-sm">
                    {TYPE_LABELS[caseItem.type] ?? caseItem.type}
                  </span>
                </td>
                <td className="border-border border-r bg-amber-50/20 px-3 py-2.5">
                  <span
                    className={`font-medium text-sm ${getStatusColor(
                      caseItem.status
                    )}`}
                  >
                    {STATUS_LABELS[caseItem.status] ?? caseItem.status}
                  </span>
                </td>
                <td className="border-border border-r px-3 py-2.5">
                  <span
                    className={`font-medium text-sm ${getPriorityColor(
                      caseItem.priority
                    )}`}
                  >
                    {PRIORITY_LABELS[caseItem.priority] ?? caseItem.priority}
                  </span>
                </td>
                <td className="border-border border-r bg-amber-50/20 px-3 py-2.5">
                  <span className="text-muted-foreground text-sm">
                    {caseItem.deadlineAt
                      ? new Date(caseItem.deadlineAt).toLocaleDateString(
                          "pl-PL"
                        )
                      : "—"}
                  </span>
                </td>
                <td
                  className="px-3 py-2.5"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="flex justify-end gap-1">
                    <Button
                      onClick={() => onEditCase(caseItem)}
                      size="sm"
                      variant="ghost"
                    >
                      <PencilIcon className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      disabled={deleteCase.isPending}
                      onClick={() => handleDeleteCase(caseItem.id)}
                      size="sm"
                      variant="ghost"
                    >
                      <TrashIcon className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
