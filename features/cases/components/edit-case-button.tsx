"use client";

import { PencilIcon } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import type { AdministrativeCase } from "@/features/cases/db";
import { EditCaseSheet } from "./edit-case-sheet";

interface EditCaseButtonProps {
  caseItem: AdministrativeCase;
  onSuccess?: () => void;
}

export function EditCaseButton({ caseItem, onSuccess }: EditCaseButtonProps) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <Button className="gap-2" onClick={() => setIsOpen(true)} size="sm">
        <PencilIcon className="h-4 w-4" />
        Edytuj sprawę
      </Button>
      <EditCaseSheet
        caseItem={caseItem}
        onOpenChange={setIsOpen}
        onSuccess={onSuccess}
        open={isOpen}
      />
    </>
  );
}
