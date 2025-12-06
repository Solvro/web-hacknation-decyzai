import type {
  CreateCaseRequest,
  GetCasesQuery,
  UpdateCaseRequest,
} from "@/app/(chat)/api/cases/schema";
import type { AdministrativeCase } from "@/features/cases/db";

// ============================================
// API Response Types
// ============================================

export type CasesListResponse = {
  cases: AdministrativeCase[];
  count: number;
  total?: number;
};

export type CaseResponse = AdministrativeCase;

export type CaseChatResponse = {
  chat: {
    id: string;
    title: string;
    createdAt: string;
    userId: string;
    visibility: "public" | "private";
  } | null;
  message?: string;
};

export type LinkChatResponse = {
  case: AdministrativeCase;
  message: string;
};

// ============================================
// API Error Type
// ============================================

export type ApiError = {
  error: string;
  details?: unknown;
};

// ============================================
// API Functions
// ============================================

const API_BASE = "/api/cases";

async function handleResponse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    const error: ApiError = await response.json();
    throw new Error(error.error || "An error occurred");
  }
  return response.json();
}

/**
 * Get all cases with optional filters
 */
export async function fetchCases(
  query?: Partial<GetCasesQuery>
): Promise<CasesListResponse> {
  const params = new URLSearchParams();

  if (query?.status) {
    params.set("status", query.status);
  }
  if (query?.type) {
    params.set("type", query.type);
  }
  if (query?.priority) {
    params.set("priority", query.priority);
  }
  if (query?.assignedToId) {
    params.set("assignedToId", query.assignedToId);
  }
  if (query?.search) {
    params.set("search", query.search);
  }
  if (query?.limit) {
    params.set("limit", String(query.limit));
  }
  if (query?.offset) {
    params.set("offset", String(query.offset));
  }

  const url = params.toString() ? `${API_BASE}?${params}` : API_BASE;
  const response = await fetch(url);
  return handleResponse<CasesListResponse>(response);
}

/**
 * Get a single case by ID
 */
export async function fetchCase(id: string): Promise<CaseResponse> {
  const response = await fetch(`${API_BASE}/${id}`);
  return handleResponse<CaseResponse>(response);
}

/**
 * Create a new case
 */
export async function createCase(
  data: CreateCaseRequest
): Promise<CaseResponse> {
  const response = await fetch(API_BASE, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  return handleResponse<CaseResponse>(response);
}

/**
 * Update an existing case
 */
export async function updateCase(
  id: string,
  data: UpdateCaseRequest
): Promise<CaseResponse> {
  const response = await fetch(`${API_BASE}/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  return handleResponse<CaseResponse>(response);
}

/**
 * Delete a case
 */
export async function deleteCase(id: string): Promise<CaseResponse> {
  const response = await fetch(`${API_BASE}/${id}`, {
    method: "DELETE",
  });
  return handleResponse<CaseResponse>(response);
}

/**
 * Get the chat linked to a case
 */
export async function fetchCaseChat(id: string): Promise<CaseChatResponse> {
  const response = await fetch(`${API_BASE}/${id}/chat`);
  return handleResponse<CaseChatResponse>(response);
}

/**
 * Link or unlink a chat to a case
 */
export async function linkChatToCase(
  id: string,
  chatId: string | null
): Promise<LinkChatResponse> {
  const response = await fetch(`${API_BASE}/${id}/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chatId }),
  });
  return handleResponse<LinkChatResponse>(response);
}
