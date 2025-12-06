import { Queue } from "pg-bosser";

import { env } from "@/lib/env";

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

