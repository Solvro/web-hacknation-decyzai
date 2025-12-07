import { useQuery } from "@tanstack/react-query";

import { type CaseChatResponse, fetchCaseChat } from "../api";

export const CASE_CHAT_QUERY_KEY = "case-chat";

/**
 * Hook to fetch the chat linked to a case
 *
 * @example
 * const { data, isLoading, error } = useCaseChat("uuid-here");
 */
export function useCaseChat(caseId: string | undefined) {
  return useQuery<CaseChatResponse, Error>({
    queryKey: [CASE_CHAT_QUERY_KEY, caseId],
    queryFn: () => {
      if (!caseId) {
        throw new Error("Case ID is required");
      }
      return fetchCaseChat(caseId);
    },
    enabled: !!caseId,
    refetchInterval: 3000,
  });
}
