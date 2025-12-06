import { useMutation, useQueryClient } from "@tanstack/react-query";

import { type LinkChatResponse, linkChatToCase } from "../api";
import { CASE_QUERY_KEY } from "./use-case";
import { CASE_CHAT_QUERY_KEY } from "./use-case-chat";
import { CASES_QUERY_KEY } from "./use-cases";

type LinkChatVariables = {
  caseId: string;
  chatId: string | null;
};

/**
 * Hook to link or unlink a chat to a case
 *
 * @example
 * const { mutate, isPending } = useLinkChatToCase();
 * // Link chat
 * mutate({ caseId: "case-uuid", chatId: "chat-uuid" });
 * // Unlink chat
 * mutate({ caseId: "case-uuid", chatId: null });
 */
export function useLinkChatToCase() {
  const queryClient = useQueryClient();

  return useMutation<LinkChatResponse, Error, LinkChatVariables>({
    mutationFn: ({ caseId, chatId }) => linkChatToCase(caseId, chatId),
    onSuccess: (data, variables) => {
      // Update the specific case in cache
      queryClient.setQueryData([CASE_QUERY_KEY, variables.caseId], data.case);
      // Invalidate case chat query
      queryClient.invalidateQueries({
        queryKey: [CASE_CHAT_QUERY_KEY, variables.caseId],
      });
      // Invalidate cases list to refetch
      queryClient.invalidateQueries({ queryKey: [CASES_QUERY_KEY] });
    },
  });
}
