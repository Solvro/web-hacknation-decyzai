"use client";

import { memo } from "react";
import { CaseDocumentsSheet } from "@/features/documents/components/case-documents-sheet";

function PureChatHeader({
  chatId: _chatId,
  isReadonly: _isReadonly,
  caseId,
}: {
  chatId: string;
  isReadonly: boolean;
  caseId?: string;
}) {
  return (
    <header className="sticky top-0 flex items-center gap-2 bg-background px-2 py-1.5 md:px-2">
      {caseId && (
        <div className="ml-auto">
          <CaseDocumentsSheet caseId={caseId} />
        </div>
      )}
    </header>
  );
}

export const ChatHeader = memo(PureChatHeader, (prevProps, nextProps) => {
  return (
    prevProps.chatId === nextProps.chatId &&
    prevProps.isReadonly === nextProps.isReadonly &&
    prevProps.caseId === nextProps.caseId
  );
});
