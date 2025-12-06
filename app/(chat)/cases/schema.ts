import { z } from "zod";

import {
  casePrioritySchema,
  caseTypeSchema,
} from "@/app/(chat)/api/cases/schema";

/**
 * Schema for the create case form
 * This is a frontend-specific schema that may differ slightly from the API schema
 */
export const createCaseFormSchema = z.object({
  title: z
    .string()
    .min(1, "Tytuł jest wymagany")
    .max(500, "Tytuł może mieć maksymalnie 500 znaków"),
  description: z
    .string()
    .max(5000, "Opis może mieć maksymalnie 5000 znaków")
    .optional()
    .or(z.literal("")),
  type: caseTypeSchema.default("inne"),
  priority: casePrioritySchema.default("normalny"),
  caseNumber: z
    .string()
    .max(50, "Numer sprawy może mieć maksymalnie 50 znaków")
    .optional()
    .or(z.literal("")),
  deadlineAt: z
    .string()
    .optional()
    .or(z.literal(""))
    .transform((val) => (val ? new Date(val) : undefined)),
});

export type CreateCaseFormData = z.infer<typeof createCaseFormSchema>;

/**
 * Default values for the form
 */
export const createCaseFormDefaults: CreateCaseFormData = {
  title: "",
  description: "",
  type: "inne",
  priority: "normalny",
  caseNumber: "",
  deadlineAt: undefined,
};
