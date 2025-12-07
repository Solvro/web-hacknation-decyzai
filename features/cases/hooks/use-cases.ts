import { useQuery } from "@tanstack/react-query";
import type { GetCasesQuery } from "@/app/(chat)/api/cases/schema";
import { type CasesListResponse, fetchCases } from "../api";

export const CASES_QUERY_KEY = "cases";

/**
 * Hook to fetch all cases with optional filters
 *
 * @example
 * const { data, isLoading, error } = useCases({ status: "nowa" });
 */
export function useCases(query?: Partial<GetCasesQuery>) {
  return useQuery<CasesListResponse, Error>({
    queryKey: [CASES_QUERY_KEY, query],
    queryFn: () => fetchCases(query),
    refetchInterval: 3000,
  });
}
