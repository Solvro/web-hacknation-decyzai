import { useQuery } from "@tanstack/react-query";

import {
  type DocumentStatusResponse,
  fetchDocumentStatus,
} from "@/features/documents/api";

export const DOCUMENT_STATUS_QUERY_KEY = "document-status";

/**
 * Hook to fetch document processing status with polling
 *
 * @param documentId - The document ID to check status for
 * @param options - Optional configuration
 * @param options.enabled - Whether to enable the query (default: true when documentId is provided)
 * @param options.pollingEnabled - Whether to enable polling (default: true)
 *
 * @example
 * const { data, isLoading } = useDocumentStatus("uuid-here");
 */
export function useDocumentStatus(
  documentId: string | undefined,
  options?: {
    enabled?: boolean;
    pollingEnabled?: boolean;
  }
) {
  const pollingEnabled = options?.pollingEnabled ?? true;

  return useQuery<DocumentStatusResponse, Error>({
    queryKey: [DOCUMENT_STATUS_QUERY_KEY, documentId],
    queryFn: () => {
      if (!documentId) {
        throw new Error("Document ID is required");
      }
      return fetchDocumentStatus(documentId);
    },
    enabled: options?.enabled ?? !!documentId,
    refetchInterval: (query) => {
      if (!pollingEnabled) {
        return false;
      }
      const status = query.state.data?.processingStatus;
      // Stop polling when completed or failed
      if (status === "completed" || status === "failed") {
        return false;
      }
      return 2000; // Poll every 2 seconds
    },
  });
}
