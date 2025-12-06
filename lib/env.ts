import { createEnv } from "@t3-oss/env-nextjs";
import { config } from "dotenv";
import { z } from "zod";

// Load .env.local file when running as worker (Next.js loads it automatically)
if (process.env.RUN_MODE === "worker") {
  config({ path: ".env.local" });
}

export const env = createEnv({
  /**
   * Server-side environment variables schema
   */
  server: {
    // Database
    POSTGRES_URL: z.string().url(),

    // Redis
    REDIS_URL: z.string().url().optional(),

    // Authentication
    AUTH_SECRET: z.string().min(1),

    // OpenAI
    OPENAI_API_KEY: z.string().min(1),

    // S3 / MinIO Storage
    S3_ENDPOINT: z.string().url().default("http://localhost:9000"),
    S3_REGION: z.string().default("us-east-1"),
    S3_ACCESS_KEY: z.string().min(1),
    S3_SECRET_KEY: z.string().min(1),
    S3_BUCKET: z.string().default("uploads"),
    S3_PUBLIC_URL: z.string().url().default("http://localhost:9000"),
  },

  /**
   * Client-side environment variables schema
   * Prefix with NEXT_PUBLIC_ to expose to the browser
   */
  client: {
    // Add client-side env vars here if needed
    // NEXT_PUBLIC_EXAMPLE: z.string(),
  },

  /**
   * Runtime environment variables
   * Destructure from process.env to enable tree-shaking
   */
  runtimeEnv: {
    // Server
    POSTGRES_URL: process.env.POSTGRES_URL,
    REDIS_URL: process.env.REDIS_URL,
    AUTH_SECRET: process.env.AUTH_SECRET,
    OPENAI_API_KEY: process.env.OPENAI_API_KEY,
    S3_ENDPOINT: process.env.S3_ENDPOINT,
    S3_REGION: process.env.S3_REGION,
    S3_ACCESS_KEY: process.env.S3_ACCESS_KEY,
    S3_SECRET_KEY: process.env.S3_SECRET_KEY,
    S3_BUCKET: process.env.S3_BUCKET,
    S3_PUBLIC_URL: process.env.S3_PUBLIC_URL,

    // Client
  },

  /**
   * Skip validation in certain environments
   */
  skipValidation:
    !!process.env.SKIP_ENV_VALIDATION ||
    process.env.npm_lifecycle_event === "lint",

  /**
   * Treat empty strings as undefined
   */
  emptyStringAsUndefined: true,
});
