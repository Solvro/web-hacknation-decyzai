import { z } from "zod";

// Enums as Zod schemas
export const caseStatusSchema = z.enum([
  "nowa",
  "w_toku",
  "oczekuje_na_dokumenty",
  "do_rozstrzygniecia",
  "zakonczona",
  "zawieszona",
  "umorzona",
]);

export const caseTypeSchema = z.enum([
  "kategoryzacja_hotelu",
  "zakaz_dzialalnosci",
  "kwalifikacje_zawodowe",
  "program_wsparcia",
  "kontrola_podmiotu",
  "inne",
]);

export const casePrioritySchema = z.enum([
  "niski",
  "normalny",
  "wysoki",
  "pilny",
]);

// Create case schema
export const createCaseSchema = z.object({
  caseNumber: z
    .string()
    .min(1, "Case number is required")
    .max(50, "Case number too long"),
  title: z.string().min(1, "Title is required").max(500, "Title too long"),
  description: z.string().max(5000, "Description too long").optional(),
  type: caseTypeSchema.optional().default("inne"),
  status: caseStatusSchema.optional().default("nowa"),
  priority: casePrioritySchema.optional().default("normalny"),
  assignedToId: z.string().uuid().optional(),
  chatId: z.string().uuid().optional(),
  receivedAt: z.coerce.date().optional(),
  deadlineAt: z.coerce.date().optional(),
  metadata: z.record(z.unknown()).optional(),
});

export type CreateCaseRequest = z.infer<typeof createCaseSchema>;

// Update case schema
export const updateCaseSchema = z.object({
  caseNumber: z.string().max(50).optional(),
  title: z.string().min(1).max(500).optional(),
  description: z.string().max(5000).nullable().optional(),
  type: caseTypeSchema.optional(),
  status: caseStatusSchema.optional(),
  priority: casePrioritySchema.optional(),
  assignedToId: z.string().uuid().nullable().optional(),
  chatId: z.string().uuid().nullable().optional(),
  deadlineAt: z.coerce.date().nullable().optional(),
  resolvedAt: z.coerce.date().nullable().optional(),
  metadata: z.record(z.unknown()).optional(),
});

export type UpdateCaseRequest = z.infer<typeof updateCaseSchema>;

// Query params schema
export const getCasesQuerySchema = z.object({
  status: caseStatusSchema.optional(),
  type: caseTypeSchema.optional(),
  priority: casePrioritySchema.optional(),
  assignedToId: z.string().uuid().optional(),
  search: z.string().optional(),
  limit: z.coerce.number().min(1).max(100).optional().default(20),
  offset: z.coerce.number().min(0).optional().default(0),
});

export type GetCasesQuery = z.infer<typeof getCasesQuerySchema>;

// Link to chat schema
export const linkChatSchema = z.object({
  chatId: z.string().uuid().nullable(),
});

export type LinkChatRequest = z.infer<typeof linkChatSchema>;
