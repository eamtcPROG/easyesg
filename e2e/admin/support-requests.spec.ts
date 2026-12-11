import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '../support/test';
import { settleAnimations } from '../web/support/animations';
import { cleanupSupportRequests, recordSupportRequest } from '../web/support/db';
import { OPERATOR_ROLE, cleanupOperators, provisionOperator } from './support/provision';
import { currentTotpCode } from './support/totp';

/**
 * A-22 against the built console and the real api (task 239; `architecture.md` §12.5.6's task-239 row (5)). What only this
 * suite can prove: the destination is reached from the console's navigation; a request recorded is listed with its
 * reference, first line and status; marking it moves its status at once; the status filter is held in the address; and
 * nothing on it fails the accessibility scan. The api suite proves the marks' rules, the refusals and the median; this
 * proves the screen presents and drives them.
 *
 * **What it needs and does not create**: nothing — it records the request it marks. **What it leaves**: nothing — the
 * request goes with its sender's prefix, the operator with the run's.
 */
const RUN_PREFIX = `e2e-support-requests-${process.pid}-${Date.now()}`;
const OPERATOR = `${RUN_PREFIX}-pa@easyesg.md`;
const SENDER = `${RUN_PREFIX}-sender@example.md`;
const PASSWORD = 'Parola123!';
const TOTP_SECRET = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';
const AXE_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

let reference = '';

test.beforeAll(async () => {
  reference = await recordSupportRequest({ senderEmail: SENDER });
});

test.afterAll(async () => {
  await cleanupSupportRequests(RUN_PREFIX);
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

test('an operator marks a request answered, and finds it under that status', async ({ page }) => {
  provisionOperator({ email: OPERATOR, password: PASSWORD, totpSecret: TOTP_SECRET, role: OPERATOR_ROLE.PLATFORM_ADMINISTRATOR });
  await signIn(page);

  await page.getByRole('link', { name: 'Cereri de suport' }).click();
  await page.waitForURL('**/support-requests');
  await expect(page.getByRole('heading', { level: 1, name: 'Cereri de suport' })).toBeVisible();

  const row = page.getByRole('row', { name: new RegExp(reference) });
  await expect(row).toContainText('O cerere pentru acces de suport.');
  await expect(row).toContainText('La suport');

  await settleAnimations(page);
  const results = await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze();
  expect(results.violations).toEqual([]);

  // The mark moves the row at once, and offers the way back.
  await row.getByRole('button', { name: `Marcați cererea ${reference} ca având răspuns` }).click();
  await expect(row.getByRole('button', { name: `Redeschideți cererea ${reference}` })).toBeVisible();
  await expect(row).toContainText('Cu răspuns');

  // The filter is the address's, and the answered request is under it.
  const filter = page.getByRole('radiogroup', { name: 'Arătați cererile după stare' });
  await filter.getByRole('radio', { name: 'Cu răspuns' }).check();
  await expect(page).toHaveURL(/[?&]status=answered(&|$)/u);
  await expect(page.getByRole('row', { name: new RegExp(reference) })).toBeVisible();
  await filter.getByRole('radio', { name: 'La suport' }).check();
  await expect(page).toHaveURL(/[?&]status=open(&|$)/u);
  await expect(page.getByRole('row', { name: new RegExp(reference) })).toHaveCount(0);
});
