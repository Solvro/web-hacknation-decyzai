import { config } from "dotenv";
import { defineConfig } from "drizzle-kit";

config({
  path: ".env.local",
});

export default defineConfig({
  schema: [
    "./lib/db/schema.ts",
    "./features/cases/db.ts",
    "./features/court-rulings/db.ts",
    "./features/documents/db.ts",
    "./features/deadlines/db.ts",
    "./features/decisions/db.ts",
    "./features/users/db.ts",
  ],
  out: "./lib/db/migrations",
  dialect: "postgresql",
  dbCredentials: {
    // biome-ignore lint: Forbidden non-null assertion.
    url: process.env.POSTGRES_URL!,
  },
});
