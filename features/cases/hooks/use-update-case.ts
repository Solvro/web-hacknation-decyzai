import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { UpdateCaseRequest } from "@/app/(chat)/api/cases/schema";
import { type CaseResponse, updateCase } from "../api";
import { CASE_QUERY_KEY } from "./use-case";
import { CASES_QUERY_KEY } from "./use-cases";

type UpdateCaseVariables = {
  id: string;
  data: UpdateCaseRequest;
};

/**
 * Hook to update an existing case
 *
 * @example
 * const { mutate, isPending } = useUpdateCase();
 * mutate({ id: "uuid", data: { title: "Updated title" } });
 */
export function useUpdateCase() {
  const queryClient = useQueryClient();

  return useMutation<CaseResponse, Error, UpdateCaseVariables>({
    mutationFn: ({ id, data }) => updateCase(id, data),
    onSuccess: (data, variables) => {
      // Update the specific case in cache
      queryClient.setQueryData([CASE_QUERY_KEY, variables.id], data);
      // Invalidate cases list to refetch
      queryClient.invalidateQueries({ queryKey: [CASES_QUERY_KEY] });
    },
  });
}
