import type { Page } from '@playwright/test';
import { Client } from 'pg';

/**
 * How many reads of the console's the support access log holds for one operator (task 278.1) — `audit.support_access_log`,
 * where every read through the cross-tenant role leaves a row before it runs (`admin-readonly.ts`). Counting the rows
 * rather than naming the reads is the point: a read that starts being recorded is counted with no list to add it to.
 *
 * Reads as `esg_admin_ro`, the role the log is readable by: the migration owner is held to the table's policies like
 * everyone else, and none lets it select.
 */
export async function recordedReadsOf(email: string): Promise<number> {
  const client = new Client({
    host: process.env.DB_HOST ?? 'localhost',
    port: Number.parseInt(process.env.DB_PORT ?? '5432', 10),
    database: process.env.DB_NAME ?? 'esg',
    user: process.env.DB_ADMIN_RO_USER ?? 'esg_admin_ro',
    password: process.env.DB_ADMIN_RO_PASSWORD ?? 'devonly-admin-ro',
  });
  await client.connect();
  try {
    const { rows } = await client.query<{ reads: number }>(
      `SELECT count(*)::int AS reads
         FROM audit.support_access_log l JOIN identity.admin_account a ON a.id = l.requester_id
        WHERE a.email = $1`,
      [email],
    );
    return rows[0]?.reads ?? 0;
  } finally {
    await client.end();
  }
}

/**
 * The tab left and returned to, as TanStack Query hears of it — the event, since a headless page is never hidden — and
 * what that asked of the api and left in the log. The log is read once the page is quiet again, so a read it started is
 * counted.
 */
export async function afterReturningTo(
  page: Page,
  email: string,
): Promise<{ readonly recorded: number; readonly asked: readonly string[] }> {
  const asked: string[] = [];
  page.on('request', (request) => {
    const { pathname } = new URL(request.url());
    if (pathname.startsWith('/api/v1/')) asked.push(pathname.slice('/api/v1'.length));
  });
  const before = await recordedReadsOf(email);
  await page.evaluate(async () => {
    globalThis.dispatchEvent(new Event('visibilitychange'));
    // Query starts its reads on a timer: past it, whatever the return asked for is under way.
    await new Promise((resolve) => setTimeout(resolve, 100));
  });
  await page.waitForLoadState('networkidle');
  return { recorded: (await recordedReadsOf(email)) - before, asked };
}
