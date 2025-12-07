import "server-only";

import { and, asc, desc, eq, ilike, or, type SQL, sql } from "drizzle-orm";

import { db } from "@/lib/db/drizzle";
import { chat } from "@/lib/db/schema";
import { ChatSDKError } from "@/lib/errors";
import { caseSummaryQueue } from "@/lib/queue/case-summary/queue";

import {
  type AdministrativeCase,
  administrativeCase,
  type casePriorityEnum,
  type caseStatusEnum,
  type caseTypeEnum,
} from "./db";

// ============================================
// Types
// ============================================

export type CaseStatus = (typeof caseStatusEnum.enumValues)[number];
export type CaseType = (typeof caseTypeEnum.enumValues)[number];
export type CasePriority = (typeof casePriorityEnum.enumValues)[number];

export type CreateCaseInput = {
  caseNumber: string;
  title: string;
  description?: string;
  type?: CaseType;
  status?: CaseStatus;
  priority?: CasePriority;
  assignedToId?: string;
  createdById: string;
  receivedAt?: Date;
  deadlineAt?: Date;
  metadata?: Record<string, unknown>;
};

export type UpdateCaseInput = {
  title?: string;
  description?: string | null;
  type?: CaseType;
  status?: CaseStatus;
  priority?: CasePriority;
  assignedToId?: string | null;
  deadlineAt?: Date | null;
  resolvedAt?: Date | null;
  aiSummary?: string | null;
  aiSummaryUpdatedAt?: Date | null;
  aiRiskScore?: number | null;
  aiRiskAssessment?: string | null;
  metadata?: Record<string, unknown>;
};

export type CaseFilters = {
  status?: CaseStatus;
  type?: CaseType;
  priority?: CasePriority;
  assignedToId?: string;
  createdById?: string;
  search?: string;
};

export type PaginationOptions = {
  limit?: number;
  offset?: number;
};

// ============================================
// Create
// ============================================

export async function createCase(
  input: CreateCaseInput
): Promise<AdministrativeCase> {
  try {
    const [newCase] = await db
      .insert(administrativeCase)
      .values({
        caseNumber: input.caseNumber,
        title: input.title,
        description: input.description,
        type: input.type ?? "inne",
        status: input.status ?? "nowa",
        priority: input.priority ?? "normalny",
        assignedToId: input.assignedToId,
        createdById: input.createdById,
        receivedAt: input.receivedAt ?? new Date(),
        deadlineAt: input.deadlineAt,
        metadata: input.metadata,
      })
      .returning();

    // Queue case summary generation
    await caseSummaryQueue.send({
      caseId: newCase.id,
      trigger: "case_created",
    });

    return newCase;
  } catch (error) {
    console.error("Failed to create case:", error);
    const errorMessage =
      error instanceof Error ? error.message : "Unknown error";
    throw new ChatSDKError(
      "bad_request:database",
      `Failed to create administrative case: ${errorMessage}`
    );
  }
}

// ============================================
// Read
// ============================================

export async function getCaseById(
  id: string
): Promise<AdministrativeCase | null> {
  try {
    const [caseRecord] = await db
      .select()
      .from(administrativeCase)
      .where(eq(administrativeCase.id, id));

    return caseRecord ?? null;
  } catch (error) {
    console.error("Failed to get case by id:", error);
    throw new ChatSDKError(
      "bad_request:database",
      "Failed to get administrative case"
    );
  }
}

export async function getCaseByCaseNumber(
  caseNumber: string
): Promise<AdministrativeCase | null> {
  try {
    const [caseRecord] = await db
      .select()
      .from(administrativeCase)
      .where(eq(administrativeCase.caseNumber, caseNumber));

    return caseRecord ?? null;
  } catch (error) {
    console.error("Failed to get case by case number:", error);
    throw new ChatSDKError(
      "bad_request:database",
      "Failed to get administrative case by case number"
    );
  }
}

export async function getCaseByChatId(
  chatId: string
): Promise<AdministrativeCase | null> {
  try {
    // Query via chat table since chat has caseId reference
    const [chatRecord] = await db
      .select()
      .from(chat)
      .where(eq(chat.id, chatId));

    if (!chatRecord?.caseId) {
      return null;
    }

    return getCaseById(chatRecord.caseId);
  } catch (error) {
    console.error("Failed to get case by chat id:", error);
    throw new ChatSDKError(
      "bad_request:database",
      "Failed to get administrative case by chat id"
    );
  }
}

export async function getCases(
  filters?: CaseFilters,
  pagination?: PaginationOptions
): Promise<AdministrativeCase[]> {
  try {
    const conditions: SQL[] = [];

    if (filters?.status) {
      conditions.push(eq(administrativeCase.status, filters.status));
    }
    if (filters?.type) {
      conditions.push(eq(administrativeCase.type, filters.type));
    }
    if (filters?.priority) {
      conditions.push(eq(administrativeCase.priority, filters.priority));
    }
    if (filters?.assignedToId) {
      conditions.push(
        eq(administrativeCase.assignedToId, filters.assignedToId)
      );
    }
    if (filters?.createdById) {
      conditions.push(eq(administrativeCase.createdById, filters.createdById));
    }
    if (filters?.search) {
      const searchPattern = `%${filters.search}%`;
      conditions.push(
        or(
          ilike(administrativeCase.title, searchPattern),
          ilike(administrativeCase.caseNumber, searchPattern),
          ilike(administrativeCase.description, searchPattern)
        ) as SQL
      );
    }

    // Sort by priority (pilny > wysoki > normalny > niski), then by createdAt
    const priorityOrder = sql`CASE ${administrativeCase.priority}
      WHEN 'pilny' THEN 1
      WHEN 'wysoki' THEN 2
      WHEN 'normalny' THEN 3
      WHEN 'niski' THEN 4
      ELSE 5
    END`;

    let query = db
      .select()
      .from(administrativeCase)
      .orderBy(asc(priorityOrder), desc(administrativeCase.createdAt));

    if (conditions.length > 0) {
      query = query.where(and(...conditions)) as typeof query;
    }

    if (pagination?.limit) {
      query = query.limit(pagination.limit) as typeof query;
    }
    if (pagination?.offset) {
      query = query.offset(pagination.offset) as typeof query;
    }

    return await query;
  } catch (error) {
    console.error("Failed to get cases:", error);
    throw new ChatSDKError(
      "bad_request:database",
      "Failed to get administrative cases"
    );
  }
}

export async function getCasesByUserId(
  userId: string,
  role: "assigned" | "created" = "assigned"
): Promise<AdministrativeCase[]> {
  try {
    const condition =
      role === "assigned"
        ? eq(administrativeCase.assignedToId, userId)
        : eq(administrativeCase.createdById, userId);

    // Sort by priority (pilny > wysoki > normalny > niski), then by createdAt
    const priorityOrder = sql`CASE ${administrativeCase.priority}
      WHEN 'pilny' THEN 1
      WHEN 'wysoki' THEN 2
      WHEN 'normalny' THEN 3
      WHEN 'niski' THEN 4
      ELSE 5
    END`;

    return await db
      .select()
      .from(administrativeCase)
      .where(condition)
      .orderBy(asc(priorityOrder), desc(administrativeCase.createdAt));
  } catch (error) {
    console.error("Failed to get cases by user id:", error);
    throw new ChatSDKError(
      "bad_request:database",
      "Failed to get administrative cases by user"
    );
  }
}

// ============================================
// Update
// ============================================

export async function updateCase(
  id: string,
  input: UpdateCaseInput,
  options?: { skipSummaryGeneration?: boolean }
): Promise<AdministrativeCase> {
  try {
    const [updatedCase] = await db
      .update(administrativeCase)
      .set({
        ...input,
        updatedAt: new Date(),
      })
      .where(eq(administrativeCase.id, id))
      .returning();

    if (!updatedCase) {
      throw new ChatSDKError(
        "not_found:database",
        "Administrative case not found"
      );
    }

    // Queue case summary regeneration (unless updating AI fields or explicitly skipped)
    const isAiUpdate =
      input.aiSummary !== undefined ||
      input.aiSummaryUpdatedAt !== undefined ||
      input.aiRiskScore !== undefined ||
      input.aiRiskAssessment !== undefined;

    if (!isAiUpdate && !options?.skipSummaryGeneration) {
      await caseSummaryQueue.send({
        caseId: id,
        trigger: "case_updated",
      });
    }

    return updatedCase;
  } catch (error) {
    if (error instanceof ChatSDKError) {
      throw error;
    }
    console.error("Failed to update case:", error);
    throw new ChatSDKError(
      "bad_request:database",
      "Failed to update administrative case"
    );
  }
}

export function updateCaseStatus(
  id: string,
  status: CaseStatus
): Promise<AdministrativeCase> {
  const resolvedAt =
    status === "zakonczona" || status === "umorzona" ? new Date() : undefined;

  return updateCase(id, { status, resolvedAt });
}

export function assignCaseToUser(
  id: string,
  assignedToId: string | null
): Promise<AdministrativeCase> {
  return updateCase(id, { assignedToId });
}

export async function linkCaseToChat(
  caseId: string,
  chatId: string | null
): Promise<AdministrativeCase> {
  // Update the chat table's caseId field since chat has the foreign key
  if (chatId) {
    await db.update(chat).set({ caseId }).where(eq(chat.id, chatId));
  }

  const caseRecord = await getCaseById(caseId);
  if (!caseRecord) {
    throw new ChatSDKError(
      "not_found:database",
      "Administrative case not found"
    );
  }
  return caseRecord;
}

export function updateCaseAiSummary(
  id: string,
  aiSummary: string
): Promise<AdministrativeCase> {
  return updateCase(
    id,
    {
      aiSummary,
      aiSummaryUpdatedAt: new Date(),
    },
    { skipSummaryGeneration: true }
  );
}

export function updateCaseAiRiskAssessment(
  id: string,
  aiRiskScore: number,
  aiRiskAssessment: string
): Promise<AdministrativeCase> {
  return updateCase(
    id,
    { aiRiskScore, aiRiskAssessment },
    { skipSummaryGeneration: true }
  );
}

// ============================================
// Delete
// ============================================

export async function deleteCase(id: string): Promise<AdministrativeCase> {
  try {
    const [deletedCase] = await db
      .delete(administrativeCase)
      .where(eq(administrativeCase.id, id))
      .returning();

    if (!deletedCase) {
      throw new ChatSDKError(
        "not_found:database",
        "Administrative case not found"
      );
    }

    return deletedCase;
  } catch (error) {
    if (error instanceof ChatSDKError) {
      throw error;
    }
    console.error("Failed to delete case:", error);
    throw new ChatSDKError(
      "bad_request:database",
      "Failed to delete administrative case"
    );
  }
}
