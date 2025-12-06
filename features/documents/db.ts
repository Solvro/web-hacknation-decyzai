import type { InferSelectModel } from "drizzle-orm";
import { sql } from "drizzle-orm";
import {
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
  varchar,
  vector,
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
 * Status przetwarzania AI dokumentu
 */
export const processingStatusEnum = pgEnum("processing_status", [
  "pending", // Oczekuje na przetworzenie
  "processing", // W trakcie przetwarzania
  "completed", // Przetworzony pomyślnie
  "failed", // Błąd przetwarzania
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

  // Status przetwarzania AI
  processingStatus: processingStatusEnum("processingStatus").default("pending"),
  processingError: text("processingError"), // Błąd przetwarzania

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

/**
 * Fragmenty dokumentu z embeddingami do wyszukiwania semantycznego
 */
export const documentChunk = pgTable(
  "DocumentChunk",
  {
    id: uuid("id").primaryKey().notNull().defaultRandom(),

    // Powiązanie z dokumentem
    documentId: uuid("documentId")
      .notNull()
      .references(() => caseDocument.id, { onDelete: "cascade" }),

    // Pozycja fragmentu
    pageNumber: integer("pageNumber").notNull(),
    chunkIndex: integer("chunkIndex").notNull(),

    // Treść
    content: text("content").notNull(),

    // Embedding (1536 dimensions for text-embedding-3-small)
    embedding: vector("embedding", { dimensions: 1536 }),

    // Metadane
    metadata: jsonb("metadata").$type<{
      startChar: number;
      endChar: number;
      overlap: boolean;
    }>(),

    // Timestamps
    createdAt: timestamp("createdAt").notNull().defaultNow(),
  },
  (table) => ({
    // Index for vector similarity search using HNSW
    embeddingIdx: index("document_chunk_embedding_idx").using(
      "hnsw",
      sql`${table.embedding} vector_cosine_ops`
    ),
    // Index for filtering by document
    documentIdx: index("document_chunk_document_idx").on(table.documentId),
  })
);

export type DocumentChunk = InferSelectModel<typeof documentChunk>;
