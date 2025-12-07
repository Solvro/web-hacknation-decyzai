"use client";

import useSWR from "swr";
import type { Decision } from "@/features/decisions/db";

const fetcher = (url: string) => fetch(url).then((res) => res.json());

export const CASE_DECISION_QUERY_KEY = "case-decision";

export function useCaseDecision(caseId: string | undefined) {
  const { data, error, isLoading, mutate } = useSWR<Decision | null>(
    caseId ? `/api/decisions?caseId=${caseId}` : null,
    fetcher,
    {
      refreshInterval: 3000,
    }
  );

  return {
    data,
    error,
    isLoading,
    refetch: mutate,
  };
}
