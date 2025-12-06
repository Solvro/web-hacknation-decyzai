import type { InferSelectModel } from "drizzle-orm";
import { sql } from "drizzle-orm";
import {
  boolean,
  foreignKey,
  index,
  json,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uuid,
  varchar,
  vector,
} from "drizzle-orm/pg-core";
import type { AppUsage } from "../usage";

export const user = pgTable("User", {
  id: uuid("id").primaryKey().notNull().defaultRandom(),
  email: varchar("email", { length: 64 }).notNull(),
  password: varchar("password", { length: 64 }),
});

export type User = InferSelectModel<typeof user>;

export const chat = pgTable("Chat", {
  id: uuid("id").primaryKey().notNull().defaultRandom(),
  createdAt: timestamp("createdAt").notNull(),
  title: text("title").notNull(),
  userId: uuid("userId")
    .notNull()
    .references(() => user.id),
  visibility: varchar("visibility", { enum: ["public", "private"] })
    .notNull()
    .default("private"),
  lastContext: jsonb("lastContext").$type<AppUsage | null>(),
});

export type Chat = InferSelectModel<typeof chat>;

// DEPRECATED: The following schema is deprecated and will be removed in the future.
// Read the migration guide at https://chat-sdk.dev/docs/migration-guides/message-parts
export const messageDeprecated = pgTable("Message", {
  id: uuid("id").primaryKey().notNull().defaultRandom(),
  chatId: uuid("chatId")
    .notNull()
    .references(() => chat.id),
  role: varchar("role").notNull(),
  content: json("content").notNull(),
  createdAt: timestamp("createdAt").notNull(),
});

export type MessageDeprecated = InferSelectModel<typeof messageDeprecated>;

export const message = pgTable("Message_v2", {
  id: uuid("id").primaryKey().notNull().defaultRandom(),
  chatId: uuid("chatId")
    .notNull()
    .references(() => chat.id),
  role: varchar("role").notNull(),
  parts: json("parts").notNull(),
  attachments: json("attachments").notNull(),
  createdAt: timestamp("createdAt").notNull(),
});

export type DBMessage = InferSelectModel<typeof message>;

// DEPRECATED: The following schema is deprecated and will be removed in the future.
// Read the migration guide at https://chat-sdk.dev/docs/migration-guides/message-parts
export const voteDeprecated = pgTable(
  "Vote",
  {
    chatId: uuid("chatId")
      .notNull()
      .references(() => chat.id),
    messageId: uuid("messageId")
      .notNull()
      .references(() => messageDeprecated.id),
    isUpvoted: boolean("isUpvoted").notNull(),
  },
  (table) => {
    return {
      pk: primaryKey({ columns: [table.chatId, table.messageId] }),
    };
  }
);

export type VoteDeprecated = InferSelectModel<typeof voteDeprecated>;

export const vote = pgTable(
  "Vote_v2",
  {
    chatId: uuid("chatId")
      .notNull()
      .references(() => chat.id),
    messageId: uuid("messageId")
      .notNull()
      .references(() => message.id),
    isUpvoted: boolean("isUpvoted").notNull(),
  },
  (table) => {
    return {
      pk: primaryKey({ columns: [table.chatId, table.messageId] }),
    };
  }
);

export type Vote = InferSelectModel<typeof vote>;

export const document = pgTable(
  "Document",
  {
    id: uuid("id").notNull().defaultRandom(),
    createdAt: timestamp("createdAt").notNull(),
    title: text("title").notNull(),
    content: text("content"),
    kind: varchar("text", { enum: ["text", "code", "image", "sheet"] })
      .notNull()
      .default("text"),
    userId: uuid("userId")
      .notNull()
      .references(() => user.id),
  },
  (table) => {
    return {
      pk: primaryKey({ columns: [table.id, table.createdAt] }),
    };
  }
);

export type Document = InferSelectModel<typeof document>;

export const suggestion = pgTable(
  "Suggestion",
  {
    id: uuid("id").notNull().defaultRandom(),
    documentId: uuid("documentId").notNull(),
    documentCreatedAt: timestamp("documentCreatedAt").notNull(),
    originalText: text("originalText").notNull(),
    suggestedText: text("suggestedText").notNull(),
    description: text("description"),
    isResolved: boolean("isResolved").notNull().default(false),
    userId: uuid("userId")
      .notNull()
      .references(() => user.id),
    createdAt: timestamp("createdAt").notNull(),
  },
  (table) => ({
    pk: primaryKey({ columns: [table.id] }),
    documentRef: foreignKey({
      columns: [table.documentId, table.documentCreatedAt],
      foreignColumns: [document.id, document.createdAt],
    }),
  })
);

export type Suggestion = InferSelectModel<typeof suggestion>;

export const stream = pgTable(
  "Stream",
  {
    id: uuid("id").notNull().defaultRandom(),
    chatId: uuid("chatId").notNull(),
    createdAt: timestamp("createdAt").notNull(),
  },
  (table) => ({
    pk: primaryKey({ columns: [table.id] }),
    chatRef: foreignKey({
      columns: [table.chatId],
      foreignColumns: [chat.id],
    }),
  })
);

export type Stream = InferSelectModel<typeof stream>;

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
