import { config } from "dotenv";
import postgres from "postgres";

config({ path: ".env.local" });

const postgresUrl =
  process.env.POSTGRES_URL ||
  "postgresql://postgres:postgres@localhost:5432/ai_chatbot";

async function nukeDatabase() {
  console.log("🔥 Nuking database...");

  const client = postgres(postgresUrl);

  try {
    // Get all user schemas (excluding system schemas)
    const schemas = await client.unsafe(`
      SELECT schema_name
      FROM information_schema.schemata
      WHERE schema_name NOT IN ('pg_catalog', 'information_schema', 'pg_toast')
        AND schema_name NOT LIKE 'pg_temp_%'
        AND schema_name NOT LIKE 'pg_toast_temp_%'
    `);

    // Drop all user schemas
    for (const row of schemas) {
      const schemaName = row.schema_name as string;
      console.log(`Dropping schema: ${schemaName}`);
      await client.unsafe(`DROP SCHEMA "${schemaName}" CASCADE`);
    }

    // Recreate the public schema
    await client.unsafe("CREATE SCHEMA public");
    console.log("✓ Created public schema");

    await client.end();
    console.log("✅ Database nuked successfully!");
    console.log("Run `pnpm db:push` to recreate tables from schema");
  } catch (error) {
    console.error("❌ Error nuking database:", error);
    await client.end();
    process.exit(1);
  }
}

nukeDatabase();
