import { courtRulingWorker } from "@/features/court-rulings/queue/worker";
import { pdfWorker } from "@/features/documents/queue/worker";
import { client } from "@/lib/db/drizzle";

import { caseSummaryWorker } from "./case-summary/worker";
import { documentSummaryWorker } from "./document-summary/worker";

/**
 * Start all queue workers
 */
export async function startWorkers(): Promise<void> {
  console.log("[Queue] Starting workers...");

  await pdfWorker.work();
  await courtRulingWorker.work();
  await documentSummaryWorker.work();
  await caseSummaryWorker.work();

  console.log("[Queue] Workers started successfully. Waiting for jobs...");

  // Handle graceful shutdown
  const shutdown = async () => {
    console.log("\n[Queue] Shutting down...");
    await client.end();
    process.exit(0);
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}
