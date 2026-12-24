import { expect, test, type BrowserContext, type Page } from '../support/test';
import { afterReturningTo, recordedReadsOf } from './support/access-log';
import { otherViewsOf, screenAddresses, screensOfSeveralViews } from './support/console-addresses';
import { cleanupOrganizations, seedOrganization } from './support/organizations';
import { OPERATOR_ROLE, cleanupOperators, provisionOperator } from './support/provision';
import { currentTotpCode } from './support/totp';

/**
 * Returning to the console's tab reads nothing the api records (task 278.1; `architecture.md` §12.5.6's task-278 row (1)).
 *
 * **The log is what is counted, never which reads are recorded**: every screen the route tree holds is opened, and each
 * of its views (task 298, `support/console-addresses.ts`), the tab is returned to, and the operator's rows in
 * `audit.support_access_log` must be the rows the opening left. So a read that starts being recorded, or a recorded one
 * that loses `RECORDED_READ`, fails here with no list to have added it to. The two screens whose
 * recorded read needs a journey to reach are held there by the same helper: A-04's run page
 * (`taxonomy-console.spec.ts`) and A-22's erasure plan (`support-requests.spec.ts`).
 *
 * **What it needs and does not create**: the two registered versions, which the test stack's `config:seed` publishes.
 */
const RUN_PREFIX = `e2e-recorded-${process.pid}-${Date.now()}`;
const EMAIL = `${RUN_PREFIX}@easyesg.md`;
const PASSWORD = 'Parola123!';
const TOTP_SECRET = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';
const PAIR = { from: '2026-02-01', to: '2026-05-01' } as const;

let context: BrowserContext;
let organizationId = '';

test.beforeAll(async ({ browser }) => {
  organizationId = await seedOrganization({ name: RUN_PREFIX, idno: '1003600012346' });
  provisionOperator({
    email: EMAIL,
    password: PASSWORD,
    totpSecret: TOTP_SECRET,
    role: OPERATOR_ROLE.PLATFORM_ADMINISTRATOR,
  });
  context = await browser.newContext();
  const page = await context.newPage();
  await page.goto('/sign-in');
  await page.getByLabel('Adresa de e-mail').fill(EMAIL);
  await page.getByLabel('Parolă', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Continuați' }).click();
  await page.getByLabel('Cod de verificare').fill(currentTotpCode(TOTP_SECRET));
  await page.getByRole('button', { name: 'Continuați în consolă' }).click();
  await page.waitForURL('**/organizations');
  await page.close();
});

test.afterAll(async () => {
  await context.close();
  await cleanupOrganizations();
  await cleanupOperators(RUN_PREFIX);
});

/** A screen opened and quiet, with the rows its opening left in the log. */
async function open(address: string): Promise<{ readonly page: Page; readonly recorded: number }> {
  const before = await recordedReadsOf(EMAIL);
  const page = await context.newPage();
  await page.goto(address);
  // By element: a dialogue an address opens hides the page behind it from its roles.
  await expect(page.locator('h1')).toBeVisible();
  await page.waitForLoadState('networkidle');
  return { page, recorded: (await recordedReadsOf(EMAIL)) - before };
}

/** The addresses that open a record, a form or a pair over a screen: each reads something its screen does not. */
const RECORDS: readonly (() => string)[] = [
  () => `/organizations?q=${RUN_PREFIX}&selected=${organizationId}`,
  () => `/taxonomy?view=mapping&from=${PAIR.from}&to=${PAIR.to}`,
  () => `/support-access?organization=${organizationId}`,
];

test('returning to the tab leaves the access log as the screen’s opening left it, on every screen', async () => {
  test.setTimeout(240_000);
  const openings: number[] = [];
  const again: string[] = [];
  /** The address opened, left and returned to, with the screen's other views as its tabs name them. */
  const returnTo = (address: string): Promise<string[]> =>
    test.step(address, async () => {
      const { page, recorded } = await open(address);
      openings.push(recorded);
      const views = await otherViewsOf(page);
      const returned = await afterReturningTo(page, EMAIL);
      expect.soft(returned.recorded, `${address} recorded a read on return: ${returned.asked.join(', ')}`).toBe(0);
      again.push(...returned.asked);
      await page.close();
      return views;
    });

  let severalViews = 0;
  for (const screen of screenAddresses()) {
    const views = await returnTo(screen);
    if (views.length > 0) severalViews += 1;
    for (const view of views) await returnTo(view);
  }
  expect(severalViews).toBe(screensOfSeveralViews());
  for (const addressOf of RECORDS) await returnTo(addressOf());
  // What would make the line above say nothing: no read recorded for this operator at all, or a return Query never heard.
  expect(Math.max(...openings)).toBeGreaterThan(1);
  expect(again).toContain('/admin/content');
});

test('A-04’s exposure and a run’s blast radius, read when asked for, are not read again on return', async () => {
  const { page } = await open(`/taxonomy?view=runs&from=${PAIR.from}&to=${PAIR.to}`);
  const opened = await recordedReadsOf(EMAIL);
  await page.getByRole('button', { name: 'Citiți rapoartele expuse' }).click();
  await expect.poll(() => recordedReadsOf(EMAIL)).toBe(opened + 1);
  expect((await afterReturningTo(page, EMAIL)).recorded).toBe(0);

  await page.getByRole('button', { name: `Mutați rapoartele de la ${PAIR.from} la ${PAIR.to}` }).click();
  await expect(page.getByRole('dialog')).toContainText('Ce atinge');
  await page.waitForLoadState('networkidle');
  const returned = await afterReturningTo(page, EMAIL);
  expect(returned.recorded).toBe(0);
  expect(returned.asked).not.toContain('/admin/taxonomy/migration-runs/preview');
  await page.close();
});
