import { Queue } from "pg-bosser";

import { env } from "@/lib/env";

export type CaseSummaryTrigger =
  | "case_created"
  | "case_updated"
  | "document_added"
  | "document_updated"
  | "document_deleted";

export interface CaseSummaryJobData {
  caseId: string; // AdministrativeCase.id
  trigger: CaseSummaryTrigger;
  documentId?: string; // Optional: the document that triggered the update
}

export const caseSummaryQueue = new Queue<CaseSummaryJobData>({
  name: "case-summary-generation",
  pgBossOptions: {
    connectionString: env.POSTGRES_URL,
  },
});

