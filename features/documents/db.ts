import type { InferSelectModel } from "drizzle-orm";
import {
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

import { administrativeCase } from "@/features/cases/db";

/**
 * Typ dokumentu administracyjnego
 */
export const documentTypeEnum = pgEnum("document_type", [
  "wniosek", // Wniosek strony
  "pismo_procesowe", // Pismo procesowe
  "dowod", // Materiał dowodowy
  "protokol", // Protokół z czynności
  "opinia", // Opinia biegłego/eksperta
  "decyzja_projekt", // Projekt decyzji
  "decyzja_finalna", // Decyzja końcowa
  "odwolanie", // Odwołanie
  "postanowienie", // Postanowienie
  "wezwanie", // Wezwanie
  "zawiadomienie", // Zawiadomienie
  "inne", // Inne dokumenty
]);

/**
 * Status dokumentu
 */
export const documentStatusEnum = pgEnum("document_status", [
  "wersja_robocza", // Wersja robocza
  "do_weryfikacji", // Do weryfikacji przez przełożonego
  "zaakceptowany", // Zaakceptowany
  "wyslany", // Wysłany do strony
  "archiwalny", // Zarchiwizowany
]);

/**
 * Dokument powiązany ze sprawą administracyjną
 */
export const caseDocument = pgTable("CaseDocument", {
  id: uuid("id").primaryKey().notNull().defaultRandom(),

  // Powiązanie ze sprawą
  caseId: uuid("caseId")
    .notNull()
    .references(() => administrativeCase.id, { onDelete: "cascade" }),

  // Podstawowe dane
  title: text("title").notNull(),
  type: documentTypeEnum("type").notNull().default("inne"),
  status: documentStatusEnum("status").notNull().default("wersja_robocza"),

  // Treść dokumentu
  content: text("content"), // Treść tekstowa (dla dokumentów tekstowych)
  fileUrl: varchar("fileUrl", { length: 500 }), // URL do pliku w storage
  fileName: varchar("fileName", { length: 255 }), // Nazwa pliku

  // Streszczenie AI
  aiSummary: text("aiSummary"),
  aiProcessedAt: timestamp("aiProcessedAt"),

  // Metadane dokumentu
  documentDate: timestamp("documentDate"), // Data dokumentu (nie wpływu)
  receivedAt: timestamp("receivedAt"), // Data wpływu do urzędu
  pageCount: integer("pageCount"),

  // Timestamps
  createdAt: timestamp("createdAt").notNull().defaultNow(),
  updatedAt: timestamp("updatedAt").notNull().defaultNow(),
});

export type CaseDocument = InferSelectModel<typeof caseDocument>;
