import { useMutation, useQueryClient } from "@tanstack/react-query";

import { type CaseResponse, deleteCase } from "../api";
import { CASE_QUERY_KEY } from "./use-case";
import { CASES_QUERY_KEY } from "./use-cases";

/**
 * Hook to delete a case
 *
 * @example
 * const { mutate, isPending } = useDeleteCase();
 * mutate("uuid-here");
 */
export function useDeleteCase() {
  const queryClient = useQueryClient();

  return useMutation<CaseResponse, Error, string>({
    mutationFn: deleteCase,
    onSuccess: (_, id) => {
      // Remove the specific case from cache
      queryClient.removeQueries({ queryKey: [CASE_QUERY_KEY, id] });
      // Invalidate cases list to refetch
      queryClient.invalidateQueries({ queryKey: [CASES_QUERY_KEY] });
    },
  });
}
