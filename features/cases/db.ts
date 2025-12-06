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

import { chat, user } from "@/lib/db/schema";

/**
 * Status sprawy administracyjnej
 */
export const caseStatusEnum = pgEnum("case_status", [
  "nowa", // Nowo zarejestrowana sprawa
  "w_toku", // Sprawa w trakcie rozpatrywania
  "oczekuje_na_dokumenty", // Oczekiwanie na dodatkowe dokumenty
  "do_rozstrzygniecia", // Gotowa do wydania decyzji
  "zakonczona", // Sprawa zakończona
  "zawieszona", // Sprawa zawieszona
  "umorzona", // Sprawa umorzona
]);

/**
 * Typ sprawy administracyjnej (specyficzne dla Departamentu Turystyki)
 */
export const caseTypeEnum = pgEnum("case_type", [
  "kategoryzacja_hotelu", // Nadawanie kategorii hotelom
  "zakaz_dzialalnosci", // Zakaz prowadzenia działalności
  "kwalifikacje_zawodowe", // Kwalifikacje zawodowe w turystyce
  "program_wsparcia", // Realizacja programów wsparcia
  "kontrola_podmiotu", // Kontrola podmiotów turystycznych
  "inne", // Inne sprawy
]);

/**
 * Priorytet sprawy
 */
export const casePriorityEnum = pgEnum("case_priority", [
  "niski",
  "normalny",
  "wysoki",
  "pilny",
]);

/**
 * Sprawa administracyjna - główna encja domeny
 */
export const administrativeCase = pgTable("AdministrativeCase", {
  id: uuid("id").primaryKey().notNull().defaultRandom(),

  // Podstawowe dane identyfikacyjne
  caseNumber: varchar("caseNumber", { length: 50 }).notNull().unique(), // Sygnatura sprawy
  title: text("title").notNull(), // Tytuł/opis sprawy
  description: text("description"), // Szczegółowy opis

  // Klasyfikacja
  type: caseTypeEnum("type").notNull().default("inne"),
  status: caseStatusEnum("status").notNull().default("nowa"),
  priority: casePriorityEnum("priority").notNull().default("normalny"),

  // Przypisanie do użytkownika (orzecznik)
  assignedToId: uuid("assignedToId").references(() => user.id),
  createdById: uuid("createdById")
    .notNull()
    .references(() => user.id),

  // Powiązanie z chatem AI (opcjonalne - może być oddzielny lub powiązany)
  chatId: uuid("chatId").references(() => chat.id),

  // Terminy
  receivedAt: timestamp("receivedAt").notNull(), // Data wpływu
  deadlineAt: timestamp("deadlineAt"), // Termin załatwienia
  resolvedAt: timestamp("resolvedAt"), // Data zakończenia

  // Streszczenie wygenerowane przez AI
  aiSummary: text("aiSummary"),
  aiSummaryUpdatedAt: timestamp("aiSummaryUpdatedAt"),

  // Ocena ryzyka przez AI (0-100)
  aiRiskScore: integer("aiRiskScore"),
  aiRiskAssessment: text("aiRiskAssessment"),

  // Metadane
  metadata: jsonb("metadata").$type<Record<string, unknown>>(),

  // Timestamps
  createdAt: timestamp("createdAt").notNull().defaultNow(),
  updatedAt: timestamp("updatedAt").notNull().defaultNow(),
});

export type AdministrativeCase = InferSelectModel<typeof administrativeCase>;
