import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { CreateCaseRequest } from "@/app/(chat)/api/cases/schema";
import { type CaseResponse, createCase } from "../api";
import { CASES_QUERY_KEY } from "./use-cases";

/**
 * Hook to create a new case
 *
 * @example
 * const { mutate, isPending } = useCreateCase();
 * mutate({ caseNumber: "ABC/123", title: "New case", receivedAt: new Date() });
 */
export function useCreateCase() {
  const queryClient = useQueryClient();

  return useMutation<CaseResponse, Error, CreateCaseRequest>({
    mutationFn: createCase,
    onSuccess: () => {
      // Invalidate cases list to refetch
      queryClient.invalidateQueries({ queryKey: [CASES_QUERY_KEY] });
    },
  });
}
