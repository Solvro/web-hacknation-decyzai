import "server-only";

import { eq } from "drizzle-orm";
import { db } from "@/lib/db/drizzle";
import { type Decision, decision } from "./db";

/**
 * Get decision by case ID (returns first/only decision)
 */
export async function getDecisionByCaseId(
  caseId: string
): Promise<Decision | null> {
  const [result] = await db
    .select()
    .from(decision)
    .where(eq(decision.caseId, caseId))
    .limit(1);

  return result ?? null;
}

/**
 * Get all decisions for a case ID
 */
export function getDecisionsByCaseId(caseId: string): Promise<Decision[]> {
  return db.select().from(decision).where(eq(decision.caseId, caseId));
}

/**
 * Get decision by ID
 */
export async function getDecisionById(id: string): Promise<Decision | null> {
  const [result] = await db
    .select()
    .from(decision)
    .where(eq(decision.id, id))
    .limit(1);

  return result ?? null;
}
