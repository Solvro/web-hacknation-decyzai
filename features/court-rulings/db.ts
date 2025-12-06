import type { InferSelectModel } from "drizzle-orm";
import { sql } from "drizzle-orm";
import {
  index,
  json,
  pgTable,
  text,
  timestamp,
  uuid,
  varchar,
  vector,
} from "drizzle-orm/pg-core";

/**
 * Orzeczenia sądowe z CBOSA (Centralna Baza Orzeczeń Sądów Administracyjnych)
 */
export const courtRuling = pgTable("CourtRuling", {
  id: uuid("id").primaryKey().notNull().defaultRandom(),
  signature: varchar("signature", { length: 100 }).notNull(),
  type: varchar("type", { length: 200 }).notNull(),
  rulingDate: timestamp("rulingDate"),
  status: varchar("status", { length: 100 }),
  filingDate: timestamp("filingDate"),
  court: varchar("court", { length: 200 }),
  judges: json("judges").$type<string[]>().notNull().default([]),
  symbolDescription: text("symbolDescription"),
  appealedBody: varchar("appealedBody", { length: 200 }),
  resultContent: text("resultContent"),
  verdict: text("verdict"),
  sourceUrl: varchar("sourceUrl", { length: 500 }),
  // Processing status for embeddings
  processingStatus: varchar("processingStatus", {
    enum: ["pending", "processing", "completed", "failed"],
  }).default("pending"),
  processingError: text("processingError"),
  embeddingsProcessedAt: timestamp("embeddingsProcessedAt"),
  createdAt: timestamp("createdAt").notNull().defaultNow(),
  updatedAt: timestamp("updatedAt").notNull().defaultNow(),
});

export type CourtRuling = InferSelectModel<typeof courtRuling>;

/**
 * Embeddingi orzeczeń sądowych do wyszukiwania semantycznego
 */
export const courtRulingEmbedding = pgTable(
  "CourtRulingEmbedding",
  {
    id: uuid("id").primaryKey().notNull().defaultRandom(),

    // Powiązanie z orzeczeniem
    rulingId: uuid("rulingId")
      .notNull()
      .references(() => courtRuling.id, { onDelete: "cascade" }),

    // Typ embeddingu
    type: varchar("type", { enum: ["signature", "verdict"] }).notNull(),

    // Treść
    content: text("content").notNull(),

    // Embedding (1536 dimensions for text-embedding-3-small)
    embedding: vector("embedding", { dimensions: 1536 }),

    // Timestamps
    createdAt: timestamp("createdAt").notNull().defaultNow(),
  },
  (table) => ({
    // Index for vector similarity search using HNSW
    embeddingIdx: index("court_ruling_embedding_idx").using(
      "hnsw",
      sql`${table.embedding} vector_cosine_ops`
    ),
    // Index for filtering by ruling
    rulingIdx: index("court_ruling_embedding_ruling_idx").on(table.rulingId),
  })
);

export type CourtRulingEmbedding = InferSelectModel<
  typeof courtRulingEmbedding
>;
