"use client";

import { Button } from "@/components/ui/button";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";

interface CaseFiltersProps {
    statusFilter: string | undefined;
    onStatusFilterChange: (value: string | undefined) => void;
    onRefetch: () => void;
}

export function CaseFilters({
    statusFilter,
    onStatusFilterChange,
    onRefetch,
}: CaseFiltersProps) {
    return (
        <div className="mb-6 flex gap-4">
            <Select
                onValueChange={(v) =>
                    onStatusFilterChange(v === "all" ? undefined : v)
                }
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

            <Button onClick={() => onRefetch()} variant="outline">
                Odśwież
            </Button>
        </div>
    );
}
