import { useQuery } from "@tanstack/react-query";

import { type CaseResponse, fetchCase } from "../api";

export const CASE_QUERY_KEY = "case";

/**
 * Hook to fetch a single case by ID
 *
 * @example
 * const { data, isLoading, error } = useCase("uuid-here");
 */
export function useCase(id: string | undefined) {
  return useQuery<CaseResponse, Error>({
    queryKey: [CASE_QUERY_KEY, id],
    queryFn: () => {
      if (!id) {
        throw new Error("Case ID is required");
      }
      return fetchCase(id);
    },
    enabled: !!id,
    refetchInterval: 3000,
  });
}
