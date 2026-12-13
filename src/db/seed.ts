import 'dotenv/config';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { allowedUsers } from './schema';
import { normalizeEmail } from '../lib/utils';

async function main() {
  const connectionString = process.env.DIRECT_URL ?? process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('DIRECT_URL or DATABASE_URL must be set to run seed.');
  }

  const rawEmails = process.env.SEED_ALLOWED_EMAILS ?? '';
  const emails = rawEmails
    .split(',')
    .map((entry) => normalizeEmail(entry))
    .filter((entry) => entry.length > 0);

  if (emails.length === 0) {
    console.log('No SEED_ALLOWED_EMAILS provided. Nothing to seed.');
    return;
  }

  const client = postgres(connectionString, { prepare: false });
  const db = drizzle(client);

  try {
    for (const [index, email] of emails.entries()) {
      await db
        .insert(allowedUsers)
        .values({
          email,
          role: index === 0 ? 'admin' : 'hr_user',
        })
        .onConflictDoNothing({ target: allowedUsers.email });
    }
    console.log(`Seeded ${emails.length} allowlisted email(s) into public.allowed_users.`);
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
