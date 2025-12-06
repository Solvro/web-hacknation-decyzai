#!/usr/bin/env npx tsx
/**
 * Standalone PDF Processing Worker
 *
 * This script runs as a separate Node.js process to handle PDF processing jobs.
 * It connects to pg-boss queue and processes uploaded PDFs independently from Next.js.
 *
 * Usage:
 *   pnpm worker
 *   # or
 *   npx tsx scripts/worker.ts
 */

import { startWorkers } from "../lib/queue/workers";

startWorkers().catch((error) => {
  console.error("[Worker] Fatal error:", error);
  process.exit(1);
});
