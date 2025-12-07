"use client";

import type { UseChatHelpers } from "@ai-sdk/react";
import { motion } from "framer-motion";
import { memo } from "react";
import type { ChatMessage } from "@/lib/types";
import { Suggestion } from "./elements/suggestion";

type SuggestedActionsProps = {
  chatId: string;
  caseId?: string;
  sendMessage: UseChatHelpers<ChatMessage>["sendMessage"];
};

// Pytania dla globalnych czatów (bez kontekstu sprawy)
const GLOBAL_SUGGESTIONS = [
  "Jakie są moje bieżące sprawy i ich terminy?",
  "Wyjaśnij procedurę odwoławczą zgodnie z KPA",
  "Jakie są przesłanki uchylenia decyzji wg art. 138 KPA?",
  "Porównaj art. 138 § 1 i § 2 Kodeksu postępowania administracyjnego",
];

// Pytania dla czatów w kontekście sprawy
const CASE_SUGGESTIONS = [
  "Przeanalizuj dokumenty w sprawie",
  "Przygotuj projekt decyzji",
  "Podsumuj stan sprawy",
  "Wyszukaj podobne orzeczenia sądowe",
];

function PureSuggestedActions({
  chatId,
  caseId,
  sendMessage,
}: SuggestedActionsProps) {
  const suggestedActions = caseId ? CASE_SUGGESTIONS : GLOBAL_SUGGESTIONS;

  return (
    <div
      className="grid w-full gap-2 sm:grid-cols-2"
      data-testid="suggested-actions"
    >
      {suggestedActions.map((suggestedAction, index) => (
        <motion.div
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 20 }}
          initial={{ opacity: 0, y: 20 }}
          key={suggestedAction}
          transition={{ delay: 0.05 * index }}
        >
          <Suggestion
            className="h-auto w-full whitespace-normal p-3 text-left"
            onClick={(suggestion) => {
              window.history.pushState({}, "", `/chat/${chatId}`);
              sendMessage({
                role: "user",
                parts: [{ type: "text", text: suggestion }],
              });
            }}
            suggestion={suggestedAction}
          >
            {suggestedAction}
          </Suggestion>
        </motion.div>
      ))}
    </div>
  );
}

export const SuggestedActions = memo(
  PureSuggestedActions,
  (prevProps, nextProps) => {
    if (prevProps.chatId !== nextProps.chatId) {
      return false;
    }
    if (prevProps.caseId !== nextProps.caseId) {
      return false;
    }
    return true;
  }
);
