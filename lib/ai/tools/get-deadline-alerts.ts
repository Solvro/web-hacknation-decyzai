import { tool } from "ai";
import { and, eq, gt, isNotNull, lt, or } from "drizzle-orm";
import { z } from "zod";

import { administrativeCase } from "@/features/cases/db";
import { db } from "@/lib/db/drizzle";

/**
 * Factory function to create the getDeadlineAlerts tool with user context
 * Returns upcoming deadlines and overdue cases for the user
 */
export function createGetDeadlineAlertsTool(userId: string) {
  return tool({
    description:
      "Pobiera listę nadchodzących terminów i przeterminowanych spraw dla użytkownika. Używaj proaktywnie na początku rozmowy lub gdy użytkownik pyta o swoje zadania, terminy lub priorytety.",
    inputSchema: z.object({
      daysAhead: z
        .number()
        .optional()
        .default(7)
        .describe(
          "Liczba dni do przodu do sprawdzenia terminów (domyślnie 7 dni)"
        ),
      includeOverdue: z
        .boolean()
        .optional()
        .default(true)
        .describe("Czy uwzględniać przeterminowane sprawy (domyślnie tak)"),
    }),
    execute: async ({ daysAhead = 7, includeOverdue = true }) => {
      try {
        const now = new Date();
        const futureDate = new Date();
        futureDate.setDate(futureDate.getDate() + daysAhead);

        // Build conditions for user's cases
        const userCondition = or(
          eq(administrativeCase.assignedToId, userId),
          eq(administrativeCase.createdById, userId)
        );

        // Only include active cases (not completed or cancelled)
        const activeStatusCondition = and(
          or(
            eq(administrativeCase.status, "nowa"),
            eq(administrativeCase.status, "w_toku"),
            eq(administrativeCase.status, "oczekuje_na_dokumenty"),
            eq(administrativeCase.status, "do_rozstrzygniecia")
          )
        );

        // Fetch upcoming deadlines
        const upcomingCases = await db
          .select({
            id: administrativeCase.id,
            caseNumber: administrativeCase.caseNumber,
            title: administrativeCase.title,
            status: administrativeCase.status,
            priority: administrativeCase.priority,
            deadlineAt: administrativeCase.deadlineAt,
            aiRiskScore: administrativeCase.aiRiskScore,
          })
          .from(administrativeCase)
          .where(
            and(
              userCondition,
              activeStatusCondition,
              isNotNull(administrativeCase.deadlineAt),
              gt(administrativeCase.deadlineAt, now),
              lt(administrativeCase.deadlineAt, futureDate)
            )
          )
          .orderBy(administrativeCase.deadlineAt);

        // Fetch overdue cases if requested
        let overdueCases: typeof upcomingCases = [];
        if (includeOverdue) {
          overdueCases = await db
            .select({
              id: administrativeCase.id,
              caseNumber: administrativeCase.caseNumber,
              title: administrativeCase.title,
              status: administrativeCase.status,
              priority: administrativeCase.priority,
              deadlineAt: administrativeCase.deadlineAt,
              aiRiskScore: administrativeCase.aiRiskScore,
            })
            .from(administrativeCase)
            .where(
              and(
                userCondition,
                activeStatusCondition,
                isNotNull(administrativeCase.deadlineAt),
                lt(administrativeCase.deadlineAt, now)
              )
            )
            .orderBy(administrativeCase.deadlineAt);
        }

        // Calculate urgency levels
        const categorizeCase = (
          caseRecord: (typeof upcomingCases)[0],
          isOverdue: boolean
        ) => {
          const deadline = caseRecord.deadlineAt as Date;
          const daysUntil = Math.ceil(
            (deadline.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)
          );

          let urgencyLevel: string;
          let urgencyEmoji: string;

          if (isOverdue) {
            urgencyLevel = "PRZETERMINOWANE";
            urgencyEmoji = "🔴";
          } else if (daysUntil === 0) {
            urgencyLevel = "OSTATNI DZIEŃ";
            urgencyEmoji = "🔴";
          } else if (daysUntil <= 3) {
            urgencyLevel = "PILNE";
            urgencyEmoji = "🟠";
          } else if (daysUntil <= 7) {
            urgencyLevel = "ZBLIŻA SIĘ";
            urgencyEmoji = "🟡";
          } else {
            urgencyLevel = "NORMALNY";
            urgencyEmoji = "🟢";
          }

          return {
            ...caseRecord,
            deadlineFormatted: deadline.toLocaleDateString("pl-PL"),
            daysUntil: isOverdue ? daysUntil : daysUntil,
            urgencyLevel,
            urgencyEmoji,
            kpaArticle:
              isOverdue || daysUntil <= 0
                ? "Zgodnie z art. 36 KPA należy poinformować stronę o niezałatwieniu sprawy w terminie"
                : daysUntil <= 3
                  ? "Zgodnie z art. 35 KPA sprawy szczególnie skomplikowane powinny być załatwione w ciągu 2 miesięcy"
                  : null,
          };
        };

        const categorizedOverdue = overdueCases.map((c) =>
          categorizeCase(c, true)
        );
        const categorizedUpcoming = upcomingCases.map((c) =>
          categorizeCase(c, false)
        );

        // Summary statistics
        const summary = {
          overdueCount: overdueCases.length,
          criticalCount:
            categorizedUpcoming.filter(
              (c) =>
                c.urgencyLevel === "OSTATNI DZIEŃ" || c.urgencyLevel === "PILNE"
            ).length + overdueCases.length,
          upcomingCount: upcomingCases.length,
          totalAlerts: overdueCases.length + upcomingCases.length,
        };

        // Prepare recommendation
        let recommendation = "";
        if (summary.overdueCount > 0) {
          recommendation = `UWAGA: Masz ${summary.overdueCount} przeterminowanych spraw! Zgodnie z art. 36 KPA musisz poinformować strony o niezałatwieniu sprawy w terminie. Priorytetyzuj te sprawy natychmiast.`;
        } else if (summary.criticalCount > 0) {
          recommendation = `Masz ${summary.criticalCount} spraw z pilnymi terminami. Skup się na nich w pierwszej kolejności.`;
        } else if (summary.upcomingCount > 0) {
          recommendation = `Masz ${summary.upcomingCount} spraw z terminami w ciągu ${daysAhead} dni. Zaplanuj ich realizację.`;
        } else {
          recommendation =
            "Brak pilnych terminów. Możesz skupić się na bieżącej pracy.";
        }

        return {
          success: true,
          summary,
          recommendation,
          overdue: categorizedOverdue,
          upcoming: categorizedUpcoming,
          message:
            summary.totalAlerts > 0
              ? `Znaleziono ${summary.totalAlerts} spraw z nadchodzącymi lub przekroczonymi terminami.`
              : "Brak spraw z nadchodzącymi terminami w podanym okresie.",
        };
      } catch (error) {
        console.error("[getDeadlineAlerts] Error:", error);
        return {
          success: false,
          error:
            error instanceof Error
              ? error.message
              : "Wystąpił błąd podczas pobierania alertów terminów",
        };
      }
    },
  });
}
