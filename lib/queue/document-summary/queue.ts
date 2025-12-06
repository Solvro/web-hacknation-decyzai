import { Queue } from "pg-bosser";

import { env } from "@/lib/env";

export interface DocumentSummaryJobData {
  documentId: string; // CaseDocument.id
}

export const documentSummaryQueue = new Queue<DocumentSummaryJobData>({
  name: "document-summary-generation",
  pgBossOptions: {
    connectionString: env.POSTGRES_URL,
  },
});

