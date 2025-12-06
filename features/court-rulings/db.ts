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
export const courtRuling = pgTable(
  "CourtRuling",
  {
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
    justification: text("justification"),
    sourceUrl: varchar("sourceUrl", { length: 500 }),

    // Embedding (combined signature + verdict, 1536 dimensions for text-embedding-3-small)
    embeddingContent: text("embeddingContent"),
    embedding: vector("embedding", { dimensions: 1536 }),

    // Processing status for embeddings
    processingStatus: varchar("processingStatus", {
      enum: ["pending", "processing", "completed", "failed"],
    }).default("pending"),
    processingError: text("processingError"),
    embeddingsProcessedAt: timestamp("embeddingsProcessedAt"),
    createdAt: timestamp("createdAt").notNull().defaultNow(),
    updatedAt: timestamp("updatedAt").notNull().defaultNow(),
  },
  (table) => ({
    // Index for vector similarity search using HNSW
    embeddingIdx: index("court_ruling_embedding_idx").using(
      "hnsw",
      sql`${table.embedding} vector_cosine_ops`
    ),
  })
);

export type CourtRuling = InferSelectModel<typeof courtRuling>;
