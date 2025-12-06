import { useQueries } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo } from "react";

import { fetchDocumentStatus } from "@/features/documents/api";
import { DOCUMENT_STATUS_QUERY_KEY } from "@/features/documents/api/use-document-status";
import type { Attachment, ProcessingStatus } from "@/lib/types";

/**
 * Hook to poll processing status for multiple attachments
 * Automatically stops polling when all documents are completed or failed
 *
 * @param attachments - Array of attachments to monitor
 * @param onStatusChange - Callback when a document's status changes
 *
 * @example
 * const { hasProcessingAttachments } = useAttachmentsProcessingStatus(
 *   attachments,
 *   (documentId, status) => {
 *     // Update attachment status
 *   }
 * );
 */
export function useAttachmentsProcessingStatus(
  attachments: Attachment[],
  onStatusChange?: (documentId: string, status: ProcessingStatus) => void
) {
  // Filter attachments that need polling (must have documentId and be in progress)
  const pendingAttachments = useMemo(
    () =>
      attachments.filter(
        (a): a is Attachment & { documentId: string } =>
          !!a.documentId &&
          (a.processingStatus === "pending" ||
            a.processingStatus === "extracting" ||
            a.processingStatus === "embedding" ||
            a.processingStatus === "classifying" ||
            a.processingStatus === "summarizing")
      ),
    [attachments]
  );

  const queries = useQueries({
    queries: pendingAttachments.map((attachment) => ({
      queryKey: [DOCUMENT_STATUS_QUERY_KEY, attachment.documentId],
      queryFn: () => fetchDocumentStatus(attachment.documentId),
      enabled: true,
      refetchInterval: 2000,
    })),
  });

  // Handle status changes
  const handleStatusChanges = useCallback(() => {
    for (let i = 0; i < queries.length; i++) {
      const query = queries[i];
      const attachment = pendingAttachments[i];

      if (
        query.data &&
        attachment.documentId &&
        query.data.processingStatus !== attachment.processingStatus
      ) {
        onStatusChange?.(attachment.documentId, query.data.processingStatus);
      }
    }
  }, [queries, pendingAttachments, onStatusChange]);

  useEffect(() => {
    handleStatusChanges();
  }, [handleStatusChanges]);

  const hasProcessingAttachments = useMemo(
    () =>
      attachments.some(
        (a) =>
          a.processingStatus === "pending" ||
          a.processingStatus === "extracting" ||
          a.processingStatus === "embedding" ||
          a.processingStatus === "classifying" ||
          a.processingStatus === "summarizing"
      ),
    [attachments]
  );

  const isPolling = queries.some((q) => q.isFetching);

  return {
    hasProcessingAttachments,
    isPolling,
    queries,
  };
}
