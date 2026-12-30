#!/usr/bin/env node
/**
 * Set the password on an account, found by its email.
 *
 * scripts/create-owner.mjs only knows how to update account id 1, which
 * is the account migration 0009 creates. An account made any other way
 * has a different id, and that script refuses with a message about the
 * migration not having run, which points at the wrong thing entirely.
 *
 * This one finds the account by email, so it works whatever the id is.
 *
 *   DATABASE_URL='...' OWNER_EMAIL='you@example.com' \
 *   OWNER_PASSWORD='a new password' node set-password.mjs
 */
import { randomBytes, scrypt as scryptCb } from "node:crypto";
import { promisify } from "node:util";
import pg from "pg";

const scrypt = promisify(scryptCb);

// Must stay identical to lib/auth/password.ts, or the app cannot verify
// what this writes. scripts/check-password-compat.mjs proves they agree.
const N = 16384, R = 8, P = 1, KEYLEN = 32, SALT_BYTES = 16;
const MIN_PASSWORD_LENGTH = 10;

async function hashPassword(password) {
  const salt = randomBytes(SALT_BYTES);
  const derived = await scrypt(password, salt, KEYLEN, { N, r: R, p: P });
  return `scrypt$${N}$${R}$${P}$${salt.toString("base64")}$${derived.toString("base64")}`;
}

function fail(message) {
  console.error(`\n  ERROR: ${message}\n`);
  process.exit(1);
}

const email = (process.env.OWNER_EMAIL ?? "").trim().toLowerCase();
const password = process.env.OWNER_PASSWORD ?? "";
const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) fail("DATABASE_URL is not set.");
if (!email) fail("OWNER_EMAIL is not set.");
if (password.length < MIN_PASSWORD_LENGTH) {
  fail(`The new password must be at least ${MIN_PASSWORD_LENGTH} characters (yours is ${password.length}).`);
}

const client = new pg.Client({ connectionString: databaseUrl });

try {
  await client.connect();

  const { rows } = await client.query(
    "select id, email, role, status from accounts where lower(email) = $1",
    [email],
  );

  if (rows.length === 0) {
    const { rows: all } = await client.query(
      "select id, email from accounts order by id limit 20",
    );
    fail(
      `No account uses ${email}.\n` +
      `  The accounts that exist are:\n` +
      all.map((a) => `    id ${a.id}: ${a.email ?? "(no email)"}`).join("\n"),
    );
  }

  const account = rows[0];
  await client.query(
    `update accounts
        set password_hash = $1,
            email_verified_at = coalesce(email_verified_at, now()),
            status = 'active',
            updated_at = now()
      where id = $2`,
    [await hashPassword(password), account.id],
  );

  console.log(`\n  Done. Account ${account.id} (${account.email}) has a new password.`);
  console.log(`  Role: ${account.role}. Sign in with that email and the password you just set.\n`);
} catch (err) {
  fail(err instanceof Error ? err.message : String(err));
} finally {
  await client.end().catch(() => {});
}
