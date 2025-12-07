import { tool } from "ai";
import { eq } from "drizzle-orm";
import { z } from "zod";

import { administrativeCase } from "@/features/cases/db";
import { db } from "@/lib/db/drizzle";

const setDeadlineInputSchema = z.object({
  caseId: z.string().uuid().describe("ID sprawy administracyjnej"),
  deadline: z
    .string()
    .describe(
      "Nowy termin załatwienia sprawy w formacie YYYY-MM-DD (np. 2024-03-15)"
    ),
  reason: z
    .string()
    .optional()
    .describe(
      "Opcjonalne uzasadnienie zmiany terminu (np. 'Sprawa wymaga dodatkowej analizy')"
    ),
});

/**
 * Set Deadline Tool
 * Pozwala na ustawienie lub zmianę terminu załatwienia sprawy administracyjnej
 */
export const setDeadline = tool({
  description:
    "Ustawia lub zmienia termin załatwienia (deadline) sprawy administracyjnej. Używaj gdy użytkownik prosi o zmianę terminu lub gdy analiza sprawy wskazuje na potrzebę zmiany.",
  inputSchema: setDeadlineInputSchema,
  execute: async ({ caseId, deadline, reason }) => {
    try {
      console.log(
        `[setDeadline] Setting deadline for case ${caseId} to ${deadline}${reason ? `. Reason: ${reason}` : ""}`
      );

      // 1. Parse and validate the deadline date
      const deadlineDate = new Date(deadline);
      if (Number.isNaN(deadlineDate.getTime())) {
        return {
          success: false,
          error: `Nieprawidłowy format daty: ${deadline}. Użyj formatu YYYY-MM-DD.`,
        };
      }

      // 2. Check if deadline is in the past
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      if (deadlineDate < today) {
        return {
          success: false,
          error: `Termin ${deadline} jest w przeszłości. Proszę podać datę w przyszłości.`,
        };
      }

      // 3. Fetch the case to verify it exists
      const [caseRecord] = await db
        .select({
          id: administrativeCase.id,
          caseNumber: administrativeCase.caseNumber,
          title: administrativeCase.title,
          deadlineAt: administrativeCase.deadlineAt,
        })
        .from(administrativeCase)
        .where(eq(administrativeCase.id, caseId));

      if (!caseRecord) {
        return {
          success: false,
          error: `Nie znaleziono sprawy o ID: ${caseId}`,
        };
      }

      const previousDeadline = caseRecord.deadlineAt;

      // 4. Update the deadline
      await db
        .update(administrativeCase)
        .set({
          deadlineAt: deadlineDate,
          updatedAt: new Date(),
        })
        .where(eq(administrativeCase.id, caseId));

      console.log(
        `[setDeadline] Successfully updated deadline for case ${caseId}`
      );

      return {
        success: true,
        caseNumber: caseRecord.caseNumber,
        title: caseRecord.title,
        previousDeadline: previousDeadline?.toLocaleDateString("pl-PL") ?? null,
        newDeadline: deadlineDate.toLocaleDateString("pl-PL"),
        reason: reason ?? null,
        message: previousDeadline
          ? `Zmieniono termin załatwienia sprawy ${caseRecord.caseNumber} z ${previousDeadline.toLocaleDateString("pl-PL")} na ${deadlineDate.toLocaleDateString("pl-PL")}.`
          : `Ustawiono termin załatwienia sprawy ${caseRecord.caseNumber} na ${deadlineDate.toLocaleDateString("pl-PL")}.`,
      };
    } catch (error) {
      console.error("[setDeadline] Error:", error);
      return {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Wystąpił błąd podczas ustawiania terminu sprawy",
      };
    }
  },
});
