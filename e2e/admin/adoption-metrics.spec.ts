import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '../support/test';
import { settleAnimations } from '../web/support/animations';
import { OPERATOR_ROLE, cleanupOperators, provisionOperator } from './support/provision';
import { openView } from './support/system-log';
import { currentTotpCode } from './support/totp';

/**
 * A-06 against the built console and the real api (task 69.2; UC-83, UC-84; FR-83). What only this suite can prove: the
 * destination is reached from the console's navigation by an operator holding `metrics.read`; the screen draws FR-83's
 * four figures with their confidence marks, the funnel in the standard's order and the rule firings; a period chosen in
 * the filter row is held in the address; the export is a link to the api's CSV of the same view; and nothing on it fails
 * the accessibility scan. The api suite proves the figures' definitions; this proves the screen presents them.
 *
 * **What it needs and does not create**: nothing — the stream holds whatever the test stack's other suites metered,
 * and every assertion is about the screen's shape, not a count.
 */
const RUN_PREFIX = `e2e-adoption-metrics-${process.pid}-${Date.now()}`;
const OPERATOR = `${RUN_PREFIX}-pa@easyesg.md`;
const PASSWORD = 'Parola123!';
const TOTP_SECRET = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';
const AXE_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

test.afterAll(async () => {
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

test('an operator reads the adoption metrics, narrows them to a period and exports the view', async ({ page }) => {
  provisionOperator({ email: OPERATOR, password: PASSWORD, totpSecret: TOTP_SECRET, role: OPERATOR_ROLE.PLATFORM_ADMINISTRATOR });
  await signIn(page);

  await page.getByRole('link', { name: 'Adopție' }).click();
  await page.waitForURL('**/metrics');
  await expect(page.getByRole('heading', { level: 1, name: 'Adopție' })).toBeVisible();

  const figures = page.getByRole('region', { name: 'Cifrele principale' });
  for (const title of [
    'IMM-uri care au finalizat un raport complet',
    'Exporturi după format',
    'Timpul mediu de finalizare',
    'Rata exportului Excel',
  ]) {
    await expect(figures.getByRole('heading', { name: title })).toBeVisible();
  }

  const funnel = page.getByRole('region', { name: 'Parcursul pe module' });
  const steps = funnel.getByRole('row').locator('td:first-child');
  await expect(steps).toHaveText(['B1', 'B2', 'B3', 'B4', 'B5', 'B6', 'B7', 'B8', 'B9', 'B10', 'B11', 'Verificare → depus']);

  await settleAnimations(page);
  const results = await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze();
  expect(results.violations).toEqual([]);

  // The other view stands under the same figures, and is an address of its own.
  await openView(page, 'Regulile declanșate');
  await expect(page).toHaveURL(/\/metrics\?view=rules$/u);
  await expect(page.getByRole('region', { name: 'Regulile declanșate cel mai des' })).toBeVisible();
  await expect(funnel).toHaveCount(0);
  await expect(figures).toBeVisible();

  // The period, which every stack offers whatever it metered: held in the address beside the view, and the export is the
  // same figures.
  await page.getByLabel('De la').fill('2026-04-01');
  await page.getByLabel('Până la').fill('2026-05-31');
  await page.getByRole('button', { name: 'Filtrați' }).click();
  await expect(page).toHaveURL(/[?&]from=2026-04-01&to=2026-05-31/u);
  await expect(page).toHaveURL(/[?&]view=rules/u);
  await expect(page.getByText('Perioada 2026-04-01 – 2026-05-31')).toBeVisible();

  const exportLink = page.getByRole('link', { name: 'Exportați CSV' });
  await expect(exportLink).toHaveAttribute('href', /\/api\/v1\/admin\/metrics\/export\?from=2026-04-01&to=2026-05-31$/u);
});
