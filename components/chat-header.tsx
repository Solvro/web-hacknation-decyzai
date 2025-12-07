"use client";

import { memo } from "react";

function PureChatHeader({
  chatId: _chatId,
  isReadonly: _isReadonly,
  caseId: _caseId,
}: {
  chatId: string;
  isReadonly: boolean;
  caseId?: string;
}) {
  return (
    <header className="sticky top-0 flex items-center gap-2 bg-background px-2 py-1.5 md:px-2">
      {/* {_caseId && (
        <div className="ml-auto">
          <CaseDocumentsSheet caseId={_caseId} />
        </div>
      )} */}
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
