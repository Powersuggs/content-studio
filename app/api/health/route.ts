import { NextResponse } from "next/server";
import { query } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Can anyone actually sign in right now?
 *
 * WHY THIS EXISTS
 * On 2026-12-21 row level security was switched on for accounts with no policy
 * attached. The table then returned zero rows to the app, the login lookup
 * found nobody, and every password in the app stopped working at once.
 *
 * None of that was visible from outside. /api/login still answered with its
 * ordinary "that email and password didn't work" redirect, which is the same
 * thing it says to someone who simply mistyped. A monitor watching the site
 * would have called it healthy for the whole outage.
 *
 * So this asks the one question an outside check cannot: is the accounts table
 * readable, and does it still hold accounts with passwords on them. A zero
 * answer means nobody can sign in, whatever the login page looks like.
 *
 * Booleans only. No emails, no counts, no hashes. Public on purpose: a check
 * that needs a credential is a check that stops running the day it expires.
 */
export async function GET() {
  const checks = {
    database: false,
    accountsReadable: false,
    passwordsPresent: false,
  };

  try {
    await query("select 1");
    checks.database = true;

    const rows = await query<{ total: number; with_password: number }>(
      "select count(*)::int as total, count(password_hash)::int as with_password from accounts",
    );
    checks.accountsReadable = (rows[0]?.total ?? 0) > 0;
    checks.passwordsPresent = (rows[0]?.with_password ?? 0) > 0;
  } catch {
    // Leave the failed checks false. The shape of the failure is the signal.
    // The error text is not for the open internet.
  }

  const ok = Object.values(checks).every(Boolean);

  return NextResponse.json(
    { ok, checks, checkedAt: new Date().toISOString() },
    { status: ok ? 200 : 503 },
  );
}
