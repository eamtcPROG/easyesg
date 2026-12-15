import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '../support/test';
import { STACK_API_BASE } from '../stack';
import { settleAnimations } from '../web/support/animations';
import { restoreSlot, snapshotPlatformStatus, type SlotSnapshot } from '../web/support/provider-config';
import { OPERATOR_ROLE, cleanupOperators, provisionOperator } from './support/provision';
import { currentTotpCode } from './support/totp';

/**
 * A-24 against the built console and the real api (task 233; `architecture.md` §12.5.6's task-233 row): an operator in
 * a browser kept far from Chișinău announces a degraded state, a Romanian message and a maintenance window typed in
 * Chișinău time; a Romanian-less translation is stopped at the field first; the publication is read back by the help
 * centre's own route with no session, in Chișinău's instants; and the log names it. The api suite proves the refusals;
 * `e2e/web/help.spec.ts` proves S-32 draws what is published.
 *
 * **What it needs and does not create**: a readable status in force, which the test stack's `config:seed` publishes.
 * The slot is put back afterwards, under its own publisher (task 172).
 */
const RUN_PREFIX = `e2e-platform-status-${process.pid}-${Date.now()}`;
const OPERATOR = `${RUN_PREFIX}-pa@easyesg.md`;
const PASSWORD = 'Parola123!';
const TOTP_SECRET = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';
const MESSAGE = `Exporturile întârzie ${process.pid}.`;
const AXE_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

/** A day a year on, in Chișinău's summer — so the window is still to come whenever the suite runs. */
const WINDOW_DAY = `${new Date().getUTCFullYear() + 1}-08-23`;

// The browser's clock is kept in Auckland: the window must still be read as Chișinău's hours.
test.use({ timezoneId: 'Pacific/Auckland' });

let slot: SlotSnapshot | undefined;

test.beforeAll(async () => {
  slot = await snapshotPlatformStatus();
});

test.afterAll(async () => {
  if (slot !== undefined) await restoreSlot(slot);
  await cleanupOperators(RUN_PREFIX);
});

/** UC-68 through A-01's two steps. */
async function signIn(page: Page): Promise<void> {
  await page.goto('/sign-in');
  await page.getByLabel('Adresa de e-mail').fill(OPERATOR);
  await page.getByLabel('Parolă', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Continuați' }).click();
  await page.getByLabel('Cod de verificare').fill(currentTotpCode(TOTP_SECRET));
  await page.getByRole('button', { name: 'Continuați în consolă' }).click();
  await page.waitForURL('**/organizations');
}

test('an operator announces a degraded state and planned maintenance, and the help centre reads it at once', async ({
  page,
  request,
}) => {
  provisionOperator({
    email: OPERATOR,
    password: PASSWORD,
    totpSecret: TOTP_SECRET,
    role: OPERATOR_ROLE.PLATFORM_ADMINISTRATOR,
  });
  await signIn(page);

  await page
    .getByRole('navigation', { name: 'Secțiunile consolei' })
    .getByRole('link', { name: 'Starea platformei' })
    .click();
  await page.waitForURL('**/platform-status');
  await expect(page.getByRole('heading', { level: 1, name: 'Starea platformei' })).toBeVisible();

  await page.getByRole('radio', { name: /Funcționare afectată/u }).check();
  // A translation with no Romanian is stopped at the field, before any round trip.
  await page.getByLabel('Mesajul în engleză').fill('Exports are slow.');
  await page.getByRole('button', { name: 'Publicați starea' }).click();
  await expect(page.getByLabel('Mesajul în română')).toHaveAttribute('aria-invalid', 'true');

  await page.getByLabel('Mesajul în română').fill(MESSAGE);
  await page.getByRole('checkbox', { name: 'Anunțați o mentenanță planificată' }).check();
  await page.getByLabel('Începe în ziua').fill(WINDOW_DAY);
  await page.getByLabel('Începe la ora').fill('02:00');
  await page.getByLabel('Se încheie în ziua').fill(WINDOW_DAY);
  await page.getByLabel('Se încheie la ora').fill('04:00');
  await page.getByRole('button', { name: 'Publicați starea' }).click();
  await expect(page.getByText('Starea platformei a fost publicată', { exact: true })).toBeVisible();
  await expect(page.getByText(`${OPERATOR},`)).toBeVisible();
  // Read back as typed — Chișinău's hours, not Auckland's.
  await expect(page.getByLabel('Începe la ora')).toHaveValue('02:00');

  await settleAnimations(page);
  const results = await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze();
  expect(results.violations).toEqual([]);

  // A-24's exit: the help centre's own route, with no session, reports it — in Russian, as Romanian, its window
  // Chișinău's 02:00 and 04:00 that day (UTC+3 in August).
  const served = await request.get(`${STACK_API_BASE}/platform-status?locale=ru`);
  expect(served.status()).toBe(200);
  const status = ((await served.json()) as { object: Record<string, unknown> }).object;
  expect(status).toMatchObject({
    state: 'degraded',
    message: MESSAGE,
    messageLocale: 'ro',
    maintenance: {
      startsAt: Date.parse(`${WINDOW_DAY}T02:00:00+03:00`),
      endsAt: Date.parse(`${WINDOW_DAY}T04:00:00+03:00`),
    },
  });

  // The log names the publication, filtered to this run's operator — the log is append-only.
  await page
    .getByRole('navigation', { name: 'Secțiunile consolei' })
    .getByRole('link', { name: 'Conturi de administrator' })
    .click();
  await page.waitForURL('**/accounts');
  const log = page.getByRole('table', { name: 'Intrările jurnalului de sistem, cele mai noi primele' });
  await expect(
    log.getByRole('row').filter({ hasText: 'A publicat starea platformei' }).filter({ hasText: OPERATOR }),
  ).toHaveCount(1);
});
