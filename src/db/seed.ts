import { config } from 'dotenv';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { allowedUsers } from './schema';
import { normalizeEmail } from '../lib/utils';

config({ path: '.env.local' });
config();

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
    let assignedAdmin = false;
    for (const email of emails) {
      const isDomainWildcard = email.startsWith('@');
      const role = !isDomainWildcard && !assignedAdmin ? 'admin' : 'hr_user';
      if (role === 'admin') {
        assignedAdmin = true;
      }

      await db
        .insert(allowedUsers)
        .values({
          email,
          role,
        })
        .onConflictDoNothing({ target: allowedUsers.email });
    }
    console.log(`Seeded ${emails.length} allowlisted entry/entries into public.allowed_users.`);
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
