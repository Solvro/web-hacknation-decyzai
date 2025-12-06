import useSWR from "swr";

import type { CaseDocument } from "@/features/documents/db";

const fetcher = async (url: string) => {
  const res = await fetch(url);
  if (!res.ok) {
    const error = new Error("Failed to fetch documents");
    throw error;
  }
  return res.json();
};

export function useCaseDocuments(caseId: string) {
  const { data, error, mutate, isLoading } = useSWR<CaseDocument[]>(
    `/api/cases/${caseId}/documents`,
    fetcher,
    {
      revalidateOnFocus: false,
      revalidateOnReconnect: false,
      refreshInterval: (latestData) => {
        const hasProcessing = latestData?.some(
          (doc) =>
            doc.processingStatus === "pending" ||
            doc.processingStatus === "extracting" ||
            doc.processingStatus === "embedding" ||
            doc.processingStatus === "classifying" ||
            doc.processingStatus === "summarizing"
        );
        return hasProcessing ? 3000 : 0;
      },
    }
  );

  return {
    documents: data,
    isLoading,
    error,
    refetch: mutate,
  };
}
