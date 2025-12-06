import type { ProcessingStatus } from "@/lib/types";

// ============================================
// API Response Types
// ============================================

export type DocumentStatusResponse = {
  documentId: string;
  processingStatus: ProcessingStatus;
  processingError: string | null;
};

export type FileUploadResponse = {
  url: string;
  pathname: string;
  contentType: string;
  documentId: string;
  processingStatus: ProcessingStatus;
};

// ============================================
// API Error Type
// ============================================

export type ApiError = {
  error: string;
};

// ============================================
// API Functions
// ============================================

const API_BASE = "/api/files";

async function handleResponse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    const error: ApiError = await response.json();
    throw new Error(error.error || "An error occurred");
  }
  return response.json();
}

/**
 * Get document processing status
 */
export async function fetchDocumentStatus(
  documentId: string
): Promise<DocumentStatusResponse> {
  const response = await fetch(`${API_BASE}/status?documentId=${documentId}`);
  return handleResponse<DocumentStatusResponse>(response);
}

/**
 * Upload a file
 */
export async function uploadFile(file: File): Promise<FileUploadResponse> {
  const formData = new FormData();
  formData.append("file", file);

  const response = await fetch(`${API_BASE}/upload`, {
    method: "POST",
    body: formData,
  });
  return handleResponse<FileUploadResponse>(response);
}
