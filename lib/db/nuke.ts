import { config } from 'dotenv';
import postgres from 'postgres';

config({ path: '.env.local' });

const postgresUrl = process.env.POSTGRES_URL || 'postgresql://postgres:postgres@localhost:5432/ai_chatbot';

async function nukeDatabase() {
    console.log('🔥 Nuking database...');

    const client = postgres(postgresUrl);

    try {
        // Drop all tables by dropping and recreating the public schema
        await client.unsafe('DROP SCHEMA public CASCADE');
        console.log('✓ Dropped public schema');

        await client.unsafe('CREATE SCHEMA public');
        console.log('✓ Created public schema');

        await client.end();
        console.log('✅ Database nuked successfully!');
        console.log('Run `pnpm db:push` to recreate tables from schema');
    } catch (error) {
        console.error('❌ Error nuking database:', error);
        await client.end();
        process.exit(1);
    }
}

nukeDatabase();
