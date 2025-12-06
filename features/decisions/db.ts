import type { InferSelectModel } from "drizzle-orm";
import {
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

import { administrativeCase } from "@/features/cases/db";
import { caseDocument } from "@/features/documents/db";

/**
 * Typ decyzji administracyjnej
 */
export const decisionTypeEnum = pgEnum("decision_type", [
  "decyzja_pozytywna", // Uwzględnienie wniosku
  "decyzja_odmowna", // Odmowa
  "decyzja_czesciowa", // Częściowe uwzględnienie
  "umorzenie", // Umorzenie postępowania
  "przekazanie", // Przekazanie według właściwości
]);

/**
 * Status decyzji
 */
export const decisionStatusEnum = pgEnum("decision_status", [
  "projekt", // Wersja robocza
  "do_akceptacji", // Oczekuje na akceptację przełożonego
  "zaakceptowana", // Zaakceptowana
  "podpisana", // Podpisana
  "doreczana", // W trakcie doręczania
  "doreczona", // Doręczona stronie
  "prawomocna", // Prawomocna (upłynął termin odwołania)
  "zaskarzona", // Zaskarżona odwołaniem
]);

/**
 * Decyzja administracyjna
 */
export const decision = pgTable("Decision", {
  id: uuid("id").primaryKey().notNull().defaultRandom(),

  // Powiązanie ze sprawą
  caseId: uuid("caseId")
    .notNull()
    .references(() => administrativeCase.id, { onDelete: "cascade" }),

  // Powiązanie z dokumentem (treść decyzji)
  documentId: uuid("documentId").references(() => caseDocument.id),

  // Podstawowe dane
  decisionNumber: varchar("decisionNumber", { length: 50 }).unique(), // Numer decyzji
  type: decisionTypeEnum("type").notNull(),
  status: decisionStatusEnum("status").notNull().default("projekt"),

  // Treść
  shortSummary: text("shortSummary"), // Krótkie streszczenie rozstrzygnięcia
  reasoning: text("reasoning"), // Uzasadnienie decyzji

  // AI-generated content
  aiDraftContent: text("aiDraftContent"), // Wygenerowany projekt decyzji
  aiRecommendation: text("aiRecommendation"), // Rekomendacja AI
  aiConfidenceScore: integer("aiConfidenceScore"), // Pewność AI (0-100)
  aiGeneratedAt: timestamp("aiGeneratedAt"),

  // Podstawa prawna
  legalBasis:
    jsonb("legalBasis").$type<
      Array<{
        article: string;
        act: string;
        description?: string;
      }>
    >(),

  // Daty
  issuedAt: timestamp("issuedAt"), // Data wydania
  deliveredAt: timestamp("deliveredAt"), // Data doręczenia
  appealDeadline: timestamp("appealDeadline"), // Termin na odwołanie
  finalAt: timestamp("finalAt"), // Data uprawomocnienia

  // Timestamps
  createdAt: timestamp("createdAt").notNull().defaultNow(),
  updatedAt: timestamp("updatedAt").notNull().defaultNow(),
});

export type Decision = InferSelectModel<typeof decision>;
