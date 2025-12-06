import { Queue } from "pg-bosser";

import { env } from "@/lib/env";

export interface PdfProcessingJobData {
  documentId: string; // CaseDocument.id
  fileUrl: string;
  fileName: string;
}

export const pdfProcessingQueue = new Queue<PdfProcessingJobData>({
  name: "user-uploaded-pdf-processing",
  pgBossOptions: {
    connectionString: env.POSTGRES_URL,
  },
});

export interface CourtRulingEmbeddingJobData {
  rulingId: string; // CourtRuling.id
}

export const courtRulingEmbeddingQueue = new Queue<CourtRulingEmbeddingJobData>(
  {
    name: "court-ruling-embedding-processing",
    pgBossOptions: {
      connectionString: env.POSTGRES_URL,
    },
  }
);
