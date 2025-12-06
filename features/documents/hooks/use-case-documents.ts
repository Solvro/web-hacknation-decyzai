import useSWR from "swr";

import type { CaseDocument } from "@/features/documents/db";

const fetcher = (url: string) => fetch(url).then((res) => res.json());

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
                        doc.processingStatus === "processing",
                );
                return hasProcessing ? 3000 : 0;
            },
        },
    );

    return {
        documents: data,
        isLoading,
        error,
        refetch: mutate,
    };
}
