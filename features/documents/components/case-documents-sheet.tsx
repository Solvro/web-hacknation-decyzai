"use client";

import { FileTextIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { CaseDocumentsList } from "./case-documents-list";

interface CaseDocumentsSheetProps {
  caseId: string;
}

export function CaseDocumentsSheet({ caseId }: CaseDocumentsSheetProps) {
  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button className="gap-2" size="sm" variant="outline">
          <FileTextIcon className="h-4 w-4" />
          Dokumenty
        </Button>
      </SheetTrigger>
      <SheetContent className="w-full sm:max-w-lg" side="right">
        <SheetHeader>
          <SheetTitle>Dokumenty sprawy</SheetTitle>
          <SheetDescription>
            Lista wszystkich dokumentów przypisanych do sprawy
          </SheetDescription>
        </SheetHeader>
        <div className="mt-6 h-[calc(100vh-120px)] overflow-y-auto">
          <CaseDocumentsList caseId={caseId} compact />
        </div>
      </SheetContent>
    </Sheet>
  );
}
